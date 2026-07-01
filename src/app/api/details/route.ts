import { NextRequest, NextResponse } from "next/server";
import { tmdbService } from "@/lib/tmdb";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const type = searchParams.get("type") as "movie" | "tv";

    if (!id || !type) {
      return NextResponse.json({ error: "Missing id or type parameter" }, { status: 400 });
    }

    const details = await tmdbService.getDetails(Number(id), type);
    if (!details) {
      return NextResponse.json({ error: "Details not found" }, { status: 404 });
    }

    const cast = details.credits?.cast?.slice(0, 6) || [];
    const crew = details.credits?.crew?.filter(c => c.job === "Director" || c.job === "Writer") || [];
    const trailer = details.videos?.results?.find(v => v.type === "Trailer" && v.site === "YouTube")?.key || null;
    
    // US region providers
    const providersObj = details["watch/providers"]?.results?.US;
    const streamingProviders = providersObj?.flatrate || [];

    return NextResponse.json({
      id: details.id,
      title: details.title || details.name,
      overview: details.overview,
      release_date: details.release_date || details.first_air_date,
      vote_average: details.vote_average,
      genres: details.genres?.map(g => g.name) || [],
      cast,
      crew,
      trailer,
      streamingProviders
    });
  } catch (error) {
    console.error("Details API failed:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
