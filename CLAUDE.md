# Vaakin.jobs — project guide

Read this first when continuing or rebuilding the app. The README is for judges and users; this file is for whoever works on the code next (a person or an AI assistant).

## What it is
A voice-first resume builder for Indian blue- and grey-collar workers. The user speaks in their own language, gets a one-page resume (PDF / image / WhatsApp share), then sees hyperlocal jobs and nearby places that may hire.
Built for the Wispr × Scaler "Build for Bharat" hackathon, Round 2 (deadline 30 Nov 2026, 11:59 pm). Round 3 continues the same idea, so keep it extendable.

Round 2 rules the code must keep meeting:
- `docker compose up` starts it with one command, with **no keys and no .env**; the main screen must show, and features needing a key say "key not set".
- `.env.example` lists every env variable with placeholder values. Never commit `.env` or a real key. `AI_*` values starting with `placeholderPrefix` (`config/ai.json`, "your-") count as not set (`lib/ai/provider.ts`, 30 Nov), so an unedited copy of the file still shows "key not set".
- No demo/simulation tools in the app (removed 28 Nov at the owner's request): error messages show only when the real problem happens.
- `NEXT_PUBLIC_*` values are build-time, so they are passed as Docker build args in `docker-compose.yml`.
- Voice-first: users give input by voice; typing is only a fallback.

## Hard rules (from the owner)
1. **Nothing hardcoded.** No AI provider, model, language, translation, skill or word list in code. They live in `config/*.json`, `locales/*.json` and `data/*.json`.
2. **AI is pluggable.** `lib/ai/provider.ts` has adapters (gemini, openai, anthropic formats); `config/ai.json` + env vars choose one. Gemini is the default for now.
3. **Languages:** Kannada, Hindi, Telugu, Tamil, Malayalam, Bengali and English (all fully usable). Adding one = an entry in `config/languages.json` (code, native name, speech code, Noto font) + rebuild; a `locales/<code>.json` file is optional (missing text is translated by the AI and cached; with no key and no file the screens fall back to English, and English lead-in/gender/list words still work). For good no-key reading in that language, the file should also carry its word lists (`f.<item>.fillers`, `smallTalk`, `listWords`, `tag.<id>.words`, `opt.gender.<id>.words`). Tested 28 Nov by adding Gujarati temporarily.
4. **Without a key nothing may be guessed into the resume.** No-key rules ask again or ask "is this right?".
5. Messages for "key not set" and "Try a sample" show the local text **plus English** underneath (judges may not read the local language). Everything else is in the chosen language only.
6. No "Powered by Wispr Flow" in the app; the resume footer is "Built using Vaakin.jobs". The worker pictures are UI-only, never on the resume. No user photo.

## Stack and commands
Next.js 16 (App Router, `output: "standalone"`), React 19, TypeScript, zod, plain CSS (`app/globals.css`), lucide-react, html-to-image, jspdf, qrcode.
- `npm run dev` / `npm run build && npm start` / `docker compose up`
- `npm run typecheck`
- `npm run test:voice [url]` — extraction cases from `scripts/voice-tests.json` (cases marked `needsAi` are skipped with no key).
- The Dockerfile copies `locales/` and `config/` into the image (needed at runtime).

## Map of the code
| Area | Files |
|---|---|
| App state and the whole speak flow | `components/AppProvider.tsx` |
| Speak screen | `components/speak/` (PromptCard, Composer = mic + box + × clear, ItemTiles, FallbackPanel) |
| Resume screen, PDF/image, share | `components/resume/`, `lib/share.ts`, `lib/format.ts`. PDF (`ResumeView`, fixed width) and WhatsApp Status image (`StatusView`, 1080×1920) share one style; the image shrinks to fit and drops "About me" first. Sizes in `lib/config.ts` `resume`. |
| Jobs screen | `components/jobs/JobsScreen.tsx` |
| Notices / banners, help, language picker | `components/Notices.tsx`, `HelpPanel.tsx`, `LanguagePicker.tsx` |
| API routes | `app/api/{status,extract,jobs,places,i18n}` |
| AI extraction | `lib/extract.ts`, `lib/ai/provider.ts`, `lib/ai/prompt.ts`, `config/prompts.json` |
| No-key rules | `lib/basic.ts` (+ `lib/schema.ts` cleaning) |
| Resume items | `config/fields.json` via `lib/fields.ts` |
| Skill tags (job matching, OSM filters, job-site role words) | `config/skill-tags.json`; keywords per language in `locales/*.json` `tag.<id>.words` |
| Jobs | `lib/jobs/` (JobSource interface, sample source), `data/sample-jobs.json` (3 sample openings per skill tag, placed around the user's own town by dLat/dLon; `data/sample-places.json` likewise has 2 places per tag). Jobs tab shows `config.jobs.openingsToShow` (3) openings and `placesToShow` (2) places. If skill tags are added, add sample openings/places for them too. |
| Places | `lib/places/osm.ts` (OpenStreetMap Nominatim + Overpass, cached, sample fallback), `lib/geo.ts`, `data/towns.json` |
| Job-site links | `lib/config.ts` `searchLinks`, built by `lib/searchLinks.ts`: Google Jobs, Apna (a Google search limited to apna.co, because Apna has no search address that takes any job word), Naukri, Indeed. Owner: no per-site job-word lists. |
| Settings | `lib/config.ts` (daily limit flag, rate limit, distances, places, i18n) |
| Browser storage | `lib/storage.ts`, keys prefixed `vaakin:` (lang, profile, privacyOk, applied, text:<lang>); per-tab sessionStorage `vaakin:view` (`loadTab`/`saveTab`) |
| Speech | `hooks/useSpeech.ts` (Web Speech API; Wispr Flow types into the focused box) |
| Read aloud (Resume → Listen) | `lib/voice.ts`: picks a device voice for the chosen language's `speech` code; none installed → `noVoice` message, never another language's voice |

## How the flow works
- **Key set:** user can say everything at once; the AI fills any items. Then the app asks only for what's missing.
- **No key or AI failing:** one item at a time, read by `basicExtract`.
- **One item asked, with the AI (29 Nov):** the AI is told which item was asked (`prompts.json` `extractAsked`) and also gets the still-EMPTY items (`req.missing`): a short answer always goes to the asked item; another empty item is filled only when clearly said in the same answer ("...and I studied mechanical engineering" while Skills is asked → Education), and such extras ALWAYS get "Is this right?" (`lib/extract.ts`). Items already answered are never overwritten this way.
- **AI busy/failing** (provider limit, timeout): one-item answers silently use the no-key rules; a say-everything answer shows "The AI is busy right now, so let's go one by one…" — the words STAY in the box (saving fills the first item asked), the mic still works (only reading needs the AI), and typing is not pushed. The app tries the AI again after `config.aiBusyRetryMs` (2 min). When nothing is missing (sample mode, finished resume) there is no question to answer, so it says `aiDownFull` ("…tap that item below, then speak") instead.
- Name, phone and place always get "Your X: Y. Is this right?"; with no key, items with `confirmWithoutAi` (education, skills, languages) get it too.
- "Is this right?" checks are never dropped unanswered (29 Nov): if the person taps another item instead, the waiting answers keep a "?" on their tiles, are not counted in "N of 8", and their questions come back (in order) once that item is answered or closed. A new answer for a waiting item replaces its check; choosing with a button needs no check.
- After 3 failures: phone gets a number pad, other items get options or typing.
- Simpler Speak screen (29 Nov): words heard by the app's mic are saved by themselves when the mic stops (typing / Wispr Flow keep the Save answer button); the welcome note is a small pill that goes away by itself, so it never stacks with the key notice.
- Item tiles keep their words (label + value) and the progress bar. An icon-only row was tried and REJECTED by the owner: the users would not understand icons without words. Don't replace words with icons.

### No-key rules (`lib/basic.ts`)
- greetings / small talk (`smallTalk` in each locale) and lead-in words (`f.<item>.fillers`) are stripped
- the first real phrase is kept
- too long (`maxWords`) or empty → `NOT_THIS_ITEM` ("didn't sound like an answer")
- age words for experience (`f.experience.notThis`) → asked again
- experience (29 Nov): only the FIRST number is read ("one or two" was 12, "2019 and 2020" was 20192020); above `maxValue` (60, e.g. a calendar year) → asked again; 0 / Fresher (`checkZero`), two numbers, and every no-key answer (`confirmWithoutAi`) get "is this right?". A longer AI rule about school classes and ranges made Gemini drop skills in one test, so prompt rule 10 only adds one short sentence.
- lists split on commas and the language's "and" words (`listWords`)
- tidy look (29 Nov, `lib/text.ts`, with and without a key): list items are also split on sentence ends ("Designing. Wiring."), every item and text value starts with a capital and loses stray punctuation, name/place (`titleCase` in fields.json) get Title Case; the same tidy runs when values are SHOWN, so older saved answers look right; About text never gets "..". Words with no separator ("designing wiring") stay one item WITHOUT a key (could be one skill; the person sees "is this right?"); WITH a key the skills aiHint asks the AI to split skills said one after another but keep real multi-word skills ("electrical wiring", "AC repair"). Checked 29 Nov: designing wiring / driving cooking cleaning / welding painting / C programming mechanical design split; electrical wiring, house keeping, two wheeler driving, AC repair, data entry kept. The skills/education aiHints also say a course or degree they STUDIED is education, never a skill (owner saw "mechanical engineering" in skills when Skills was asked alone); "I know mechanical engineering" stays a skill.
- hesitation sounds ("ah", "hmm", "ಅ", "अं"…; `hesitations` in each locale + English) are removed before reading — with a key too: from the words sent to the AI and from its reply
- spoken numbers become digits (`numberWords` / `repeatWords` in each locale): the language's own words in its script (ಒಂದು), the same words in English letters (ondu, ek, okati…), and English number words in the local script (ಸೆವೆನ್, सेवन); Indian-script digits (೯೮…) too; "double/ಡಬಲ್ 4" = 44. Phone and years items: every number word; open answers: only runs of 3+ (a phone number), so "five years" in a sentence is left to the AI. Also applied to the AI's phone value.
- gender (choice items) is matched by words in `opt.<item>.<option>.words` of the chosen language + English ("I am female", "ನಾನು ಮಹಿಳೆ"); words of both options → asked again; then "is this right?"

### Returning user
- Opens on Resume if the resume is finished.
- Profile button at the top right (in place of "?", like a Google / Facebook account picture, `Tabs.tsx`): the person's initial in a green circle when a resume of their own is saved on this device, a plain person outline otherwise (also in the sample). It opens the profile panel (`HelpPanel.tsx`): initial + name + place · phone + "saved on this phone / in this browser on this computer", See my resume / Start a new resume (asks first); then How it works; then Try a sample / Exit.
- Wide screens (29 Nov): the profile panel opens as a small card right under the profile button, over the page (fixed, 380 px, shadow), closed by a click outside; phones keep it full width in the page.
- A small "👋 Welcome back, {name}" note shows once when the app opens with saved details and goes away by itself (`config.welcomeNoteMs`, 5 s). The earlier big Welcome-back box was replaced at the owner's request. For a fresh test, use an Incognito window.
- Past applications are remembered with their date.
- Saved details from older versions are upgraded on load (`upgradeSaved` in `lib/fields.ts`, renames in `config/fields.json` `oldValues`, e.g. gender "man" -> "male"); values that are no longer options and items that no longer exist are dropped (asked again). Damaged saved data opens as a fresh start.
- Returning-user cases checked 29 Nov: new visitor, language only, half resume with/without name, finished, finished + applied, sample then exit, Clear my data, language change, wide screen, old data, damaged data.
- No key notice when the resume is finished.

### Sample mode
- Temporary and never saved; Exit restores the user's own data.
- Kept for the same browser tab only (sessionStorage `vaakin:view` = sample mode + open tab, 29 Nov): a reload, or Back from a job site that opened in the same tab, returns to the same screen. A new tab or visit starts as usual. Links to job sites / maps open in a new tab (`target="_blank"`); this covers phones that reload the background tab.
- With no key and a full resume, speaking shows "tap an item below to change it"; the words stay in the box, and tapping an item (which clears that hint) then Save reads them for that item with "is this right?". With a key, a sentence changes any items (in memory only) with the usual checks. Checked 29 Nov, both ways.
- In sample mode the Resume tab shows "Use my own details" instead of New resume / Clear my data: those wiped the person's OWN saved resume and applications while they thought they were clearing the sample (found and fixed 29 Nov). Exit / Use my own details opens a finished own resume on Resume, with no key notice.
- Full sample-mode button sweep 29 Nov (no key + key): Speak (empty save, ×, tile twice, phone pad after 3 fails, experience options, Prefer not to say), Resume (PDF, image, share fallback, Listen, Edit details), Jobs (skill chips, 5/10/25 km, Apply not saved, site links), language change, Exit, reload: no errors.
- Wide screen, resume not finished: the right side is a live preview (`components/resume/LivePreview.tsx`) that fills in as items are answered (empty items = faint lines, waiting checks = "?"); it uses only existing labels (no new locale keys). The full Resume screen replaces it at 8 of 8. Phones unchanged. It stays pinned below the sticky header while scrolling and fills the visible height (capped at 720 px, sections spread), so no empty band beside the longer Speak side.
- "See my resume" on a wide screen: the resume is already on the right, so it scrolls to it and gives it a short green glow (`#resume-pane.flash`); before, the click seemed to only put the cursor back in the answer box.
- The prompt card scrolls into view when a new message / "is this right?" appears above the visible area (`PromptCard.tsx`).

### Editing
- Required items are replaced, never cleared.
- Optional items can be set to "not given" when updating.
- The × clears only unsaved words.
- New resume / Clear my data reset everything.
- "Start a new resume" is in two places, both asking first: the profile panel (one tap away on every tab; only when the person has a resume of their own, not in sample mode) and the bottom of the Resume tab. Not on the Speak screen (too easy to tap by mistake next to Save).

### Jobs tab
- Order: openings → "Search on job sites" → "Nearby places that may hire" ("They may not have openings").
- The distance filter (5/10/25 km) also sets the places radius. No shift filter (owner removed it; each opening still shows its shift).
- Filters are always ONE line: the skill chips slide sideways (edge fade when some are hidden), the distance chip stays at the right.
- The top skill chips are the person's OWN skills from the resume (one chip per skill, their words; owner: never a fixed list). Each is matched to a job type behind the scenes (whole English words, so "mechanical" ≠ "mechanic"; the AI's tags fill in only for Indian-script skills) — the type only finds sample openings and map places. Pick ONE: openings and job-site searches follow it; a skill with no job type shows "no sample openings" and the job sites search its own words (English letters) or the AI job title. Nearby places load for all skills (chosen one first).
- Compact layout so a phone screen shows the openings, the job sites (one line: Google, Apna, Naukri, Indeed) and 2+ places. Openings load separately from places (the map service can be slow).
- Applying sends nothing to anyone (sample data).

## Look
- Cream background `#FFF9E6`; deep green `#0F6E56` header band and mic circle.
- Noto fonts per script (from `config/theme.json` + `languages.json`).
- WhatsApp-like tabs (Speak / Resume / Jobs) on phones; two panes on wide screens.
- Tested at 320, 360, 390, 768 and 1280 px in all 7 languages.

## Testing done (28 Nov)
- Browser tests (Playwright, outside this repo) covered:
  - all screens on 5 sizes × 7 languages
  - judge and normal-user journeys
  - mic + Wispr Flow mixes
  - returning user, sample mode, the × clear
- Voice extraction cases are in `scripts/voice-tests.json`.
- Not yet tested live (needs the owner's PC):
  - real Gemini key
  - OpenStreetMap places
  - Android share sheet
  - real voice on a phone

## Audit (28 Nov, evening, Docker build, no key)
- Rules: compose + port 3000, no keys/.env, `.env.example` complete, ~3,000 lines of own code, no secrets in files.
- All 7 locale files have every English key (`{tap}`/`{tapl}` are optional placeholders on purpose).
- No-key journey, fallbacks (phone pad, experience options, gender buttons + "Prefer not to say"), editing, sample mode, returning user, Jobs tab, applications, New resume / Clear my data: all pass. Voice tests 21/21 (10 need a key).
- OpenStreetMap Overpass was returning 502 / timing out all day (server side); the app falls back to sample places.

## Full test run (29 Nov, final build)
- Rules: compose 3000:3000, no env_file, `.env.example` lists all 5 env vars, `.env` in .gitignore/.dockerignore, no keys in files, ~3,400 lines of own code, all JSON valid, all 7 locales complete.
- Judge journey on a no-key copy (no .env): language → privacy → "Key not set" + Try a sample → sample resume → PDF + image → share fallback → Jobs (3 openings, 4 sites on one line, 2 places, never-pay warning) → Exit sample → 8 items one at a time (ah/umm removed, phone from number words) → resume ready.
- Normal user with the AI (Kannada + English mix): one sentence filled 7 items, confirmations, then only gender asked; resume; Jobs with one button per spoken skill; apply remembered.
- UI sweep: 7 languages × 5 sizes × 5 screens (Speak, Resume PDF, Resume image, Jobs, profile panel) = 175 screens, 0 problems (no sideways scroll, no cut text, no raw keys, main buttons green, page language right). Visual checks at 320 px (Kannada) and 1280 px.
- Voice tests: 35/35 without a key, 46/46 with the AI (Gemini Flash-Lite, 5 s apart).

## Regression sweep after the evening changes (29 Nov, late)
- 5 widths (320/360/390/768/1280) × 7 languages × 5 screens (Speak empty, Speak half-filled, Resume in sample, Jobs in sample, profile panel), no-key copy: no sideways scroll, no raw keys, right page language, live preview only on wide screens, sample Resume links (Edit details + Use my own details), 3 openings + 4 job sites on one line + places, avatar, no script errors.
- Found and fixed: tile values were cut to one line ("Waiting for your …") → up to 3 lines, the tile being answered shows all; Malayalam tabs ran into each other at 320 px → equal tabs that wrap, Malayalam Speak tab is now "പറയൂ" (the long word could not fit), tighter tabs at ≤340 px.
- Voice tests: 40/40 no key; 50/51 with AI (the one was a Gemini timeout, passes on rerun).

## Performance notes (29 Nov review)
- Page load ≈ 273 KB (203 KB JS, ~57 KB fonts), ready ≈ 0.2 s locally.
- PDF/image fonts (`lib/share.ts` `fontCssFor`): only the page's own font files that the resume's letters need are built in (first family in the font list per letter) — was all 116 files / ~5.5 MB per picture. Google "text=" subsetting was tried and REJECTED: it renders wider inside the picture (name overlapped the phone).
- Places (29 Nov): `config.places.overpassUrls` (overpass-api.de, kumi.systems, private.coffee) are asked at once with `Promise.any`; first good answer wins, same 8 s limit. All three were down/timing out the whole weekend (osm.ch answers but holds Switzerland only), so real places were not seen in the app yet; the race itself was proven with osm.ch + Zurich.
- Map service down: the failure is remembered for `config.places.failCacheMs` (5 min), so later Jobs visits get sample places at once instead of waiting 8 s each.
- AI: 4xx replies (limit 429, wrong key, unknown model) are not retried at once; only 5xx / bad replies are.

## Open items (owner's phone test, 28 Nov night)
- Downloaded/shared PDF and image "look wrong" on the owner's real phone; not reproducible in Android emulation (both files correct). Needs a screenshot from the phone, browser name and phone model.
- Wispr Flow on Android put the spoken phone number in its own copy box: the phone box forced a number-only keyboard. Fixed (number keyboard only in "Type instead"); not yet re-tested on the phone.
- "Type instead" on the phone item takes only digits (any script), spaces, + and - (letters ignored, typed or pasted, 29 Nov) and opens the number keyboard; voice mode still accepts number words. Only when the person CHOSE typing (`typing`), not when the box types only because the mic is off (`micOff`): then Wispr Flow is their voice and may write words. Checked at 375 / 768 / 1280 px. The × clear button uses `.answer ~ .clr` because extensions like Grammarly insert an element right after the box (it fell below the box with "+").
- Wispr Flow "only copied" the words when the answer box had lost the cursor (after tiles, Speak instead, notices, Help, tabs; on phones after any button). Fixed in `Composer.tsx`: after any click the cursor returns to the box — always on a computer; on a phone only if the box had the cursor at the moment of the tap (so the keyboard never pops up by itself). Checked in desktop and phone emulation; not yet with real Wispr Flow.

## Ideas kept for Round 3
- login / sync across phones: sign in with phone number + OTP (suits the users better than email/Google), offered in the existing profile panel (`HelpPanel.tsx`, opened by the initial at the top right). Keep "works without an account" as the default. Device saving all goes through `lib/storage.ts`, so sync can be added there without changing the screens.
- real job portals via the `JobSource` adapter
- employers posting openings by voice
- profile export for portals
- own map server for heavy traffic

### Jobs section at scale (agreed with the owner, 28 Nov)
- Jobs tab stays a short summary: best 3 openings + "See all N jobs →", job sites line, closest 2 places + "See all N places →" (sizes are `config.jobs.openingsToShow` / `placesToShow`).
- "See all" opens a full list screen: server pages of 10, load more on scroll; one sort choice (Best match · Nearest · Newest); extra filters (salary, shift, full/part time, women-friendly…) in a bottom "Filters" panel so the top line stays one row.
- Places: List | Map toggle with clustered pins (needs the own map server).
- Ranking on the server: skill match → distance → newest → salary shown → verified employer → employer's language; merge and de-duplicate jobs across `JobSource`s.
- Voice-first: 🔊 on each job card, voice commands ("next", "nearer jobs", "apply to this"), big cards.
- "Applied" view with dates and status; alerts for new matching jobs (notification or WhatsApp).
- Trust: verified employer badge, "Report this job", "Never pay money" on every job page.
