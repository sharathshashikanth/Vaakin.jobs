# Vaakin.jobs

**Speak your details, get a resume, share it, and find jobs near you.**

A voice-first resume builder for people who are not comfortable typing in English: blue- and grey-collar workers, homemakers going back to work, Tier 2/3 and rural job seekers, and people with visual or motor disabilities. People speak naturally, even mixing languages in one sentence. The app pulls out only the details it needs, asks for whatever is still missing, and builds a one-page resume plus a WhatsApp-status image. It then shows matching jobs and places nearby that may hire.

Languages: Kannada, Hindi, Telugu, Tamil, Malayalam, Bengali and English (set in `config/languages.json`). All screen text appears in the chosen language.

Built for the Wispr × Scaler **Build for Bharat** hackathon (Round 2 prototype).

---

## Run it (one command)

Needs **Docker** (Docker Desktop on Windows or Mac) and **Git**. Nothing else: no Node.js, no `.env`, no keys, no folders to create.

```bash
git clone https://github.com/sharath1995/vaakin-jobs.git   # creates the vaakin-jobs folder
cd vaakin-jobs
docker compose up
```

Open **http://localhost:3000**. The first start builds the app (a few minutes).

- **Already have the folder?** Don't clone again (that would make a second `vaakin-jobs` inside it). Go into it and update instead: `cd vaakin-jobs`, then `git pull` and `docker compose up --build`.
- **Port 3000 busy?** Stop whatever uses it, or change `"3000:3000"` to `"3001:3000"` in `docker-compose.yml` and open http://localhost:3001.
- **Stop it:** press Ctrl + C, then `docker compose down`.
- After changing the code or `.env`, run `docker compose up --build` to rebuild.

No secret keys are needed to start. Without an AI key the app shows **"key not set"** and asks for one item at a time. Everything else (resume, PDF, image, sharing, jobs, places, sample mode) still works.

### Turn on automatic reading (optional)

```bash
cp .env.example .env      # Windows: copy .env.example .env
# open .env, replace the AI_MODEL and AI_API_KEY placeholders, save
# (leave AI_BASE_URL as it is: "your-..." placeholders count as not set)
docker compose up --build
```

**Getting a free Gemini key:** sign in at [aistudio.google.com](https://aistudio.google.com), choose **Get API key → Create API key**, and paste it after `AI_API_KEY=` in `.env`. Also set `AI_MODEL` to a Gemini model ID (no model is hardcoded): copy one from the model list in AI Studio, for example a Flash or Flash-Lite model. We tested with Gemini Flash-Lite. `.env` is listed in `.gitignore` and `.dockerignore`, so the key is never committed or copied into the image.

All environment variables (every one is optional; `.env.example` has them all with placeholder values):

| Variable | Needed for | Meaning |
|---|---|---|
| `AI_PROVIDER` | AI reading | `gemini` (default), `openai` (any OpenAI-compatible API) or `anthropic` |
| `AI_MODEL` | AI reading | Model name for that provider (needed with a key, unless `config/ai.json` sets a `defaultModel`) |
| `AI_API_KEY` | AI reading | Your API key. It stays on the server and is never sent to the browser. Without it the app shows "key not set". |
| `AI_BASE_URL` | Optional | Another endpoint (proxy, self-hosted or compatible server) |
| `NEXT_PUBLIC_DAILY_LIMIT_ENABLED` | Optional | `true` turns on the daily resume limit (off by default). Fixed at build time. |

No other keys are used: maps and places come from OpenStreetMap, which needs no key.

The AI is never hardcoded:

- **Switch AI:** change `AI_PROVIDER` / `AI_MODEL` in `.env`. There's no code change and no rebuild with `npm run dev`. With Docker, restart it.
- **Tune it:** default provider, endpoints, temperature, token limit, timeout and retries are in `config/ai.json`.
- **Add a provider:** any service that speaks the OpenAI, Gemini or Anthropic request format needs only a new entry in `config/ai.json` (for example Groq or OpenRouter with `"format": "openai"`).
- **No AI library is installed:** the app uses plain HTTPS calls through one small adapter file (`lib/ai/provider.ts`).

### Without Docker

```bash
npm install
npm run dev        # http://localhost:3000
```

---

## How it works

```
Phone / browser                                Server (Next.js API routes)
───────────────                                ───────────────────────────
Mic (Web Speech API) or Wispr Flow  ──text──▶  POST /api/extract ──▶ AI provider (Gemini by default)
typing into the box                            · prompt built from the field config
                                               · reply checked with zod, values cleaned
Item tiles, "Is your X Y?" check     ◀─JSON──  · phone digits, years, lists, skill tags
Resume PDF / image, QR, Share, Listen          GET /api/status  (is a key set?)
(made on the phone, saved on the phone)        GET /api/jobs    (JobSource: sample data today)
Jobs + Places that may hire          ◀──────   GET /api/places  (OpenStreetMap, cached)
```

1. **Speak.** The user says everything at once, or taps one item. Speech becomes text in the browser (Web Speech API), or Wispr Flow types straight into the box.
2. **Save answer.** `/api/extract` asks the AI to return only cleaned values (for example just "Ravi Kumar" from "my name is Ravi Kumar"). The server checks the reply against a schema, fixes phone numbers and drops anything unexpected. Name, phone and place get a **Yes / Edit** check.
3. **Missing items.** The prompt names only what is still missing. After 3 failed tries, the phone number gets a number pad, experience and education get option buttons, and other items switch to typing.
4. **Resume.** A one-page resume in PDF form (about 100 KB) and a 1080×1920 image for a WhatsApp status, both with a QR code for the contact details. Share uses the phone's share sheet, with download or copy as the fallback. **Listen** reads it aloud in the chosen language, or says so when the phone has no voice for that language.
5. **Find Matching Jobs.** The filter row shows the person's own skills from the resume; pick one and a distance (5 / 10 / 25 km). The tab shows the best 3 sample openings near the user, one-tap searches on job sites (Google, Apna, Naukri, Indeed) and 2 **Nearby places that may hire** from OpenStreetMap.

### What happens when something fails

| Dependency | Used for | If it is missing or down |
|---|---|---|
| AI provider (Gemini by default) | Reading spoken answers | "Key not set" banner. The app asks one item at a time and cleans answers with simple rules (digits, years, lists). Option buttons and a number pad still work. |
| Browser speech recognition | Voice to text | The text box stays. Wispr Flow dictation or typing works the same way. |
| Microphone permission / in-app browser | Voice | Clear notice plus typing. In-app browsers get an "Open in Chrome" link. |
| OpenStreetMap (Nominatim, Overpass) | Place lookup, nearby businesses | Several public Overpass servers are asked at once and the first good answer wins (list in `lib/config.ts`). Offline town list for coordinates, sample places as the fallback, 1-hour cache; after a failure, sample places are used at once for 5 minutes. |
| AI busy (provider limit, timeout) | Reading a whole sentence | "The AI is busy right now, so let's go one by one". The words stay in the box, one-item answers use the simple rules, and the AI is tried again after 2 minutes. |
| Network | Everything on the server | Offline notice. Answers already saved stay on the phone. |
| Phone share sheet | Sharing the file | Downloads the file or copies the text instead. |
| Too many requests | Protecting the AI key | Hidden per-user cap (60 a minute) on `/api/extract`. |

---

## Project map

```
app/
  page.tsx, layout.tsx, globals.css   UI entry and design tokens (colours, fonts)
  api/extract/route.ts                speech text → cleaned resume values
  api/status/route.ts                 is the AI configured?
  api/jobs/route.ts                   matching openings (merges all JobSources)
  api/places/route.ts                 nearby places that may hire
  api/i18n/route.ts                   screen text for a language (file, then AI translation)
components/
  AppProvider.tsx                     all app state and actions (one place)
  Shell.tsx                           phone tabs layout / wide two-pane layout
  speak/ resume/ jobs/                one folder per screen; swap freely
lib/
  config.ts                           every limit, URL and switch
  fields.ts                           reads config/fields.json and config/skill-tags.json
  i18n/index.ts, i18n/server.ts       loads text: ready-made file → AI translation → English source
  ai/provider.ts, ai/prompt.ts        pluggable AI providers; prompts filled from config/prompts.json
  schema.ts, extract.ts               validation and cleaning
  jobs/JobSource.ts, sampleSource.ts  job provider interface + sample implementation
  places/osm.ts, geo.ts               OpenStreetMap lookups with cache and fallbacks
  api.ts                              the only file the UI uses to call the server
config/                               languages, resume items, skill tags, prompts, theme
locales/                              screen text (en.json source + optional ready translations)
data/                                 sample jobs, sample places, sample profile, towns
```

### Nothing is hardcoded: change things without touching code

| What | Where |
|---|---|
| Languages offered (name, script font, speech code) | `config/languages.json` |
| Screen text (source) | `locales/en.json` |
| Ready-made translations (optional) | `locales/<code>.json` |
| Resume items (order, checks, fallbacks, AI hints, word limits) | `config/fields.json` |
| Which answers get an "is this right?" check when there is no AI (`confirmWithoutAi`) | `config/fields.json` |
| Greetings and small talk to skip when there is no AI (`smallTalk`) | `locales/<code>.json` |
| Lead-in words to strip ("my name is"...) per language | `locales/<code>.json` keys `f.<field>.fillers` |
| Skill tags for matching (keywords, map filters) | `config/skill-tags.json` |
| AI instructions (extraction, translation) | `config/prompts.json` |
| Fonts | `config/theme.json` + `config/languages.json` |
| AI provider, model, key | `.env` |
| AI defaults, endpoints, tuning | `config/ai.json` |
| Limits, URLs, switches | `lib/config.ts` |

**How translations work:** `/api/i18n?lang=<code>` returns the screen text for a language. It uses `locales/<code>.json` if present, and the configured AI translates anything missing from `locales/en.json`. Translations are checked (every `{placeholder}` must survive) and cached on the server and on the phone. To add a language, add one line to `config/languages.json`. With an AI key, its text is translated automatically the first time someone picks it. Without a key, missing text shows the English source.
- **Daily resume limit:** off for the hackathon. Set `dailyLimit.enabled` in `lib/config.ts` or `NEXT_PUBLIC_DAILY_LIMIT_ENABLED=true`.
- **Real job portal:** implement `JobSource` and add it to `SOURCES` in `app/api/jobs/route.ts`. Today it's a sample list; tomorrow it's a portal adapter.

### Voice extraction tests

With the app running (and an AI key in `.env` for the full set):

```bash
npm run test:voice              # checks http://localhost:3000
npm run test:voice -- http://localhost:3100
```

It sends real-world answers to `/api/extract` and prints PASS or FAIL. The answers cover noisy or garbled speech, Kannada+English and Tamil+Telugu mixing, irrelevant talk, age given instead of experience, and wrong answers to a question. The cases are in `scripts/voice-tests.json`; add your own there.

### Try a sample

**Try a sample** (in the "key not set" notice, and in the profile button at the top right) fills in a sample profile so the whole flow can be seen in seconds. Error messages appear only when a real problem happens (no speech, mic blocked, offline, no key, share fails, no results and so on).

---

## Privacy

There's no login. The resume is kept only in the browser's local storage on the user's device, and **Clear my data** removes it. Only the words of an answer are sent to the AI provider. Every job and place shown is **sample data** unless it comes from OpenStreetMap, and the app never sends anything to a real employer.

Map data © OpenStreetMap contributors.

---

## Copyright

© 2026 Sharath Kumar S. All rights reserved.

This code is shared publicly for the Wispr × Scaler **Build for Bharat** hackathon, so it can be viewed and run for judging. It is not licensed for reuse, redistribution or commercial use without written permission.
