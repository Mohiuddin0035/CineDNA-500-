import { db } from "./firebase";
import { doc, getDoc, setDoc, collection, getDocs, deleteDoc, writeBatch } from "firebase/firestore";

// Safe dynamic imports for server-side Node modules
let fs: any = null;
let path: any = null;
let LOCAL_DB_PATH = "";

if (typeof window === "undefined") {
  try {
    fs = require("fs");
    path = require("path");
    LOCAL_DB_PATH = path.join(process.cwd(), ".local_db.json");
  } catch (e) {
    console.error("Failed to load Node filesystem modules:", e);
  }
}

// Local JSON File DB helper (Server-side fallback)
function readLocalFileDb(): any {
  if (!fs) return {};
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify({ users: {} }, null, 2));
      return { users: {} };
    }
    const data = fs.readFileSync(LOCAL_DB_PATH, "utf8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading local JSON database:", err);
    return { users: {} };
  }
}

function writeLocalFileDb(dbData: any) {
  if (!fs) return;
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(dbData, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing to local JSON database:", err);
  }
}

// Client-side HTTP helpers for fallback synchronization
async function fetchFallbackDb(userId: string, type: string): Promise<any> {
  try {
    const res = await fetch(`/api/fallback-db?userId=${userId}&type=${type}`);
    if (res.ok) return await res.json();
  } catch (e) {
    console.error("fetchFallbackDb error:", e);
  }
  return null;
}

async function postFallbackDb(userId: string, type: string, data: any): Promise<void> {
  try {
    await fetch("/api/fallback-db", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, type, data }),
    });
  } catch (e) {
    console.error("postFallbackDb error:", e);
  }
}

async function deleteFallbackDb(userId: string, type: string, id?: any): Promise<void> {
  try {
    await fetch("/api/fallback-db", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, type, id }),
    });
  } catch (e) {
    console.error("deleteFallbackDb error:", e);
  }
}

// Strip undefined values to prevent Firestore crashes
function sanitizeForFirestore(data: any): any {
  if (data === undefined) return null;
  if (data === null) return null;
  if (Array.isArray(data)) {
    return data.map(sanitizeForFirestore);
  }
  if (typeof data === "object") {
    const clean: any = {};
    for (const key in data) {
      if (data[key] !== undefined) {
        clean[key] = sanitizeForFirestore(data[key]);
      }
    }
    return clean;
  }
  return data;
}

export const dbService = {
  // 1. User Profile Operations
  async getProfile(userId: string): Promise<any | null> {
    try {
      const snap = await getDoc(doc(db, "users", userId));
      if (snap.exists()) return snap.data();
    } catch (err) {
      console.warn("Firestore profile read failed, using fallback database:", err);
    }
    
    // Fallback
    if (typeof window !== "undefined") {
      return await fetchFallbackDb(userId, "profile");
    } else {
      const fileDb = readLocalFileDb();
      return fileDb.users?.[userId]?.profile || null;
    }
  },

  async setProfile(userId: string, data: any): Promise<void> {
    try {
      const cleanData = sanitizeForFirestore(data);
      await setDoc(doc(db, "users", userId), cleanData, { merge: true });
      return;
    } catch (err) {
      console.warn("Firestore profile write failed, writing to fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "profile", data);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      fileDb.users[userId].profile = { ...fileDb.users[userId].profile, ...data };
      writeLocalFileDb(fileDb);
    }
  },

  // 2. Watch History Operations
  async getHistory(userId: string): Promise<any[]> {
    try {
      const snap = await getDocs(collection(db, "users", userId, "history"));
      const items: any[] = [];
      snap.forEach(d => items.push(d.data()));
      if (items.length > 0) return items;
    } catch (err) {
      console.warn("Firestore history read failed, using fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      return (await fetchFallbackDb(userId, "history")) || [];
    } else {
      const fileDb = readLocalFileDb();
      return Object.values(fileDb.users?.[userId]?.history || {});
    }
  },

  async saveHistoryItem(userId: string, item: any): Promise<void> {
    try {
      const cleanItem = sanitizeForFirestore(item);
      await setDoc(doc(db, "users", userId, "history", item.imdbId), cleanItem);
      return;
    } catch (err) {
      console.warn("Firestore history save failed, saving to fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "history_item", item);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      if (!fileDb.users[userId].history) fileDb.users[userId].history = {};
      fileDb.users[userId].history[item.imdbId] = item;
      writeLocalFileDb(fileDb);
    }
  },

  async saveHistoryBatch(userId: string, items: any[]): Promise<void> {
    try {
      const batch = writeBatch(db);
      items.forEach(item => {
        const cleanItem = sanitizeForFirestore(item);
        batch.set(doc(db, "users", userId, "history", item.imdbId), cleanItem);
      });
      await batch.commit();
      return;
    } catch (err) {
      console.warn("Firestore batch write failed, writing to fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "history_batch", items);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      if (!fileDb.users[userId].history) fileDb.users[userId].history = {};
      items.forEach(item => {
        fileDb.users[userId].history[item.imdbId] = item;
      });
      writeLocalFileDb(fileDb);
    }
  },

  async deleteHistoryItem(userId: string, imdbId: string): Promise<void> {
    try {
      await deleteDoc(doc(db, "users", userId, "history", imdbId));
      return;
    } catch (err) {
      console.warn("Firestore history delete failed, removing from fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await deleteFallbackDb(userId, "history_item", imdbId);
    } else {
      const fileDb = readLocalFileDb();
      if (fileDb.users?.[userId]?.history?.[imdbId]) {
        delete fileDb.users[userId].history[imdbId];
        writeLocalFileDb(fileDb);
      }
    }
  },

  // 3. AI Taste Analysis report
  async getTasteReport(userId: string): Promise<any | null> {
    try {
      const snap = await getDoc(doc(db, "users", userId, "analysis", "taste_report"));
      if (snap.exists()) return snap.data();
    } catch (err) {
      console.warn("Firestore report read failed, fetching from fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      return await fetchFallbackDb(userId, "taste_report");
    } else {
      const fileDb = readLocalFileDb();
      return fileDb.users?.[userId]?.analysis?.taste_report || null;
    }
  },

  async setTasteReport(userId: string, data: any): Promise<void> {
    try {
      const cleanData = sanitizeForFirestore(data);
      await setDoc(doc(db, "users", userId, "analysis", "taste_report"), cleanData);
      return;
    } catch (err) {
      console.warn("Firestore report write failed, saving to fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "taste_report", data);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      if (!fileDb.users[userId].analysis) fileDb.users[userId].analysis = {};
      fileDb.users[userId].analysis.taste_report = data;
      writeLocalFileDb(fileDb);
    }
  },

  // 4. Watchlist Operations
  async getWatchlist(userId: string): Promise<any[]> {
    try {
      const snap = await getDocs(collection(db, "users", userId, "watchlist"));
      const items: any[] = [];
      snap.forEach(d => items.push(d.data()));
      if (items.length > 0) return items;
    } catch (err) {
      console.warn("Firestore watchlist read failed, using fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      return (await fetchFallbackDb(userId, "watchlist")) || [];
    } else {
      const fileDb = readLocalFileDb();
      return Object.values(fileDb.users?.[userId]?.watchlist || {});
    }
  },

  async setWatchlistItem(userId: string, item: any): Promise<void> {
    try {
      const cleanItem = sanitizeForFirestore(item);
      await setDoc(doc(db, "users", userId, "watchlist", String(item.id)), cleanItem);
      return;
    } catch (err) {
      console.warn("Firestore watchlist write failed, writing to fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "watchlist_item", item);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      if (!fileDb.users[userId].watchlist) fileDb.users[userId].watchlist = {};
      fileDb.users[userId].watchlist[item.id] = item;
      writeLocalFileDb(fileDb);
    }
  },

  async deleteWatchlistItem(userId: string, id: number): Promise<void> {
    try {
      await deleteDoc(doc(db, "users", userId, "watchlist", String(id)));
      return;
    } catch (err) {
      console.warn("Firestore watchlist delete failed, deleting from fallback:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await deleteFallbackDb(userId, "watchlist_item", id);
    } else {
      const fileDb = readLocalFileDb();
      if (fileDb.users?.[userId]?.watchlist?.[id]) {
        delete fileDb.users[userId].watchlist[id];
        writeLocalFileDb(fileDb);
      }
    }
  },

  // 5. Caches: Recommendations & Collections
  async getRecsCache(userId: string): Promise<any | null> {
    try {
      const snap = await getDoc(doc(db, "users", userId, "recommendations_cache", "latest"));
      if (snap.exists()) return snap.data();
    } catch (err) {
      console.warn("Firestore recs cache read failed:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      return await fetchFallbackDb(userId, "recs_cache");
    } else {
      const fileDb = readLocalFileDb();
      return fileDb.users?.[userId]?.recommendations_cache?.latest || null;
    }
  },

  async setRecsCache(userId: string, data: any): Promise<void> {
    try {
      const cleanData = sanitizeForFirestore(data);
      await setDoc(doc(db, "users", userId, "recommendations_cache", "latest"), cleanData);
      return;
    } catch (err) {
      console.warn("Firestore recs cache write failed:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "recs_cache", data);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      if (!fileDb.users[userId].recommendations_cache) fileDb.users[userId].recommendations_cache = {};
      fileDb.users[userId].recommendations_cache.latest = data;
      writeLocalFileDb(fileDb);
    }
  },

  async getCollectionsCache(userId: string): Promise<any | null> {
    try {
      const snap = await getDoc(doc(db, "users", userId, "recommendations_cache", "collections"));
      if (snap.exists()) return snap.data();
    } catch (err) {
      console.warn("Firestore collections cache read failed:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      return await fetchFallbackDb(userId, "collections_cache");
    } else {
      const fileDb = readLocalFileDb();
      return fileDb.users?.[userId]?.recommendations_cache?.collections || null;
    }
  },

  async setCollectionsCache(userId: string, data: any): Promise<void> {
    try {
      const cleanData = sanitizeForFirestore(data);
      await setDoc(doc(db, "users", userId, "recommendations_cache", "collections"), cleanData);
      return;
    } catch (err) {
      console.warn("Firestore collections cache write failed:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await postFallbackDb(userId, "collections_cache", data);
    } else {
      const fileDb = readLocalFileDb();
      if (!fileDb.users) fileDb.users = {};
      if (!fileDb.users[userId]) fileDb.users[userId] = {};
      if (!fileDb.users[userId].recommendations_cache) fileDb.users[userId].recommendations_cache = {};
      fileDb.users[userId].recommendations_cache.collections = data;
      writeLocalFileDb(fileDb);
    }
  },

  // 6. User Wipe Data
  async wipeUser(userId: string): Promise<void> {
    try {
      const collectionsToWipe = ["history", "watchlist", "analysis", "recommendations_cache"];
      for (const col of collectionsToWipe) {
        const snap = await getDocs(collection(db, "users", userId, col));
        const batch = writeBatch(db);
        snap.forEach(d => batch.delete(doc(db, "users", userId, col, d.id)));
        await batch.commit();
      }
      await setDoc(doc(db, "users", userId), { hasOnboarded: false });
      return;
    } catch (err) {
      console.warn("Firestore wipe user failed, wiping fallback database:", err);
    }

    // Fallback
    if (typeof window !== "undefined") {
      await deleteFallbackDb(userId, "wipe");
    } else {
      const fileDb = readLocalFileDb();
      if (fileDb.users && fileDb.users[userId]) {
        fileDb.users[userId] = {
          profile: { hasOnboarded: false },
          history: {},
          analysis: {},
          watchlist: {},
          recommendations_cache: {},
        };
        writeLocalFileDb(fileDb);
      }
    }
  }
};
