import { NextRequest, NextResponse } from "next/server";
import { tmdbService, TMDbMediaItem } from "@/lib/tmdb";
import { openRouterService } from "@/lib/openrouter";
import { dbService } from "@/lib/dbService";

interface RecommendationCache {
  recommendations: any[];
  generatedAt: string;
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

    // 1. Check Cache first
    const cache = await dbService.getRecsCache(userId);
    
    // Check if user has imported new data or updated profile since last cache generation
    const needsRefreshFlag = userData.needsRecRefresh === true;

    if (!forceRefresh && !needsRefreshFlag && cache) {
      const cacheDate = new Date(cache.generatedAt);
      const isExpired = Date.now() - cacheDate.getTime() > 24 * 60 * 60 * 1000; // 24 hours expiry
      
      if (!isExpired && cache.recommendations?.length > 0) {
        return NextResponse.json({ recommendations: cache.recommendations, source: "cache" });
      }
    }

    // 2. Generate new recommendations
    // Fetch watched history
    // Fetch watched history
    const history = await dbService.getHistory(userId);
    const watchedTitles = new Set<string>();
    const watchedImdbIds = new Set<string>();
    history.forEach(d => {
      if (d.title) watchedTitles.add(d.title.toLowerCase().trim());
      if (d.imdbId) watchedImdbIds.add(d.imdbId.toLowerCase().trim());
    });

    // Fetch user taste profile
    const report = await dbService.getTasteReport(userId);
    let tasteSummary = "";
    let favoriteGenres: string[] = [];

    if (report) {
      const r = report;
      favoriteGenres = r.favoriteGenres || [];
      tasteSummary = `
        Movie Personality: ${r.moviePersonality || ""}
        Series Personality: ${r.seriesPersonality || ""}
        Favorite Genres: ${(r.favoriteGenres || []).join(", ")}
        Least Favorite Genres: ${(r.leastFavoriteGenres || []).join(", ")}
        Favorite Actors: ${(r.favoriteActors || []).join(", ")}
        Favorite Directors: ${(r.favoriteDirectors || []).join(", ")}
        Favorite Languages: ${(r.favoriteLanguages || []).join(", ")}
        Favorite Countries: ${(r.favoriteCountries || []).join(", ")}
        Hidden Patterns: ${r.hiddenPatterns || ""}
      `;
    } else {
      // Manual profile fallback
      favoriteGenres = userData.favoriteGenres || [];
      tasteSummary = `
        Favorite Genres: ${(userData.favoriteGenres || []).join(", ")}
        Favorite Actors: ${(userData.favoriteActors || []).join(", ")}
        Favorite Directors: ${(userData.favoriteDirectors || []).join(", ")}
        Favorite Languages: ${(userData.favoriteLanguages || []).join(", ")}
        Favorite Countries: ${(userData.favoriteCountries || []).join(", ")}
        Favorite Themes: ${(userData.favoriteThemes || []).join(", ")}
      `;
    }

    // 3. Collect candidates from TMDb
    let candidatesPool: TMDbMediaItem[] = [];

    // Category 1: Trending Weekly
    const trending = await tmdbService.getTrending("week");
    candidatesPool = candidatesPool.concat(trending);

    // Category 2: Hidden Gems
    const hiddenGems = await tmdbService.getHiddenGems();
    candidatesPool = candidatesPool.concat(hiddenGems);

    // Category 3: New Releases
    const releases = await tmdbService.getNewReleases();
    candidatesPool = candidatesPool.concat(releases);

    // Filter out watched titles immediately in code (so we don't present watched titles to the LLM)
    const filteredCandidatesMap = new Map<number, TMDbMediaItem>();
    
    candidatesPool.forEach(item => {
      const title = (item.title || item.name || "").toLowerCase().trim();
      // Match title or check if we have it in watched list
      if (!watchedTitles.has(title) && !filteredCandidatesMap.has(item.id)) {
        filteredCandidatesMap.set(item.id, item);
      }
    });

    const uniqueCandidates = Array.from(filteredCandidatesMap.values()).slice(0, 15);

    if (uniqueCandidates.length === 0) {
      // Fallback if everyone is watched
      return NextResponse.json({ recommendations: [], message: "Congratulations! You have watched everything in our pool." });
    }

    // 4. Send clean candidates pool to OpenRouter
    const prompt = `
      You are CineDNA, an advanced AI movie recommendation engine.
      Analyze the user's cinema profile:
      ${tasteSummary}

      From the following list of candidate movies/TV shows, select the 6 BEST titles that match the user's taste and have NEVER been watched by them.
      Candidates list:
      ${uniqueCandidates
        .map(
          (c, idx) => `
        Index: ${idx}
        ID: ${c.id}
        Title/Name: ${c.title || c.name}
        Type: ${c.media_type || "movie"}
        Overview: ${c.overview || "No overview available."}
        Vote Average: ${c.vote_average}
        Genres: ${c.genre_ids ? c.genre_ids.join(", ") : "Unknown"}
      `
        )
        .join("\n")}

      For each of the 6 selected titles, generate a highly personalized, compelling, and cinematic explanation of why it was recommended (e.g. "Because you loved Prisoners, Zodiac and Se7en. This perfectly matches your preference for slow-burning crime thrillers").
      Never generate generic summaries. Highlight actors, directors, or thematic alignment with their profile.

      Return a JSON object with this exact schema:
      {
        "selections": [
          {
            "id": number,
            "title": "string",
            "type": "movie" | "tv",
            "reason": "string"
          }
        ]
      }
    `;

    const aiResponseText = await openRouterService.generateCompletion(
      [
        { role: "system", content: "You are a movie recommendation system that outputs JSON." },
        { role: "user", content: prompt },
      ],
      true
    );

    let selections: any[] = [];
    try {
      const parsed = JSON.parse(aiResponseText);
      selections = parsed.selections || [];
    } catch (err) {
      console.error("Failed to parse OpenRouter recommendations:", err, aiResponseText);
      // Fallback selection from the pool
      selections = uniqueCandidates.slice(0, 6).map(c => ({
        id: c.id,
        title: c.title || c.name,
        type: c.media_type || "movie",
        reason: "Recommended based on your favorite genres and general cinematic themes.",
      }));
    }

    // Fetch details for each selection from TMDb to have posters, backdrops, genres, etc.
    const recommendations = await Promise.all(
      selections.map(async (sel: any) => {
        const details = await tmdbService.getDetails(sel.id, sel.type);
        return {
          id: sel.id,
          title: sel.title,
          type: sel.type,
          reason: sel.reason,
          poster_path: details?.poster_path || null,
          backdrop_path: details?.backdrop_path || null,
          overview: details?.overview || "",
          release_date: details?.release_date || details?.first_air_date || "",
          vote_average: details?.vote_average || 0,
          genres: details?.genres?.map(g => g.name) || [],
        };
      })
    );

    // 5. Cache recommendations and reset needsRecRefresh flag
    await dbService.setRecsCache(userId, {
      recommendations,
      generatedAt: new Date().toISOString(),
    });
    
    await dbService.setProfile(userId, { needsRecRefresh: false });

    return NextResponse.json({ recommendations, source: "ai" });
  } catch (error) {
    console.error("Recommendations API failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
