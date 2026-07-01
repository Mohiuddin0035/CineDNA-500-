"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { dbService } from "@/lib/dbService";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Sparkles,
  MessageSquare,
  Film,
  Bell,
  Settings,
  Plus,
  Check,
  Star,
  Info
} from "lucide-react";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
}

// Subcomponent: Rich Interactive Media Card inside Chat bubbles
const ChatMediaCard = ({ title, type, userId }: { title: string; type: "movie" | "tv"; userId: string }) => {
  const [media, setMedia] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const resolveMedia = async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(title)}&userId=${userId}`);
        if (res.ok) {
          const data = await res.json();
          const match = data.results?.find((r: any) => r.media_type === type || r.type === type) || data.results?.[0];
          if (match) {
            setMedia(match);
            const wl = await dbService.getWatchlist(userId);
            setAdded(wl.some((w: any) => w.id === match.id));
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    resolveMedia();
  }, [title, type, userId]);

  const handleWatchlist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!media) return;
    try {
      if (added) {
        await dbService.deleteWatchlistItem(userId, media.id);
        setAdded(false);
      } else {
        await dbService.setWatchlistItem(userId, {
          id: media.id,
          title: media.title,
          type: media.media_type || type,
          poster_path: media.poster_path,
          vote_average: media.vote_average,
          release_date: media.release_date || ""
        });
        setAdded(true);
      }
    } catch (err) {
      console.error("Watchlist write failed:", err);
    }
  };

  if (loading) {
    return <div className="h-20 w-full max-w-sm bg-white/5 rounded-2xl animate-pulse mt-2" />;
  }
  if (!media) return null;

  return (
    <div className="flex gap-3.5 bg-[#0f0f13] border border-white/5 p-3 rounded-2xl w-full max-w-sm mt-3 hover:border-red-500/20 transition shadow-md">
      <div className="w-12 h-18 bg-white/5 rounded-xl overflow-hidden flex-shrink-0 relative">
        {media.poster_path ? (
          <img src={`https://image.tmdb.org/t/p/w185${media.poster_path}`} className="w-full h-full object-cover" alt="" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-[7px] text-gray-500 font-bold uppercase">No Poster</div>
        )}
      </div>
      <div className="flex-1 flex flex-col justify-between text-left font-sans min-w-0">
        <div>
          <span className="text-[8px] text-red-500 font-bold uppercase tracking-widest leading-none block">{media.media_type || type}</span>
          <h4 className="text-xs font-black text-white truncate mt-0.5 leading-tight">{media.title}</h4>
          <span className="text-[9px] text-gray-500 block mt-1">
            {media.release_date?.slice(0, 4)} &bull; {media.aiScore || 85}% Match
          </span>
        </div>
        <button
          onClick={handleWatchlist}
          className="self-start text-[9px] font-bold text-gray-400 hover:text-white flex items-center gap-1 mt-2 px-2.5 py-1 rounded-lg bg-white/5 border border-white/5 cursor-pointer hover:border-red-500/25 transition"
        >
          {added ? <Check className="w-3.5 h-3.5 text-red-500" /> : <Plus className="w-3.5 h-3.5 text-gray-400" />}
          {added ? "Watchlisted" : "Add Watchlist"}
        </button>
      </div>
    </div>
  );
};

export default function ChatPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const quickChips = [
    "Recommend something darker than Prisoners.",
    "Suggest a Korean crime thriller.",
    "I only have two hours tonight.",
    "Recommend a mind-bending sci-fi.",
    "Show me a hidden gem with no romance.",
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, loading]);

  useEffect(() => {
    setMessages([
      {
        id: "welcome",
        role: "assistant",
        content:
          "Welcome to CineDNA's AI Companion. I have decoded your Cinema DNA profile. Ask me for recommendations, ask me to match titles against your taste, or tell me your mood tonight, and I'll find the perfect title.",
      },
    ]);
  }, []);

  const handleSendMessage = async (textToSend: string) => {
    if (!textToSend.trim() || !user || loading) return;

    const userMessage: Message = {
      id: Math.random().toString(),
      role: "user",
      content: textToSend,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const contextMessages = [...messages, userMessage]
        .slice(-10)
        .map(m => ({ role: m.role, content: m.content }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.uid,
          messages: contextMessages,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        let replyText = data.reply || "";

        // Enhance system message if quota errors or general connection failures are detected
        const isQuotaErr = replyText.includes("encountered an issue connecting to my intelligence base") ||
                           replyText.includes("API key is missing") ||
                           replyText.includes("Failed to generate AI response");
        if (isQuotaErr) {
          replyText = `⚠️ **AI Engine Service Limit Reached**\n\nThe platform's primary AI service keys have exceeded their current quota or credits limit. Direct fallback to your Gemini API key (\`AQ.Ab8RN6Kt1...\`) is now active, but was unable to complete the request. Please verify your billing/credits balance in Google AI Studio or check back later.`;
        }

        const aiMessage: Message = {
          id: Math.random().toString(),
          role: "assistant",
          content: replyText || "I didn't capture that. Could you try asking again?",
        };
        setMessages(prev => [...prev, aiMessage]);
      } else {
        throw new Error("Chat request failed");
      }
    } catch (err) {
      console.warn("Chat request failed:", err);
      setMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          role: "assistant",
          content: "I'm having trouble matching with the database cluster. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const renderMessageContent = (content: string, userId: string) => {
    const mediaRegex = /\[Media:\s*([^,\]]+),\s*(movie|tv)\]/g;
    const cleanText = content.replace(mediaRegex, (_, title) => `"${title}"`);
    const mediaItems: { title: string; type: "movie" | "tv" }[] = [];
    let match;
    mediaRegex.lastIndex = 0;
    while ((match = mediaRegex.exec(content)) !== null) {
      mediaItems.push({
        title: match[1].trim(),
        type: match[2].trim() as "movie" | "tv"
      });
    }

    return (
      <div className="space-y-1">
        <p className="whitespace-pre-line text-left leading-relaxed font-sans">{cleanText}</p>
        {mediaItems.length > 0 && (
          <div className="flex flex-col gap-2 pt-2">
            {mediaItems.map((item, idx) => (
              <ChatMediaCard key={idx} title={item.title} type={item.type} userId={userId} />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <Sidebar>
      <div className="flex flex-col h-[85vh] justify-between relative border border-white/5 rounded-3xl p-6 bg-[#050508]/40 backdrop-blur-lg border-glow-red overflow-hidden">
        {/* Hologram/Console glow accents */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/5 rounded-full blur-[80px] pointer-events-none" />
        
        {/* Header Widget */}
        <div className="flex items-center justify-between border-b border-white/5 pb-4 mb-4 relative z-10 font-sans">
          <div>
            <h1 className="text-2xl font-black font-serif text-white flex items-center gap-2 tracking-tight">
              Stitch Console
            </h1>
            <p className="text-[9px] text-gray-500 mt-1.5 uppercase tracking-widest font-black font-sans">
              MODEL: GPT-4O | PROMPT SEED: DECODED_TID
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded bg-red-950/40 border border-red-900/30 text-[8px] font-black uppercase text-red-500 tracking-wider">
              ONLINE
            </span>
          </div>
        </div>

        {/* Message Thread */}
        <div className="flex-1 overflow-y-auto px-2 py-4 space-y-6 scrollbar-thin scrollbar-thumb-white/5 scrollbar-track-transparent relative z-10">
          {messages.map(m => {
            const isAi = m.role === "assistant";
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`flex gap-4 max-w-2xl ${isAi ? "mr-auto" : "ml-auto flex-row-reverse"}`}
              >
                {/* Avatar */}
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md ${
                    isAi
                      ? "bg-gradient-to-tr from-red-600 to-rose-700 text-white"
                      : "bg-[#141419] border border-white/5 text-red-500"
                  }`}
                >
                  {isAi ? <Sparkles className="w-4 h-4 text-white" /> : <Film className="w-4 h-4" />}
                </div>

                {/* Message Balloon */}
                <div
                  className={`p-4 rounded-2xl leading-relaxed text-xs ${
                    isAi
                      ? "bg-[#0d0d11]/90 border border-white/5 text-gray-300"
                      : "bg-gradient-to-r from-red-950/20 to-red-900/5 border border-red-900/30 text-white"
                  }`}
                >
                  {user && renderMessageContent(m.content, user.uid)}
                </div>
              </motion.div>
            );
          })}

          {loading && (
            <div className="flex gap-4 mr-auto max-w-3xl">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-red-600 to-rose-700 flex items-center justify-center text-white flex-shrink-0 animate-pulse">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <div className="bg-[#0d0d11]/85 border border-white/5 p-4 rounded-2xl flex items-center gap-1.5 shadow-md">
                <div className="w-2 h-2 rounded-full bg-red-600 animate-bounce" style={{ animationDelay: "0ms" }} />
                <div className="w-2 h-2 rounded-full bg-red-600 animate-bounce" style={{ animationDelay: "150ms" }} />
                <div className="w-2 h-2 rounded-full bg-red-600 animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area */}
        <div className="mt-4 pt-4 border-t border-white/5 space-y-4 bg-transparent relative z-10 font-sans">
          {/* Quick chips recommendations */}
          {messages.length <= 2 && !loading && (
            <div className="flex flex-wrap gap-2">
              {quickChips.map(c => (
                <button
                  key={c}
                  onClick={() => handleSendMessage(c)}
                  className="px-3 py-1.5 rounded-full border border-white/5 bg-white/5 hover:border-red-500/30 hover:bg-red-500/5 text-[10px] text-gray-400 hover:text-white transition duration-200 cursor-pointer font-bold font-sans uppercase tracking-wider"
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          <div className="relative flex items-center bg-[#0d0d11]/80 border border-white/5 rounded-2xl px-4 py-2 font-sans backdrop-blur-md">
            <input
              type="text"
              placeholder="Query the cinematic intelligence base..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendMessage(input)}
              className="flex-1 bg-transparent border-none py-2.5 px-3 text-xs text-white focus:outline-none placeholder-gray-600 font-sans"
            />
            <button
              onClick={() => handleSendMessage(input)}
              disabled={loading}
              className="w-9 h-9 rounded-xl bg-red-600 hover:bg-red-700 text-white flex items-center justify-center cursor-pointer transition flex-shrink-0 shadow-lg shadow-red-600/20"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </div>
          <p className="text-center text-[7px] text-gray-600 uppercase tracking-widest font-black font-sans">
            STITCH V4.2 | CineDNA ANALYTICS ENGINE
          </p>
        </div>
      </div>
    </Sidebar>
  );
}
