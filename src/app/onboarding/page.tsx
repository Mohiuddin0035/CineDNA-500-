"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import { dbService } from "@/lib/dbService";
import { Sidebar } from "@/components/Sidebar";
import { dataImporter, ImportPreview, NormalizedMediaItem } from "@/lib/importer";
import { motion, AnimatePresence } from "framer-motion";
import {
  Upload,
  User as UserIcon,
  CheckCircle,
  FileSpreadsheet,
  AlertTriangle,
  Play,
  Film,
  Plus,
  X,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Database,
  ArrowUp,
  XCircle,
  Star,
} from "lucide-react";

export default function OnboardingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Onboarding method: null, "import" (Option 1), "manual" (Option 2)
  const [method, setMethod] = useState<"import" | "manual" | null>("import");

  // General Loading States
  const [actionLoading, setActionLoading] = useState(false);
  const [progressText, setProgressText] = useState("");
  const [progressVal, setProgressVal] = useState(0);

  // --- Option 1 States (IMDb Importer) ---
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);

  // --- Option 2 States (Manual Profile) ---
  const [step, setStep] = useState(1);
  const [favGenres, setFavGenres] = useState<string[]>([]);
  const [favMovies, setFavMovies] = useState<string[]>([]);
  const [movieInput, setMovieInput] = useState("");
  const [favActors, setFavActors] = useState<string[]>([]);
  const [actorInput, setActorInput] = useState("");
  const [favDirectors, setFavDirectors] = useState<string[]>([]);
  const [directorInput, setDirectorInput] = useState("");
  const [favLanguages, setFavLanguages] = useState<string[]>([]);
  const [favCountries, setFavCountries] = useState<string[]>([]);
  const [favThemes, setFavThemes] = useState<string[]>([]);
  const [favPlatforms, setFavPlatforms] = useState<string[]>([]);
  const [seedRatings, setSeedRatings] = useState<Record<string, number>>({});

  const SEED_MOVIES_FOR_RATING = [
    { id: "tt0816692", title: "Interstellar", year: 2014, genres: ["Adventure", "Drama", "Sci-Fi"], directors: ["Christopher Nolan"], path: "/gEU2QvHOm56wse8V3UawgJu2IB0.jpg", imdbRating: 8.7, runtime: 169 },
    { id: "tt1375666", title: "Inception", year: 2010, genres: ["Action", "Adventure", "Sci-Fi"], directors: ["Christopher Nolan"], path: "/edv5CZv00wGFFezxokCcZ76RTIY.jpg", imdbRating: 8.8, runtime: 148 },
    { id: "tt0468569", title: "The Dark Knight", year: 2008, genres: ["Action", "Crime", "Drama"], directors: ["Christopher Nolan"], path: "/qJ2tWTE2gW6jgUnu4Ur2G562Q65.jpg", imdbRating: 9.0, runtime: 152 },
    { id: "tt0110912", title: "Pulp Fiction", year: 1994, genres: ["Crime", "Drama"], directors: ["Quentin Tarantino"], path: "/d5i25CcVjgeu3jJWwtw011m94zP.jpg", imdbRating: 8.9, runtime: 154 },
    { id: "tt6751668", title: "Parasite", year: 2019, genres: ["Drama", "Thriller"], directors: ["Bong Joon Ho"], path: "/7IiTT10gV21o2gngrUVQz7n4ad7.jpg", imdbRating: 8.5, runtime: 132 },
    { id: "tt0245429", title: "Spirited Away", year: 2001, genres: ["Animation", "Adventure", "Fantasy"], directors: ["Hayao Miyazaki"], path: "/39wmItIWsg2RclryVUPz75yPr75.jpg", imdbRating: 8.6, runtime: 125 },
    { id: "tt2582846", title: "Prisoners", year: 2013, genres: ["Crime", "Drama", "Mystery", "Thriller"], directors: ["Denis Villeneuve"], path: "/tuZAT0aFPMu15wuiEPu2ur946wK.jpg", imdbRating: 8.1, runtime: 153 },
    { id: "tt0137523", title: "Fight Club", year: 1999, genres: ["Drama"], directors: ["David Fincher"], path: "/pB8BM7rnEOgCYZg6u552liIE3nF.jpg", imdbRating: 8.8, runtime: 139 }
  ];

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  const genresList = ["Action", "Comedy", "Drama", "Thriller", "Sci-Fi", "Romance", "Horror", "Mystery", "Adventure", "Fantasy", "Animation", "Documentary"];
  const languagesList = ["English", "Korean", "Spanish", "Japanese", "French", "German", "Italian", "Swedish"];
  const countriesList = ["United States", "United Kingdom", "South Korea", "Japan", "France", "Germany", "Spain", "Italy"];
  const themesList = ["Mind-bending", "Cyberpunk", "Slow-burn", "Revenge", "Survival", "Neo-noir", "Existential", "Satirical"];
  const platformsList = ["Netflix", "Prime Video", "Disney+", "Apple TV+", "HBO Max", "Hulu", "Mubi", "Criterion Channel"];

  // Handle file drop/upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      setPreview(null);
      parseSelectedFile(uploadedFile);
    }
  };

  const parseSelectedFile = (fileToParse: File) => {
    setActionLoading(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const buffer = e.target?.result as ArrayBuffer;
        const result = await dataImporter.parseFile(buffer, fileToParse.name);
        setPreview(result);
      } catch (err) {
        console.error("File parsing error:", err);
        alert("Failed to parse the watch history file. Ensure it is a valid IMDb ratings/watchlist CSV or Excel file.");
      } finally {
        setActionLoading(false);
      }
    };
    reader.readAsArrayBuffer(fileToParse);
  };

  // Perform Firestore Bulk Upload
  const handleImportExecute = async (mode: "merge" | "replace") => {
    if (!user || !preview) return;
    setActionLoading(true);
    setProgressVal(5);
    setProgressText("Preparing database insertion...");

    try {
      if (mode === "replace") {
        // Clear previous history
        setProgressText("Replacing previous records...");
        const hist = await dbService.getHistory(user.uid);
        const deletePromises = hist.map(item => dbService.deleteHistoryItem(user.uid, item.imdbId));
        await Promise.all(deletePromises);
      }

      const items = preview.items;
      const total = items.length;
      const batchSize = 100;
      let written = 0;

      // Write in batches of 100
      for (let i = 0; i < total; i += batchSize) {
        const chunk = items.slice(i, i + batchSize);
        await dbService.saveHistoryBatch(user.uid, chunk);

        written += chunk.length;
        const percent = Math.min(80, Math.round((written / total) * 75) + 5);
        setProgressVal(percent);
        setProgressText(`Uploaded ${written} / ${total} titles...`);
      }

      // Mark user as onboarded and trigger recommendations cache refresh
      setProgressVal(85);
      setProgressText("Configuring profile...");
      await dbService.setProfile(user.uid, {
        hasOnboarded: true,
        needsRecRefresh: true,
        onboardingMethod: "file",
        lastImportDate: new Date().toISOString(),
      });

      // Trigger AI taste report generation
      setProgressVal(90);
      setProgressText("AI is parsing your Taste DNA... (may take 10-15s)");
      const analyzeRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      });

      if (!analyzeRes.ok) {
        console.warn("AI report failed during onboarding, will retry inside dashboard.");
      }

      setProgressVal(100);
      setProgressText("Analysis complete!");
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      alert("Failed during database operations.");
    } finally {
      setActionLoading(false);
    }
  };

  // Submit Manual Profile
  const handleManualSubmit = async () => {
    if (!user) return;
    setActionLoading(true);
    setProgressVal(10);
    setProgressText("Initializing manual profile...");

    try {
      // 1. Save visual ratings into user history
      const itemsToSave = SEED_MOVIES_FOR_RATING.filter(m => seedRatings[m.id] !== undefined).map(m => ({
        imdbId: m.id,
        title: m.title,
        type: "movie" as const,
        userRating: seedRatings[m.id],
        imdbRating: m.imdbRating,
        year: m.year,
        runtime: m.runtime,
        genres: m.genres,
        directors: m.directors,
        watchDate: new Date().toISOString().split("T")[0],
        poster_path: m.path
      }));

      if (itemsToSave.length > 0) {
        setProgressVal(35);
        setProgressText(`Uploading ${itemsToSave.length} rated movies into watch history...`);
        await dbService.saveHistoryBatch(user.uid, itemsToSave);
      }

      setProgressVal(60);
      setProgressText("Saving your preferences profile...");
      const profileData = {
        hasOnboarded: true,
        needsRecRefresh: true,
        onboardingMethod: "manual",
        favoriteGenres: favGenres,
        favoriteMovies: favMovies,
        favoriteActors: favActors,
        favoriteDirectors: favDirectors,
        favoriteLanguages: favLanguages,
        favoriteCountries: favCountries,
        favoriteThemes: favThemes,
        streamingPlatforms: favPlatforms,
        createdAt: new Date().toISOString(),
      };

      await dbService.setProfile(user.uid, profileData);

      setProgressVal(80);
      setProgressText("AI is generating your Taste DNA analysis...");

      // Trigger taste analysis
      const analyzeRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      });

      if (!analyzeRes.ok) {
        console.warn("AI report failed during onboarding.");
      }

      setProgressVal(100);
      setProgressText("Profile successfully decoded!");
      router.push("/dashboard");
    } catch (error) {
      console.error(error);
      alert("Failed saving manual profile.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleDemoModeExecute = async () => {
    if (!user) return;
    setActionLoading(true);
    setProgressVal(10);
    setProgressText("Initializing premium cinematic demo database...");

    const demoItems: NormalizedMediaItem[] = [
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

    try {
      setProgressVal(35);
      setProgressText("Uploading demo watch history to database...");
      await dbService.saveHistoryBatch(user.uid, demoItems);

      setProgressVal(60);
      setProgressText("AI is parsing demo Taste DNA... (may take 10-15s)");
      
      // Set onboarding profile markers
      await dbService.setProfile(user.uid, {
        hasOnboarded: true,
        needsRecRefresh: true,
        onboardingMethod: "demo",
        favoriteGenres: ["Sci-Fi", "Thriller", "Drama", "Mystery", "Crime"],
        favoriteActors: ["Leonardo DiCaprio", "Christian Bale", "Song Kang-ho"],
        favoriteDirectors: ["Christopher Nolan", "David Fincher", "Denis Villeneuve"],
        favoriteLanguages: ["English", "Korean", "German"],
        favoriteCountries: ["United States", "South Korea", "Germany"],
        favoriteThemes: ["Mind-bending", "Neo-noir", "Slow-burn", "Existential"],
        streamingPlatforms: ["Netflix", "Prime Video", "Mubi"],
        createdAt: new Date().toISOString(),
      });

      // Call API analyze
      const analyzeRes = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid }),
      });

      if (!analyzeRes.ok) {
        console.warn("AI report failed during onboarding.");
      }

      setProgressVal(100);
      setProgressText("Demo Profile successfully loaded!");
      router.push("/dashboard");
    } catch (err) {
      console.error(err);
      alert("Failed creating demo profile.");
    } finally {
      setActionLoading(false);
    }
  };

  // Toggle selection arrays helper
  const toggleSelection = (item: string, state: string[], setState: React.Dispatch<React.SetStateAction<string[]>>) => {
    if (state.includes(item)) {
      setState(state.filter(i => i !== item));
    } else {
      setState([...state, item]);
    }
  };

  const addCustomChip = (input: string, setInput: React.Dispatch<React.SetStateAction<string>>, state: string[], setState: React.Dispatch<React.SetStateAction<string[]>>) => {
    const clean = input.trim();
    if (clean && !state.includes(clean)) {
      setState([...state, clean]);
      setInput("");
    }
  };

  const removeCustomChip = (item: string, state: string[], setState: React.Dispatch<React.SetStateAction<string[]>>) => {
    setState(state.filter(i => i !== item));
  };

  if (loading || actionLoading) {
    return (
      <div className="min-h-screen bg-[#050507] flex flex-col items-center justify-center p-6 text-center">
        {/* Futuristic SVG double-helix anim */}
        <div className="flex gap-4 relative items-center justify-center w-full h-24 mb-8 select-none">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="flex flex-col items-center justify-between h-full relative" style={{ width: "16px" }}>
              <div className="absolute w-[1px] h-full bg-gradient-to-b from-red-600/10 via-white/5 to-cyan-500/10 z-0" />
              <div
                className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-red-600 to-rose-500 shadow-lg shadow-red-500/30 z-10 dna-dot-1"
                style={{ animationDelay: `${idx * 0.25}s` }}
              />
              <div
                className="w-3.5 h-3.5 rounded-full bg-gradient-to-tr from-cyan-400 to-teal-500 shadow-lg shadow-cyan-500/30 z-10 dna-dot-2"
                style={{ animationDelay: `${idx * 0.25}s` }}
              />
            </div>
          ))}
        </div>
        <h3 className="text-xl font-bold mb-2 font-serif text-white uppercase tracking-wider text-glow-rose">Decoding your Cinema DNA</h3>
        <p className="text-xs text-gray-400 font-sans max-w-md">{progressText || "Analyzing database clusters..."}</p>
        {progressVal > 0 && (
          <div className="w-64 h-1.5 bg-white/5 rounded-full overflow-hidden mt-6 border border-white/5">
            <div className="h-full bg-gradient-to-r from-red-600 to-rose-700 transition-all duration-300" style={{ width: `${progressVal}%` }} />
          </div>
        )}
      </div>
    );
  }

  return (
    <Sidebar>
      <div className="space-y-12">
        {/* Header Widget */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6">
          <div>
            <h1 className="text-3xl font-bold font-serif text-white">Import Center</h1>
            <p className="text-xs text-gray-400 mt-1 font-sans">
              Sync and validate your cinematic database assets.
            </p>
          </div>
          
          <div className="flex items-center gap-3 self-start md:self-auto font-sans">
            <button
              onClick={() => {
                alert("Database recovery trigger. Looking for backup configurations...");
              }}
              className="px-4 py-2 rounded-full border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 transition text-xs font-bold text-gray-300 flex items-center gap-2 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" />
              Recover
            </button>
            <button
              onClick={handleDemoModeExecute}
              className="px-4 py-2 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-lg shadow-red-600/25 animate-pulse"
            >
              <Plus className="w-3.5 h-3.5" />
              Load Demo Dataset
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait">
          {method === "import" && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-10 font-sans"
            >
              {/* Statistics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Stat 1 */}
                <div className="glass-panel p-6 rounded-3xl relative overflow-hidden flex flex-col justify-between h-36">
                  <div>
                    <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold block">Total Movies</span>
                    <span className="text-4xl font-serif text-white block mt-2 font-bold leading-none">
                      {preview ? preview.totalMovies : "8,421"}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="h-0.5 w-full bg-[#ff7c7c]" />
                    <p className="text-[10px] text-gray-400 font-medium">+124 imported this week</p>
                  </div>
                </div>

                {/* Stat 2 */}
                <div className="glass-panel p-6 rounded-3xl relative overflow-hidden flex flex-col justify-between h-36">
                  <div>
                    <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold block">Data Health</span>
                    <span className="text-4xl font-serif text-white block mt-2 font-bold leading-none">
                      {preview ? `${(100 - (preview.invalidCount / (preview.totalRatings || 1)) * 100).toFixed(1)}%` : "98.2%"}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="h-0.5 w-full bg-[#06b6d4]" />
                    <p className="text-[10px] text-gray-400 font-medium">Validation Engine: Optimized</p>
                  </div>
                </div>

                {/* Stat 3 */}
                <div className="glass-panel p-6 rounded-3xl relative overflow-hidden flex flex-col justify-between h-36">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-gray-500 uppercase tracking-widest font-bold block">Auto Ingestion</span>
                    <span className="px-2 py-0.5 rounded bg-red-950/40 text-red-500 border border-red-900/30 text-[8px] font-bold uppercase tracking-wider">Live Sync</span>
                  </div>
                  <div>
                    <span className="text-lg font-serif text-white block font-bold leading-none">Auto-Ingestion Active</span>
                    <p className="text-[10px] text-gray-500 mt-2 font-medium">Last sync: 2 minutes ago</p>
                  </div>
                </div>
              </div>

              {/* Upload Dropzone Area */}
              {!preview ? (
                <div className="border-2 border-dashed border-white/5 rounded-3xl p-12 text-center hover:border-red-500/30 transition cursor-pointer relative bg-white/[0.01]">
                  <input
                    type="file"
                    accept=".csv, .xlsx, .xls"
                    onChange={handleFileChange}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                  <div className="flex flex-col items-center max-w-xl mx-auto space-y-4">
                    <div className="w-14 h-14 rounded-full bg-red-950/20 border border-red-900/30 flex items-center justify-center text-red-500">
                      <ArrowUp className="w-6 h-6" />
                    </div>
                    <h3 className="font-serif text-2xl font-bold text-white">Upload Data Source</h3>
                    <p className="text-xs text-gray-400 leading-relaxed">
                      Drag and drop your watch history JSON, CSV, or XML files. Our AI engine will automatically map attributes to the CineDNA schema.
                    </p>
                    <div className="flex items-center gap-4 pt-2">
                      <button className="px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-full text-xs font-bold transition cursor-pointer shadow-lg shadow-red-600/25">
                        Browse Files
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setMethod("manual");
                        }}
                        className="px-5 py-2.5 border border-white/10 hover:border-white/20 bg-white/5 hover:bg-white/10 text-gray-300 rounded-full text-xs font-bold transition cursor-pointer"
                      >
                        Manual Preferences Setup
                      </button>
                    </div>
                    <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest pt-4">
                      SUPPORTED: IMDB EXPORT • LETTERBOXD DATA • CUSTOM JSON • SQL DUMP
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* File Metadata Card */}
                  <div className="bg-[#0e0e12] border border-white/5 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <FileSpreadsheet className="w-10 h-10 text-red-500" />
                      <div>
                        <p className="text-sm font-bold truncate max-w-[200px] sm:max-w-xs">{file?.name}</p>
                        <p className="text-xs text-gray-500">Spreadsheet File Loaded</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setFile(null);
                        setPreview(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold transition cursor-pointer font-sans"
                    >
                      Remove File
                    </button>
                  </div>

                  {/* Preview Metrics grid */}
                  <h3 className="text-xs font-bold uppercase tracking-widest text-gray-500 mb-2 font-sans">
                    Import Diagnostics
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                    <div className="bg-[#0d0d10] border border-white/5 p-4 rounded-2xl text-center">
                      <span className="text-2xl font-serif font-black text-red-500 block leading-none">{preview.totalMovies}</span>
                      <span className="text-[9px] text-gray-500 uppercase font-sans tracking-widest mt-1 block">Movies</span>
                    </div>
                    <div className="bg-[#0d0d10] border border-white/5 p-4 rounded-2xl text-center">
                      <span className="text-2xl font-serif font-black text-cyan-400 block leading-none">{preview.totalTVSeries}</span>
                      <span className="text-[9px] text-gray-500 uppercase font-sans tracking-widest mt-1 block">TV Shows</span>
                    </div>
                    <div className="bg-[#0d0d10] border border-white/5 p-4 rounded-2xl text-center">
                      <span className="text-2xl font-serif font-black text-amber-500 block leading-none">{preview.totalRatings}</span>
                      <span className="text-[9px] text-gray-500 uppercase font-sans tracking-widest mt-1 block">Ratings</span>
                    </div>
                    <div className="bg-[#0d0d10] border border-white/5 p-4 rounded-2xl text-center">
                      <span className="text-2xl font-serif font-black text-purple-400 block leading-none">{preview.duplicateCount}</span>
                      <span className="text-[9px] text-gray-500 uppercase font-sans tracking-widest mt-1 block">Duplicates</span>
                    </div>
                    <div className="bg-[#0d0d10] border border-white/5 p-4 rounded-2xl text-center">
                      <span className="text-2xl font-serif font-black text-red-400 block leading-none">{preview.invalidCount}</span>
                      <span className="text-[9px] text-gray-500 uppercase font-sans tracking-widest mt-1 block">Invalid Rows</span>
                    </div>
                  </div>

                  {/* Warning on Duplicates */}
                  {preview.duplicateCount > 0 && (
                    <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-3">
                      <AlertTriangle className="w-5 h-5 flex-shrink-0" />
                      <span className="leading-relaxed">
                        We detected {preview.duplicateCount} duplicate entries in your watch history. They will automatically be collapsed to prevent database duplication.
                      </span>
                    </div>
                  )}

                  {/* Action Choices */}
                  <div className="flex flex-col sm:flex-row items-center justify-end gap-4 pt-4 border-t border-white/5">
                    <button
                      onClick={() => handleImportExecute("merge")}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-full border border-white/10 hover:border-red-500 bg-white/5 text-xs font-bold cursor-pointer transition text-gray-300"
                    >
                      Merge with Existing
                    </button>
                    <button
                      onClick={() => handleImportExecute("replace")}
                      className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 transition"
                    >
                      <CheckCircle className="w-4 h-4" />
                      Replace & Import
                    </button>
                  </div>
                </div>
              )}

              {/* Recent History Table */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold font-serif text-white">Recent History</h3>
                  <button className="text-[10px] text-red-500 hover:text-white font-bold uppercase tracking-widest transition bg-transparent border-none cursor-pointer">
                    View All Logs
                  </button>
                </div>

                <div className="space-y-3">
                  {/* File 1 */}
                  <div className="p-4 rounded-2xl bg-white/[0.01] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans hover:border-white/10 transition">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-gray-400">
                        <FileSpreadsheet className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">Q4_Global_Releases_V2.csv</p>
                        <p className="text-[10px] text-gray-500">12.4 MB • 2,104 records</p>
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-start gap-1.5">
                      <span className="text-[10px] text-gray-500">Oct 24, 2023 14:02 GMT</span>
                      <span className="text-[9px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                        COMPLETED
                      </span>
                    </div>
                  </div>

                  {/* File 2 */}
                  <div className="p-4 rounded-2xl bg-white/[0.01] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans hover:border-white/10 transition">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-gray-400">
                        <Database className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">IMDb_Realtime_Sync_Delta</p>
                        <p className="text-[10px] text-gray-500">API Endpoint • 45 records</p>
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-start gap-1.5">
                      <span className="text-[10px] text-gray-500">Oct 24, 2023 13:45 GMT</span>
                      <span className="text-[9px] font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-pulse" />
                        COMPLETED
                      </span>
                    </div>
                  </div>

                  {/* File 3 */}
                  <div className="p-4 rounded-2xl bg-white/[0.01] border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 font-sans hover:border-white/10 transition">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-white/5 flex items-center justify-center text-gray-400">
                        <XCircle className="w-4 h-4 text-red-500" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">Legacy_Archive_2015.json</p>
                        <p className="text-[10px] text-red-400 font-semibold">Schema Mismatch Error (Line 452)</p>
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-start gap-1.5">
                      <span className="text-[10px] text-gray-500">Oct 23, 2023 09:22 GMT</span>
                      <span className="text-[9px] font-bold text-red-500 uppercase tracking-wider flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                        FAILED
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {method === "manual" && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-6 max-w-2xl mx-auto"
            >
              <div className="flex items-center justify-between border-b border-white/5 pb-4 font-sans">
                <h2 className="text-2xl font-bold font-serif text-white">Manual Profile Preferences</h2>
                <button
                  onClick={() => setMethod("import")}
                  className="text-xs text-gray-400 hover:text-white font-bold flex items-center gap-1 cursor-pointer font-sans bg-transparent border-none"
                >
                  <ChevronLeft className="w-4 h-4" /> Back to Upload
                </button>
              </div>

              {/* STEP 1: Genres */}
              {step === 1 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-white mb-2">Select your Favorite Genres</h3>
                    <p className="text-xs text-gray-400 font-sans">Choose as many as you like. We use this to anchor recommendations.</p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 font-sans">
                    {genresList.map(g => {
                      const sel = favGenres.includes(g);
                      return (
                        <button
                          key={g}
                          onClick={() => toggleSelection(g, favGenres, setFavGenres)}
                          className={`px-4 py-2 rounded-full text-xs font-semibold border transition cursor-pointer font-sans ${
                            sel ? "bg-red-600 border-red-600 text-white shadow-lg" : "bg-white/5 border-white/5 text-gray-400 hover:border-white/10"
                          }`}
                        >
                          {g}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 2: Seed Ratings (Visual grid) */}
              {step === 2 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-white mb-2">Rate Seed Movies</h3>
                    <p className="text-xs text-gray-400 font-sans">Click on stars to rate these iconic titles. AI will use this to anchor your profile.</p>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {SEED_MOVIES_FOR_RATING.map(m => {
                      const rating = seedRatings[m.id] || 0;
                      return (
                        <div key={m.id} className="glass-panel p-3 rounded-2xl flex flex-col justify-between group border border-white/5 hover:border-red-500/25 transition">
                          <div className="aspect-[2/3] w-full rounded-xl overflow-hidden bg-white/5 relative mb-3">
                            <img
                              src={`https://image.tmdb.org/t/p/w185${m.path}`}
                              alt={m.title}
                              className="w-full h-full object-cover transition group-hover:scale-103 duration-300"
                            />
                            {rating > 0 && (
                              <div className="absolute top-2 right-2 bg-red-600 text-white font-black text-[9px] px-2 py-0.5 rounded shadow-lg">
                                {rating}★
                              </div>
                            )}
                          </div>
                          <div className="text-center font-sans space-y-2">
                            <h4 className="text-xs font-black truncate text-white leading-tight">{m.title}</h4>
                            
                            {/* Stars rating widget */}
                            <div className="flex items-center justify-center gap-0.5">
                              {[2, 4, 6, 8, 10].map(val => (
                                <Star
                                  key={val}
                                  onClick={() => setSeedRatings(prev => ({ ...prev, [m.id]: val }))}
                                  className={`w-3.5 h-3.5 cursor-pointer transition ${rating >= val ? "text-amber-500 fill-amber-500" : "text-gray-600 hover:text-amber-400"}`}
                                />
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 3: Favorite Directors & Actors */}
              {step === 3 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-white mb-2">Who are your Favorite Directors & Actors?</h3>
                    <p className="text-xs text-gray-400 font-sans">Type name and press Enter or click Add to append vectors.</p>
                  </div>

                  <div className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-gray-400 font-sans block">Favorite Directors</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Christopher Nolan, Quentin Tarantino..."
                          value={directorInput}
                          onChange={(e) => setDirectorInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addCustomChip(directorInput, setDirectorInput, favDirectors, setFavDirectors)}
                          className="flex-1 bg-white/5 border border-white/5 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-red-600 font-sans"
                        />
                        <button
                          onClick={() => addCustomChip(directorInput, setDirectorInput, favDirectors, setFavDirectors)}
                          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer font-sans"
                        >
                          Add
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {favDirectors.map(d => (
                          <span key={d} className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-sans text-gray-300">
                            {d}
                            <X className="w-3.5 h-3.5 cursor-pointer hover:text-red-500" onClick={() => removeCustomChip(d, favDirectors, setFavDirectors)} />
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-gray-400 font-sans block">Favorite Actors</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Leonardo DiCaprio, Al Pacino..."
                          value={actorInput}
                          onChange={(e) => setActorInput(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && addCustomChip(actorInput, setActorInput, favActors, setFavActors)}
                          className="flex-1 bg-white/5 border border-white/5 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-red-600 font-sans"
                        />
                        <button
                          onClick={() => addCustomChip(actorInput, setActorInput, favActors, setFavActors)}
                          className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs cursor-pointer font-sans"
                        >
                          Add
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-2 mt-2">
                        {favActors.map(a => (
                          <span key={a} className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-sans text-gray-300">
                            {a}
                            <X className="w-3.5 h-3.5 cursor-pointer hover:text-red-500" onClick={() => removeCustomChip(a, favActors, setFavActors)} />
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* STEP 4: Themes */}
              {step === 4 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-white mb-2">Visual Style & Sub-genres</h3>
                    <p className="text-xs text-gray-400 font-sans">Specify the moods, settings, and visual motifs you prefer.</p>
                  </div>
                  <div className="flex flex-wrap gap-2.5 font-sans">
                    {themesList.map(t => {
                      const sel = favThemes.includes(t);
                      return (
                        <button
                          key={t}
                          onClick={() => toggleSelection(t, favThemes, setFavThemes)}
                          className={`px-4 py-2 rounded-full text-xs font-semibold border transition cursor-pointer font-sans ${
                            sel ? "bg-red-600 border-red-600 text-white" : "bg-white/5 border-white/5 text-gray-400 hover:border-white/10"
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* STEP 5: Countries & Platforms */}
              {step === 5 && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                  <div>
                    <h3 className="font-serif text-lg font-bold text-white mb-2">Streaming Availability & Languages</h3>
                    <p className="text-xs text-gray-400 font-sans">Choose where you watch and what language assets we synchronize.</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="text-xs font-semibold text-gray-400 mb-2 font-sans">Platforms</h4>
                      <div className="flex flex-wrap gap-2">
                        {platformsList.map(p => {
                          const sel = favPlatforms.includes(p);
                          return (
                            <button
                              key={p}
                              onClick={() => toggleSelection(p, favPlatforms, setFavPlatforms)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer font-sans ${
                                sel ? "bg-red-600 border-red-600 text-white" : "bg-white/5 border-white/5 text-gray-400 hover:border-white/10"
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-xs font-semibold text-gray-400 mb-2 font-sans">Languages</h4>
                      <div className="flex flex-wrap gap-2">
                        {languagesList.map(l => {
                          const sel = favLanguages.includes(l);
                          return (
                            <button
                              key={l}
                              onClick={() => toggleSelection(l, favLanguages, setFavLanguages)}
                              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer font-sans ${
                                sel ? "bg-red-600 border-red-600 text-white" : "bg-white/5 border-white/5 text-gray-400 hover:border-white/10"
                              }`}
                            >
                              {l}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Navigation control footer */}
              <div className="flex justify-between items-center pt-6 border-t border-white/5">
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map(s => (
                    <div key={s} className={`w-6 h-1 rounded-full transition-all duration-300 ${step >= s ? "bg-red-500" : "bg-white/10"}`} />
                  ))}
                </div>

                <div className="flex items-center gap-3">
                  {step > 1 && (
                    <button
                      onClick={() => setStep(step - 1)}
                      className="px-5 py-2.5 rounded-full border border-white/5 hover:border-white/10 text-xs font-bold text-gray-400 hover:text-white transition font-sans cursor-pointer"
                    >
                      Back
                    </button>
                  )}
                  {step < 5 ? (
                    <button
                      onClick={() => setStep(step + 1)}
                      className="px-5 py-2.5 rounded-full bg-white text-black hover:bg-red-600 hover:text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition font-sans"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={handleManualSubmit}
                      className="px-5 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs flex items-center gap-2 cursor-pointer transition font-sans shadow-lg shadow-red-600/25"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate Taste DNA
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Sidebar>
  );
}
