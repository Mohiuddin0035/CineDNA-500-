import { NextRequest, NextResponse } from "next/server";
import { openRouterService } from "@/lib/openrouter";
import { dbService } from "@/lib/dbService";

interface HistoryItem {
  imdbId: string;
  title: string;
  type: "movie" | "tv";
  userRating?: number;
  imdbRating?: number;
  year?: number;
  runtime?: number;
  genres: string[];
  watchDate?: string;
  directors: string[];
}

export async function POST(req: NextRequest) {
  try {
    const { userId } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    // 1. Fetch user watch history
    const history = (await dbService.getHistory(userId)) as HistoryItem[];

    // Fetch user manual profile as fallback/additional info
    const profile = await dbService.getProfile(userId);

    if (history.length === 0 && !profile) {
      return NextResponse.json({ error: "No user history or profile found" }, { status: 404 });
    }

    // 2. Pre-compute statistics (accurate statistical engine)
    const totalMovies = history.filter(i => i.type === "movie").length;
    const totalTV = history.filter(i => i.type === "tv").length;
    const itemsWithRating = history.filter(i => i.userRating !== undefined);
    const totalRatings = itemsWithRating.length;
    
    // Average rating
    const averageRating = totalRatings > 0 
      ? parseFloat((itemsWithRating.reduce((sum, i) => sum + i.userRating!, 0) / totalRatings).toFixed(1))
      : 0;

    // Rating distribution (1-10)
    const ratingDistribution: Record<number, number> = {};
    for (let r = 1; r <= 10; r++) ratingDistribution[r] = 0;
    itemsWithRating.forEach(i => {
      ratingDistribution[i.userRating!] = (ratingDistribution[i.userRating!] || 0) + 1;
    });

    // Genre stats (counts and average ratings)
    const genreCounts: Record<string, number> = {};
    const genreRatingsSum: Record<string, number> = {};
    const genreRatingsCount: Record<string, number> = {};
    
    history.forEach(i => {
      i.genres.forEach(g => {
        genreCounts[g] = (genreCounts[g] || 0) + 1;
        if (i.userRating !== undefined) {
          genreRatingsSum[g] = (genreRatingsSum[g] || 0) + i.userRating;
          genreRatingsCount[g] = (genreRatingsCount[g] || 0) + 1;
        }
      });
    });

    // Decades stats
    const decadeCounts: Record<string, number> = {};
    history.forEach(i => {
      if (i.year) {
        const decade = `${Math.floor(i.year / 10) * 10}s`;
        decadeCounts[decade] = (decadeCounts[decade] || 0) + 1;
      }
    });

    // Directors stats
    const directorCounts: Record<string, number> = {};
    history.forEach(i => {
      i.directors.forEach(d => {
        directorCounts[d] = (directorCounts[d] || 0) + 1;
      });
    });

    // Watching Activity by Year
    const activityByYear: Record<string, number> = {};
    history.forEach(i => {
      if (i.watchDate) {
        const year = i.watchDate.slice(0, 4);
        if (/^\d{4}$/.test(year)) {
          activityByYear[year] = (activityByYear[year] || 0) + 1;
        }
      }
    });

    // Format stats for AI context
    const aggregatedStatsForAI = {
      totalMovies,
      totalTV,
      totalRatings,
      averageRating,
      topGenres: Object.entries(genreCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([genre, count]) => `${genre} (${count} watched, avg rating: ${(genreRatingsSum[genre] / (genreRatingsCount[genre] || 1)).toFixed(1)})`),
      topDecades: Object.entries(decadeCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([dec, count]) => `${dec} (${count} watched)`),
      topDirectors: Object.entries(directorCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([dir, count]) => `${dir} (${count} watched)`),
      recentActivity: activityByYear,
      favoritesProfile: profile ? {
        genres: profile.favoriteGenres,
        actors: profile.favoriteActors,
        directors: profile.favoriteDirectors,
        languages: profile.favoriteLanguages,
        countries: profile.favoriteCountries,
        themes: profile.favoriteThemes,
      } : null,
    };

    // 3. Call OpenRouter to write qualitative analysis
    const prompt = `
      You are CineDNA, an advanced cinematic AI taste psychologist.
      You are analyzing a user's movie and TV watch history. Here are the calculated stats:
      ${JSON.stringify(aggregatedStatsForAI, null, 2)}

      Please write a highly customized, sophisticated, and cinematic taste analysis report. 
      The report should read like a premium personality profile (like Spotify Wrapped meets high-end film criticism). Explain the reasoning behind your conclusions in a personal, story-like way (e.g., "You consistently rate slow-burning thrillers higher than loud action spectacles, suggesting you value writing and suspense over special effects").
      Avoid dry statistics where possible; explain the "why".

      Return a JSON object with this exact schema:
      {
        "moviePersonality": "A detailed, custom title and paragraph describing their movie viewing profile (e.g., 'The Existential Cinephile').",
        "seriesPersonality": "A detailed, custom title and paragraph describing their TV show profile (e.g., 'The Binge-Watching Detective').",
        "favoriteGenres": ["String list of 3 favorite genres based on counts and ratings"],
        "leastFavoriteGenres": ["String list of 2 least favorite or underrepresented genres"],
        "favoriteActors": ["List of 3 favorite actors inferred from history/profile"],
        "favoriteDirectors": ["List of 3 favorite directors inferred from history/profile"],
        "favoriteWriters": ["List of 3 screenwriters/writers they would love based on their style"],
        "favoriteCountries": ["List of 2 favorite filmmaking countries based on preferences"],
        "favoriteLanguages": ["List of 2 favorite cinema languages"],
        "favoriteDecades": ["List of 2 favorite cinema decades"],
        "hiddenPatterns": "A deep analysis of their underlying watch habits (e.g. 'You tend to watch heavy psychological dramas in autumn but binge lightweight sitcoms during summer')",
        "interestingFacts": ["A list of 3 fascinating facts about their viewing history"],
        "funStatistics": ["A list of 3 funny, witty statistical summaries of their taste"],
        "aiInsights": "A concluding piece of advice or summary about what makes their cinema DNA unique."
      }
    `;

    const responseText = await openRouterService.generateCompletion(
      [
        { role: "system", content: "You are a cinematic taste analysis agent who outputs JSON." },
        { role: "user", content: prompt },
      ],
      true
    );

    let parsedReport = {};
    try {
      parsedReport = JSON.parse(responseText);
    } catch (err) {
      console.error("Failed to parse OpenRouter analyze response:", err, responseText);
      // Create fallback structure
      parsedReport = {
        moviePersonality: "The Cinephile",
        seriesPersonality: "The Investigator",
        favoriteGenres: profile?.favoriteGenres || ["Drama", "Thriller"],
        leastFavoriteGenres: ["Romance"],
        favoriteActors: profile?.favoriteActors || ["Christian Bale"],
        favoriteDirectors: profile?.favoriteDirectors || ["Christopher Nolan"],
        favoriteWriters: ["Charlie Kaufman"],
        favoriteCountries: profile?.favoriteCountries || ["United States"],
        favoriteLanguages: profile?.favoriteLanguages || ["English"],
        favoriteDecades: ["2010s"],
        hiddenPatterns: "You tend to rate dark dramas highly while avoiding generic romances.",
        interestingFacts: ["You enjoy watching thriller films during late nights."],
        funStatistics: ["Your favorite director appears in 15% of your total watch history."],
        aiInsights: "Your taste profile shows a strong interest in story-driven cinema.",
      };
    }

    // 4. Combine statistical engine data with AI qualitative report
    const fullTasteReport = {
      ...parsedReport,
      totalMovies,
      totalTV,
      totalRatings,
      averageRating,
      ratingDistribution,
      genreCounts,
      genreRatingsSum,
      decadeCounts,
      directorCounts,
      activityByYear,
      generatedAt: new Date().toISOString(),
    };

    // Save to Firestore / Fallback
    await dbService.setTasteReport(userId, fullTasteReport);

    return NextResponse.json(fullTasteReport);
  } catch (error) {
    console.error("Analyze API failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
