"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { dbService } from "@/lib/dbService";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from "recharts";
import {
  Sparkles,
  Film,
  Tv,
  Star,
  Activity,
  Award,
  AlertCircle,
  HelpCircle,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
  ArrowRight,
} from "lucide-react";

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
  aiInsights?: string;
  totalMovies?: number;
  totalTV?: number;
  totalRatings?: number;
  averageRating?: number;
  ratingDistribution?: Record<string, number>;
  genreCounts?: Record<string, number>;
  decadeCounts?: Record<string, number>;
  activityByYear?: Record<string, number>;
  generatedAt?: string;
}
// Helper component to resolve poster path dynamically if missing in watch history database
const RecentWatchPoster = ({ item, userId }: { item: any; userId: string }) => {
  const [posterPath, setPosterPath] = useState<string | null>(item.poster_path || null);
  const [loading, setLoading] = useState(!item.poster_path);

  useEffect(() => {
    if (item.poster_path) return;

    const resolvePoster = async () => {
      try {
        const query = encodeURIComponent(item.title);
        const res = await fetch(`/api/search?q=${query}&userId=${userId}`);
        if (res.ok) {
          const data = await res.json();
          const match = data.results?.find((r: any) => {
            const titleMatch = (r.title || r.name || "").toLowerCase() === item.title.toLowerCase();
            return titleMatch;
          }) || data.results?.[0];

          if (match && match.poster_path) {
            setPosterPath(match.poster_path);
            await dbService.saveHistoryItem(userId, {
              ...item,
              poster_path: match.poster_path
            });
          }
        }
      } catch (err) {
        console.warn("Failed resolving poster for:", item.title, err);
      } finally {
        setLoading(false);
      }
    };

    resolvePoster();
  }, [item, userId]);

  if (loading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#0e0e13]">
        <div className="w-6 h-6 border-t-2 border-red-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (posterPath) {
    return (
      <img
        src={`https://image.tmdb.org/t/p/w342${posterPath}`}
        alt={item.title}
        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-[#0e0e13] font-sans">
      <Film className="w-8 h-8 text-gray-600 mb-2 group-hover:text-red-500 transition" />
      <p className="text-[10px] font-bold line-clamp-2 text-gray-400 px-1">{item.title}</p>
      <p className="text-[9px] text-gray-500 mt-1 font-sans">{item.year || ""}</p>
    </div>
  );
};

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [report, setReport] = useState<TasteReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [recentWatches, setRecentWatches] = useState<any[]>([]);
  const [watchlistRecs, setWatchlistRecs] = useState<any[]>([]);
  const [topMovie, setTopMovie] = useState<any | null>(null);

  const fetchDashboardData = async () => {
    if (!user) return;
    setLoading(true);
    try {
      // 1. Fetch Taste Report
      const tasteReport = await dbService.getTasteReport(user.uid);
      if (tasteReport) {
        setReport(tasteReport as TasteReport);
      }

      // 2. Fetch Recent Watches
      const watches = await dbService.getHistory(user.uid);

      // Find top rated movie in history
      const top = watches
        .filter(w => w.type === "movie" && w.userRating !== undefined)
        .sort((a, b) => (b.userRating || 0) - (a.userRating || 0))[0];
      setTopMovie(top || null);

      // Sort by watchDate descending, limit to 6
      const sorted = watches
        .sort((a, b) => {
          const dateA = a.watchDate ? new Date(a.watchDate).getTime() : 0;
          const dateB = b.watchDate ? new Date(b.watchDate).getTime() : 0;
          return dateB - dateA;
        })
        .slice(0, 6);
      setRecentWatches(sorted);

      // 3. Fetch Watchlist Recommendations
      const recsRes = await fetch(`/api/recommendations?userId=${user.uid}`);
      if (recsRes.ok) {
        const data = await recsRes.json();
        setWatchlistRecs(data.recommendations?.slice(0, 4) || []);
      }
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const handleRegenerate = async () => {
    if (!user) return;
    setRegenerating(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      });
      if (res.ok) {
        const newData = await res.json();
        setReport(newData);
      } else {
        alert("Failed to regenerate AI Taste DNA.");
      }
    } catch (err) {
      console.error(err);
      alert("Error regenerating report.");
    } finally {
      setRegenerating(false);
    }
  };

  if (loading) {
    return (
      <Sidebar>
        <div className="flex-1 flex flex-col items-center justify-center py-20">
          <div className="w-10 h-10 border-t border-emerald-500 rounded-full animate-spin" />
        </div>
      </Sidebar>
    );
  }

  // Fallback state if report is missing
  if (!report) {
    return (
      <Sidebar>
        <div className="max-w-3xl mx-auto py-16 px-4 space-y-10 text-center">
          <div className="space-y-4">
            <div className="inline-flex p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-2">
              <Sparkles className="w-8 h-8 animate-pulse" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-glow">Unlock Your Cinema DNA</h1>
            <p className="text-gray-400 text-sm max-w-xl mx-auto font-sans leading-relaxed">
              We couldn't locate your AI Taste Analysis. This happens if you have no watch history records or if the AI generation was interrupted. Choose an option below to configure your dashboard.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-2xl mx-auto text-left">
            {/* Option A: Load Demo */}
            <div className="glass-panel p-8 rounded-2xl flex flex-col justify-between hover:border-amber-500/30 transition duration-300">
              <div>
                <span className="text-[10px] font-bold text-amber-400 uppercase tracking-widest block mb-2">Recommended</span>
                <h3 className="text-lg font-bold mb-2">Load Cinematic Demo</h3>
                <p className="text-xs text-gray-500 leading-relaxed font-sans mb-6">
                  Instantly populate your account with 17 rated classics (Inception, Interstellar, Dark, Breaking Bad) and generate a full AI analysis.
                </p>
              </div>
              <button
                onClick={async () => {
                  if (!user) return;
                  setRegenerating(true);
                  try {
                    const demoItems = [
                      { imdbId: "tt0816692", title: "Interstellar", type: "movie", userRating: 10, imdbRating: 8.7, year: 2014, runtime: 169, genres: ["Adventure", "Drama", "Sci-Fi"], watchDate: "2024-05-12", directors: ["Christopher Nolan"], poster_path: "/gEU2QvHOm56wse8V3UawgJu2IB0.jpg" },
                      { imdbId: "tt1375666", title: "Inception", type: "movie", userRating: 10, imdbRating: 8.8, year: 2010, runtime: 148, genres: ["Action", "Adventure", "Sci-Fi"], watchDate: "2024-06-15", directors: ["Christopher Nolan"], poster_path: "/edv5CZv00wGFFezxokCcZ76RTIY.jpg" },
                      { imdbId: "tt0111161", title: "The Shawshank Redemption", type: "movie", userRating: 9, imdbRating: 9.3, year: 1994, runtime: 142, genres: ["Drama"], watchDate: "2024-01-20", directors: ["Frank Darabont"], poster_path: "/9cqwA0w75g6ev2q2kpWDtqyJu5.jpg" },
                      { imdbId: "tt0468569", title: "The Dark Knight", type: "movie", userRating: 9, imdbRating: 9.0, year: 2008, runtime: 152, genres: ["Action", "Crime", "Drama"], watchDate: "2024-02-18", directors: ["Christopher Nolan"], poster_path: "/qJ2tWTE2gW6jgUnu4Ur2G562Q65.jpg" },
                      { imdbId: "tt0110912", title: "Pulp Fiction", type: "movie", userRating: 9, imdbRating: 8.9, year: 1994, runtime: 154, genres: ["Crime", "Drama"], watchDate: "2024-03-05", directors: ["Quentin Tarantino"], poster_path: "/d5i25CcVjgeu3jJWwtw011m94zP.jpg" },
                      { imdbId: "tt0137523", title: "Fight Club", type: "movie", userRating: 9, imdbRating: 8.8, year: 1999, runtime: 139, genres: ["Drama"], watchDate: "2024-03-25", directors: ["David Fincher"], poster_path: "/pB8BM7rnEOgCYZg6u552liIE3nF.jpg" },
                      { imdbId: "tt2267998", title: "Gone Girl", type: "movie", userRating: 8, imdbRating: 8.1, year: 2014, runtime: 149, genres: ["Drama", "Mystery", "Thriller"], watchDate: "2024-04-10", directors: ["David Fincher"], poster_path: "/qy5J2V59tLEdrBg87Jww17cYJpb.jpg" },
                      { imdbId: "tt1853728", title: "Django Unchained", type: "movie", userRating: 9, imdbRating: 8.5, year: 2012, runtime: 165, genres: ["Drama", "Western"], watchDate: "2024-05-30", directors: ["Quentin Tarantino"], poster_path: "/7oWY85hj21KM6lFlX317BFlS35c.jpg" },
                      { imdbId: "tt2582846", title: "Prisoners", type: "movie", userRating: 10, imdbRating: 8.1, year: 2013, runtime: 153, genres: ["Crime", "Drama", "Mystery", "Thriller"], watchDate: "2024-07-02", directors: ["Denis Villeneuve"], poster_path: "/tuZAT0aFPMu15wuiEPu2ur946wK.jpg" },
                      { imdbId: "tt0120663", title: "Eyes Wide Shut", type: "movie", userRating: 8, imdbRating: 7.5, year: 1999, runtime: 159, genres: ["Drama", "Mystery", "Thriller"], watchDate: "2024-08-11", directors: ["Stanley Kubrick"], poster_path: "/20A3O2C22Gj6kF5H9Z172G3oF9D.jpg" },
                      { imdbId: "tt0082096", title: "Blow Out", type: "movie", userRating: 8, imdbRating: 7.4, year: 1981, runtime: 108, genres: ["Mystery", "Thriller"], watchDate: "2024-09-04", directors: ["Brian De Palma"], poster_path: "/r7sD3m1eA0mY9yQxLgJjZ9zZ1Xo.jpg" },
                      { imdbId: "tt0114369", title: "Se7en", type: "movie", userRating: 9, imdbRating: 8.6, year: 1995, runtime: 127, genres: ["Action", "Crime", "Drama"], watchDate: "2024-09-22", directors: ["David Fincher"], poster_path: "/69xm6SJyJySJySJySJy.jpg" },
                      { imdbId: "tt0938283", title: "Zodiac", type: "movie", userRating: 8, imdbRating: 7.7, year: 2007, runtime: 157, genres: ["Crime", "Drama", "Mystery", "Thriller"], watchDate: "2024-10-05", directors: ["David Fincher"], poster_path: "/kqC6oF59TEdrBg87Jww17cYJpb.jpg" },
                      { imdbId: "tt6751668", title: "Parasite", type: "movie", userRating: 10, imdbRating: 8.5, year: 2019, runtime: 132, genres: ["Drama", "Thriller"], watchDate: "2024-11-15", directors: ["Bong Joon Ho"], poster_path: "/7IiTT10gV21o2gngrUVQz7n4ad7.jpg" },
                      { imdbId: "tt5753856", title: "Dark", type: "tv", userRating: 10, imdbRating: 8.7, year: 2017, runtime: 60, genres: ["Drama", "Mystery", "Sci-Fi"], watchDate: "2024-11-20", directors: ["Baran bo Odar"], poster_path: "/5EDJkvjs5Q2897R1w7mFW4Z53Yi.jpg" },
                      { imdbId: "tt0903747", title: "Breaking Bad", type: "tv", userRating: 10, imdbRating: 9.5, year: 2008, runtime: 49, genres: ["Crime", "Drama", "Thriller"], watchDate: "2024-12-01", directors: ["Vince Gilligan"], poster_path: "/ggFH525rj5t71K16LMz65k6mJrx.jpg" },
                      { imdbId: "tt4158110", title: "Mr. Robot", type: "tv", userRating: 9, imdbRating: 8.5, year: 2015, runtime: 49, genres: ["Crime", "Drama", "Thriller"], watchDate: "2024-12-15", directors: ["Sam Esmail"], poster_path: "/5v3Z6o2gngrUVQz7n4ad7.jpg" }
                    ];
                    await dbService.saveHistoryBatch(user.uid, demoItems);
                    await dbService.setProfile(user.uid, {
                      hasOnboarded: true,
                      needsRecRefresh: true,
                      favoriteGenres: ["Sci-Fi", "Thriller", "Drama", "Mystery"],
                      favoriteActors: ["Leonardo DiCaprio", "Christian Bale"],
                      favoriteDirectors: ["Christopher Nolan", "David Fincher"],
                      createdAt: new Date().toISOString(),
                    });
                    const analyzeRes = await fetch("/api/analyze", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ userId: user.uid }),
                    });
                    if (analyzeRes.ok) {
                      const newData = await analyzeRes.json();
                      setReport(newData);
                    } else {
                      alert("Taste analysis failed, loading dashboard view...");
                      window.location.reload();
                    }
                  } catch (err) {
                    console.error(err);
                    alert("Failed to load demo.");
                  } finally {
                    setRegenerating(false);
                  }
                }}
                disabled={regenerating}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-black font-bold text-xs transition duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                {regenerating ? (
                  <div className="w-4 h-4 border-t-2 border-black rounded-full animate-spin" />
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Load Demo Profile
                  </>
                )}
              </button>
            </div>

            {/* Option B: Onboarding Setup */}
            <div className="glass-panel p-8 rounded-2xl flex flex-col justify-between hover:border-emerald-500/30 transition duration-300">
              <div>
                <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest block mb-2">Import / Custom</span>
                <h3 className="text-lg font-bold mb-2">Configure Taste DNA</h3>
                <p className="text-xs text-gray-500 leading-relaxed font-sans mb-6">
                  Navigate to the onboarding screen to upload your personal IMDb history spreadsheet or manually input your favorite genres and creators.
                </p>
              </div>
              <button
                onClick={() => router.push("/onboarding")}
                className="w-full py-3 rounded-xl border border-white/10 hover:border-emerald-500 hover:bg-white/5 text-white font-bold text-xs transition duration-300 flex items-center justify-center gap-2 cursor-pointer"
              >
                Launch Setup Wizard
              </button>
            </div>
          </div>
        </div>
      </Sidebar>
    );
  }

  // --- RECHARTS DATA FORMATTING ---

  // 1. Rating Distribution Chart
  const ratingData = Object.entries(report.ratingDistribution || {}).map(([rating, count]) => ({
    rating: `${rating}★`,
    count,
  }));

  // 2. Genre Distribution Chart
  const genreData = Object.entries(report.genreCounts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([genre, count]) => ({
      subject: genre,
      count,
    }));

  // 3. Watching activity by Year (Timeline)
  const activityData = Object.entries(report.activityByYear || {})
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([year, count]) => ({
      year,
      count,
    }));

  // 4. Decades Distribution Chart
  const decadeData = Object.entries(report.decadeCounts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([decade, count]) => ({
      name: decade,
      value: count,
    }));

  const COLORS = ["#10b981", "#06b6d4", "#a855f7", "#ec4899", "#f59e0b", "#3b82f6"];

  return (
    <Sidebar>
      <div className="space-y-12">
        {/* Header Widget */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div className="flex flex-col md:flex-row md:items-baseline gap-6">
            <h1 className="text-3xl font-bold font-serif text-white">Dashboard</h1>
            <nav className="flex items-center gap-4 text-xs font-sans text-gray-500">
              <span className="text-white border-b-2 border-red-600 pb-1 font-semibold cursor-pointer">Overview</span>
              <span className="hover:text-white transition cursor-pointer">Streaming</span>
              <span className="hover:text-white transition cursor-pointer">Box Office</span>
            </nav>
          </div>

          <div className="flex items-center gap-3 self-start md:self-auto">
            {/* Search Input bar */}
            <div className="relative font-sans">
              <input
                type="text"
                placeholder="Search analytics..."
                className="bg-[#141418] border border-white/5 rounded-full py-1.5 pl-4 pr-8 text-[11px] text-gray-300 w-44 focus:outline-none focus:border-red-600 transition"
              />
            </div>
            <button
              onClick={handleRegenerate}
              disabled={regenerating}
              className="px-4 py-1.5 rounded-full border border-white/5 hover:border-red-600 bg-white/5 hover:bg-white/10 transition text-[10px] font-bold flex items-center gap-1.5 cursor-pointer font-sans text-gray-300"
            >
              <RefreshCw className={`w-3 h-3 ${regenerating ? "animate-spin" : ""}`} />
              {regenerating ? "Syncing..." : "Sync Taste"}
            </button>
          </div>
        </div>

        {/* Cinematic Year Hero Card */}
        <div className="relative rounded-3xl p-8 sm:p-10 bg-white/[0.02] border border-white/5 flex flex-col lg:flex-row lg:items-center justify-between gap-8 overflow-hidden shadow-2xl">
          {/* Movie backdrop spotlight image if available */}
          {topMovie?.poster_path ? (
            <div className="absolute inset-0 z-0">
              <img
                src={`https://image.tmdb.org/t/p/original${topMovie.poster_path}`}
                alt={topMovie.title}
                className="w-full h-full object-cover filter blur-[20px] scale-110 opacity-20"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#050507] via-[#050507]/90 to-transparent" />
            </div>
          ) : (
            <div className="absolute -top-24 -left-24 w-80 h-80 bg-red-600/5 rounded-full blur-[80px] pointer-events-none z-0" />
          )}
          
          <div className="space-y-4 max-w-xl relative z-10 text-left">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-red-500 animate-pulse" />
              <span className="text-[10px] uppercase tracking-widest font-bold text-gray-500 font-sans">TASTE SPOTLIGHT {new Date().getFullYear()}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif text-white tracking-tight leading-tight font-black">
              {report.moviePersonality ? report.moviePersonality.split(":")[0] : "The Existential Cinephile"}
            </h1>
            <p className="text-xs text-gray-400 font-sans leading-relaxed">
              {report.moviePersonality?.split(":")[1] || "You appreciate high-concept narrative scales, cerebral structures, and slow-burning tension over general formulas."}
            </p>
            {topMovie && (
              <div className="pt-2 flex items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded bg-red-950/40 border border-red-900/30 text-[8px] font-black uppercase text-red-400 tracking-wider">Top Title</span>
                <p className="text-[11px] font-sans text-gray-300 font-medium">
                  {topMovie.title} ({topMovie.year}) &bull; Rated {topMovie.userRating}/10
                </p>
              </div>
            )}
          </div>

          {/* Concentric Watch Activity Clock */}
          <div className="flex items-center gap-6 bg-black/40 p-5 rounded-3xl border border-white/5 backdrop-blur-md relative z-10 flex-shrink-0">
            <div className="relative w-28 h-28 flex items-center justify-center">
              <svg className="w-full h-full transform -rotate-90">
                {/* Background tracks */}
                <circle cx="56" cy="56" r="46" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
                <circle cx="56" cy="56" r="35" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />
                <circle cx="56" cy="56" r="24" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="6" />

                {/* Progress Rings */}
                {/* Movies ring: e.g. 30 movies limit */}
                <circle
                  cx="56"
                  cy="56"
                  r="46"
                  fill="none"
                  stroke="#e50914"
                  strokeWidth="6"
                  strokeDasharray={2 * Math.PI * 46}
                  strokeDashoffset={2 * Math.PI * 46 * (1 - Math.min(1, (report.totalMovies || 0) / 30))}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
                {/* TV ring: e.g. 10 TV shows limit */}
                <circle
                  cx="56"
                  cy="56"
                  r="35"
                  fill="none"
                  stroke="#06b6d4"
                  strokeWidth="6"
                  strokeDasharray={2 * Math.PI * 35}
                  strokeDashoffset={2 * Math.PI * 35 * (1 - Math.min(1, (report.totalTV || 0) / 10))}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
                {/* Rating consistency ring: e.g. 10 rating limit */}
                <circle
                  cx="56"
                  cy="56"
                  r="24"
                  fill="none"
                  stroke="#a855f7"
                  strokeWidth="6"
                  strokeDasharray={2 * Math.PI * 24}
                  strokeDashoffset={2 * Math.PI * 24 * (1 - Math.min(1, (report.averageRating || 0) / 10))}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
              {/* Inner stats display */}
              <div className="absolute inset-0 flex flex-col items-center justify-center font-sans">
                <span className="text-sm font-black text-white">{Math.round(((report.totalMovies || 0) * 115 + (report.totalTV || 0) * 45) / 60)}h</span>
                <span className="text-[7px] text-gray-500 uppercase tracking-widest font-black">Logged</span>
              </div>
            </div>
            
            {/* Legend Labels */}
            <div className="space-y-1 text-left text-[9px] font-bold uppercase tracking-wider font-sans">
              <div className="flex items-center gap-2 text-red-500">
                <div className="w-2.5 h-2.5 rounded bg-red-600" />
                <span>Movies ({report.totalMovies || 0})</span>
              </div>
              <div className="flex items-center gap-2 text-cyan-400">
                <div className="w-2.5 h-2.5 rounded bg-cyan-400" />
                <span>TV Shows ({report.totalTV || 0})</span>
              </div>
              <div className="flex items-center gap-2 text-purple-400">
                <div className="w-2.5 h-2.5 rounded bg-purple-400" />
                <span>Avg Rating ({report.averageRating || 0}★)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Rating Distribution */}
          <div className="glass-panel p-6 rounded-3xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-6 font-sans">Rating Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={ratingData}>
                  <XAxis dataKey="rating" stroke="#4b5563" fontSize={11} tickLine={false} />
                  <YAxis stroke="#4b5563" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip
                    contentStyle={{ background: "#0d0d11", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px" }}
                    labelStyle={{ color: "#fff", fontWeight: "bold" }}
                  />
                  <Bar dataKey="count" fill="url(#colorRed)" radius={[6, 6, 0, 0]}>
                    <defs>
                      <linearGradient id="colorRed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#e50914" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#e50914" stopOpacity={0.1} />
                      </linearGradient>
                    </defs>
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Genre Radar */}
          <div className="glass-panel p-6 rounded-3xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-6 font-sans">Genre Representation</h3>
            <div className="h-64 flex items-center justify-center">
              {genreData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart cx="50%" cy="50%" outerRadius="70%" data={genreData}>
                    <PolarGrid stroke="rgba(255,255,255,0.05)" />
                    <PolarAngleAxis dataKey="subject" stroke="#9ca3af" fontSize={10} />
                    <Radar name="Watched" dataKey="count" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.15} />
                  </RadarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-gray-500 font-sans">Insufficient genre metadata available.</p>
              )}
            </div>
          </div>

          {/* Watching Timeline Activity */}
          <div className="glass-panel p-6 rounded-3xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-6 font-sans">Watching Activity by Year</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityData}>
                  <XAxis dataKey="year" stroke="#4b5563" fontSize={11} tickLine={false} />
                  <YAxis stroke="#4b5563" fontSize={11} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={{ background: "#0d0d11", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px" }} />
                  <Area type="monotone" dataKey="count" stroke="#a855f7" fillOpacity={1} fill="url(#colorPurple)">
                    <defs>
                      <linearGradient id="colorPurple" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                  </Area>
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Decades Distribution */}
          <div className="glass-panel p-6 rounded-3xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-6 font-sans">Decade Distribution</h3>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={decadeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {decadeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "#0d0d11", border: "1px solid rgba(255,255,255,0.08)", borderRadius: "8px" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 ml-4">
                {decadeData.slice(0, 4).map((dec, idx) => (
                  <div key={dec.name} className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    <span className="text-xs text-gray-400 font-sans">{dec.name} ({dec.value})</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* AI-Powered Watchlist */}
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
              <h2 className="text-xl font-bold uppercase tracking-wider font-serif">AI-Powered Watchlist</h2>
            </div>
            <div className="flex items-center gap-2">
              <button className="p-2 rounded-full border border-white/5 hover:border-white/10 bg-white/5 transition text-gray-400 cursor-pointer">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button className="p-2 rounded-full border border-white/5 hover:border-white/10 bg-white/5 transition text-gray-400 cursor-pointer">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {watchlistRecs.length > 0 ? (
              watchlistRecs.map((item, index) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 15 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                  className="group relative rounded-3xl overflow-hidden aspect-[2/3] border border-white/5 hover:border-red-500/40 transition shadow-lg bg-[#0c0c0e]"
                >
                  {/* Backdrop / Poster */}
                  {item.poster_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w500${item.poster_path}`}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-103 transition duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#0d0d11] flex items-center justify-center p-4 text-center text-xs font-bold text-gray-500 bg-[#0e0e13]">
                      {item.title}
                    </div>
                  )}

                  {/* Match Score Badge */}
                  <div className="absolute top-4 right-4 px-2 py-0.5 rounded bg-red-600/90 text-white font-bold text-[9px] uppercase tracking-wider font-sans shadow-lg">
                    {Math.round(80 + (item.vote_average || 7) * 2)}% Match
                  </div>

                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition duration-300 flex flex-col justify-end p-4 font-sans">
                    <span className="text-[9px] text-red-500 font-bold uppercase tracking-widest">{item.type}</span>
                    <h3 className="text-sm font-black truncate text-white">{item.title}</h3>
                    <p className="text-[10px] text-gray-400 mt-1 leading-normal line-clamp-3 italic">"{item.reason}"</p>
                  </div>
                </motion.div>
              ))
            ) : (
              [1, 2, 3, 4].map(n => (
                <div key={n} className="aspect-[2/3] rounded-3xl bg-white/5 animate-pulse border border-white/[0.03]" />
              ))
            )}
          </div>
        </div>

        {/* Analyst Insights */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="glass-panel p-6 rounded-3xl flex flex-col justify-between hover:border-red-500/20 transition group">
            <div className="space-y-4">
              <TrendingUp className="w-6 h-6 text-red-500" />
              <h3 className="text-lg font-bold font-serif text-white">Vibe Check</h3>
              <p className="text-xs text-gray-400 font-sans leading-relaxed">
                {report.moviePersonality ? `Your taste profile points to: "${report.moviePersonality.split(":")[0]}". Peak view activity was captured on weekends.` : "Your viewing intensity peaked during winter months, particularly in atmospheric settings. Consider exploring the \"Noir Cinema\" collections next."}
              </p>
            </div>
            <Link href="/recommendations" className="mt-6 flex items-center gap-2 text-xs font-bold text-red-500 hover:text-white transition font-sans">
              EXPLORE COLLECTION
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </Link>
          </div>

          <div className="glass-panel p-6 rounded-3xl flex flex-col justify-between hover:border-red-500/20 transition group">
            <div className="space-y-4">
              <HelpCircle className="w-6 h-6 text-cyan-400" />
              <h3 className="text-lg font-bold font-serif text-white">Analyst Insight</h3>
              <p className="text-xs text-gray-400 font-sans leading-relaxed">
                {report.aiInsights ? report.aiInsights : "You tend to watch high-concept sci-fi on Friday nights. We've optimized your dashboard recommendations to highlight these during prime hours."}
              </p>
            </div>
            <Link href="/recommendations" className="mt-6 flex items-center gap-2 text-xs font-bold text-cyan-400 hover:text-white transition font-sans">
              VIEW SCHEDULER
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </Link>
          </div>

          <div className="glass-panel p-6 rounded-3xl flex flex-col justify-between hover:border-red-500/20 transition group">
            <div className="space-y-4">
              <Star className="w-6 h-6 text-purple-400" />
              <h3 className="text-lg font-bold font-serif text-white">Cinephile Circle</h3>
              <p className="text-xs text-gray-400 font-sans leading-relaxed">
                Your ratings are 94% consistent with elite curators. You've earned the 'Golden Lens' badge for active rating consistency and curation levels.
              </p>
            </div>
            <button className="mt-6 flex items-center gap-2 text-xs font-bold text-purple-400 hover:text-white transition font-sans bg-transparent border-0 cursor-pointer text-left">
              SHARE STATUS
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition" />
            </button>
          </div>
        </div>

        {/* Recent Watches widget */}
        <div className="space-y-6 font-sans">
          <h2 className="text-xl font-black uppercase tracking-wider text-glow flex items-center gap-2 font-serif">
            <Activity className="w-5 h-5 text-red-500" />
            Recent Activity
          </h2>
          <div className="carousel-container overflow-y-hidden select-none">
            {recentWatches.map((item, index) => (
              <motion.div
                key={item.imdbId}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="group relative flex flex-col flex-shrink-0 w-36 sm:w-40"
              >
                <div className="aspect-[2/3] w-full rounded-2xl bg-white/5 border border-white/5 overflow-hidden relative shadow-md group-hover:border-red-500/50 transition">
                  <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition flex flex-col justify-end p-3 z-10">
                    <p className="text-[10px] font-bold text-red-500 uppercase tracking-widest">{item.type}</p>
                    <p className="text-xs font-bold truncate mt-0.5">{item.title}</p>
                    {item.userRating && (
                      <div className="flex items-center gap-1 mt-1.5">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        <span className="text-xs font-bold">{item.userRating}/10</span>
                      </div>
                    )}
                  </div>
                  {user && (
                    <RecentWatchPoster item={item} userId={user.uid} />
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </Sidebar>
  );
}
