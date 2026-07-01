import { NextRequest, NextResponse } from "next/server";
import { openRouterService } from "@/lib/openrouter";
import { dbService } from "@/lib/dbService";

export async function POST(req: NextRequest) {
  try {
    const { userId, messages } = await req.json();

    if (!userId || !messages || !Array.isArray(messages)) {
      return NextResponse.json({ error: "Missing userId or messages array" }, { status: 400 });
    }

    // 1. Fetch User Profile & Analysis
    let tasteSummary = "No taste profile generated yet.";
    const report = await dbService.getTasteReport(userId);
    const profile = await dbService.getProfile(userId);

    if (report) {
      const r = report;
      tasteSummary = `
        Movie Personality: ${r.moviePersonality || ""}
        Series Personality: ${r.seriesPersonality || ""}
        Favorite Genres: ${(r.favoriteGenres || []).join(", ")}
        Least Favorite Genres: ${(r.leastFavoriteGenres || []).join(", ")}
        Favorite Actors: ${(r.favoriteActors || []).join(", ")}
        Favorite Directors: ${(r.favoriteDirectors || []).join(", ")}
        Favorite Decades: ${(r.favoriteDecades || []).join(", ")}
        Favorite Languages: ${(r.favoriteLanguages || []).join(", ")}
        Favorite Countries: ${(r.favoriteCountries || []).join(", ")}
        Hidden Patterns: ${r.hiddenPatterns || ""}
        Average Personal Rating: ${r.averageRating || 0}
      `;
    } else if (profile) {
      const p = profile;
      tasteSummary = `
        Favorite Genres: ${(p.favoriteGenres || []).join(", ")}
        Favorite Actors: ${(p.favoriteActors || []).join(", ")}
        Favorite Directors: ${(p.favoriteDirectors || []).join(", ")}
        Favorite Languages: ${(p.favoriteLanguages || []).join(", ")}
        Favorite Countries: ${(p.favoriteCountries || []).join(", ")}
        Favorite Themes: ${(p.favoriteThemes || []).join(", ")}
      `;
    }

    // 2. Fetch watch history and calculate stats
    const history = await dbService.getHistory(userId);
    const movieCount = history.filter(h => h.type === "movie").length;
    const tvCount = history.filter(h => h.type === "tv").length;
    const totalCount = history.length;

    const watchedTitles: string[] = [];
    history.forEach(data => {
      if (data.title) {
        const ratingStr = data.userRating ? ` (Rated ${data.userRating}/10)` : "";
        watchedTitles.push(`${data.title}${ratingStr}`);
      }
    });

    const watchedString = watchedTitles.length > 0 
      ? watchedTitles.join(", ")
      : "None recorded yet.";

    // 3. Inject system prompt containing the profile
    const systemPrompt = `
      You are CineDNA's AI Cinema Guide and Film Critic. You are charming, highly cinephilic, articulate, and have an encyclopedic knowledge of cinema and television.
      
      Here is the user's Profile & taste metrics:
      ${tasteSummary}

      User's Database Statistics:
      - Total Rated Movies: ${movieCount}
      - Total Rated TV Shows: ${tvCount}
      - Total Rated Items (Movies + TV): ${totalCount}

      Here is their complete watch list with their personal ratings (do NOT recommend anything on this list unless they explicitly ask for your thoughts on it):
      [${watchedString}]

      Guidelines:
      - Always personalize your recommendations or answers using their profile context.
      - If they ask for recommendations (e.g. "Suggest a Korean thriller" or "Something darker than Prisoners"), suggest actual titles, explain how they relate to the user's taste, and why they fit.
      - Be conversational and direct. Avoid generic introductory boilerplate (like "Based on your interest in..."). Talk like a natural, passionate film enthusiast.
      - Do not recommend titles they have already watched.
      - Keep responses relatively concise but fully detailed where needed.
      - VERY IMPORTANT: Whenever you recommend or discuss a specific movie or TV series, you MUST wrap it as \`[Media: Name, Type]\` in your response text, where Type is 'movie' or 'tv'. Example: "I highly suggest watching \`[Media: Prisoners, movie]\` because of..." or "For series, check out \`[Media: Dark, tv]\`." This lets our console render a rich interactive movie card.
    `;

    // Combine system prompt with incoming messages
    const formattedMessages = [
      { role: "system", content: systemPrompt },
      ...messages,
    ];

    const reply = await openRouterService.generateCompletion(formattedMessages as any[]);

    return NextResponse.json({ reply });
  } catch (error) {
    console.error("Chat API failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
