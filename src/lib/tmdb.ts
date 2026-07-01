import { config } from "./config";

const BASE_URL = "https://api.themoviedb.org/3";

// Helper for making authenticated requests to TMDb
async function tmdbFetch<T>(endpoint: string, params: Record<string, string> = {}): Promise<T | null> {
  try {
    const url = new URL(`${BASE_URL}${endpoint}`);
    Object.entries(params).forEach(([key, val]) => url.searchParams.append(key, val));

    const res = await fetch(url.toString(), {
      headers: {
        Authorization: `Bearer ${config.tmdb.readAccessToken}`,
        Accept: "application/json",
      },
      next: { revalidate: 3600 }, // Cache results for 1 hour
    });

    if (!res.ok) {
      console.error(`TMDb API Error [${res.status}]: ${res.statusText} on ${endpoint}`);
      return null;
    }

    return await res.json();
  } catch (error) {
    console.error(`TMDb Fetch failed for ${endpoint}:`, error);
    return null;
  }
}

export interface TMDbMediaItem {
  id: number;
  title?: string;
  name?: string;
  media_type?: "movie" | "tv";
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date?: string;
  first_air_date?: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  genre_ids?: number[];
}

export interface CreditMember {
  id: number;
  name: string;
  character?: string;
  job?: string;
  department?: string;
  profile_path: string | null;
}

export interface VideoItem {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
}

export interface ProviderItem {
  provider_id: number;
  provider_name: string;
  logo_path: string;
}

export interface WatchProviders {
  flatrate?: ProviderItem[];
  rent?: ProviderItem[];
  buy?: ProviderItem[];
}

export interface MediaDetails {
  id: number;
  title?: string;
  name?: string;
  media_type: "movie" | "tv";
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date?: string;
  first_air_date?: string;
  runtime?: number;
  episode_run_time?: number[];
  vote_average: number;
  vote_count: number;
  genres: { id: number; name: string }[];
  credits?: {
    cast: CreditMember[];
    crew: CreditMember[];
  };
  videos?: {
    results: VideoItem[];
  };
  "watch/providers"?: {
    results: Record<string, { link: string; flatrate?: ProviderItem[]; rent?: ProviderItem[]; buy?: ProviderItem[] }>;
  };
}

export const tmdbService = {
  // Search movies and TV shows
  async searchMulti(query: string, page = 1): Promise<TMDbMediaItem[]> {
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>("/search/multi", {
      query,
      page: page.toString(),
      include_adult: "false",
    });
    return data?.results || [];
  },

  // Get details for a specific media item (movie or tv)
  async getDetails(id: number, type: "movie" | "tv"): Promise<MediaDetails | null> {
    const data = await tmdbFetch<any>(`/${type}/${id}`, {
      append_to_response: "credits,videos,watch/providers",
    });
    if (!data) return null;
    return {
      ...data,
      media_type: type,
    };
  },

  // Get trending titles (day or week)
  async getTrending(timeWindow: "day" | "week" = "day"): Promise<TMDbMediaItem[]> {
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>(`/trending/all/${timeWindow}`);
    return (data?.results || []).map(item => ({
      ...item,
      media_type: item.media_type || "movie", // default if missing
    }));
  },

  // Get new releases (movies recently released)
  async getNewReleases(): Promise<TMDbMediaItem[]> {
    const today = new Date().toISOString().split("T")[0];
    const pastMonth = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>("/discover/movie", {
      "primary_release_date.gte": pastMonth,
      "primary_release_date.lte": today,
      sort_by: "primary_release_date.desc",
    });
    return (data?.results || []).map(item => ({ ...item, media_type: "movie" }));
  },

  // Get upcoming titles
  async getUpcoming(): Promise<TMDbMediaItem[]> {
    const today = new Date().toISOString().split("T")[0];
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>("/discover/movie", {
      "primary_release_date.gte": today,
      sort_by: "popularity.desc",
    });
    return (data?.results || []).map(item => ({ ...item, media_type: "movie" }));
  },

  // Curated lists
  async getHiddenGems(): Promise<TMDbMediaItem[]> {
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>("/discover/movie", {
      "vote_average.gte": "7.8",
      "vote_count.gte": "50",
      "vote_count.lte": "800",
      sort_by: "vote_average.desc",
    });
    return (data?.results || []).map(item => ({ ...item, media_type: "movie" }));
  },

  async getUnderrated(): Promise<TMDbMediaItem[]> {
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>("/discover/movie", {
      "vote_average.gte": "7.0",
      "vote_count.gte": "20",
      "popularity.lte": "15",
      sort_by: "vote_average.desc",
    });
    return (data?.results || []).map(item => ({ ...item, media_type: "movie" }));
  },

  async getCriticallyAcclaimed(): Promise<TMDbMediaItem[]> {
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>("/discover/movie", {
      "vote_average.gte": "8.1",
      "vote_count.gte": "1500",
      sort_by: "popularity.desc",
    });
    return (data?.results || []).map(item => ({ ...item, media_type: "movie" }));
  },

  // Get watch providers for US/global region
  async getWatchProviders(type: "movie" | "tv" = "movie"): Promise<ProviderItem[]> {
    const data = await tmdbFetch<{ results: ProviderItem[] }>(`/watch/providers/${type}`, {
      watch_region: "US",
    });
    // Return top 25 popular streaming providers
    return (data?.results || []).slice(0, 25);
  },

  // Find a movie by title and year (for CSV matching / normalization)
  async findMediaByTitle(title: string, year?: number, type: "movie" | "tv" = "movie"): Promise<TMDbMediaItem | null> {
    const cleanTitle = title.trim();
    const params: Record<string, string> = { query: cleanTitle };
    if (year) {
      if (type === "movie") params.primary_release_year = year.toString();
      else params.first_air_date_year = year.toString();
    }
    const data = await tmdbFetch<{ results: TMDbMediaItem[] }>(`/search/${type}`, params);
    if (data && data.results.length > 0) {
      return data.results[0];
    }
    // Fallback: search without year if matching failed
    if (year) {
      const fallbackData = await tmdbFetch<{ results: TMDbMediaItem[] }>(`/search/${type}`, { query: cleanTitle });
      if (fallbackData && fallbackData.results.length > 0) {
        return fallbackData.results[0];
      }
    }
    return null;
  }
};
