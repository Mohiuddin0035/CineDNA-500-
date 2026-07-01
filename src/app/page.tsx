"use client";

import React, { useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Clapperboard,
  Sparkles,
  BarChart3,
  MessageSquare,
  Gift,
  Search,
  ArrowRight,
  TrendingUp,
} from "lucide-react";

export default function LandingPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user && !loading) {
      router.push("/dashboard");
    }
  }, [user, loading, router]);

  const features = [
    {
      title: "IMDb CSV & Excel Importer",
      desc: "Import your watch history in seconds. We read ratings, dates, and genres to build your taste DNA.",
      icon: Clapperboard,
      color: "from-emerald-500 to-teal-500",
    },
    {
      title: "AI Taste Psychology",
      desc: "Get an in-depth breakdown of your movie & series personality. Understand the 'why' behind your ratings.",
      icon: Sparkles,
      color: "from-cyan-500 to-blue-500",
    },
    {
      title: "Premium Analytics",
      desc: "Explore dynamic, interactive timelines, genre radar charts, and rating distribution heatmaps.",
      icon: BarChart3,
      color: "from-purple-500 to-pink-500",
    },
    {
      title: "Spotify Wrapped Style",
      desc: "Relive your viewing achievements. Generate a shareable, beautifully animated annual cinematic Wrapped.",
      icon: Gift,
      color: "from-amber-500 to-orange-500",
    },
    {
      title: "Contextual AI Critic",
      desc: "Chat with an AI assistant that knows your profile and watch history. Never waste time scrolling again.",
      icon: MessageSquare,
      color: "from-red-500 to-rose-500",
    },
    {
      title: "AI Search Compatibility",
      desc: "Search any title to see your predicted rating, compatibility score, and tailored watch justification.",
      icon: Search,
      color: "from-indigo-500 to-violet-500",
    },
  ];

    const posterSeeds = [
      { title: "Interstellar", path: "/gEU2QvHOm56wse8V3UawgJu2IB0.jpg" },
      { title: "Inception", path: "/edv5CZv00wGFFezxokCcZ76RTIY.jpg" },
      { title: "The Dark Knight", path: "/qJ2tWTE2gW6jgUnu4Ur2G562Q65.jpg" },
      { title: "Pulp Fiction", path: "/d5i25CcVjgeu3jJWwtw011m94zP.jpg" },
      { title: "Fight Club", path: "/pB8BM7rnEOgCYZg6u552liIE3nF.jpg" },
      { title: "Gone Girl", path: "/qy5J2V59tLEdrBg87Jww17cYJpb.jpg" },
      { title: "Se7en", path: "/69xm6SJyJySJySJySJy.jpg" },
      { title: "Parasite", path: "/7IiTT10gV21o2gngrUVQz7n4ad7.jpg" },
      { title: "Dark", path: "/5EDJkvjs5Q2897R1w7mFW4Z53Yi.jpg" },
      { title: "Breaking Bad", path: "/ggFH525rj5t71K16LMz65k6mJrx.jpg" }
    ];

    const tasteTraits = ["Sci-Fi", "Existential", "Slow-Burn", "Neo-Noir", "Mind-Bending", "Psychological"];

    return (
      <div className="min-h-screen bg-[#030304] text-[#f4f4f6] flex flex-col justify-between overflow-x-hidden relative">
        {/* Background glow effects */}
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-emerald-500/5 blur-[120px] pointer-events-none z-0" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-cyan-500/5 blur-[120px] pointer-events-none z-0" />
  
        {/* Background Poster Nebula Grid */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
          <div className="nebula-grid w-[130%] h-[130%] absolute -left-[15%] -top-[15%]">
            {Array.from({ length: 25 }).map((_, i) => {
              const seed = posterSeeds[i % posterSeeds.length];
              return (
                <div key={i} className="aspect-[2/3] bg-white/5 border border-white/5 rounded-2xl overflow-hidden shadow-2xl">
                  {seed.path && (
                    <img
                      src={`https://image.tmdb.org/t/p/w185${seed.path}`}
                      alt={seed.title}
                      className="w-full h-full object-cover opacity-60 grayscale"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Header */}
        <header className="max-w-7xl mx-auto w-full px-6 py-6 flex items-center justify-between relative z-10 border-b border-white/5 bg-[#030304]/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-red-600 to-rose-700 flex items-center justify-center shadow-lg shadow-red-950/20">
              <Clapperboard className="w-5 h-5 text-white" />
            </div>
            <span className="font-extrabold text-xl tracking-wider text-white font-serif">CineDNA</span>
          </div>
          <div>
            {loading ? (
              <div className="w-8 h-8 rounded-full border-t border-red-600 animate-spin" />
            ) : user ? (
              <Link href="/dashboard">
                <button className="px-5 py-2.5 rounded-xl border border-white/10 hover:border-red-600 bg-white/5 text-sm transition duration-300 font-semibold cursor-pointer text-white">
                  Enter App
                </button>
              </Link>
            ) : (
              <Link href="/login">
                <button className="px-5 py-2.5 rounded-xl border border-white/10 hover:border-red-600 bg-white/5 text-sm transition duration-300 font-semibold cursor-pointer text-white">
                  Sign In
                </button>
              </Link>
            )}
          </div>
        </header>
  
        {/* Hero Section */}
        <main className="flex-1 max-w-7xl mx-auto w-full px-6 flex flex-col justify-center py-16 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column Text details */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6 }}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/5 text-xs text-red-400 font-medium tracking-wide"
              >
                <Sparkles className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                <span>Next-Generation Cinema intelligence</span>
              </motion.div>
              
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="text-4xl sm:text-6xl font-black leading-tight tracking-tight text-white font-serif"
              >
                Decode Your <br />
                <span className="text-glow">Cinema DNA</span>
              </motion.h1>
  
              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="text-sm sm:text-base text-gray-400 font-sans max-w-xl leading-relaxed"
              >
                Import your watched history in seconds. Generate psychological taste breakdowns, explore interactive charts, and receive hyper-personalized film criticism and watch options.
              </motion.p>
  
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                className="flex flex-col sm:flex-row items-center gap-4 pt-2"
              >
                <Link href="/login" className="w-full sm:w-auto">
                  <button className="w-full sm:w-auto px-8 py-4 rounded-xl btn-glow text-white font-bold flex items-center justify-center gap-2 cursor-pointer text-xs uppercase tracking-wider">
                    Get Started Free
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </Link>
                <a href="#features" className="w-full sm:w-auto">
                  <button className="w-full sm:w-auto px-8 py-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition duration-300 font-bold cursor-pointer text-xs uppercase tracking-wider text-gray-300 hover:text-white">
                    Explore Features
                  </button>
                </a>
              </motion.div>
            </div>

            {/* Right Column DNA Strand interactive preview */}
            <div className="lg:col-span-5 relative w-full flex justify-center">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.8 }}
                className="glass-panel p-8 rounded-3xl w-full max-w-md relative overflow-hidden flex flex-col items-center justify-center min-h-[380px] shadow-2xl border-glow-red"
              >
                <div className="absolute top-4 left-4 bg-red-600/10 border border-red-500/20 text-red-500 font-bold text-[9px] uppercase tracking-widest px-2.5 py-1 rounded-full animate-pulse">
                  DNA Analyzer Live
                </div>
                
                {/* 3D-like Double Helix graphic */}
                <div className="flex gap-8 relative items-center justify-center w-full h-48 mt-4 select-none">
                  {Array.from({ length: 6 }).map((_, idx) => {
                    const trait = tasteTraits[idx];
                    return (
                      <div key={idx} className="flex flex-col items-center justify-between h-full relative" style={{ width: "20px" }}>
                        {/* Connecting Line */}
                        <div className="absolute w-[1px] h-full bg-gradient-to-b from-red-600/20 via-white/5 to-cyan-500/20 z-0" />
                        
                        {/* Dot 1 */}
                        <div
                          className="w-4.5 h-4.5 rounded-full bg-gradient-to-tr from-red-600 to-rose-500 shadow-lg shadow-red-500/30 z-10 dna-dot-1"
                          style={{ animationDelay: `${idx * 0.3}s` }}
                        />
                        
                        {/* Dot 2 */}
                        <div
                          className="w-4.5 h-4.5 rounded-full bg-gradient-to-tr from-cyan-400 to-teal-500 shadow-lg shadow-cyan-500/30 z-10 dna-dot-2"
                          style={{ animationDelay: `${idx * 0.3}s` }}
                        />

                        {/* Floating Trait Tags (alternating side labels) */}
                        {idx % 2 === 0 ? (
                          <div className="absolute -top-6 text-[8px] bg-red-950/40 border border-red-900/30 px-2 py-0.5 rounded text-red-400 font-bold uppercase tracking-wider font-sans whitespace-nowrap shadow-md">
                            {trait}
                          </div>
                        ) : (
                          <div className="absolute -bottom-6 text-[8px] bg-cyan-950/40 border border-cyan-900/30 px-2 py-0.5 rounded text-cyan-400 font-bold uppercase tracking-wider font-sans whitespace-nowrap shadow-md">
                            {trait}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Simulated Analysis card */}
                <div className="mt-8 bg-black/60 p-4 border border-white/5 rounded-2xl w-full text-left flex items-center justify-between backdrop-blur">
                  <div className="space-y-1 font-sans">
                    <span className="text-[8px] text-gray-500 uppercase tracking-widest font-black block">Taste Profile Forecast</span>
                    <span className="text-xs font-bold text-white block">"The Existential Cinephile"</span>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-red-500 block leading-none">98.4%</span>
                    <span className="text-[8px] text-gray-500 uppercase tracking-wider block font-bold">Consistency</span>
                  </div>
                </div>
              </motion.div>
            </div>
          </div>
        </main>

        {/* Feature Grid */}
        <section id="features" className="pt-10 scroll-mt-24">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat, index) => {
              const Icon = feat.icon;
              return (
                <motion.div
                  key={feat.title}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.05 }}
                  className="glass-panel glass-panel-hover p-6 rounded-2xl flex flex-col justify-between"
                >
                  <div>
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-tr ${feat.color} flex items-center justify-center mb-5 shadow-lg`}>
                      <Icon className="w-6 h-6 text-black" />
                    </div>
                    <h3 className="text-lg font-bold mb-3">{feat.title}</h3>
                    <p className="text-sm text-gray-400 leading-relaxed font-sans">{feat.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

      {/* Footer */}
      <footer className="border-t border-white/5 bg-[#07070a]/50 py-10 relative z-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between text-gray-500 text-xs gap-4">
          <div className="flex items-center gap-2">
            <Clapperboard className="w-4 h-4 text-emerald-500" />
            <span className="font-bold tracking-wider text-glow font-sans">CineDNA</span>
            <span>&copy; {new Date().getFullYear()}</span>
          </div>
          <div className="flex gap-6">
            <a href="#" className="hover:text-white transition">Terms</a>
            <a href="#" className="hover:text-white transition">Privacy</a>
            <a href="#" className="hover:text-white transition">Docs</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
