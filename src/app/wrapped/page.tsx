"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { Sidebar } from "@/components/Sidebar";
import { useRouter } from "next/navigation";
import { dbService } from "@/lib/dbService";
import { motion, AnimatePresence } from "framer-motion";
import {
  Sparkles,
  Flame,
  Film,
  Tv,
  Star,
  ChevronRight,
  ChevronLeft,
  Award,
  X,
  Volume2,
  VolumeX,
  Calendar
} from "lucide-react";

interface WrappedData {
  moviePersonality?: string;
  seriesPersonality?: string;
  favoriteGenres?: string[];
  favoriteActors?: string[];
  favoriteDirectors?: string[];
  favoriteDecades?: string[];
  favoriteCountries?: string[];
  favoriteLanguages?: string[];
  totalMovies?: number;
  totalTV?: number;
  totalRatings?: number;
  averageRating?: number;
  activityByYear?: Record<string, number>;
}

export default function WrappedPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [data, setData] = useState<WrappedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [direction, setDirection] = useState(0); // 1 = Next, -1 = Back
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);

  const SLIDE_DURATION = 6000; // 6 seconds per slide

  // 1. Fetch report details
  useEffect(() => {
    const fetchReport = async () => {
      if (!user) return;
      try {
        const snap = await dbService.getTasteReport(user.uid);
        if (snap) {
          setData(snap as WrappedData);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (user) fetchReport();
  }, [user]);

  // 2. Automate slide auto-advance (Instagram Stories style)
  useEffect(() => {
    if (!isPlaying || !data) return;

    setProgress(0);
    const intervalTime = 100;
    const steps = SLIDE_DURATION / intervalTime;
    let currentStep = 0;

    const timer = setInterval(() => {
      currentStep++;
      const nextProgress = (currentStep / steps) * 100;
      setProgress(nextProgress);

      if (currentStep >= steps) {
        clearInterval(timer);
        handleNextSlide();
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [currentSlide, isPlaying, data]);

  const handleNextSlide = () => {
    if (currentSlide < slides.length - 1) {
      setDirection(1);
      setCurrentSlide(prev => prev + 1);
    } else {
      setIsPlaying(false); // Pause on final slide
    }
  };

  const handlePrevSlide = () => {
    if (currentSlide > 0) {
      setDirection(-1);
      setCurrentSlide(prev => prev - 1);
    }
  };

  if (loading) {
    return (
      <Sidebar>
        <div className="flex-1 flex flex-col items-center justify-center py-40">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-2 border-t-red-600 animate-spin" />
          </div>
        </div>
      </Sidebar>
    );
  }

  if (!data) {
    return (
      <Sidebar>
        <div className="max-w-md mx-auto text-center py-32 space-y-6">
          <Award className="w-12 h-12 text-red-500 mx-auto animate-bounce" />
          <h2 className="text-2xl font-black font-serif text-white uppercase tracking-wider">Decode Cinema DNA First</h2>
          <p className="text-xs text-gray-400 font-sans leading-relaxed">
            We need your watch history and AI report to generate your Wrapped. Visit Onboarding or Dashboard first.
          </p>
          <button
            onClick={() => router.push("/onboarding")}
            className="px-6 py-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider font-sans cursor-pointer transition shadow-lg shadow-red-600/20"
          >
            Start Onboarding
          </button>
        </div>
      </Sidebar>
    );
  }

  // Find most active year
  let topYear = "N/A";
  let maxYearCount = 0;
  Object.entries(data.activityByYear || {}).forEach(([y, c]) => {
    if (c > maxYearCount) {
      maxYearCount = c;
      topYear = y;
    }
  });

  const slides = [
    // Slide 1: Welcome & Movie personality archetype
    {
      title: "Your Year in Cinema",
      bg: "from-red-950/20 via-black to-black",
      content: (
        <div className="text-center space-y-8 py-8 font-sans">
          <span className="text-[10px] text-red-500 uppercase tracking-widest font-black block">THE YEAR IN REVIEW</span>
          <h2 className="text-4xl sm:text-6xl font-serif text-white tracking-tight leading-tight max-w-2xl mx-auto font-black">
            Your Taste Archetype: <br />
            <span className="italic font-normal text-glow-rose mt-2 block">
              {data.moviePersonality ? data.moviePersonality.split(":")[0] : "The Noir Specialist"}
            </span>
          </h2>
          <p className="text-xs text-gray-400 max-w-md mx-auto font-sans leading-relaxed">
            {data.moviePersonality ? data.moviePersonality.split(":")[1] : "You gravitate towards deep atmospheric narratives, moody visual styles, and moral ambiguity."}
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-4">
            {(data.favoriteGenres || ["Drama", "Thriller", "Sci-Fi"]).slice(0, 3).map(g => (
              <span key={g} className="px-4 py-1.5 rounded-full bg-white/5 border border-white/10 text-[9px] uppercase tracking-widest font-black text-gray-400">
                {g}
              </span>
            ))}
          </div>
        </div>
      ),
    },
    // Slide 2: Volumes (Movies vs TV)
    {
      title: "The Volumes of Your Watchlist",
      bg: "from-cyan-950/20 via-black to-black",
      content: (
        <div className="space-y-8 max-w-md mx-auto text-center">
          <span className="text-[10px] text-cyan-400 uppercase tracking-widest font-black block">CINEMATIC BULK</span>
          <h2 className="text-3xl font-serif font-black text-white">Your Decoded Volumes</h2>
          <div className="grid grid-cols-2 gap-6 pt-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="glass-panel p-6 rounded-3xl space-y-3"
            >
              <Film className="w-8 h-8 text-red-500 mx-auto" />
              <span className="text-4xl font-black text-white font-serif block">{data.totalMovies || 0}</span>
              <span className="text-[9px] text-gray-500 uppercase tracking-widest block font-bold font-sans">Movies Logged</span>
            </motion.div>

            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="glass-panel p-6 rounded-3xl space-y-3"
            >
              <Tv className="w-8 h-8 text-cyan-400 mx-auto" />
              <span className="text-4xl font-black text-white font-serif block">{data.totalTV || 0}</span>
              <span className="text-[9px] text-gray-500 uppercase tracking-widest block font-bold font-sans">TV Shows Decoded</span>
            </motion.div>
          </div>

          <div className="glass-panel p-4.5 rounded-2xl font-sans text-xs text-red-400 font-bold border border-red-500/10 shadow-lg">
            Rated {data.totalRatings || 0} titles with an average rating of {data.averageRating || 0}★
          </div>
        </div>
      ),
    },
    // Slide 3: Genres Stack
    {
      title: "Your Top Genres",
      bg: "from-purple-950/20 via-black to-black",
      content: (
        <div className="space-y-6 max-w-sm mx-auto text-center font-sans">
          <span className="text-[10px] text-purple-400 uppercase tracking-widest font-black block">THE GENRE DOMAIN</span>
          <h2 className="text-3xl font-serif font-black text-white">Your Safest Heavens</h2>
          <div className="space-y-3 pt-4">
            {(data.favoriteGenres || ["Drama", "Thriller", "Sci-Fi"]).map((genre, idx) => (
              <motion.div
                key={genre}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.15 }}
                className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-purple-500/20 transition duration-300"
              >
                <div className="flex items-center gap-3">
                  <span className="font-serif font-black text-red-500">0{idx + 1}</span>
                  <span className="font-bold text-xs text-white uppercase tracking-wider">{genre}</span>
                </div>
                <Flame className="w-4 h-4 text-purple-400 animate-pulse" />
              </motion.div>
            ))}
          </div>
        </div>
      ),
    },
    // Slide 4: Key Directors & Actors
    {
      title: "Your Cinema Partners",
      bg: "from-amber-950/20 via-black to-black",
      content: (
        <div className="space-y-8 max-w-md mx-auto text-center">
          <span className="text-[10px] text-amber-500 uppercase tracking-widest font-black block">KEY CREATIVE COLLABORATORS</span>
          <h2 className="text-3xl font-serif font-black text-white">Your Star Alignment</h2>
          <div className="space-y-6 pt-4 text-left">
            <div className="glass-panel p-5 rounded-2xl space-y-3">
              <h3 className="text-[9px] font-bold text-gray-500 uppercase tracking-widest font-sans border-b border-white/5 pb-2">Top Directors</h3>
              <div className="flex flex-wrap gap-2 pt-1">
                {(data.favoriteDirectors || ["N/A"]).slice(0, 3).map(dir => (
                  <span key={dir} className="px-3.5 py-1.5 rounded-xl bg-red-500/10 border border-red-500/25 text-[10px] font-bold text-red-400 font-sans">
                    {dir}
                  </span>
                ))}
              </div>
            </div>

            <div className="glass-panel p-5 rounded-2xl space-y-3">
              <h3 className="text-[9px] font-bold text-gray-500 uppercase tracking-widest font-sans border-b border-white/5 pb-2">Top Actors</h3>
              <div className="flex flex-wrap gap-2 pt-1">
                {(data.favoriteActors || ["N/A"]).slice(0, 3).map(act => (
                  <span key={act} className="px-3.5 py-1.5 rounded-xl bg-cyan-500/10 border border-cyan-500/25 text-[10px] font-bold text-cyan-400 font-sans">
                    {act}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      ),
    },
    // Slide 5: Era Choice & Activity Peak
    {
      title: "Decades & Activity",
      bg: "from-emerald-950/20 via-black to-black",
      content: (
        <div className="space-y-6 max-w-md mx-auto text-center font-sans">
          <span className="text-[10px] text-emerald-400 uppercase tracking-widest font-black block">TEMPORAL SHIFT</span>
          <h2 className="text-3xl font-serif font-black text-white">Your Era & Milestones</h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4">
            <div className="glass-panel p-6 rounded-3xl space-y-2 text-left">
              <Calendar className="w-6 h-6 text-emerald-400" />
              <span className="text-[9px] text-gray-500 uppercase tracking-widest font-bold block pt-1">Era of Choice</span>
              <p className="text-2xl font-black text-white font-serif">{data.favoriteDecades?.[0] || "2010s"}</p>
              <p className="text-[10px] text-gray-400 leading-normal">You gravitate towards the pacing and color grade styles of this decade.</p>
            </div>

            <div className="glass-panel p-6 rounded-3xl space-y-2 text-left">
              <Flame className="w-6 h-6 text-orange-400" />
              <span className="text-[9px] text-gray-500 uppercase tracking-widest font-bold block pt-1">Watch Activity Peak</span>
              <p className="text-2xl font-black text-white font-serif">{topYear}</p>
              <p className="text-[10px] text-gray-400 leading-normal">Your absolute peak activity period, logging {maxYearCount} titles total.</p>
            </div>
          </div>
        </div>
      ),
    },
    // Slide 6: The Holographic Cinema Pass Ticket (Summary Card)
    {
      title: "Your Cinema DNA Summary",
      bg: "from-[#09090c] to-black",
      content: (
        <div className="relative bg-[#0d0d11] border border-white/10 rounded-3xl p-8 max-w-sm mx-auto shadow-2xl overflow-hidden text-left border-glow-red">
          {/* Left & Right punchout notches to look like a ticket */}
          <div className="absolute top-1/2 -left-3.5 w-7 h-7 rounded-full bg-[#050508] border-r border-white/15 -translate-y-1/2 z-20" />
          <div className="absolute top-1/2 -right-3.5 w-7 h-7 rounded-full bg-[#050508] border-l border-white/15 -translate-y-1/2 z-20" />
          {/* Dash line connector */}
          <div className="absolute top-1/2 left-4 right-4 h-px border-t border-dashed border-white/15 -translate-y-1/2 z-10" />

          {/* Ticket Header */}
          <div className="flex items-center gap-2 mb-6 border-b border-white/5 pb-4 relative z-20">
            <Sparkles className="w-5 h-5 text-red-500 animate-pulse" />
            <h3 className="text-base font-black uppercase tracking-widest text-glow font-serif text-white">DNA BOARDING PASS</h3>
          </div>

          {/* Upper ticket details */}
          <div className="space-y-4 font-sans text-xs pb-10 relative z-20">
            <div className="flex justify-between">
              <span className="text-gray-500 font-bold uppercase tracking-wider text-[9px]">Archetype:</span>
              <span className="font-black text-white uppercase text-right leading-tight max-w-[150px]">{data.moviePersonality?.split(":")[0]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-bold uppercase tracking-wider text-[9px]">Logged:</span>
              <span className="font-black text-white">{(data.totalMovies || 0) + (data.totalTV || 0)} titles</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-bold uppercase tracking-wider text-[9px]">Core Genre:</span>
              <span className="font-black text-red-500 uppercase">{data.favoriteGenres?.[0]}</span>
            </div>
          </div>

          {/* Lower ticket details */}
          <div className="space-y-4 font-sans text-xs pt-10 relative z-20">
            <div className="flex justify-between">
              <span className="text-gray-500 font-bold uppercase tracking-wider text-[9px]">Prime Auteur:</span>
              <span className="font-black text-cyan-400 uppercase">{data.favoriteDirectors?.[0]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500 font-bold uppercase tracking-wider text-[9px]">Watch Peak:</span>
              <span className="font-black text-purple-400 uppercase">{topYear}</span>
            </div>
          </div>

          {/* Ticket barcode */}
          <div className="mt-8 text-center pt-4 border-t border-white/5 flex flex-col items-center relative z-20">
            {/* Custom styled CSS barcode */}
            <div className="flex gap-[2px] items-stretch h-9 w-40 opacity-70 mb-3 bg-transparent">
              {Array.from({ length: 28 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white"
                  style={{
                    width: i % 4 === 0 ? "3px" : i % 3 === 0 ? "1px" : i % 5 === 0 ? "4px" : "2px",
                  }}
                />
              ))}
            </div>
            <span className="text-[8px] text-gray-500 uppercase tracking-widest font-black font-sans mb-1">CineDNA Security Code ID-4200</span>
            <span className="text-[9px] text-glow font-black text-white tracking-widest uppercase font-sans">cinedna.ai/wrapped</span>
          </div>
        </div>
      ),
    },
  ];

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 150 : -150,
      opacity: 0,
      scale: 0.98,
    }),
    center: {
      x: 0,
      opacity: 1,
      scale: 1,
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -150 : 150,
      opacity: 0,
      scale: 0.98,
    }),
  };

  return (
    <Sidebar>
      <div className="h-[80vh] flex flex-col justify-between glass-panel rounded-3xl relative overflow-hidden bg-gradient-to-br from-black to-[#050507]">
        {/* Slide progress & Top bar logo */}
        <div className="px-6 pt-6 z-20 space-y-4">
          <div className="flex items-center justify-between font-sans">
            <span className="font-serif font-black text-xl text-white tracking-tight uppercase">CineDNA</span>
            <div className="flex items-center gap-4 text-[10px] uppercase font-bold text-gray-500">
              <span className="tracking-widest">WRAPPED '24</span>
              <button
                onClick={() => router.push("/dashboard")}
                className="p-1 hover:text-white transition cursor-pointer text-gray-600 bg-transparent border-none"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Stories style progress bars */}
          <div className="flex gap-1.5">
            {slides.map((_, i) => (
              <div key={i} className="flex-1 h-0.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-600 transition-all duration-100"
                  style={{
                    width: currentSlide === i ? `${progress}%` : currentSlide > i ? "100%" : "0%",
                  }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic visual theme backgrounds based on current slide */}
        <div className={`absolute inset-0 bg-gradient-to-t ${slides[currentSlide].bg} opacity-50 transition-all duration-1000 pointer-events-none z-0`} />

        {/* Slide Content wrapper */}
        <div className="flex-1 flex items-center justify-center p-6 relative z-10 overflow-hidden">
          <AnimatePresence custom={direction} mode="wait">
            <motion.div
              key={currentSlide}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="w-full"
            >
              {slides[currentSlide].content}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation buttons */}
        <div className="flex justify-between items-center px-6 pb-6 relative z-10 font-sans">
          <button
            onClick={handlePrevSlide}
            disabled={currentSlide === 0}
            className="p-3 bg-white/5 border border-white/5 hover:border-red-500/20 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          
          <span className="text-[10px] text-gray-500 font-bold uppercase tracking-wider font-sans">
            {currentSlide + 1} / {slides.length}
          </span>

          <button
            onClick={handleNextSlide}
            disabled={currentSlide === slides.length - 1}
            className="p-3 bg-white/5 border border-white/5 hover:border-red-500/20 hover:bg-white/10 rounded-full text-gray-400 hover:text-white transition disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>
    </Sidebar>
  );
}
