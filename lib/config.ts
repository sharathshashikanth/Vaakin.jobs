// All app constants live here. Nothing language-specific is hardcoded in components.

export const config = {
  appName: "Vaakin.jobs",

  // Daily resume limit: OFF for the hackathon. Flip `enabled` (or the env var) to turn it on.
  dailyLimit: {
    enabled: process.env.NEXT_PUBLIC_DAILY_LIMIT_ENABLED === "true",
    resumesPerDay: 5,
  },

  // The saved resume. The PDF is drawn at a fixed width so it looks the same whichever phone made it.
  // The image is WhatsApp Status size (9:16): drawn at statusWidthPx x statusHeightPx, saved at
  // imagePixelRatio times that (360 x 640 x 3 = 1080 x 1920).
  resume: {
    fileWidthPx: 560,
    statusWidthPx: 360,
    statusHeightPx: 640,
    imagePixelRatio: 3,
    // A long resume is shrunk to fit the Status picture. Below this text size "About me" is left out first.
    statusMinTextScale: 0.85,
    // The PDF / image is made in the background this long after the resume shows or changes, so Share opens at once.
    prepareDelayMs: 700,
  },

  // Hidden safety cap on /api/extract so nobody can burn the AI key.
  rateLimit: {
    windowMs: 60_000,
    maxRequests: 60,
  },

  // When the AI is busy or failing (e.g. the provider's per-minute limit), the app asks one item at a time,
  // then quietly tries the AI again after this long.
  aiBusyRetryMs: 2 * 60_000,

  // The small "Welcome back, Ravi" note for a returning person disappears by itself after this long.
  welcomeNoteMs: 5_000,

  // AI settings live in config/ai.json (secrets in .env).

  // UI text: locales/en.json is the source; other languages come from locales/<code>.json
  // or are translated by the configured AI and cached.
  i18n: {
    localesDir: "locales",
    sourceLang: "en", // the language locales/en.json is written in: used as is, never translated
    batchSize: 120,
    // Messages that also show the English text underneath, so anyone (e.g. judges) understands them.
    alsoInEnglish: ["noKey", "noKeyHint", "trySample", "useMine", "sampleExit"],
    keepAsIs: ["Key not set", "Wispr Flow", "Vaakin.jobs", "Built using Vaakin.jobs", "PDF", "JSON", "AI", "Google", "Chrome", "OpenStreetMap", "WhatsApp"],
  },

  voice: {
    failuresBeforeFallback: 3, // after this many failed tries, show number pad / options / typing
    maxListenMs: 30_000,
  },

  // Prompt strategy for the voice loop: ask for everything first, then the missing items.
  promptStrategy: "hybrid" as "hybrid" | "one-by-one",
  missingItemsPerPrompt: 8, // how many missing items to name in the "I still need" line

  phone: { digits: 10, countryCode: "+91" },

  jobs: {
    distanceOptionsKm: [5, 10, 25],
    defaultDistanceKm: 5,
    openingsToShow: 3,
    placesToShow: 2, // nearby places listed on the Jobs tab (the chosen skill's places first)
    shiftOptions: ["any", "day", "night"] as const,
    showProfileExport: false, // "Download my profile (JSON)": off for now, for a future portal integration
  },

  places: {
    // Places are searched within the distance chosen in the Jobs filter (km); this caps it.
    maxRadiusKm: 25,
    maxResults: 5,
    cacheMs: 60 * 60 * 1000,
    nominatimUrl: "https://nominatim.openstreetmap.org/search",
    // OpenStreetMap place search (Overpass). The free public servers are often busy or down, so all of these are
    // asked at once and the first good answer is used. Add or remove servers here (they must hold India's data).
    overpassUrls: [
      "https://overpass-api.de/api/interpreter",
      "https://overpass.kumi.systems/api/interpreter",
      "https://overpass.private.coffee/api/interpreter",
    ],
    userAgent: "Vaakin.jobs prototype (hackathon)",
    timeoutMs: 8000,
    failCacheMs: 5 * 60_000, // after the map service fails, use sample places at once for this long
    // Buttons on each place: open it on a map, and search for it. {lat}/{lon}: the place; {query}: name + town.
    mapUrl: "https://www.google.com/maps/search/?api=1&query={lat},{lon}",
    webSearchUrl: "https://www.google.com/search?q={query}",
  },

  // Job-site searches, built from English job keywords + the place. Each site lists addresses in order
  // of preference; the first one whose {placeholders} are all known is used. Add or remove a site here.
  // {keywords}/{place}: words joined with "+"; {keywordsSlug}/{firstKeywordSlug}/{placeSlug}: lowercase-with-hyphens;
  // {siteCity}: the site's own city name from data/towns.json ("sites"), when known.
  searchLinks: [
    { id: "google", label: "Google", urls: ["https://www.google.com/search?q={keywords}+jobs+in+{place}&ibp=htl;jobs"] },
    // Apna has no search address that takes any job word (its ?keyword= is ignored, and its job pages exist
    // only for some words), so its jobs are found through a Google search limited to apna.co.
    { id: "apna", label: "Apna", urls: ["https://www.google.com/search?q={keywords}+jobs+in+{place}+site%3Aapna.co"] },
    // Naukri addresses need English words; when the job words are in another script, all jobs in the place.
    { id: "naukri", label: "Naukri", urls: ["https://www.naukri.com/{keywordsSlug}-jobs-in-{placeSlug}", "https://www.naukri.com/jobs-in-{placeSlug}", "https://www.naukri.com/jobs"] },
    { id: "indeed", label: "Indeed", urls: ["https://in.indeed.com/jobs?q={keywords}&l={place}"] },
  ],

} as const;

export type Shift = (typeof config.jobs.shiftOptions)[number];
