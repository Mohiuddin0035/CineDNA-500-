import Papa from "papaparse";
import * as XLSX from "xlsx";

export interface NormalizedMediaItem {
  imdbId: string; // e.g. "tt0111161"
  title: string;
  type: "movie" | "tv";
  userRating?: number;
  imdbRating?: number;
  year?: number;
  runtime?: number;
  genres: string[];
  watchDate?: string;
  directors: string[];
  poster_path?: string;
}

export interface ImportPreview {
  totalMovies: number;
  totalTVSeries: number;
  totalRatings: number;
  duplicateCount: number;
  invalidCount: number;
  items: NormalizedMediaItem[];
}

// Normalize IMDb "Title Type" to CineDNA "movie" or "tv"
function normalizeTitleType(typeStr: string): "movie" | "tv" {
  const t = (typeStr || "").toLowerCase();
  if (
    t.includes("episode") ||
    t.includes("series") ||
    t.includes("show") ||
    t.includes("miniseries")
  ) {
    return "tv";
  }
  return "movie"; // Default to movie (e.g. short, tvMovie, video, movie)
}

// Clean and normalize strings (e.g. titles, directors)
function cleanString(str: any): string {
  if (str === null || str === undefined) return "";
  return String(str).trim();
}

function parseGenres(genreStr: any): string[] {
  if (!genreStr) return [];
  return String(genreStr)
    .split(",")
    .map(g => g.trim())
    .filter(g => g.length > 0);
}

function parseDirectors(dirStr: any): string[] {
  if (!dirStr) return [];
  return String(dirStr)
    .split(",")
    .map(d => d.trim())
    .filter(d => d.length > 0);
}

export const dataImporter = {
  async parseFile(fileBuffer: ArrayBuffer, fileName: string): Promise<ImportPreview> {
    const isCsv = fileName.toLowerCase().endsWith(".csv");
    let rawRows: any[] = [];

    if (isCsv) {
      const decoder = new TextDecoder("utf-8");
      const text = decoder.decode(fileBuffer);
      const parsed = Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
      });
      rawRows = parsed.data;
    } else {
      // Excel parsing
      const workbook = XLSX.read(fileBuffer, { type: "array" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      rawRows = XLSX.utils.sheet_to_json(worksheet);
    }

    const items: NormalizedMediaItem[] = [];
    let duplicateCount = 0;
    let invalidCount = 0;
    const seenIds = new Set<string>();

    for (const row of rawRows) {
      // Standard IMDb fields are: Const (IMDb ID), Title, Title Type, Your Rating, Date Rated, Year, Runtime (mins), Genres, Directors, IMDb Rating
      // We will look for flexible mappings in case headers vary slightly
      const constKey = Object.keys(row).find(k => k.toLowerCase() === "const" || k.toLowerCase() === "id") || "Const";
      const titleKey = Object.keys(row).find(k => k.toLowerCase() === "title" || k.toLowerCase() === "name") || "Title";
      const typeKey = Object.keys(row).find(k => k.toLowerCase() === "title type" || k.toLowerCase() === "type") || "Title Type";
      const userRatingKey = Object.keys(row).find(k => k.toLowerCase() === "your rating" || k.toLowerCase() === "rating" || k.toLowerCase() === "user rating") || "Your Rating";
      const imdbRatingKey = Object.keys(row).find(k => k.toLowerCase() === "imdb rating") || "IMDb Rating";
      const dateRatedKey = Object.keys(row).find(k => k.toLowerCase() === "date rated" || k.toLowerCase() === "created") || "Date Rated";
      const yearKey = Object.keys(row).find(k => k.toLowerCase() === "year" || k.toLowerCase() === "release date") || "Year";
      const runtimeKey = Object.keys(row).find(k => k.toLowerCase() === "runtime (mins)" || k.toLowerCase() === "runtime") || "Runtime (mins)";
      const genresKey = Object.keys(row).find(k => k.toLowerCase() === "genres" || k.toLowerCase() === "genre") || "Genres";
      const directorsKey = Object.keys(row).find(k => k.toLowerCase() === "directors" || k.toLowerCase() === "director") || "Directors";

      const imdbId = cleanString(row[constKey]);
      const title = cleanString(row[titleKey]);

      // Check validation: Must have a title and a valid IMDb ID (starts with "tt" or is alphanumeric)
      if (!title || !imdbId || imdbId.length < 3) {
        invalidCount++;
        continue;
      }

      if (seenIds.has(imdbId)) {
        duplicateCount++;
        continue;
      }

      seenIds.add(imdbId);

      const type = normalizeTitleType(cleanString(row[typeKey]));
      const userRating = row[userRatingKey] ? parseInt(row[userRatingKey], 10) : undefined;
      const imdbRating = row[imdbRatingKey] ? parseFloat(row[imdbRatingKey]) : undefined;
      const year = row[yearKey] ? parseInt(row[yearKey], 10) : undefined;
      const runtime = row[runtimeKey] ? parseInt(row[runtimeKey], 10) : undefined;
      const genres = parseGenres(row[genresKey]);
      const directors = parseDirectors(row[directorsKey]);
      
      // Watch date default to Date Rated, or today if missing
      const watchDate = row[dateRatedKey] ? cleanString(row[dateRatedKey]) : new Date().toISOString().split("T")[0];

      items.push({
        imdbId,
        title,
        type,
        userRating: isNaN(userRating as any) ? undefined : userRating,
        imdbRating: isNaN(imdbRating as any) ? undefined : imdbRating,
        year: isNaN(year as any) ? undefined : year,
        runtime: isNaN(runtime as any) ? undefined : runtime,
        genres,
        watchDate,
        directors,
      });
    }

    const totalMovies = items.filter(i => i.type === "movie").length;
    const totalTVSeries = items.filter(i => i.type === "tv").length;
    const totalRatings = items.filter(i => i.userRating !== undefined).length;

    return {
      totalMovies,
      totalTVSeries,
      totalRatings,
      duplicateCount,
      invalidCount,
      items,
    };
  },
};
