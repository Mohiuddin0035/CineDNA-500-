"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { dbService } from "@/lib/dbService";
import { dataImporter, ImportPreview } from "@/lib/importer";
import { motion, AnimatePresence } from "framer-motion";
import {
  User as UserIcon,
  Sparkles,
  Bookmark,
  Trash2,
  Download,
  AlertTriangle,
  Upload,
  CheckCircle,
  FileSpreadsheet,
  Settings,
  ChevronRight,
  Flame,
} from "lucide-react";

interface WatchlistItem {
  id: number;
  title: string;
  type: string;
  poster_path: string | null;
  vote_average: number;
}

interface TasteReport {
  moviePersonality?: string;
  seriesPersonality?: string;
  favoriteGenres?: string[];
  leastFavoriteGenres?: string[];
  favoriteActors?: string[];
  favoriteDirectors?: string[];
  favoriteWriters?: string[];
  favoriteCountries?: string[];
  favoriteLanguages?: string[];
  favoriteDecades?: string[];
  hiddenPatterns?: string;
  interestingFacts?: string[];
  funStatistics?: string[];
}

export default function ProfilePage() {
  const { user } = useAuth();
  
  // Tabs: "watchlist", "report", "data"
  const [activeTab, setActiveTab] = useState<"watchlist" | "report" | "data">("watchlist");
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [report, setReport] = useState<TasteReport | null>(null);
  const [loading, setLoading] = useState(true);

  // File Upload states inside Profile
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [progressText, setProgressText] = useState("");

  const fetchProfileData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // 1. Fetch Watchlist
      const wlItems = await dbService.getWatchlist(user.uid);
      setWatchlist(wlItems);

      // 2. Fetch AI Taste Report
      const tasteReport = await dbService.getTasteReport(user.uid);
      if (tasteReport) {
        setReport(tasteReport as TasteReport);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchProfileData();
    }
  }, [user]);

  // Remove from watchlist
  const handleRemoveWatchlist = async (id: number) => {
    if (!user) return;
    try {
      await dbService.deleteWatchlistItem(user.uid, id);
      setWatchlist(prev => prev.filter(i => i.id !== id));
    } catch (err) {
      console.error(err);
    }
  };

  // Export User Data as JSON
  const handleExportData = async () => {
    if (!user) return;
    try {
      // Fetch entire history
      const history = await dbService.getHistory(user.uid);

      const exportObj = {
        user: {
          email: user.email,
          uid: user.uid,
          displayName: user.displayName,
        },
        watchlist,
        history,
        tasteReport: report,
        exportedAt: new Date().toISOString(),
      };

      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportObj, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `cinedna_profile_export.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (err) {
      console.error("Export failed:", err);
      alert("Failed to export profile data.");
    }
  };

  // Wipe All User Data
  const handleWipeData = async () => {
    if (!user) return;
    const confirmWipe = window.confirm(
      "WARNING: This will permanently delete your entire watch history, ratings, watchlist, and AI analysis report. This cannot be undone. Proceed?"
    );
    if (!confirmWipe) return;

    setActionLoading(true);
    setProgressText("Wiping database collection nodes...");

    try {
      await dbService.wipeUser(user.uid);

      alert("Profile successfully reset. You will be redirected to onboarding.");
      window.location.reload(); // Re-trigger onboarding redirect checks
    } catch (err) {
      console.error(err);
      alert("Wipe failed.");
    } finally {
      setActionLoading(false);
    }
  };

  // Re-import files inside profile
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setFile(f);
      setActionLoading(true);
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const buffer = event.target?.result as ArrayBuffer;
          const result = await dataImporter.parseFile(buffer, f.name);
          setPreview(result);
        } catch (error) {
          alert("Error parsing file.");
        } finally {
          setActionLoading(false);
        }
      };
      reader.readAsArrayBuffer(f);
    }
  };

  const handleImportExecute = async (mode: "merge" | "replace") => {
    if (!user || !preview) return;
    setActionLoading(true);
    setProgressText("Bulk inserting items...");

    try {
      if (mode === "replace") {
        const hist = await dbService.getHistory(user.uid);
        const deletePromises = hist.map(item => dbService.deleteHistoryItem(user.uid, item.imdbId));
        await Promise.all(deletePromises);
      }

      const total = preview.items.length;
      const batchSize = 100;
      for (let i = 0; i < total; i += batchSize) {
        const chunk = preview.items.slice(i, i + batchSize);
        await dbService.saveHistoryBatch(user.uid, chunk);
      }

      // Update flags
      await dbService.setProfile(user.uid, {
        hasOnboarded: true,
        needsRecRefresh: true,
      });

      setProgressText("Triggering AI Taste Report generation...");
      await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      });

      alert("Data successfully imported! Reloding profile...");
      setFile(null);
      setPreview(null);
      fetchProfileData();
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading || actionLoading) {
    return (
      <Sidebar>
        <div className="flex-1 flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-t border-emerald-500 rounded-full animate-spin mb-4" />
          <p className="text-xs text-gray-500 font-sans">{progressText || "Retrieving database arrays..."}</p>
        </div>
      </Sidebar>
    );
  }
  if (!user) {
    return (
      <Sidebar>
        <div className="flex-1 flex flex-col items-center justify-center py-20">
          <p className="text-xs text-gray-500 font-sans">Redirecting to login...</p>
        </div>
      </Sidebar>
    );
  }

  return (
    <Sidebar>
      <div className="space-y-10">
        {/* Header Widget */}
        <div className="flex items-center gap-4 border-b border-white/5 pb-6">
          {user.photoURL ? (
            <img src={user.photoURL} alt="Profile" className="w-16 h-16 rounded-full border border-white/10" />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-emerald-500 to-cyan-500 flex items-center justify-center text-black font-extrabold text-xl">
              {user.email?.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-black">{user.displayName || "Cinephile Companion"}</h1>
            <p className="text-xs text-gray-500 font-sans mt-0.5">{user.email}</p>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="flex border-b border-white/5 font-sans">
          <button
            onClick={() => setActiveTab("watchlist")}
            className={`px-6 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              activeTab === "watchlist" ? "border-emerald-500 text-emerald-400" : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2">
              <Bookmark className="w-4 h-4" />
              Watchlist ({watchlist.length})
            </span>
          </button>
          <button
            onClick={() => setActiveTab("report")}
            className={`px-6 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              activeTab === "report" ? "border-emerald-500 text-emerald-400" : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              AI Personality Report
            </span>
          </button>
          <button
            onClick={() => setActiveTab("data")}
            className={`px-6 py-3 text-sm font-semibold border-b-2 transition cursor-pointer ${
              activeTab === "data" ? "border-emerald-500 text-emerald-400" : "border-transparent text-gray-400 hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Data & Settings
            </span>
          </button>
        </div>

        {/* Tab Contents */}
        <div className="pt-4">
          <AnimatePresence mode="wait">
            {/* TAB 1: WATCHLIST */}
            {activeTab === "watchlist" && (
              <motion.div
                key="watchlist"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                {watchlist.length === 0 ? (
                  <div className="text-center py-20 glass-panel rounded-3xl max-w-sm mx-auto">
                    <Bookmark className="w-10 h-10 text-gray-600 mx-auto mb-3" />
                    <p className="text-xs text-gray-400 font-sans">Your watchlist is currently empty.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-6">
                    {watchlist.map(item => (
                      <div
                        key={item.id}
                        className="glass-panel rounded-2xl overflow-hidden group border border-white/5 hover:border-red-500/10 flex flex-col justify-between"
                      >
                        <div className="aspect-[2/3] bg-white/5 relative">
                          {item.poster_path ? (
                            <img
                              src={`https://image.tmdb.org/t/p/w300${item.poster_path}`}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center p-3 text-center text-xs font-sans text-gray-500">
                              {item.title}
                            </div>
                          )}
                          <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition duration-200 flex items-center justify-center">
                            <button
                              onClick={() => handleRemoveWatchlist(item.id)}
                              className="p-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-full border border-red-500/20 transition cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="p-3 bg-[#0d0d11] text-center">
                          <p className="text-[10px] text-gray-500 uppercase tracking-widest font-sans font-bold">{item.type}</p>
                          <h4 className="text-xs font-black truncate mt-0.5">{item.title}</h4>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* TAB 2: AI TASTE REPORT DETAILED VIEW */}
            {activeTab === "report" && (
              <motion.div
                key="report"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-8"
              >
                {report ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    {/* Personality Spotlight */}
                    <div className="md:col-span-2 space-y-6">
                      <div className="glass-panel p-8 rounded-3xl">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 mb-3 font-sans">Movie Personality</h3>
                        <h4 className="text-lg font-black mb-2">{report.moviePersonality?.split(":")[0]}</h4>
                        <p className="text-sm text-gray-300 leading-relaxed font-sans">{report.moviePersonality?.split(":")[1] || report.moviePersonality}</p>
                      </div>

                      {report.seriesPersonality && (
                        <div className="glass-panel p-8 rounded-3xl">
                          <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-400 mb-3 font-sans">Series Personality</h3>
                          <h4 className="text-lg font-black mb-2">{report.seriesPersonality?.split(":")[0]}</h4>
                          <p className="text-sm text-gray-300 leading-relaxed font-sans">{report.seriesPersonality?.split(":")[1] || report.seriesPersonality}</p>
                        </div>
                      )}

                      {report.hiddenPatterns && (
                        <div className="glass-panel p-8 rounded-3xl">
                          <h3 className="text-sm font-bold uppercase tracking-wider text-purple-400 mb-3 font-sans">Hidden Listening/Viewing Habits</h3>
                          <p className="text-sm text-gray-300 leading-relaxed font-sans">{report.hiddenPatterns}</p>
                        </div>
                      )}
                    </div>

                    {/* Creative Details Right Column */}
                    <div className="glass-panel p-8 rounded-3xl space-y-6">
                      <h3 className="text-sm font-bold uppercase tracking-wider text-gray-400 mb-3 font-sans">Taste Specifications</h3>
                      
                      {report.favoriteWriters && report.favoriteWriters.length > 0 && (
                        <div>
                          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-sans font-bold">Top Screenwriters</span>
                          <p className="text-xs text-gray-300 font-sans mt-1.5">{report.favoriteWriters.join(", ")}</p>
                        </div>
                      )}

                      {report.favoriteCountries && report.favoriteCountries.length > 0 && (
                        <div>
                          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-sans font-bold">Filmmaking Epicenters</span>
                          <p className="text-xs text-gray-300 font-sans mt-1.5">{report.favoriteCountries.join(", ")}</p>
                        </div>
                      )}

                      {report.favoriteLanguages && report.favoriteLanguages.length > 0 && (
                        <div>
                          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-sans font-bold">Languages In Focus</span>
                          <p className="text-xs text-gray-300 font-sans mt-1.5">{report.favoriteLanguages.join(", ")}</p>
                        </div>
                      )}

                      {report.interestingFacts && report.interestingFacts.length > 0 && (
                        <div className="pt-4 border-t border-white/5">
                          <span className="text-[10px] text-gray-500 uppercase tracking-widest font-sans font-bold block mb-2">Did You Know?</span>
                          <ul className="list-disc list-inside space-y-1 text-xs text-gray-400 font-sans">
                            {report.interestingFacts.map((fact, idx) => (
                              <li key={idx}>{fact}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500 text-center font-sans">Taste profile not loaded. Regenerate on dashboard.</p>
                )}
              </motion.div>
            )}

            {/* TAB 3: DATA MANAGEMENT & ACCOUNT SETTINGS */}
            {activeTab === "data" && (
              <motion.div
                key="data"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-8"
              >
                {/* Importer dropzone in Profile */}
                <div className="glass-panel p-8 rounded-3xl space-y-6">
                  <h3 className="text-lg font-black">Upload Watch History</h3>
                  <p className="text-xs text-gray-400 font-sans leading-relaxed">
                    Import another ratings or watchlist file. You can choose to merge it into your existing library (which updates details and rating tags) or replace all previous history.
                  </p>

                  {!preview ? (
                    <div className="border border-dashed border-white/10 hover:border-emerald-500/30 bg-[#0d0d11]/40 rounded-2xl p-6 text-center transition cursor-pointer relative">
                      <input type="file" accept=".csv, .xlsx, .xls" onChange={handleFileChange} className="absolute inset-0 opacity-0 cursor-pointer" />
                      <Upload className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                      <span className="text-xs font-semibold block font-sans">Upload CSV / Excel file</span>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex justify-between text-xs font-sans text-gray-400">
                        <span>Movies: {preview.totalMovies}</span>
                        <span>TV: {preview.totalTVSeries}</span>
                        <span>Ratings: {preview.totalRatings}</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleImportExecute("merge")}
                          className="flex-1 py-2 text-xs font-bold bg-white/5 border border-white/10 hover:border-emerald-500 rounded-lg cursor-pointer"
                        >
                          Merge
                        </button>
                        <button
                          onClick={() => handleImportExecute("replace")}
                          className="flex-1 py-2 text-xs font-bold bg-emerald-500 text-black rounded-lg cursor-pointer"
                        >
                          Replace
                        </button>
                        <button
                          onClick={() => {
                            setFile(null);
                            setPreview(null);
                          }}
                          className="px-3 py-2 text-xs font-bold bg-white/5 rounded-lg cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Export & Reset Options */}
                <div className="glass-panel p-8 rounded-3xl flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <h3 className="text-lg font-black">Account Controls</h3>
                    <p className="text-xs text-gray-400 font-sans leading-relaxed">
                      Download a complete structured JSON archive of your watchlist, ratings, and AI reports, or reset your database profile node.
                    </p>
                  </div>

                  <div className="space-y-4 pt-4">
                    <button
                      onClick={handleExportData}
                      className="w-full py-3 rounded-xl border border-white/5 hover:border-emerald-500/20 bg-white/5 hover:bg-white/10 text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                      Export Profile & Reports (JSON)
                    </button>

                    <button
                      onClick={handleWipeData}
                      className="w-full py-3 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-bold border border-red-500/20 flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <AlertTriangle className="w-4 h-4" />
                      Wipe All Cinema History
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Sidebar>
  );
}
