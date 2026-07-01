"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useRouter, usePathname } from "next/navigation";
import { dbService } from "@/lib/dbService";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Sparkles,
  Search,
  MessageSquare,
  Gift,
  User as UserIcon,
  LogOut,
  Menu,
  X,
  Clapperboard,
  Upload,
  FileSpreadsheet,
} from "lucide-react";

interface SidebarProps {
  children: React.ReactNode;
}

export const Sidebar: React.FC<SidebarProps> = ({ children }) => {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [watchCount, setWatchCount] = useState<number>(0);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  useEffect(() => {
    const checkOnboarding = async () => {
      if (user) {
        try {
          const profile = await dbService.getProfile(user.uid);
          const onboarded = profile && profile.hasOnboarded === true;
          setHasOnboarded(onboarded);

          const history = await dbService.getHistory(user.uid);
          setWatchCount(history.length);

          // Force redirect to onboarding if on other main pages
          if (!onboarded && pathname !== "/onboarding") {
            router.push("/onboarding");
          }
        } catch (error) {
          console.error("Error checking onboarding:", error);
          setHasOnboarded(true); // fallback to prevent infinite loops
        }
      }
    };

    if (user) {
      checkOnboarding();
    }
  }, [user, pathname, router]);

  if (loading || (user && hasOnboarded === null)) {
    return (
      <div className="min-h-screen bg-[#030304] flex items-center justify-center">
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-full border-t-2 border-emerald-500 animate-spin" />
          <div className="absolute inset-2 rounded-full border-b-2 border-cyan-500 animate-spin-reverse" />
        </div>
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Recommendations", href: "/recommendations", icon: Sparkles },
    { name: "Assistant", href: "/chat", icon: MessageSquare },
    { name: "Import Center", href: "/onboarding", icon: Upload },
    { name: "History", href: "/profile", icon: FileSpreadsheet },
    { name: "Wrapped", href: "/wrapped", icon: Gift },
  ];

  return (
    <div className="min-h-screen flex bg-[#030304] text-[#f4f4f6]">
      {/* Mobile Top Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-[#07070a]/90 backdrop-blur-md border-b border-white/5 px-4 flex items-center justify-between z-50">
        <div className="flex flex-col">
          <span className="font-serif font-bold text-lg text-white leading-none">CineDNA</span>
          <span className="text-[8px] text-gray-500 font-sans uppercase tracking-widest mt-0.5">Taste Intelligence</span>
        </div>
        <button
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 text-gray-400 hover:text-white"
        >
          {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 fixed top-0 bottom-0 left-0 bg-[#07070a]/95 backdrop-blur-lg border-r border-white/5 p-6 z-40">
        <div className="mb-10 px-2 space-y-1.5">
          <div className="font-serif font-bold text-2xl tracking-tight text-white block leading-none">
            CineDNA
          </div>
          <div className="text-[10px] text-gray-500 font-sans uppercase tracking-widest font-bold">
            Taste Intelligence
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map(item => {
            const active = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link key={item.name} href={item.href} className="block">
                <span
                  className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-red-950/20 to-red-900/5 border-l-2 border-red-600 text-white font-semibold shadow-inner"
                      : "text-gray-400 hover:text-white hover:bg-white/5"
                  }`}
                >
                  <Icon className={`w-5 h-5 ${active ? "text-red-500" : "text-gray-400"}`} />
                  {item.name}
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto pt-6 border-t border-white/5 space-y-4 font-sans">
          {/* User profile & level badges */}
          <div className="p-3 bg-white/[0.02] border border-white/5 rounded-2xl space-y-3">
            <div className="flex items-center gap-3">
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "User"}
                  className="w-10 h-10 rounded-full border border-white/10"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-red-600 to-rose-700 flex items-center justify-center text-xs font-black uppercase text-white shadow-lg shadow-red-950/20">
                  {user.email?.slice(0, 2)}
                </div>
              )}
              <div className="truncate max-w-[130px]">
                <p className="text-xs font-black text-white truncate">{user.displayName || "Alex Mercer"}</p>
                <p className="text-[10px] text-red-500 font-bold uppercase tracking-widest mt-0.5">
                  {watchCount < 3
                    ? "Cinema Novice"
                    : watchCount < 6
                    ? "Auteur Apprentice"
                    : watchCount < 12
                    ? "Golden Lens"
                    : "Cinema Alchemist"}
                </p>
              </div>
            </div>

            {/* XP Level progress bar */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[8px] uppercase tracking-wider font-black text-gray-500">
                <span>LVL {Math.floor(watchCount / 3) + 1}</span>
                <span>{watchCount * 120} XP</span>
              </div>
              <div className="h-1 w-full bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-red-600 to-rose-500 rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, watchCount === 0 ? 0 : ((watchCount % 3) / 3) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Theme Switch Control */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-white/[0.01] border border-white/[0.03] text-[9px] font-sans text-gray-400 font-bold">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse border-glow-red" />
              <span className="uppercase tracking-wider">Cinematic Dark</span>
            </div>
            <div className="w-8 h-4 rounded-full bg-red-950/40 border border-red-900/30 relative flex items-center px-0.5 cursor-pointer">
              <div className="w-3 h-3 rounded-full bg-red-600 absolute right-0.5 shadow-lg shadow-red-600/50" />
            </div>
          </div>

          <button
            onClick={() => logout()}
            className="flex items-center gap-4 w-full px-4 py-2.5 text-xs text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition duration-200 font-sans cursor-pointer font-bold"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 bg-black z-40 lg:hidden"
            />
            {/* Sidebar drawer */}
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.3 }}
              className="fixed top-0 bottom-0 left-0 w-64 bg-[#07070a] p-6 border-r border-white/5 z-50 lg:hidden flex flex-col"
            >
              <div className="flex items-center justify-between mb-8">
                <div className="flex flex-col">
                  <span className="font-serif font-bold text-2xl text-white leading-none">CineDNA</span>
                  <span className="text-[9px] text-gray-500 font-sans uppercase tracking-widest mt-1">Taste Intelligence</span>
                </div>
                <button onClick={() => setMobileOpen(false)} className="p-1 text-gray-400 hover:text-white">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <nav className="flex-1 space-y-1">
                {navItems.map(item => {
                  const active = pathname === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="block"
                    >
                      <span
                        className={`flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-200 cursor-pointer ${
                          active
                            ? "bg-gradient-to-r from-red-950/20 to-red-900/5 border-l-2 border-red-600 text-white font-semibold"
                            : "text-gray-400 hover:text-white hover:bg-white/5"
                        }`}
                      >
                        <Icon className={`w-5 h-5 ${active ? "text-red-500" : "text-gray-400"}`} />
                        {item.name}
                      </span>
                    </Link>
                  );
                })}
              </nav>

              <div className="mt-auto pt-6 border-t border-white/5">
                <button
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="flex items-center gap-4 w-full px-4 py-3 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition duration-200"
                >
                  <LogOut className="w-5 h-5" />
                  Logout
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-64 pt-16 lg:pt-0 min-h-screen flex flex-col relative z-30">
        <div className="flex-1 p-6 lg:p-10 max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>
    </div>
  );
};
