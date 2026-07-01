import { NextRequest, NextResponse } from "next/server";
import { tmdbService } from "@/lib/tmdb";
import { openRouterService } from "@/lib/openrouter";
import { dbService } from "@/lib/dbService";

interface CollectionItem {
  id: number;
  title: string;
  type: "movie" | "tv";
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
}

interface SmartCollection {
  name: string;
  description: string;
  items: CollectionItem[];
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get("userId");
    const forceRefresh = searchParams.get("refresh") === "true";

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const userData = await dbService.getProfile(userId);
    if (!userData) {
      return NextResponse.json({ error: "User profile not found" }, { status: 404 });
    }

    // Check collections cache
    const cache = await dbService.getCollectionsCache(userId);
    const needsRefreshFlag = userData.needsRecRefresh === true;

    if (!forceRefresh && !needsRefreshFlag && cache) {
      const cacheDate = new Date(cache.generatedAt);
      const isExpired = Date.now() - cacheDate.getTime() > 48 * 60 * 60 * 1000; // 48 hours expiry
      if (!isExpired && cache.collections?.length > 0) {
        return NextResponse.json({ collections: cache.collections, source: "cache" });
      }
    }

    // Generate Collections using OpenRouter
    // 1. Fetch watched items
    const history = await dbService.getHistory(userId);
    const watchedList: string[] = [];
    const highlyRatedList: string[] = [];
    
    history.forEach(data => {
      if (data.title) {
        watchedList.push(data.title);
        if (data.userRating && data.userRating >= 8) {
          highlyRatedList.push(`${data.title} (${data.type}, rated ${data.userRating}/10)`);
        }
      }
    });

    // Fetch user profile report
    const report = await dbService.getTasteReport(userId);
    let favoriteGenres = ["Thriller", "Drama", "Sci-Fi"];
    let tasteSummary = "Likes high-quality cinema.";

    if (report) {
      favoriteGenres = report.favoriteGenres || favoriteGenres;
      tasteSummary = `Favorite Genres: ${favoriteGenres.join(", ")}, Personality: ${report.moviePersonality || ""}`;
    }

    // 2. Define collection prompts
    const prompt = `
      You are CineDNA, a premium cinematic curator.
      Analyze the user's favorites and highly rated list:
      Highly Rated Watched: [${highlyRatedList.slice(0, 30).join(", ")}]
      General preferences: ${tasteSummary}

      Generate 3 thematic, highly customized collections for this user.
      Examples of theme names:
      - "Because You Loved [One of their highly rated movies/TV]"
      - "Mind-Bending Masterpieces"
      - "Sleek Korean Thrillers"
      - "Weekend binge: Fast-Paced TV"
      - "Must Watch Before You Die"
      - "Survival Stories"
      - "One Night Marathons"

      Choose titles that are NOT in their watched list:
      [${watchedList.slice(0, 100).join(", ")}]

      Return a JSON object with this exact schema:
      {
        "collections": [
          {
            "name": "Collection Theme Name",
            "description": "Short, elegant description of the theme and why it was curated for them.",
            "titles": [
              { "name": "Title of Movie/Show 1", "type": "movie" | "tv" },
              { "name": "Title of Movie/Show 2", "type": "movie" | "tv" },
              { "name": "Title of Movie/Show 3", "type": "movie" | "tv" },
              { "name": "Title of Movie/Show 4", "type": "movie" | "tv" }
            ]
          }
        ]
      }
    `;

    const aiResponseText = await openRouterService.generateCompletion(
      [
        { role: "system", content: "You are a cinema collection curator that outputs JSON." },
        { role: "user", content: prompt },
      ],
      true
    );

    let parsedCollections: any[] = [];
    try {
      const parsed = JSON.parse(aiResponseText);
      parsedCollections = parsed.collections || [];
    } catch (err) {
      console.error("Failed to parse collections AI response:", err, aiResponseText);
      // Fallback
      parsedCollections = [
        {
          name: "Mind-Bending Masterpieces",
          description: "Curated because you appreciate complex narrative structures and deep writing.",
          titles: [
            { name: "Inception", type: "movie" },
            { name: "Coherence", type: "movie" },
            { name: "Interstellar", type: "movie" },
            { name: "Mr. Robot", type: "tv" },
          ],
        },
      ];
    }

    // 3. Resolve titles to TMDb items
    const collections: SmartCollection[] = [];

    for (const coll of parsedCollections) {
      const items: CollectionItem[] = [];
      for (const t of coll.titles || []) {
        const match = await tmdbService.findMediaByTitle(t.name, undefined, t.type);
        if (match) {
          items.push({
            id: match.id,
            title: match.title || match.name || t.name,
            type: t.type,
            poster_path: match.poster_path,
            backdrop_path: match.backdrop_path,
            vote_average: match.vote_average,
          });
        }
      }

      if (items.length > 0) {
        collections.push({
          name: coll.name,
          description: coll.description,
          items,
        });
      }
    }

    // 4. Cache collections
    await dbService.setCollectionsCache(userId, {
      collections,
      generatedAt: new Date().toISOString(),
    });

    return NextResponse.json({ collections, source: "ai" });
  } catch (error) {
    console.error("Collections API failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
