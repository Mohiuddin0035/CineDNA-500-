import { config } from "./config";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

async function callGeminiDirect(
  apiKey: string,
  messages: ChatMessage[],
  responseFormatJson = false
): Promise<string> {
  const modelName = "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  const systemMsg = messages.find(m => m.role === "system")?.content;
  const contents = messages
    .filter(m => m.role !== "system")
    .map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }]
    }));

  const body: Record<string, any> = {
    contents
  };

  if (systemMsg) {
    body.systemInstruction = {
      parts: [{ text: systemMsg }]
    };
  }

  const generationConfig: Record<string, any> = {
    maxOutputTokens: 2000
  };

  if (responseFormatJson) {
    generationConfig.responseMimeType = "application/json";
  }

  body.generationConfig = generationConfig;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.error(`Gemini API Error [${res.status}]: ${errorText}`);
    throw new Error(`Gemini returned status ${res.status}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
  return text;
}

export const openRouterService = {
  async generateCompletion(
    messages: ChatMessage[],
    responseFormatJson = false
  ): Promise<string> {
    const apiKey = config.openRouter.apiKey;
    let model = config.openRouter.model;
    let endpoint = "https://openrouter.ai/api/v1/chat/completions";

    if (!apiKey) {
      console.error("OpenRouter API key is missing. AI analysis will not function.");
      return JSON.stringify({ error: "API key is missing" });
    }

    // Auto-detect direct OpenAI API keys (starting with sk-proj- or sk- and not OpenRouter)
    const isDirectOpenAI = apiKey.startsWith("sk-proj-") || (apiKey.startsWith("sk-") && !apiKey.startsWith("sk-or-"));
    if (isDirectOpenAI) {
      endpoint = "https://api.openai.com/v1/chat/completions";
      if (model.startsWith("openai/")) {
        model = model.replace("openai/", "");
      }
    }

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "https://cinedna.ai", // Placeholder referer
        "X-Title": "CineDNA Platform",
      };

      const body: Record<string, any> = {
        model,
        messages,
        max_tokens: 2000,
      };

      if (responseFormatJson) {
        body.response_format = { type: "json_object" };
      }

      let res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });

      // Retrying with free model / fallback if out of credits or quota (status 402 or 429)
      if (res.status === 402 || res.status === 429) {
        console.warn(`Primary API returned status ${res.status}. Attempting to fallback...`);
        
        // 1. Try direct Gemini API fallback if key is configured
        if (config.gemini.apiKey) {
          try {
            console.log("Direct Gemini API key configured. Falling back to direct Gemini API...");
            return await callGeminiDirect(config.gemini.apiKey, messages, responseFormatJson);
          } catch (geminiErr) {
            console.error("Direct Gemini fallback failed:", geminiErr);
          }
        }

        // 2. Otherwise fallback to OpenRouter free Gemini model
        console.log("Retrying via OpenRouter free model fallback...");
        body.model = "google/gemini-2.5-flash:free";
        res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
            "HTTP-Referer": "https://cinedna.ai",
            "X-Title": "CineDNA Platform",
          },
          body: JSON.stringify(body),
        });
      }

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`OpenRouter API Error [${res.status}]: ${errorText}`);
        throw new Error(`OpenRouter returned status ${res.status}`);
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content || "";
      return content;
    } catch (error) {
      console.error("OpenRouter Completion request failed:", error);
      if (responseFormatJson) {
        return JSON.stringify({
          error: "Failed to generate AI response. Please try again.",
        });
      }
      return "I'm sorry, I encountered an issue connecting to my intelligence base. Please try again in a moment.";
    }
  },
};
