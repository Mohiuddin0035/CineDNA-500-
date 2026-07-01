import { NextRequest, NextResponse } from "next/server";
import { tmdbService } from "@/lib/tmdb";
import { openRouterService } from "@/lib/openrouter";
import { dbService } from "@/lib/dbService";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q");
    const userId = searchParams.get("userId");

    if (!query) {
      return NextResponse.json({ error: "Missing query parameter" }, { status: 400 });
    }

    // 1. Search TMDb
    const rawResults = await tmdbService.searchMulti(query);
    const validResults = rawResults.filter(
      item => item.media_type === "movie" || item.media_type === "tv"
    );

    if (validResults.length === 0) {
      return NextResponse.json({ results: [] });
    }

    // Slice to top 5 results for AI batch evaluation
    const topResults = validResults.slice(0, 5);

    // 2. Fetch User Profile & Analysis
    let tasteSummary = "No taste profile available yet.";
    if (userId) {
      const report = await dbService.getTasteReport(userId);
      const profile = await dbService.getProfile(userId);

      if (report) {
        tasteSummary = `
          Movie Personality: ${report.moviePersonality || ""}
          Series Personality: ${report.seriesPersonality || ""}
          Favorite Genres: ${(report.favoriteGenres || []).join(", ")}
          Least Favorite Genres: ${(report.leastFavoriteGenres || []).join(", ")}
          Favorite Actors: ${(report.favoriteActors || []).join(", ")}
          Favorite Directors: ${(report.favoriteDirectors || []).join(", ")}
          Hidden Patterns: ${report.hiddenPatterns || ""}
        `;
      } else if (profile) {
        tasteSummary = `
          Favorite Genres: ${(profile.favoriteGenres || []).join(", ")}
          Favorite Actors: ${(profile.favoriteActors || []).join(", ")}
          Favorite Directors: ${(profile.favoriteDirectors || []).join(", ")}
          Streaming Platforms: ${(profile.streamingPlatforms || []).join(", ")}
        `;
      }
    }

    // 3. Batch Call OpenRouter for Top 5
    const prompt = `
      You are an expert movie critic.
      Analyze the user's movie/TV taste profile:
      ${tasteSummary}

      Now, evaluate these 5 search results:
      ${topResults
        .map(
          (item, idx) => `
        Index: ${idx}
        ID: ${item.id}
        Title/Name: ${item.title || item.name}
        Type: ${item.media_type}
        Overview: ${item.overview || "No overview available."}
        Vote Average: ${item.vote_average}
      `
        )
        .join("\n")}

      For each, predict:
      - Compatibility score (an integer 0-100) based on how well it fits their taste profile.
      - Predicted rating (a decimal 1.0-10.0) the user would give this title.
      - A short, punchy 1-sentence explanation (max 15 words) of why they will enjoy or dislike it, mentioning specific matches (e.g. favorite actors, directors, or genres).

      Response MUST be a JSON object with this exact schema:
      {
        "evaluations": [
          {
            "id": number,
            "score": number,
            "predictedRating": number,
            "reason": string
          }
        ]
      }
    `;

    const aiResponseText = await openRouterService.generateCompletion(
      [
        { role: "system", content: "You are a movie recommendation engine that returns JSON." },
        { role: "user", content: prompt },
      ],
      true
    );

    let evaluationsMap: Record<number, { score: number; predictedRating: number; reason: string }> = {};

    try {
      const parsed = JSON.parse(aiResponseText);
      if (parsed?.evaluations && Array.isArray(parsed.evaluations)) {
        parsed.evaluations.forEach((evalItem: any) => {
          evaluationsMap[evalItem.id] = {
            score: evalItem.score || 70,
            predictedRating: evalItem.predictedRating || 7.0,
            reason: evalItem.reason || "Matches your general genre preferences.",
          };
        });
      }
    } catch (parseError) {
      console.error("Failed to parse OpenRouter search response:", parseError);
    }

    // Combine results
    const results = await Promise.all(
      validResults.map(async item => {
        const details = await tmdbService.getDetails(item.id, item.media_type!);
        const cast = details?.credits?.cast?.slice(0, 5) || [];
        const crew = details?.credits?.crew?.filter(c => c.job === "Director" || c.job === "Writer") || [];
        const trailer = details?.videos?.results?.find(v => v.type === "Trailer" && v.site === "YouTube")?.key || null;
        
        // Extract streaming platforms for US region
        const providersObj = details?.["watch/providers"]?.results?.US;
        const streamingProviders = providersObj?.flatrate || [];

        const aiEval = evaluationsMap[item.id] || {
          score: Math.round(70 + (item.vote_average || 0) * 2), // baseline fallback
          predictedRating: parseFloat((5 + (item.vote_average || 0) / 2).toFixed(1)),
          reason: "Aligns well with public ratings and trending content.",
        };

        return {
          id: item.id,
          title: item.title || item.name,
          media_type: item.media_type,
          poster_path: item.poster_path,
          backdrop_path: item.backdrop_path,
          overview: item.overview,
          release_date: item.release_date || item.first_air_date,
          vote_average: item.vote_average,
          vote_count: item.vote_count,
          cast,
          crew,
          trailer,
          streamingProviders,
          aiScore: aiEval.score,
          predictedRating: aiEval.predictedRating,
          aiReason: aiEval.reason,
        };
      })
    );

    return NextResponse.json({ results });
  } catch (error) {
    console.error("Search API failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
