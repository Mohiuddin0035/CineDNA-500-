"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { dbService } from "@/lib/dbService";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  RefreshCw,
  Star,
  Info,
  Flame,
  LayoutGrid,
  Layers,
  Plus,
  Check,
  X,
  Play
} from "lucide-react";

interface RecommendationItem {
  id: number;
  title: string;
  type: "movie" | "tv";
  reason: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date: string;
  vote_average: number;
  genres: string[];
}

interface CollectionItem {
  id: number;
  title: string;
  type: "movie" | "tv";
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
}

interface CustomCollection {
  name: string;
  description: string;
  items: CollectionItem[];
}

const MatchGauge = ({ score }: { score: number }) => {
  const radius = 18;
  const strokeWidth = 3;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  return (
    <div className="relative w-12 h-12 flex items-center justify-center bg-black/40 backdrop-blur rounded-full border border-white/5 shadow-lg">
      <svg className="w-full h-full transform -rotate-90">
        <circle cx="24" cy="24" r={radius} fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth={strokeWidth} />
        <circle
          cx="24"
          cy="24"
          r={radius}
          fill="none"
          stroke="url(#gaugeRed)"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="animate-gauge"
        />
        <defs>
          <linearGradient id="gaugeRed" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#e50914" />
            <stop offset="100%" stopColor="#f43f5e" />
          </linearGradient>
        </defs>
      </svg>
      <span className="absolute text-[9px] font-black text-white font-sans">{score}%</span>
    </div>
  );
};

export default function RecommendationsPage() {
  const { user } = useAuth();
  const [recs, setRecs] = useState<RecommendationItem[]>([]);
  const [collections, setCollections] = useState<CustomCollection[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(true);
  const [loadingColls, setLoadingColls] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal & Watchlist states
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [details, setDetails] = useState<any | null>(null);
  const [watchlist, setWatchlist] = useState<Record<number, boolean>>({});
  const [selectedMood, setSelectedMood] = useState<string>("All");

  const moods = [
    { name: "All", label: "All Picks" },
    { name: "Adrenaline", label: "Adrenaline Rush" },
    { name: "Mind-Melting", label: "Mind-Melting" },
    { name: "Existential", label: "Existential Dread" },
    { name: "Cozy", label: "Cozy Binge" }
  ];

  const fetchRecommendations = async (refresh = false) => {
    if (!user) return;
    setLoadingRecs(true);
    try {
      const url = `/api/recommendations?userId=${user.uid}${refresh ? "&refresh=true" : ""}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setRecs(data.recommendations || []);
      }
    } catch (err) {
      console.error("Failed to load recommendations:", err);
    } finally {
      setLoadingRecs(false);
    }
  };

  const fetchCollections = async (refresh = false) => {
    if (!user) return;
    setLoadingColls(true);
    try {
      const url = `/api/collections?userId=${user.uid}${refresh ? "&refresh=true" : ""}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setCollections(data.collections || []);
      }
    } catch (err) {
      console.error("Failed to load collections:", err);
    } finally {
      setLoadingColls(false);
    }
  };

  const fetchWatchlistStatus = async () => {
    if (!user) return;
    try {
      const wl = await dbService.getWatchlist(user.uid);
      const wlIds = new Set(wl.map(i => i.id));
      const statusMap: Record<number, boolean> = {};
      recs.forEach(r => {
        statusMap[r.id] = wlIds.has(r.id);
      });
      collections.forEach(c => {
        c.items.forEach(item => {
          statusMap[item.id] = wlIds.has(item.id);
        });
      });
      setWatchlist(statusMap);
    } catch (err) {
      console.error("Error fetching watchlist:", err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchRecommendations();
      fetchCollections();
    }
  }, [user]);

  useEffect(() => {
    if (recs.length > 0 || collections.length > 0) {
      fetchWatchlistStatus();
    }
  }, [recs, collections]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    await Promise.all([
      fetchRecommendations(true),
      fetchCollections(true),
    ]);
    setRefreshing(false);
  };

  const handleOpenDetails = async (item: any) => {
    setSelectedItem(item);
    setLoadingDetails(true);
    setDetails(null);
    try {
      const res = await fetch(`/api/details?id=${item.id}&type=${item.type}`);
      if (res.ok) {
        const data = await res.json();
        setDetails(data);
      }
    } catch (err) {
      console.error("Details fetch error:", err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const toggleWatchlist = async (item: any) => {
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
          type: item.type,
          poster_path: item.poster_path,
          vote_average: item.vote_average,
          release_date: item.release_date || "",
          addedAt: new Date().toISOString(),
        });
        setWatchlist(prev => ({ ...prev, [item.id]: true }));
      }
    } catch (err) {
      console.error("Watchlist toggle failed:", err);
    }
  };

  // Filter recommendations based on selected mood
  const filteredRecs = recs.filter(r => {
    if (selectedMood === "All") return true;
    const g = (r.genres || []).map(genre => genre.toLowerCase());
    if (selectedMood === "Adrenaline") {
      return g.includes("action") || g.includes("thriller") || g.includes("adventure") || g.includes("crime");
    }
    if (selectedMood === "Mind-Melting") {
      return g.includes("science fiction") || g.includes("sci-fi") || g.includes("mystery") || g.includes("fantasy");
    }
    if (selectedMood === "Existential") {
      return g.includes("drama") || g.includes("mystery") || g.includes("documentary") || g.includes("history");
    }
    if (selectedMood === "Cozy") {
      return g.includes("comedy") || g.includes("animation") || g.includes("romance") || g.includes("family");
    }
    return true;
  });

  return (
    <Sidebar>
      <div className="space-y-12">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div>
            <h1 className="text-3xl font-black text-glow">Personalized For You</h1>
            <p className="text-xs text-gray-400 mt-1 font-sans">
              AI curates these recommendations daily based on your viewing history and ratings.
            </p>
          </div>
          <button
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="self-start md:self-auto px-4 py-2.5 rounded-xl btn-glow text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition uppercase tracking-wider"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "Re-Analyzing..." : "Refresh Recommendations"}
          </button>
        </div>

        {/* MOOD CURATION FILTER TAGS */}
        <div className="flex flex-wrap gap-2.5 font-sans border-b border-white/5 pb-6">
          {moods.map(m => (
            <button
              key={m.name}
              onClick={() => setSelectedMood(m.name)}
              className={`px-4.5 py-2 rounded-full text-xs font-bold transition cursor-pointer border ${
                selectedMood === m.name
                  ? "bg-red-600 border-red-600 text-white shadow-lg shadow-red-600/10"
                  : "bg-white/5 border-white/5 text-gray-400 hover:border-white/15 hover:text-white"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {/* TOP RECOMMENDATIONS GRID */}
        <div className="space-y-6">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
            <h2 className="text-xl font-black uppercase tracking-wider text-glow">Top AI Matches</h2>
          </div>

          {loadingRecs ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map(n => (
                <div key={n} className="h-96 rounded-3xl bg-white/5 border border-white/5 animate-pulse" />
              ))}
            </div>
          ) : filteredRecs.length === 0 ? (
            <div className="glass-panel p-10 rounded-3xl text-center max-w-md mx-auto">
              <p className="text-xs text-gray-500 font-sans">No matching recommendations found for this mood filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {filteredRecs.map((item, index) => {
                // Calculate match score
                const matchScore = Math.round(85 + (item.vote_average || 7) * 1.4);
                return (
                  <motion.div
                    key={item.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.05 }}
                    onClick={() => handleOpenDetails(item)}
                    className="glass-panel rounded-3xl overflow-hidden flex flex-col justify-between group border border-white/5 hover:border-red-500/20 transition-all duration-300 shadow-xl hover:shadow-red-950/10 cursor-pointer"
                  >
                    <div className="relative aspect-[16/10] bg-white/5 overflow-hidden">
                      {item.backdrop_path ? (
                        <img
                          src={`https://image.tmdb.org/t/p/w500${item.backdrop_path}`}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-103 transition-all duration-500"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-600 bg-[#0d0d11]">
                          <Info className="w-8 h-8" />
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d11] to-transparent" />
                      
                      {/* Media Type Badge */}
                      <div className="absolute top-4 left-4 bg-black/60 backdrop-blur border border-white/5 text-white font-black text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-lg shadow-lg">
                        {item.type}
                      </div>

                      {/* Match Score circular gauge */}
                      <div className="absolute top-4 right-4">
                        <MatchGauge score={matchScore} />
                      </div>

                      {item.vote_average > 0 && (
                        <div className="absolute bottom-3 right-4 flex items-center gap-1 bg-black/70 backdrop-blur px-2 py-1 rounded-lg border border-white/5">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                          <span className="text-xs font-bold text-white">{(item.vote_average).toFixed(1)}</span>
                        </div>
                      )}
                    </div>

                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="text-left">
                        <h3 className="font-extrabold text-lg line-clamp-1 text-white">{item.title}</h3>
                        <span className="text-[10px] text-gray-500 font-sans">{item.release_date?.slice(0, 4)} &bull; {item.genres?.slice(0, 3).join(", ")}</span>
                        <p className="text-xs text-gray-400 line-clamp-3 mt-3 leading-relaxed font-sans">{item.overview}</p>
                      </div>

                      {/* AI Justification Bubble */}
                      <div className="mt-4 p-4 rounded-2xl bg-red-500/5 border border-red-500/10 flex gap-2 text-left">
                        <Sparkles className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                        <div className="font-sans">
                          <span className="text-[9px] text-red-500 font-bold uppercase tracking-wider block mb-0.5">Why you'll love it</span>
                          <p className="text-[11px] text-gray-300 leading-normal">{item.reason}</p>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        {/* SMART COLLECTIONS */}
        <div className="space-y-8 pt-6 border-t border-white/5">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-red-500" />
            <h2 className="text-xl font-black uppercase tracking-wider text-glow">AI Curated Collections</h2>
          </div>

          {loadingColls ? (
            <div className="space-y-8">
              {[1, 2].map(n => (
                <div key={n} className="space-y-4">
                  <div className="w-48 h-5 bg-white/5 rounded animate-pulse" />
                  <div className="flex gap-4 overflow-hidden">
                    {[1, 2, 3, 4].map(x => (
                      <div key={x} className="w-44 aspect-[2/3] bg-white/5 rounded-2xl flex-shrink-0 animate-pulse" />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : collections.length === 0 ? (
            <p className="text-xs text-gray-500 font-sans">No thematic collections available. Try refreshing recommendations.</p>
          ) : (
            <div className="space-y-10">
              {collections.map((coll) => (
                <div key={coll.name} className="space-y-4">
                  <div className="text-left">
                    <h3 className="text-lg font-black text-cyan-400 font-serif">{coll.name}</h3>
                    <p className="text-xs text-gray-400 font-sans mt-0.5">{coll.description}</p>
                  </div>

                  <div className="carousel-container overflow-y-hidden select-none">
                    {coll.items.map(item => (
                      <motion.div
                        key={item.id}
                        whileHover={{ scale: 1.03 }}
                        onClick={() => handleOpenDetails(item)}
                        className="w-36 sm:w-40 flex-shrink-0 relative group rounded-2xl overflow-hidden border border-white/5 bg-[#0e0e12] shadow-lg hover:border-red-500/50 transition duration-300 cursor-pointer"
                      >
                        <div className="aspect-[2/3] relative w-full bg-white/5">
                          {item.poster_path ? (
                            <img
                              src={`https://image.tmdb.org/t/p/w300${item.poster_path}`}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center text-gray-600 bg-[#0e0e13]">
                              <Info className="w-8 h-8 mb-2 animate-pulse" />
                              <span className="text-[10px] font-bold">{item.title}</span>
                            </div>
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition duration-300 flex flex-col justify-end p-4 text-left">
                            <span className="text-[9px] text-red-500 font-black uppercase tracking-widest">{item.type}</span>
                            <h4 className="text-xs font-black truncate mt-0.5 text-white">{item.title}</h4>
                            <div className="flex items-center gap-1 mt-1">
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                              <span className="text-[10px] font-bold text-white">{(item.vote_average).toFixed(1)}</span>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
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
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left">
                  <div>
                    <span className="text-[10px] text-red-500 font-bold uppercase tracking-widest">{selectedItem.type}</span>
                    <h2 className="text-2xl font-black text-white">{selectedItem.title}</h2>
                    <p className="text-xs text-gray-500 font-sans mt-0.5">Released: {selectedItem.release_date || "N/A"}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggleWatchlist(selectedItem)}
                      className="p-3 bg-white/5 hover:bg-white/10 rounded-xl border border-white/5 transition flex items-center justify-center cursor-pointer"
                    >
                      {watchlist[selectedItem.id] ? (
                        <Check className="w-4 h-4 text-red-500" />
                      ) : (
                        <Plus className="w-4 h-4 text-white" />
                      )}
                    </button>
                  </div>
                </div>

                {loadingDetails ? (
                  <div className="flex items-center justify-center py-10">
                    <div className="w-8 h-8 border-t-2 border-red-600 rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-left">
                    {/* Left Column - Overview and Cast */}
                    <div className="md:col-span-2 space-y-6">
                      <div>
                        <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2 font-sans">Overview</h4>
                        <p className="text-sm text-gray-300 leading-relaxed font-sans">{details?.overview || selectedItem.overview}</p>
                      </div>

                      {details?.cast && details.cast.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2.5 font-sans font-semibold">Top Cast</h4>
                          <div className="flex flex-wrap gap-2">
                            {details.cast.map((c: any) => (
                              <span key={c.id} className="px-3 py-1.5 rounded-lg bg-white/5 text-xs text-gray-300 font-sans">
                                {c.name} <span className="text-gray-500 text-[10px]">as {c.character}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right Column - Streaming watch providers */}
                    <div className="space-y-6">
                      {selectedItem.reason && (
                        <div className="p-5 rounded-2xl bg-red-500/5 border border-red-500/10 space-y-2">
                          <div className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-red-500" />
                            <span className="text-xs font-bold uppercase tracking-wider text-red-500">AI Critic Note</span>
                          </div>
                          <p className="text-xs text-gray-300 leading-relaxed font-sans italic">
                            "{selectedItem.reason}"
                          </p>
                        </div>
                      )}

                      {details?.streamingProviders && details.streamingProviders.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 font-sans">Stream Platforms (US)</h4>
                          <div className="flex flex-wrap gap-3">
                            {details.streamingProviders.map((p: any) => (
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

                      {details?.trailer && (
                        <div>
                          <h4 className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-3 font-sans">Trailer</h4>
                          <a
                            href={`https://www.youtube.com/watch?v=${details.trailer}`}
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
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Sidebar>
  );
}
