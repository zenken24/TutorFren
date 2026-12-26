# TutorFren

**A bilingual (Bangla / English) adaptive maths tutor for children in Classes 3 to 6 in Bangladesh, built on the NCTB Mathematics textbooks (academic year 2026). Class 5 is the most complete.**

Team Future Frame · AI Builders Congress 2026 · LearnSphere AI / AI Teacher track

TutorFren finds what a child doesn't yet understand, teaches it step by step at the right level, and checks that the gap has closed. Everything is tied to the child's own textbook, down to the exact page and question. It is a learning aid next to the teacher, not a general chatbot.

> All demo data is **synthetic**: guardian `demo-guardian@tutorfren.invalid`, children "Rafi" and "Nusrat".

---

## Watch the launch film

[**60-second launch film**](launch-film/tutorfren-launch.mp4): every feature and a run-through, on synthetic demo data. Source and notes in [`launch-film/`](launch-film/README.md).

---

## Download the Android app

| | |
|---|---|
| **Get the APK** | [Download from the build page](https://expo.dev/accounts/zenken/projects/tutorfren/builds/ba7f3c0c-39e0-4787-985c-2b8ccff0f895) (tap **Install** or **Download** on an Android phone) |
| **Version** | 1.0.0, preview build of the commit `e4fda63` (all four classes, read-aloud, pictures in every lesson step, Google sign-in shown when the backend has it on) |
| **Size** | about 108 MB |

**Install:** open the link on the phone, download the `.apk`, open it, and allow *install unknown apps* for your browser once. The app talks to the hosted Supabase project, so it needs internet.

The APK is not stored in the git history: it is larger than GitHub's 100 MB file limit. Attach it to a **GitHub Release** instead (*Releases → Draft a new release → drag the `.apk` in*). Build a fresh one with `cd apps/mobile && npx eas-cli build -p android --profile preview` (section 6). It can't receive over-the-air updates yet (`expo-updates` is not set up), so each new version is a new build and a new install.

---

## Contents
1. [Features](#1-features)
2. [Architecture](#2-architecture)
3. [Security and child safety](#3-security-and-child-safety)
4. [AI](#4-ai)
5. [Setup](#5-setup)
6. [Run](#6-run)
7. [Demo walkthrough](#7-demo-walkthrough)
8. [Tests and checks](#8-tests-and-checks)
9. [Project status](#9-project-status)
10. [Project structure](#10-project-structure)

---

## 1. Features

### Accounts and first run
- **First screen:** **Log in** or **Create account** (separate pages) for guardians, plus *"Student? Start with a pairing code"* for a child's own phone.
- **Guardian sign-in:** email and password, with a show/hide button. At sign-up the password is entered twice and must be 10+ characters. **Continue with Google** is also available once Google credentials are configured (§5.5).
- **Children never get a password.** When adding a child, the guardian must answer: *"Which phone will {name} use?"*
  - **This phone (shared):** the guardian's own phone is set up for the child in one tap.
  - **Their own phone:** the guardian gets a one-time **6-digit pairing code** (valid 10 minutes, single use) to type on the child's phone.
- **"Who's using TutorFren?"** appears after login. It shows one tile per child set up on this phone (only the signed-in guardian's children), plus a locked **Guardian** tile. Several children can share one phone, each with an optional 4-digit PIN.

### Classes 3, 4, 5 and 6
The guardian picks the class when adding a child. Only the primary guardian can change it later, after a sign-in within the last 5 minutes. Progress in the previous class is kept.

| Class | Textbook index | Practice questions |
|---|---|---|
| 5 | Built and partly hand-checked | Seeded for chapters 1 and 5, and written for every lesson by `npm run content:lessons` |
| 3, 4, 6 | Machine-extracted, **not verified** | Written for every lesson by `npm run content:lessons` |

### Student mode: 5 tabs
| Tab | What it does |
|---|---|
| **Today** | The one adaptive "next step" with a one-line reason, a continue-lesson card, an exam countdown and a weekly progress ring |
| **Chapters** | All chapters of the child's class with mastery bars → each chapter's lessons (status badges, "Recommended next") and the book's own exercises |
| **Ask** | Curriculum-only tutor chat (voice through the phone keyboard's microphone). Typing a book reference like *"Exercise 5 Ques 3 can't do it"* or *"অনুশীলনী ৫ প্রশ্ন ৩"* opens **that exact textbook page**: zoom, swipe to the next page, switch between the Bangla and English books. The tutor then gives the first step as a hint, never the final answer |
| **Exams** | Exam planner. Enter the exam name, date, marks, chapters and question pattern to get a workbook weighted to weak topics plus a day-by-day revision routine ending before the exam |
| **Me** | Strengths, topics to practise, mastery by chapter, language and voice settings, switch user |

### Lessons: 4 steps

Every lesson, in both languages, has a picture in every step and in every worked-example step. To write all lessons ahead of time (so no child waits), run `npm run content:lessons` (resumable; `-- --grade 5 --limit 20` to do a few).

1. **Learn:** the idea one small step at a time, with **Back / Next**. Every step has a real picture, never a blank (the lesson writer is told to pick the picture that shows the idea):
   - **real things to count**, drawn as little pictures that match the story: mangoes, apples, bananas, balls, balloons, flowers, pencils, candies, stars and taka coins (e.g. adding: 3 mangoes and 4 mangoes → put them together → count them; taking away crosses the things out in red). The lesson writer reuses the objects and numbers from the child's own textbook pages when they fit;
   - equations;
   - fraction bars and round **pies** cut into equal slices;
   - a **number line** with a curved arrow for each jump (right to add, left to take away);
   - **place-value blocks** (thousands, hundreds, tens, ones);
   - vertical sums.

   Then **2 worked examples**. The child **tries each one first**, then the steps open one at a time (**Show next step** / **Show all steps**) and the answer appears at the end. Every step, example and practice question has a **Listen** button that reads it aloud with the phone's own voice (tap again to stop). Every step also has **Explain it another way**, which sends the step to the tutor chat.
2. **Try an easy one:** a single easy problem, with hints.
3. **Practice:** 3 adaptive problems. *Required.* Made easy to do: the keyboard opens by itself (number keyboard for sums, with quick keys for `r`, `/` and `.`), Enter checks, a **Show me a hint** button gives a hint whenever the child asks, and dots show progress.
4. **Show what you know** (the mastery check): one harder new problem. *Required.* The lesson is complete only after both Practice and this step.

Lesson content is generated **once per lesson and language** from that lesson's textbook pages, saved, and reused instantly after that. Generating it also creates the lesson's practice problems. Answers are checked on the server, with hints before the answer is revealed.

**How wrong is a wrong answer?** After a wrong answer, `_shared/diagnose.ts` works out the kind of mistake in plain code (no model call) and puts it in one of three bands: *almost*, *partial* or *wrong*. It recognises a misplaced zero or decimal point, swapped digits, one digit off, a wrong sign, the wrong operation, dividing the wrong way round, forgetting to carry or borrow, skipping place value, remainder mistakes and flipped or unsimplified fractions, in English and Bangla digits. The first hint is chosen by the mistake (`_shared/hints.ts`); later hints are the item's own, so the hint budget is unchanged. A near miss lowers mastery less than a wrong answer. The app only receives the band, never the mistake type or the answer. Items it cannot read (word answers, mixed numbers) keep their normal hints.

### Guardian mode (locked)
- **Unlock:** fingerprint / screen lock or a 6-digit guardian PIN. Five failed tries signs the guardian out.
- **Auto-lock:** after 2 minutes idle, when the app goes to the background, or when a child is picked. Guardian screens can't be screenshotted.
- **Dashboard:**
  - "Welcome, guardian", a child picker, and an **"Open {name}'s learning"** button;
  - **activity heatmap** (last 12 weeks, day level);
  - **pie chart** of topics mastered / in progress / not started;
  - **bar chart by chapter**;
  - topics needing practice and suggested practice.

  It shows a **summary only**, never chat text, answers or voice.
- **Sidebar:** Dashboard · Children · Devices · Consent · Settings · Change password · Delete account · Lock · Sign out.
  - **Children:** each child's class, phone type and status. Add a child.
  - **Devices:** every phone each child uses, with a clear status (Paired: shared phone / Paired: own phone / Waiting for pairing code / Removed). Get a pairing code, set a child PIN, revoke a phone.
  - **Consent:** per child, four permissions: Learning (required), Voice input, Guardian progress view, Pilot research. Each explains what it does, what is stored, and what happens when it's off. Versioned, with child assent.
  - **Settings:** language, guardian PIN, export a child's data, privacy notice.
  - **Change password:** current password, then the new one twice.
  - **Delete account:** a specific child's account, or the guardian account (which also deletes the children they're the main guardian for). Type `DELETE` to confirm.
- **Server-side re-check:** changing consent, deleting, exporting and creating pairing codes require a sign-in within the last 5 minutes, checked by the server, not just the local unlock.

### Bangla and English
- The language button is on every screen and switches everything instantly.
- **Bangla mode is Bangla throughout:** interface, lessons, practice questions, tutor replies, textbook labels and digits (অধ্যায় ৫ · পৃ. ৮৯). **English mode is English throughout.**
- Bangla text renders correctly on Android. The correct Noto Sans Bengali font file is used for each weight, with enough line height that vowel marks aren't clipped.

### Design
- **Colour palette** (tokens in `apps/mobile/tailwind.config.js`):

  | Colour | Role |
  |---|---|
  | Blue sapphire `#035B7B` | Brand, buttons |
  | Metallic seaweed `#167B7B` | Mastered |
  | Chrome yellow `#FFAA00` | Needs practice |
  | Metallic yellow `#FFDD15` | Highlights |
  | Sky blue `#62EAF9` | Information |
  | Vivid lime `#B0D80B` | Progress, correct answers |

- Red is used only for deleting.
- Line icons throughout (no emoji). Layouts measure the screen and wrap so nothing runs off the edge.

---

## 2. Architecture

```
 PHONE (Expo / React Native, TypeScript)        SUPABASE (Postgres + Auth + Storage + Edge Functions)         GOOGLE
 ───────────────────────────────────────        ─────────────────────────────────────────────────────         ──────
 Student tabs · Lessons · Guardian mode  ──▶    Auth: guardians; children via pairing / shared enrolment
 SecureStore: login tokens only          HTTPS  Postgres + pgvector + Row-Level Security on every table
 Voice: record → upload → delete                17 Edge Functions (Deno/TS) ── _shared/llm.ts ──────────────▶  Gemini API
                                                Private bucket: textbook page images (signed URLs)
                                                pg_cron: cleanup / retention jobs
```

| Layer | Technology |
|---|---|
| Mobile app | Expo SDK 58 (React Native, TypeScript), expo-router, NativeWind, TanStack Query, zod, i18next, Noto Sans Bengali, expo-secure-store, expo-audio, expo-local-authentication, expo-screen-capture, expo-web-browser, react-native-svg |
| Backend | Supabase: PostgreSQL, pgvector, Row-Level Security, Auth, Storage, Edge Functions (Deno), pg_cron |
| AI | Google Gemini via `@google/genai`, model `gemini-3.1-flash-lite` (text, structured JSON, audio). Embeddings `gemini-embedding-001` (768 dimensions) |
| Content | NCTB Maths textbook indexes for Classes 3-6 (`content/textbook/`), page images (WebP), curriculum chunks, rubrics |

### Edge Functions
| Function | Purpose |
|---|---|
| `student-create`, `consent` | Add a child; record versioned consent and child assent |
| `student-update-grade` | Change a child's class (primary guardian, recent sign-in) |
| `pairing-create`, `pairing-redeem` | One-time 6-digit codes for a child's own phone |
| `shared-device-enroll`, `device-revoke` | Set up / remove a child on a phone |
| `tutor-turn` | Adaptive next step, answer checking with hints, Ask-tab replies |
| `lesson-complete` | Saves that a child finished a lesson, only if they really answered at least 4 of its questions (`lesson_progress` table, read-only for the child) |
| `lesson-content` | Step-by-step lesson + worked examples + practice problems (generated once, cached). Every step is checked to have a working picture, blank ones are repaired, and lessons saved in an older format are rewritten when opened |
| `textbook-lookup` | "Exercise 5 question 3" → exact page, with signed image URLs |
| `transcribe` | Voice → text, audio kept in memory only |
| `exam-planner` | Workbook + revision routine |
| `explanation-check` | Rubric-based judgement of a child's explanation |
| `guardian-summary` | Aggregated progress, charts and heatmap data |
| `account-export`, `account-delete` | Export a child's data; delete a child or guardian account |

### Textbook lookup
The book has no "Exercise 5.3" numbering. It uses four item types:
- **Let us do / নিজে করি:** chapter-end sets, questions numbered 1 to n.
- **Exercise / অনুশীলন** and **Task / কাজ:** inline, with numbers restarting in each sub-section.
- **Let us try / দেখি পারি কি না:** self-check before each "Let us do".

For Class 5, printed page = PDF page − 7 in both books, and the index covers **10 chapters, 70 lessons, 339 blocks, 486 questions**.

How a request is resolved:
1. `parseReference()` (`supabase/functions/_shared/textbook/resolver.ts`) reads English, Bangla, Banglish, Bangla digits and typos: "ex 5 q3", "অনুশীলনী ৫ এর ৩ নং", "page 16 question 8".
2. `resolve()` maps the reference to a page:
   - "Exercise 5 question 3" → chapter 5 "Let us do" Q3, printed p. 89;
   - inside a lesson, it prefers that chapter's inline Exercise 5;
   - several matches are shown as choices.
3. The function returns signed URLs for the page in both books, and the tutor gives hints for that question.

---

## 3. Security and child safety

| Promise | How it is enforced |
|---|---|
| Read-aloud sends nothing out | The **Listen** buttons use the phone's own text-to-speech. The lesson text is not sent to any server and no audio is made or kept by the app |
| Children's voices are never stored | Audio exists only in the function's memory during transcription (`store:false`). The phone deletes its recording in `finally` and sweeps leftovers at start-up. No audio column or bucket exists (checked automatically) |
| One child can never see another's data | Row-Level Security on every table, deny by default. Proven by database tests |
| Guardians see a summary, not surveillance | Guardians have no direct access to learning tables, only `guardian_summary()`: aggregates and day-level activity, no text |
| Practice answers stay secret | `items.answer` can't be read by any app user. Answers are checked only inside `tutor-turn` |
| Children can't open guardian mode on a shared phone | Biometric/PIN lock, auto-lock, a separate login per person, server-side re-check for risky actions |
| No secrets in the app | Only the public anon key is in the app. Service and Gemini keys live only in server secrets |
| No personal data sent to the AI | Pseudonymous learner reference. Phone numbers and emails are removed from child text. The model has no tools and no database access |
| Minimal data | Nickname, class, language, answers, progress. No full names, addresses, photos or location |
| Each phone shows only its own family | The "Who's using" screen lists only the signed-in guardian's children, checked against the database |

The security rules for contributors are in `CLAUDE.md`. The full design is in `docs/TUTORFREN_BUILD_WORKFLOW.md`.

---

## 4. AI

| Job | Behaviour |
|---|---|
| Tutor (Ask tab) | Grounded in the child's textbook pages. **Never gives the final answer**: gives the first step and asks the child to do it. At most 3 plain sentences. Says it isn't sure and suggests asking the teacher when the book doesn't cover the question |
| Lessons | Step-by-step explanation with pictures and 2 worked examples, from that lesson's pages. Written at a young child's reading level (short sentences, everyday objects like mangoes and taka, maths words explained). Generated once per language and cached |
| Practice | Problems at the right difficulty (easy for "Try", harder for the mastery check). Wrong answers are diagnosed in code: the band (almost / partial / wrong) sets the feedback and the mastery change, and the mistake picks the first hint. Hints before answers |
| Retrieval | 488 curriculum chunks across Classes 3-6, split at lesson boundaries, plus the prerequisite concept's chunk while the topic is not mastered |
| Voice | The app uses the phone keyboard's voice typing. A Gemini transcription function exists but no screen calls it yet |
| Textbook lookup | Deterministic parser first; AI only as a fallback for unusual phrasing |

**Retrieval (RAG):**
- **Chunking:** by lesson boundary. Consecutive verified pages of one lesson form one chunk (up to about 900 characters, split at a page boundary), so chunk size varies. 488 chunks across Classes 3-6 (`content/scripts/chunks.mjs`).
- **Contextual retrieval:** a model that sees the whole chapter writes one or two sentences situating each chunk (`content/scripts/contextualize.ts`, saved in `content/textbook/contexts.json`). The context is embedded with the chunk and is never shown to the child.
- **Embeddings:** `gemini-embedding-001`, 768 dimensions, in Postgres with pgvector. `match_chunks` filters by class, chapter and concept.
- **Graph RAG:** the concepts form a prerequisite graph (`concepts.prerequisite_concept_id`). `prerequisite_chunks()` walks it, and the tutor adds the earlier idea as extra context while the child has not mastered the topic. It is a small graph in Postgres, not a graph database.
- **Measured:** `npx deno ... evals/retrieval-compare.ts` compares page chunks, lesson chunks and contextual chunks on 40 Class 5 queries (`evals/retrieval-results.json`). Contextual retrieval did **not** improve on these queries: the right lesson was first for 90% with page chunks and 85% with lesson chunks, and top-4 recall was 97.5% for all three. The queries are mostly lesson titles, so the test is easy. The chunks are kept because they are larger and carry chapter context, not because they scored higher.

**Language guard (`supabase/functions/_shared/language.ts`):** the required language is the model's final instruction, and every lesson and reply is checked before it's shown or saved:
- English output must contain no Bangla script.
- Bangla output must contain no English letters or digits.

Wrong output is regenerated once, and never saved.

### Development tools (not part of the app)

These never run in the app or in an Edge Function, and the product's model still has no tools.

| Tool | What it is | How to use it |
|---|---|---|
| **Textbook MCP server** (`tools/mcp-textbook/`) | A stdio MCP server with 3 read-only tools: `list_chapters`, `get_lesson`, `find_question`. It reads the textbook JSON only: no network, no database, no environment variables, no child data. Registered for Claude Code in `.mcp.json` | `deno run --config supabase/functions/deno.json --allow-run --allow-read --allow-env tools/mcp-textbook/smoke.ts` calls every tool as a real MCP client |
| **Local models** (`evals/local/`) | Four open-weight models on a local Ollama judge the 62 synthetic teach-it-back cases with the product's own judge prompt (`_shared/judge.ts`) | `ollama pull qwen3:8b gemma3:4b glm4:9b deepseek-r1:8b`, then `deno run --config supabase/functions/deno.json --allow-net=127.0.0.1:11434 --allow-read=. --allow-write=evals/local evals/local/run-local.ts` |
| **n8n workflow** (`automation/n8n/`) | Runs the same local-model eval one case at a time and saves `out/report.json`. Manual trigger, or a nightly 02:00 trigger once the workflow is activated | `docker compose -f automation/n8n/docker-compose.yml up -d`, open http://127.0.0.1:5678 (bound to this machine only) |
| **CI** (`.github/workflows/ci.yml`) | Invariants, typecheck, lint, tests, secret scan, database tests and the smoke test on every push | automatic |

Results on 62 synthetic cases (Apple Silicon Mac, 18 GB RAM): `qwen3:8b` 34 correct, `gemma3:4b` 33, `glm4:9b` 23, `deepseek-r1:8b` 10 (39 invalid replies, possibly my 400-token limit). None is accurate enough to replace the hosted model. `CLAUDE.md` rule 11 allows local models for synthetic evals only, and `check-invariants.sh` fails the build if the app or an Edge Function mentions Ollama.

**Keys:** the free Gemini tier is for synthetic data only. For real children, use a key from a billing-enabled project: set `APP_ENV=prod` and `GEMINI_API_KEY_PROD`.

---

### Measured results (synthetic data)
- **Retrieval** (40 Class 5 queries): the right lesson is in the top 4 for 97.5%. Model-written chunk context did **not** improve on plain lesson chunks, and the queries are mostly lesson titles, so the test is easy (`evals/retrieval-results.json`).

---

## 5. Setup

### 5.1 Requirements
- **Node.js 22+** and npm
- **Docker Desktop**, installed and running
- **Android phone** with **Expo Go** from the Play Store
- For a USB connection: Android platform tools (`brew install android-platform-tools`)
- Only to re-render textbook pages: `brew install poppler webp`

### 5.2 Install
```bash
git clone <repo-url> TutorFren
cd TutorFren
npm run setup                  # installs root tools + apps/mobile dependencies
```

### 5.3 Start the backend (first time)
```bash
npx supabase start             # starts local Postgres/Auth/Storage in Docker; applies all migrations and seed data
npm run dev:env                # writes supabase/functions/.env and apps/mobile/.env from the running stack
npm run seed:demo              # creates the synthetic demo guardian and children
npm run content:upload         # uploads textbook page images to the private storage bucket
```
The textbook page images are generated from the NCTB PDFs (kept out of git) with `npm run content:render`, which expects the PDFs in `content/sources/`.

### 5.4 Add the Gemini key
1. Create a key at **aistudio.google.com** → *Get API key*.
2. Edit `supabase/functions/.env`. This is server-side only; never put it in the app's `.env`.
   ```
   APP_ENV=dev
   GEMINI_API_KEY_DEV=<your key>
   GEMINI_API_KEY_PROD=
   GEMINI_MODEL=gemini-3.1-flash-lite
   GEMINI_THINKING=low
   GEMINI_EMBED_MODEL=gemini-embedding-001
   ```
3. Load the textbook into AI search (once):
   ```bash
   npm run content:ingest
   ```

### 5.5 Google sign-in (optional)
1. In Google Cloud Console, create an **OAuth client ID** of type *Web application*, with redirect URI `http://127.0.0.1:54321/auth/v1/callback`.
2. In `supabase/config.toml`, set `enabled = true` under `[auth.external.google]`.
3. Export the credentials and restart Supabase:
   ```bash
   export SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...
   export SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...
   npx supabase stop && npx supabase start
   ```
4. Restart Expo with `-c`. There is no switch in the app: the **Continue with Google** button appears by itself when the Supabase project the app talks to has Google turned on (it asks `/auth/v1/settings`).

**Hosted project:** Dashboard → Authentication → Providers → Google → turn on and paste the client ID and secret. Add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorised redirect URI in Google Cloud, and `tutorfren://**` under Authentication → URL Configuration → Redirect URLs.

**If the button is missing or login fails:**
- *Button missing:* the project has Google off. Check `curl <SUPABASE_URL>/auth/v1/settings -H "apikey: <anon key>"` shows `"google": true`.
- *Phone on a local backend:* Google only accepts `127.0.0.1` for a local redirect, and a phone's `127.0.0.1` is the phone itself. Use USB with `adb reverse tcp:54321 tcp:54321` (then the app uses `http://127.0.0.1:54321`), or test against the hosted project.
- *"redirect_uri_mismatch":* the Google Cloud redirect URI differs from the one above.
- *Browser opens but never returns to the app:* `tutorfren://**` (or `exp://**` in Expo Go) is missing from the Supabase Redirect URLs.

### 5.6 Environment files
| File | Contains | Notes |
|---|---|---|
| `supabase/functions/.env` | `APP_ENV`, Gemini keys and models, Supabase URL/keys for scripts | Server only, gitignored. `SUPABASE_*` lines are used by scripts; the functions server supplies its own (the "skipping" messages are expected) |
| `apps/mobile/.env` | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public values only, gitignored |

Templates: `supabase/functions/.env.example`, `apps/mobile/.env.example`.

### 5.7 Updating an existing local database

After pulling new work, apply new migrations and reload the curriculum **without** wiping your local data:
```bash
npx supabase migration up --local                                   # new migrations only
docker exec -i $(docker ps --format '{{.Names}}' | grep supabase_db) psql -U postgres -d postgres -v ON_ERROR_STOP=1 < supabase/seed.sql
npm run content:ingest                                              # embeds chunks that have no embedding yet
```
`supabase db reset` also works, but it deletes your local demo family (run `npm run seed:demo` afterwards). `content:ingest` waits between batches to respect the free Gemini tier (about 100 texts a minute, about 1,000 a day) and can be re-run: it only embeds chunks that are still missing.

---

## 6. Run

You need **two terminals**.

**Terminal 1: backend functions** (project root; run only **one** of these at a time):
```bash
cd TutorFren
npx supabase start             # if not already running (check with: npx supabase status)
npm run functions:serve        # keep open
```

**Terminal 2: the app.** Choose one connection.

**Option A: Wi-Fi.** The phone and computer are on the same network, or the computer is joined to the phone's hotspot:
```bash
npm run dev:env                # puts the computer's network address in apps/mobile/.env
cd apps/mobile
npx expo start -c
```
Scan the QR code with Expo Go.

**Option B: USB cable** (no network needed):
1. On the phone, turn on **Developer options → USB debugging**. Connect the cable and accept *"Allow USB debugging"*.
2. Then run:
   ```bash
   adb devices                    # must show your phone as "device"
   adb reverse tcp:8081 tcp:8081
   adb reverse tcp:54321 tcp:54321
   npm run dev:env                # detects the USB connection and uses 127.0.0.1
   cd apps/mobile
   npx expo start --localhost -c
   ```
3. In Expo Go, choose **Enter URL manually** → `exp://127.0.0.1:8081`.

Use `-c` (clear cache) after changing any `.env` file or the colour/theme config. Otherwise `npx expo start` is enough, and pressing `r` in the Expo terminal reloads the app.

---

## 7. Demo walkthrough

1. **Log in** with `demo-guardian@tutorfren.invalid` / `synthetic-demo-1234`.
2. On **"Who's using TutorFren?"**, tap **Guardian** to open the dashboard: Rafi's heatmap, pie chart, chapter bars and practice topics. Open **☰** to see Devices, Consent, Settings, Change password and Delete account.
3. Tap **"Open Rafi's learning"**. The phone is set up for Rafi and switches to student mode.
4. **Today:** see the next step and its reason, then tap **Start**.
5. **Lesson:** step through **Learn** with Back/Next (pictures and 2 worked examples), then **Try an easy one**, **Practice** and **Show what you know**.
6. **Ask:** type `Exercise 5 Ques 3 can't do it`. The textbook page opens (pinch to zoom, switch book language), and the tutor gives the first step as a hint. Tap **Speak** to use the keyboard's microphone.
7. **Language:** tap **EN / বাং** in the header. Everything switches, including lessons and tutor replies.
8. **Exams:** plan an exam to get a workbook and a day-by-day routine.
9. **Switch user** returns to the picker. Guardian mode asks for the fingerprint/PIN again.

---

## 8. Tests and checks

| Check | Command | Result |
|---|---|---|
| Function unit tests: textbook resolver (40+ phrasings, every question maps to a valid page), redaction, mastery rules, mistake diagnosis and hints, exam planner, language guard | `npm run test:functions` | **108 / 108 pass** |
| Database access tests (pgTAP): child isolation, guardian limits, consent, hidden answers, sign-up roles | `npx supabase test db` | **32 / 32 pass** |
| End-to-end against the running backend: roles, consent, pairing, shared phones, lookup, tutor, planner, summary, export, delete | `npm run smoke` | **39 / 39 pass** (26 Dec 2026, local stack) |
| App tests: client separation, translation completeness, crash-report scrubbing, voice-file deletion, worked-example answer check, read-aloud text | `npm run test:mobile` | **20 / 20 pass** |
| Typecheck (functions + app) | `npm run typecheck` | clean |
| Lint | `npm run lint` | 0 errors, 3 warnings |
| Security invariants: RLS on every table, no audio storage, no keys in the app, Gemini only through `llm.ts` | `bash scripts/check-invariants.sh` | pass |
| Android bundle | `cd apps/mobile && npx expo export --platform android` | builds (last recorded; not re-run on 26 Dec 2026) |

Function, database, app, typecheck, lint and invariant results are from 26 December 2026.

`npm run smoke` and `npx supabase test db` need the backend running (§6, Terminal 1).

---

## 9. Project status

**Done and checked (local):** all 228 lessons of Classes 3 to 6 are written in both languages with a picture in every step (456 of 456); every concept has practice questions; all 488 textbook chunks are embedded; page pictures use each class's own page numbering; teach-it-back is on the lesson-complete screen; finished lessons are saved and shown as **Finished** in the chapter list, and reopening one shows the finished screen; Google sign-in shows itself when the backend has it on.

**Still open:**
- **Hosted Supabase is behind this code** (checked 26 Dec 2026): migrations `…009_multi_grade` and `…010_contextual_graph_rag` are not applied, `student-update-grade` is not deployed, the deployed functions date from 20 November, and the hosted database has none of the pre-written lessons or the re-embedded chunks. Until this is deployed, the Android build shows old behaviour and each first lesson open waits for the model. Deploying changes the live backend, so it needs the owner's go-ahead.
- **Google sign-in on hosted:** the Google provider is off on the hosted project (`/auth/v1/settings` says `"google": false`); see 5.5.
- **Gemini transcription (`transcribe`)** is built but not used by a screen on purpose: voice goes through the phone keyboard's microphone, so no audio reaches TutorFren.
- **Content needs review:** 8 draft concept rubrics, unverified OCR question text, machine-extracted Classes 3, 4 and 6, Bangla UI wording, Class 6 Bangla page numbering (the Bangla book is not page-aligned with the English one).
- **Before real children use it:** see Part I of `docs/NEXT_STEPS.md`.

---

## 10. Project structure

```
TutorFren/
├── apps/mobile/                      Expo app
├── launch-film/                      60 s launch film (Remotion)
│   └── src/
│       ├── app/
│       │   ├── index.tsx             first screen (log in / create account) and "Who's using TutorFren?"
│       │   ├── (auth)/               sign-in, sign-up, pairing
│       │   ├── (student)/(tabs)/     Today, Chapters, Ask, Exams, Me
│       │   ├── (student)/lesson/     4-step lesson flow
│       │   ├── (student)/chapter/    chapter page
│       │   └── (guardian)/           dashboard, children, devices, consents, settings, change-password, delete-account
│       ├── components/               UI kit, Icon, charts, LearnSteps, LessonVisual, PageCard, Practice, VoiceButton,
│       │                             GuardianGate, GuardianMenu, GoogleButton, OpenChild, AppText
│       ├── lib/                      session (one login per person), supabase client, guardian helpers, textbook, voice, lock
│       └── i18n/                     bn.json, en.json
├── supabase/
│   ├── migrations/                   11 migrations: schema + RLS, functions, storage + retention, sessions,
│   │                                 guardian dashboard, devices per child, lesson content, service grants, classes 3-6,
│   │                                 contextual retrieval + Graph RAG
│   ├── functions/                    17 Edge Functions + _shared/ (llm, language, http, mastery, planner, redact,
│   │                                 learner, grade, diagnose, hints, judge, textbook resolver + index)
│   ├── tests/rls_test.sql            pgTAP access tests
│   ├── seed.sql · seed/demo.ts       curriculum seed · synthetic demo family
│   └── config.toml
├── content/
│   ├── textbook/                     index.json (chapters, lessons, exercises, questions → pages), page summaries
│   ├── scripts/                      render pages, upload pages, chunking, contextualize, ingest, OCR, index builder
│   └── rubrics/                      concept rubrics (Bangla + English)
├── evals/                            safety, explanation and retrieval sets + runner, retrieval-compare, local/ (Ollama)
├── tools/mcp-textbook/               read-only textbook MCP server (development tool)
├── automation/n8n/                   local n8n workflow for the nightly local-model eval
├── .mcp.json                         registers the textbook MCP server for Claude Code
├── scripts/                          check-invariants.sh, smoke.ts, dev-env.sh, sync-textbook-index.mjs
├── docs/                             build workflow, tech stack, decisions, privacy and consent texts
└── CLAUDE.md                         security rules for all code changes
```
