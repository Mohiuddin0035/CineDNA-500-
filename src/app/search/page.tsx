"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { dbService } from "@/lib/dbService";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search as SearchIcon,
  Star,
  Sparkles,
  Info,
  Tv,
  Plus,
  Check,
  X,
  Play,
} from "lucide-react";

interface SearchResult {
  id: number;
  title: string;
  media_type: "movie" | "tv";
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date?: string;
  vote_average: number;
  vote_count: number;
  cast: any[];
  crew: any[];
  trailer: string | null;
  streamingProviders: any[];
  aiScore: number;
  predictedRating: number;
  aiReason: string;
}

export default function SearchPage() {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedItem, setSelectedItem] = useState<SearchResult | null>(null);
  const [watchlist, setWatchlist] = useState<Record<number, boolean>>({});

  // Search execution
  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || !user) return;
    setLoading(true);
    setResults([]);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&userId=${user.uid}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Watchlist toggle
  const toggleWatchlist = async (item: SearchResult) => {
    if (!user) return;
    const isAdded = watchlist[item.id];
    
    try {
      if (isAdded) {
        await dbService.deleteWatchlistItem(user.uid, item.id);
        setWatchlist(prev => ({ ...prev, [item.id]: false }));
      } else {
        await dbService.setWatchlistItem(user.uid, {
          id: item.id,
          title: item.title,
          type: item.media_type,
          poster_path: item.poster_path,
          vote_average: item.vote_average,
          release_date: item.release_date || "",
          addedAt: new Date().toISOString(),
        });
        setWatchlist(prev => ({ ...prev, [item.id]: true }));
      }
    } catch (err) {
      console.error("Watchlist write error:", err);
    }
  };

  // Check if search results are already in user watchlist
  const checkWatchlistStatus = async (items: SearchResult[]) => {
    if (!user) return;
    try {
      const wl = await dbService.getWatchlist(user.uid);
      const wlIds = new Set(wl.map(i => i.id));
      const statusMap: Record<number, boolean> = {};
      items.forEach(item => {
        statusMap[item.id] = wlIds.has(item.id);
      });
      setWatchlist(statusMap);
    } catch (err) {
      console.error("Error checking watchlist:", err);
    }
  };

  useEffect(() => {
    if (results.length > 0) {
      checkWatchlistStatus(results);
    }
  }, [results]);

  return (
    <Sidebar>
      <div className="space-y-8">
        {/* Header Widget */}
        <div className="border-b border-white/5 pb-6">
          <h1 className="text-3xl font-black text-glow">Search & Explore</h1>
          <p className="text-xs text-gray-400 mt-1 font-sans">
            Search any movie or show to evaluate its AI Compatibility Score and forecast predicted ratings.
          </p>
        </div>

        {/* Search Bar Form */}
        <form onSubmit={handleSearch} className="flex gap-4">
          <div className="relative flex-1">
            <SearchIcon className="absolute left-4 top-3.5 w-5 h-5 text-gray-500" />
            <input
              type="text"
              placeholder="Search for movies, TV series, franchises..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-[#0d0d11]/80 border border-white/5 rounded-xl py-3.5 pl-12 pr-4 text-sm focus:outline-none focus:border-emerald-500 transition font-sans"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3.5 rounded-xl btn-glow text-black font-bold text-sm cursor-pointer transition flex items-center gap-2"
          >
            {loading ? "Evaluating..." : "Search"}
          </button>
        </form>

        {/* Search Results list */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-6">
            {[1, 2, 4, 5].map(n => (
              <div key={n} className="aspect-[2/3] bg-white/5 border border-white/5 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="text-center py-20">
            <Info className="w-10 h-10 text-gray-600 mx-auto mb-3" />
            <p className="text-xs text-gray-500 font-sans">No search results display yet. Start typing to search.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {results.map((item, index) => {
              const score = item.aiScore;
              const isHighCompat = score >= 80;
              const accentColor = isHighCompat ? "text-emerald-400 border-emerald-500/20" : "text-amber-400 border-amber-500/20";
              const glowClass = isHighCompat ? "compat-glow-green" : "compat-glow-amber";

              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="glass-panel rounded-2xl overflow-hidden flex flex-col justify-between group border border-white/5 hover:border-emerald-500/10 shadow-lg cursor-pointer"
                  onClick={() => setSelectedItem(item)}
                >
                  <div className="aspect-[2/3] relative bg-white/5">
                    {item.poster_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w300${item.poster_path}`}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-103 transition duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-gray-500">
                        <Info className="w-8 h-8 mb-2" />
                        <span className="text-xs font-bold font-sans">{item.title}</span>
                      </div>
                    )}

                    {/* AI Score Badge overlay */}
                    <div className={`absolute top-3 left-3 bg-black/80 backdrop-blur rounded-lg px-2 py-1 flex items-center gap-1 border border-white/5 ${glowClass}`}>
                      <Sparkles className={`w-3.5 h-3.5 ${isHighCompat ? "text-red-500" : "text-amber-400"}`} />
                      <span className={`text-[10px] font-black ${isHighCompat ? "text-red-500" : "text-amber-400"}`}>
                        {score}% Match
                      </span>
                    </div>

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-300 flex flex-col justify-end p-4">
                      <span className="text-[9px] text-red-500 font-bold uppercase tracking-widest">{item.media_type}</span>
                      <h3 className="text-xs font-black truncate">{item.title}</h3>
                      <p className="text-[10px] text-gray-400 font-sans mt-0.5">{item.release_date?.slice(0, 4)}</p>
                    </div>
                  </div>

                  {/* AI Compatibility Quick reasoning card */}
                  <div className="p-4 bg-[#0e0e12] border-t border-white/5 flex flex-col justify-between flex-1">
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1 font-sans">
                        <span className="text-gray-500">Predicted Rating:</span>
                        <span className="font-bold text-white">{item.predictedRating}★</span>
                      </div>
                      <p className="text-[10px] text-gray-400 line-clamp-2 leading-relaxed italic font-sans">
                        "{item.aiReason}"
                      </p>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleWatchlist(item);
                      }}
                      className="mt-3 w-full py-1.5 rounded-lg border border-white/5 hover:border-red-500/30 hover:bg-white/5 text-[10px] font-semibold flex items-center justify-center gap-1.5 transition font-sans cursor-pointer text-gray-400 hover:text-white"
                    >
                      {watchlist[item.id] ? (
                        <>
                          <Check className="w-3 h-3 text-red-500" />
                          On Watchlist
                        </>
                      ) : (
                        <>
                          <Plus className="w-3 h-3" />
                          Add to Watchlist
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>

      {/* DETAIL MODAL OVERLAY */}
      <AnimatePresence>
        {selectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto"
            onClick={() => setSelectedItem(null)}
          >
            {/* Modal Body */}
            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="bg-[#0b0b0d] border border-white/5 max-w-3xl w-full rounded-3xl overflow-hidden shadow-2xl relative"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Backdrop Header */}
              <div className="relative h-64 bg-white/5">
                {selectedItem.backdrop_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w1280${selectedItem.backdrop_path}`}
                    alt={selectedItem.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#0d0d11]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0d] via-black/30 to-transparent" />
                <button
                  onClick={() => setSelectedItem(null)}
                  className="absolute top-4 right-4 p-2 rounded-full bg-black/70 border border-white/5 text-gray-400 hover:text-white transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Detail Content */}
              <div className="p-8 space-y-6 max-h-[60vh] overflow-y-auto">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-widest">{selectedItem.media_type}</span>
                    <h2 className="text-2xl font-black">{selectedItem.title}</h2>
                    <p className="text-xs text-gray-500 font-sans mt-0.5">Released: {selectedItem.release_date || "N/A"}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Watchlist */}
                    <button
                      onClick={() => toggleWatchlist(selectedItem)}
                      className="p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/5 transition flex items-center justify-center"
                    >
                      {watchlist[selectedItem.id] ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Grid columns */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {/* Left Column - Overview and Cast */}
                  <div className="md:col-span-2 space-y-6">
                    <div>
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 font-sans">Overview</h4>
                      <p className="text-sm text-gray-300 leading-relaxed font-sans">{selectedItem.overview}</p>
                    </div>

                    {selectedItem.cast.length > 0 && (
                      <div>
                        <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2.5 font-sans font-semibold">Top Cast</h4>
                        <div className="flex flex-wrap gap-2">
                          {selectedItem.cast.map(c => (
                            <span key={c.id} className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-gray-300 font-sans">
                              {c.name} <span className="text-gray-500 text-[10px]">as {c.character}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right Column - Ratings & Streaming watch providers */}
                  <div className="space-y-6">
                    <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 space-y-4">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-400" />
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">AI Compatibility</span>
                      </div>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-white">{selectedItem.aiScore}%</span>
                        <span className="text-xs text-gray-400 font-sans">Match Score</span>
                      </div>
                      <p className="text-xs text-gray-300 leading-relaxed font-sans">
                        "{selectedItem.aiReason}"
                      </p>
                    </div>

                    {selectedItem.streamingProviders && selectedItem.streamingProviders.length > 0 && (
                      <div>
                        <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 font-sans">Stream Platforms (US)</h4>
                        <div className="flex flex-wrap gap-3">
                          {selectedItem.streamingProviders.map(p => (
                            <div key={p.provider_id} className="flex items-center gap-2 bg-[#0e0e12] p-1.5 pr-3 rounded-lg border border-white/5">
                              <img
                                src={`https://image.tmdb.org/t/p/original${p.logo_path}`}
                                alt={p.provider_name}
                                className="w-6 h-6 rounded"
                              />
                              <span className="text-[10px] font-semibold text-gray-300 font-sans">{p.provider_name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {selectedItem.trailer && (
                      <div>
                        <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 font-sans">Trailer</h4>
                        <a
                          href={`https://www.youtube.com/watch?v=${selectedItem.trailer}`}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-2 py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold border border-red-500/20 transition cursor-pointer"
                        >
                          <Play className="w-4 h-4 fill-red-400 text-red-400" />
                          Watch on YouTube
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Sidebar>
  );
}
