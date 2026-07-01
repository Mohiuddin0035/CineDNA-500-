# 🎬 CineDNA — AI-Powered Cinema Taste Companion

CineDNA is a premium, interactive web application that acts as a personal cinematic taste psychologist and dashboard. Inspired by features like Spotify Wrapped, CineDNA analyzes a user's movie and TV watch history to generate statistical breakdowns, identify watch patterns, build a custom "Cinema DNA" profile, and provide interactive AI-guided recommendations.

---

## 📌 Table of Contents
1. [Core Features](#-core-features)
2. [Tech Stack](#-tech-stack)
3. [Architecture Overview](#-architecture-overview)
4. [Getting Started & Configuration](#-getting-started--configuration)
5. [Handover Debugging Guide (Known Issues)](#-handover-debugging-guide-known-issues)
6. [Future Roadmaps & Improvements](#-future-roadmaps--improvements)

---

## 🚀 Core Features

### 1. Interactive Onboarding
*   **Watch History Import:** Supports importing standard IMDb ratings/watchlist exports in both `.csv` and `.xlsx` (Excel) formats.
*   **Manual Profiling:** If a user doesn't have an export, they can manually rate seed movies and select favorite genres, directors, actors, themes, and streaming platforms to seed their profile.

### 2. Cinema DNA Dashboard
*   **Interactive Visual Analytics:** Rich dashboard widgets using **Recharts** displaying:
    *   Movie vs. TV show distribution.
    *   Star rating frequency (1-10 scale).
    *   Top genres alongside their frequency and average user ratings.
    *   Release decade distributions (dating back to the 1920s).
    *   Year-over-year watch activity.
*   **AI-Generated Personality Profile:** A detailed, narrative-style report describing the user's cinema personality (e.g., *The Existential Cinephile*, *The Binge-Watching Detective*), favorite countries, cinema languages, hidden watch habits, and custom trivia.

### 3. Smart Movie Recommendations
*   Highly personalized, multi-criteria recommendation lists matching user tastes with titles available on their favorite streaming services.
*   Resolves and displays movie/show posters dynamically using the TMDb API.

### 4. Interactive AI Chat
*   A dedicated conversational agent that knows the user's watch history. Users can ask for custom watchlists, discuss themes, or query specific recommendations.

### 5. CineDNA Wrapped
*   A gorgeous, animated storytelling deck presenting all-time or yearly watch stats in a responsive, slide-after-slide cinematic layout.

---

## 🛠️ Tech Stack

*   **Framework:** [Next.js 16 (App Router)](https://nextjs.org/) + React 19 + TypeScript
*   **Styling & Animation:** Tailwind CSS v4 + [Framer Motion](https://www.framer.com/motion/)
*   **Visualizations:** [Recharts](https://recharts.org/)
*   **APIs:**
    *   **TMDb API:** Movie metadata, search endpoints, and poster assets.
    *   **OpenRouter API:** Primary LLM client powering AI insights and chat (`openai/gpt-4o`).
    *   **Google Gemini API:** Direct API integrations acting as a seamless fallback.
*   **Database & Auth System:** Dual-database architecture:
    *   **Primary DB:** [Firebase Authentication](https://firebase.google.com/) and [Firestore](https://firebase.google.com/docs/firestore).
    *   **Local DB Fallback:** A JSON file-based database (`.local_db.json`) used when Firestore is not configured, when offline, or when Firestore calls fail.

---

## 🏗️ Architecture Overview

The repository is structured logically around the Next.js App Router paradigm:

```
CineDNA/
├── src/
│   ├── app/                      # App router page structures
│   │   ├── api/                  # Backend endpoints
│   │   │   ├── analyze/          # Computes stats and requests AI taste reports
│   │   │   ├── chat/             # Handles conversation with LLM
│   │   │   ├── fallback-db/      # Manipulates local JSON database fallback
│   │   │   └── search/           # Connects to TMDb for title searching
│   │   ├── chat/                 # AI Chat UI page
│   │   ├── dashboard/            # Interactive charts and reports
│   │   ├── onboarding/           # Onboarding, CSV upload, manual profile UI
│   │   ├── wrapped/              # Spotify-Wrapped style review pages
│   │   └── page.tsx              # Landing Page
│   ├── components/               # Shareable components (e.g., Sidebar)
│   ├── context/                  # AuthContext for Auth status tracking
│   └── lib/                      # Core business logic / service layers
│       ├── config.ts             # Central configuration module
│       ├── dbService.ts          # Dual-DB adapters (Firestore <-> local JSON)
│       ├── firebase.ts           # Firebase connection setup
│       ├── importer.ts           # CSV/Excel parsing and normalization logic
│       ├── openrouter.ts         # LLM completion client with fallback handlers
│       └── tmdb.ts               # TMDb fetch integrations
├── .local_db.json                # Local JSON fallback store (auto-generated)
├── config.txt                    # Project key repository (development keys)
└── package.json                  # Dependencies and execution commands
```

### Key Integrations to Highlight:
*   [dbService.ts](file:///c:/Users/user/Desktop/Projects/CineDNA/src/lib/dbService.ts): Standardizes database queries (CRUD). If Firestore queries fail (e.g., permissions, offline, no configuration), `dbService` catches the exception and routes the query to the fallback endpoints at `/api/fallback-db`.
*   [openrouter.ts](file:///c:/Users/user/Desktop/Projects/CineDNA/src/lib/openrouter.ts): Connects to OpenRouter. If the account runs out of credits (status code `402` or `429`), it transparently switches to the direct Gemini API (if `GEMINI_API_KEY` is in `.env`) or falling back to the OpenRouter Gemini free tier (`google/gemini-2.5-flash:free`).

---

## ⚙️ Getting Started & Configuration

### 1. Environment Configuration
Create a `.env.local` file in the root directory based on `.env.example`. Make sure you fill in the keys:
```bash
# Firebase Credentials
NEXT_PUBLIC_FIREBASE_API_KEY=your_firebase_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_firebase_auth_domain
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_firebase_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_firebase_storage_bucket
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_firebase_messaging_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_firebase_app_id
NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_firebase_measurement_id

# OpenRouter Configuration (Primary LLM Engine)
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openai/gpt-4o

# Direct Gemini API (Backup LLM Engine)
GEMINI_API_KEY=your_gemini_api_key

# TMDb Movie Metadata API
TMDB_API_KEY=your_tmdb_api_key
TMDB_READ_ACCESS_TOKEN=your_tmdb_read_access_token
```

> [!NOTE]
> For local development, working development API keys can be found inside the temporary reference file: `config.txt` at the root directory.

### 2. Running Locally
Install the dependencies and start the development server:
```bash
# Install dependencies
npm install

# Start Next.js development server
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) to access the application.

---

## ⚠️ Handover Debugging Guide (Known Issues)

The previous development team left a critical bug in the onboarding replacement flow that needs to be addressed before production deployment:

### 🚨 The "Replacing Previous Records" Infinite Freeze Bug

#### **Symptom:**
When a user uploads a new watch history file (IMDb CSV/Excel) and selects **"Replace"** mode, the UI displays the screen `"DECODING YOUR CINEMA DNA" -> "Replacing previous records..."` with a progress bar that freezes indefinitely.

#### **Root Cause Analysis:**
The freeze is caused by a double failure involving Firebase Security Rules and synchronous local file I/O operations:

1.  **Firebase Security Rules Failure:**
    *   In [page.tsx (onboarding)](file:///c:/Users/user/Desktop/Projects/CineDNA/src/app/onboarding/page.tsx), when in `replace` mode, the app fetches all previous watch history records:
        ```typescript
        const hist = await dbService.getHistory(user.uid);
        const deletePromises = hist.map(item => dbService.deleteHistoryItem(user.uid, item.imdbId));
        await Promise.all(deletePromises);
        ```
    *   The Firestore database currently has strict security rules that **do not grant deletion permissions** for document paths under `/users/{userId}/history/{imdbId}`.
    *   This throws a `FirebaseError: Missing or insufficient permissions.` on every delete attempt.
2.  **Local API Concurrency Flood (The Bottleneck):**
    *   When Firestore deletes fail, the exception is caught, and the service falls back to calling the local fallback DB endpoint:
        ```typescript
        // In dbService.ts:deleteHistoryItem
        if (typeof window !== "undefined") {
          await deleteFallbackDb(userId, "history_item", imdbId);
        }
        ```
    *   If a user has 500+ history records, `Promise.all` fires **500+ concurrent HTTP DELETE requests** to `/api/fallback-db` from the browser.
    *   In the fallback endpoint [route.ts](file:///c:/Users/user/Desktop/Projects/CineDNA/src/app/api/fallback-db/route.ts), each incoming DELETE request executes **synchronous, blocking file reads and writes** on `.local_db.json`:
        ```typescript
        const db = readDb(); // fs.readFileSync (Synchronous, blocking)
        // ... modifications
        writeDb(db);        // fs.writeFileSync (Synchronous, blocking)
        ```
    *   Flooding the node server with hundreds of concurrent synchronous file-system read/write operations results in intense file lock contention, memory bottlenecks, and network request timeouts. The browser blocks indefinitely waiting for the socket flood to resolve, freezing the onboarding UI.

#### **Recommended Fixes:**
*   **Fix Firestore Rules:** Update security rules in your Firebase Console to explicitly grant auth-authenticated owners delete permission:
    ```javascript
    match /users/{userId}/history/{imdbId} {
      allow read, write, delete: if request.auth != null && request.auth.uid == userId;
    }
    ```
*   **Leverage Fallback "Wipe" API:** The fallback database API in [route.ts](file:///c:/Users/user/Desktop/Projects/CineDNA/src/app/api/fallback-db/route.ts) already supports a `"wipe"` action that clears the user's history in a single write operation. Instead of calling `deleteHistoryItem` in a loop, update the onboarding service to wipe the history in a single endpoint call, or implement a single bulk-delete request.
*   **Chunk client-side calls:** Avoid firing hundreds of parallel promises directly using `Promise.all`. Batch client-side network requests in smaller chunks (e.g., 20 at a time) or rewrite the flow to use Firestore's `writeBatch` class.

---

## 📈 Future Roadmaps & Improvements

*   **Streaming Platform Deep Linking:** Incorporate JustWatch or TMDB streaming provider link mappings directly to open the movie in the user's local streaming service.
*   **Asynchronous AI Report Worker:** Offload the taste generation prompting to a background job or serverless queue so the client does not wait for a synchronous 15-second response during onboarding.
*   **Shared Wrapped Reports:** Allow users to export social media graphics of their Cinema DNA (e.g., a downloadable PNG card of their movie personality).
