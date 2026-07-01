import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const LOCAL_DB_PATH = path.join(process.cwd(), ".local_db.json");

function readDb(): any {
  try {
    if (!fs.existsSync(LOCAL_DB_PATH)) {
      fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify({ users: {} }, null, 2));
      return { users: {} };
    }
    const data = fs.readFileSync(LOCAL_DB_PATH, "utf8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading JSON database:", err);
    return { users: {} };
  }
}

function writeDb(dbData: any) {
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(dbData, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing JSON database:", err);
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const type = searchParams.get("type");

    if (!userId || !type) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    const db = readDb();
    const userNode = db.users?.[userId] || {};

    if (type === "profile") {
      return NextResponse.json(userNode.profile || null);
    } else if (type === "history") {
      return NextResponse.json(Object.values(userNode.history || {}));
    } else if (type === "watchlist") {
      return NextResponse.json(Object.values(userNode.watchlist || {}));
    } else if (type === "taste_report") {
      return NextResponse.json(userNode.analysis?.taste_report || null);
    } else if (type === "recs_cache") {
      return NextResponse.json(userNode.recommendations_cache?.latest || null);
    } else if (type === "collections_cache") {
      return NextResponse.json(userNode.recommendations_cache?.collections || null);
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (error) {
    console.error("Fallback DB GET Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId, type, data } = await req.json();

    if (!userId || !type) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    const db = readDb();
    if (!db.users) db.users = {};
    if (!db.users[userId]) db.users[userId] = {};

    const userNode = db.users[userId];

    if (type === "profile") {
      userNode.profile = { ...(userNode.profile || {}), ...data };
    } else if (type === "history_item") {
      if (!userNode.history) userNode.history = {};
      userNode.history[data.imdbId] = data;
    } else if (type === "history_batch") {
      if (!userNode.history) userNode.history = {};
      const batchItems = Array.isArray(data) ? data : [];
      batchItems.forEach((item: any) => {
        userNode.history[item.imdbId] = item;
      });
    } else if (type === "watchlist_item") {
      if (!userNode.watchlist) userNode.watchlist = {};
      userNode.watchlist[data.id] = data;
    } else if (type === "taste_report") {
      if (!userNode.analysis) userNode.analysis = {};
      userNode.analysis.taste_report = data;
    } else if (type === "recs_cache") {
      if (!userNode.recommendations_cache) userNode.recommendations_cache = {};
      userNode.recommendations_cache.latest = data;
    } else if (type === "collections_cache") {
      if (!userNode.recommendations_cache) userNode.recommendations_cache = {};
      userNode.recommendations_cache.collections = data;
    } else {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    writeDb(db);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Fallback DB POST Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { userId, type, id } = await req.json();

    if (!userId || !type) {
      return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
    }

    const db = readDb();
    const userNode = db.users?.[userId];

    if (!userNode) {
      return NextResponse.json({ success: true });
    }

    if (type === "history_item") {
      if (userNode.history && userNode.history[id]) {
        delete userNode.history[id];
      }
    } else if (type === "watchlist_item") {
      if (userNode.watchlist && userNode.watchlist[id]) {
        delete userNode.watchlist[id];
      }
    } else if (type === "wipe") {
      db.users[userId] = {
        profile: { hasOnboarded: false },
        history: {},
        analysis: {},
        watchlist: {},
        recommendations_cache: {},
      };
    } else {
      return NextResponse.json({ error: "Invalid type" }, { status: 400 });
    }

    writeDb(db);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Fallback DB DELETE Error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
