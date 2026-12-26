# How TutorFren works (the complete, easy version)

Written from the code on 26 December 2026. It is for presenting at a hackathon: read sections 1 to 3 to understand the idea, then each feature as you need it.

**Contents**
1. [TutorFren in one minute](#1-tutorfren-in-one-minute)
2. [The big picture](#2-the-big-picture)
3. [Words you need](#3-words-you-need)
4. [Before any child opens it: preparing the textbook](#4-before-any-child-opens-it-preparing-the-textbook)
5. [Accounts, families and phones](#5-accounts-families-and-phones)
6. [The learning brain](#6-the-learning-brain)
7. [Each student feature](#7-each-student-feature)
8. [Each guardian feature](#8-each-guardian-feature)
9. [How it all connects](#9-how-it-all-connects)
10. [Where AI is used, and where it is not](#10-where-ai-is-used-and-where-it-is-not)
11. [Safety and privacy, layer by layer](#11-safety-and-privacy-layer-by-layer)
12. [How we know it works](#12-how-we-know-it-works)
13. [What is not finished](#13-what-is-not-finished)
14. [Questions judges may ask](#14-questions-judges-may-ask)

---

## 1. TutorFren in one minute

TutorFren is a maths tutor on a phone for children in Classes 3 to 6 in Bangladesh, in Bangla and English. It uses the child's own NCTB textbook. It does not just hand out answers: it gives a hint, watches what the child gets wrong, remembers it, and picks the next step. A parent or guardian sees a progress summary, not the child's chats.

**The one idea to repeat to judges:** *rules decide, AI explains.* What the child learns next, how an answer is marked, and what mistake was made are decided by ordinary code we can test. AI is used to write friendly explanations from textbook pages.

---

## 2. The big picture

Think of a school:

| Part | School comparison | Technology |
|---|---|---|
| The app on the phone | The classroom the child sits in | Expo / React Native |
| Server functions | Teachers who check work and decide what is next | Supabase Edge Functions (16 of them) |
| Database | The school's record book, with locked drawers | PostgreSQL with Row-Level Security |
| Storage | The library shelf of textbook pages | A private Supabase bucket |
| AI | A writing assistant who only sees what a teacher hands over | Google Gemini |

```mermaid
flowchart LR
  subgraph Phone
    A[Student screens]
    G[Guardian screens]
  end
  subgraph Server["Supabase (our backend)"]
    F[Server functions]
    D[(Database)]
    S[(Textbook page images)]
  end
  M[Google Gemini]
  A -->|asks| F
  G -->|asks| F
  A -.->|reads own rows only| D
  G -.->|reads child profile only| D
  F --> D
  F --> S
  F -->|cleaned text only| M
```

Three rules shape everything:
1. **The phone is not trusted.** Answers, marking and permissions are checked on the server.
2. **The AI is not trusted.** It has no database access and no tools. It receives text and returns text.
3. **Every database table is locked by default.** A row is visible only if a written rule allows it.

---

## 3. Words you need

| Word | Plain meaning |
|---|---|
| **Frontend / app** | What you see and tap. |
| **Backend** | The computer behind the app that does the trusted work. |
| **Edge Function** | One small server program for one job, such as "mark this answer". |
| **Database** | Organised tables of information. |
| **Row-Level Security (RLS)** | A lock on each row. A child can read only rows with their own ID. |
| **Token** | A digital entry pass the app shows the server after signing in. |
| **LLM** | A large language model, here Gemini. It writes text. |
| **RAG** | Before asking the AI, we fetch the right textbook text and give it to the AI, like an open-book exam. |
| **Embedding** | A list of numbers that stands for the meaning of a sentence. Similar meanings have similar numbers. |
| **Vector search** | Finding the textbook passages whose numbers are closest to the question's numbers. |
| **Mastery** | A score from 0 to 1 for how well a child knows one topic. |
| **Concept** | One topic, normally one lesson. |

---

## 4. Before any child opens it: preparing the textbook

The textbook PDFs are pictures of pages, with no selectable text. So we prepared them once, ahead of time.

```mermaid
flowchart LR
  P[Textbook PDF] --> I[Page images]
  P --> O[Read the text<br/>OCR or AI vision]
  O --> X[Index: chapter, lesson,<br/>exercise, question, page]
  O --> C[Small text chunks]
  C --> E[Embeddings]
  I --> B[(Private bucket)]
  X --> APP[Copied into app and server]
  E --> DB[(Database)]
```

1. **Page images.** Each page becomes a small WebP picture, kept in a private bucket.
2. **Index.** A structured list that says, for example, "Chapter 5, Let us do, question 3 is on printed page 89". Class 5 has 10 chapters, 70 lessons and 486 questions.
3. **Chunks.** The text is cut into pieces that follow lesson boundaries: 488 pieces across Classes 3 to 6.
4. **Context.** A model writes a sentence or two placing each piece in its chapter. This is stored with the piece.
5. **Embeddings.** Each piece becomes 768 numbers, so it can be searched by meaning.
6. **Concept chain.** Each concept can point to the earlier concept it builds on.

Class 5 was read on the computer and partly checked by hand. Classes 3, 4 and 6 were read by Gemini vision and are **not verified**.

Code: `content/scripts/`, `content/textbook/`.

---

## 5. Accounts, families and phones

### 5.1 Guardian sign-up and sign-in
1. The guardian enters an email and a password of 10 or more characters (Google sign-in works only if credentials are configured).
2. Supabase Auth creates the account.
3. A database trigger automatically labels the new account as **guardian**. The role is stored in our own `profiles` table, which the user cannot edit.
4. The phone keeps the login token in **SecureStore**, the phone's encrypted storage.

### 5.2 Adding a child
1. The guardian enters a nickname, class (3 to 6), language and which phone the child uses.
2. `student-create` makes a hidden account for the child with a made-up email and a random password that nobody ever sees. **Children have no password.**
3. The child is "pending" until consent is given.

### 5.3 Consent
The guardian chooses four permissions: **learning** (required), **voice**, **guardian progress view**, **pilot research**. Each grant is saved with its text version and time; turning one off records when. The `consent` function activates the child only when learning consent exists. Turning learning consent off signs the child out.

### 5.4 Connecting a phone

**Shared phone (one family phone):**
```mermaid
sequenceDiagram
  participant G as Guardian app
  participant S as shared-device-enroll
  participant P as Phone storage
  G->>S: Set up this phone for this child
  S->>S: Is this my child? Is consent given?
  S-->>G: A login pass for the child
  G->>P: Save it separately from the guardian's pass
```

**Child's own phone:**
1. The guardian asks for a code. `pairing-create` makes a random 6-digit code.
2. Only a scrambled form (hash) of the code is stored. It lasts 10 minutes and works once.
3. The child types it. `pairing-redeem` checks it, limits wrong guesses, and returns a login pass.

### 5.5 "Who's using TutorFren?"
Each child and the guardian have **separate login passes and separate connections**. Switching user clears everything held in memory, so one sibling never sees another's screen. A child can have an optional 4-digit PIN.

---

## 6. The learning brain

This is the heart of the project. It is plain code in `supabase/functions/_shared/mastery.ts`, so it can be explained and tested.

### 6.1 The mastery score
Every child has a score from 0 to 1 for each concept they have tried.

| What happened | Score change |
|---|---|
| Correct with no hint, easy / medium / hard | +0.15 / +0.18 / +0.21 |
| Correct after 1 hint / 2 hints / 3 or more | +0.06 / +0.04 / +0.03 |
| Wrong but **almost** right | −0.02 |
| Wrong but **partly** right | −0.05 |
| Wrong | −0.10 |

The system also remembers up to the last 5 errors. A success clears the oldest one.

**Badges:** not started → learning (below 0.4) → practising (0.4 to 0.8) → mastered (0.8 and above).

### 6.2 Choosing the next step
The rules are checked in order, and the first that matches wins:

| If | Then |
|---|---|
| The earlier topic is weak **and** the child has 2 or more recent errors | Go back and reteach the earlier topic |
| The child has never tried this topic | Show a worked example |
| 3 or more recent errors | Show a worked example again |
| An error and a score below 0.5 | Give a hint |
| Score 0.8 or more after at least 3 tries | Mastery check |
| Score 0.55 or more | Harder question |
| Otherwise | More practice at this level |

Every decision comes with a one-line reason in the child's language.

**Example to say aloud:** Rafi is new to a topic, so the score is 0. He answers a medium question correctly: 0.18. He gets the next one almost right: 0.16. He reads the hint and answers correctly: 0.22.

---

## 7. Each student feature

### 7.1 Today
**Sees:** one "next step" with its reason, a continue-lesson card, an exam countdown and a weekly ring.

**Behind it:**
1. The app asks `tutor-turn` for "next".
2. The server checks who is asking and reads only that child's scores.
3. It picks the weakest topic already started, or else the next new one in the child's class.
4. The rules in section 6 choose the action.

The other cards are read straight from the database under the child's own lock.

### 7.2 Chapters and Me
The chapter and lesson list is built into the app from the textbook index, so it loads at once. Mastery badges and bars are the child's own scores. **Me** shows strengths, topics to practise, language and voice settings, and user switching.

### 7.3 Lessons: Learn, Try, Practice, Check

```mermaid
sequenceDiagram
  participant A as App
  participant F as lesson-content
  participant D as Database
  participant M as Gemini
  A->>F: Give me this lesson in Bangla
  F->>D: Already written?
  alt Yes
    D-->>F: Saved lesson
  else No
    F->>D: Get this lesson's textbook text
    F->>M: Write steps, examples and problems
    M-->>F: Structured reply
    F->>F: Is it really in Bangla?
    F->>D: Save lesson, save problems (answers stay here)
  end
  F-->>A: Steps and examples
```

- **Learn:** small steps, one at a time, each with a picture (pictures of mangoes, balls, taka coins and other real things, equation, fraction bar, pie, number line, place-value blocks or vertical sum). Then two worked examples the child tries first and reveals step by step.
- **Try:** one easy problem.
- **Practice:** three adaptive problems.
- **Check:** one harder problem.
- **Explain it another way:** a button that carries the question to the Ask tab.

**Why it is efficient:** each lesson is written once per language and then reused by every child. No personal data goes into it.

If the AI is unavailable, the app shows textbook summaries (English only) and the page image.

### 7.4 Answering a question

This is the best part to explain slowly.

```mermaid
flowchart TD
  A[Child types an answer] --> Q{Can code mark it?}
  Q -->|Yes| R{Correct?}
  Q -->|No, the wording differs| J[Ask Gemini: same meaning?]
  J --> R
  R -->|Yes| U[Raise mastery]
  R -->|No| X[Diagnose the mistake]
  X --> H[Pick the hint]
  H --> L[Lower mastery a little or a lot]
  U --> N[Save attempt, choose next step]
  L --> N
```

1. **The answer is not on the phone.** The database refuses to give the answer column to the app.
2. **Code marks clear cases**, including Bangla digits (৩৪ equals 34). Only differently worded answers go to the AI. If the AI is unavailable, the answer counts as not matching.
3. **Diagnosis** (`diagnose.ts`) works out the mistake, with no AI:

| Child's mistake on 93 × 36 = 3348 | Detected as | Band |
|---|---|---|
| 33480 | Extra zero | almost |
| 3438 | Two digits swapped | almost |
| 837 | Forgot place value | partial |
| 129 | Added instead of multiplying | wrong |

It also spots forgotten carrying or borrowing, wrong sign, dividing the wrong way round, remainder mistakes and flipped fractions.

4. **Hints.** The first hint after a wrong answer matches the mistake. Later hints belong to the question. The child can also ask for a hint before answering.
5. **Reveal.** The answer is shown only after every hint has been used.

### 7.5 Listen (read aloud)
The **Listen** button uses the phone's own text-to-speech voice. Maths signs are read as words (× becomes "times" or "গুণ"). No text is sent anywhere. A Bangla voice must be installed on the phone.

### 7.6 Ask, and finding the exact textbook page

The child types: **"Exercise 5 Ques 3 can't do it"**.

```mermaid
sequenceDiagram
  participant C as Child
  participant L as textbook-lookup
  participant T as tutor-turn
  participant M as Gemini
  C->>L: The message (it contains a number)
  L->>L: Our parser reads "exercise 5, question 3"
  L->>L: Look it up in the index
  L-->>C: Page pictures (links that expire in 10 minutes)
  C->>T: Help me with this question
  T->>T: Remove phone numbers and emails
  T->>T: Collect textbook text and the child's level
  T->>M: Give only the first step, then ask
  M-->>T: Short reply
  T->>T: Right language? No links or long numbers?
  T-->>C: Hint with page references
```

**The parser** understands English, Bangla, Banglish, Bangla digits and typos. AI is used only if the parser fails on a message that contains a number. If several pages fit, the child picks from buttons.

**How the AI gets the right knowledge (RAG):**
- If the question or lesson is already known, use that lesson's own pages.
- Otherwise turn the question into numbers and find the 4 closest textbook pieces for the child's class.
- **Prerequisite step:** if the child has not mastered the topic, also add the earlier topic's text. This follows the concept chain.

**Guard rails on the reply:** never the final answer, at most 3 short sentences, stay inside the textbook, say when unsure, regenerate once if the language is wrong, and use a safe canned reply if the AI fails.

The chat is kept only in the app's memory. It is not saved on the phone or in the database.

### 7.7 Voice
In the current app, **Speak** opens the keyboard so the child can use its microphone (for example Gboard voice typing). TutorFren receives only the typed text. The button appears only if the guardian allowed voice.

A second path also exists in the code (record, `transcribe` with Gemini, delete the file), but **no screen uses it today**. Do not demo it.

### 7.8 Exam planner
The child enters the exam name, date, marks, chapters and number of short and long questions. No AI is used.

1. Gather practice questions from those chapters.
2. Order topics from weakest to strongest.
3. Take questions in turns, giving weak topics twice as many.
4. Split the marks (about half to long questions).
5. Make a day-by-day plan: weak topics first, then up to two days of mixed practice.

Topics with no questions yet appear as "read from the book".

---

## 8. Each guardian feature

### 8.1 The lock
Opening guardian mode needs the fingerprint or screen lock, or a 6-digit PIN. It locks again after 2 minutes without a touch, when the app goes to the background, or when a child is picked. Five wrong tries sign the guardian out. Screenshots are blocked.

**Second check on the server:** for consent changes on an active child, pairing codes, export, delete and class changes, the server requires a real sign-in within the last 5 minutes. Unlocking the phone is not enough. So a child who knows the phone PIN still cannot do these.

### 8.2 Dashboard
```mermaid
flowchart LR
  G[Guardian] --> F[guardian-summary]
  F --> Q{My child? Active?<br/>View consent on?}
  Q -->|No| X[Refused]
  Q -->|Yes| S[Counts and topic names only]
```
It shows an activity heatmap, a chart of mastered / in progress / not started, bars by chapter, and topics needing practice. It **cannot** return chats, typed answers or voice, because the database function only produces totals. Each view is written to an audit log.

### 8.3 Other guardian tools

| Feature | What happens behind it |
|---|---|
| Devices | Lists each phone. **Revoke** signs the child out on all phones. |
| Change class | Primary guardian only, recent sign-in. Old progress is kept. |
| Export | Returns the child's records as a file. |
| Delete | Deleting the child account removes all their rows automatically. |
| Change password, settings | Password change, language, guardian PIN, privacy notice. |

---

## 9. How it all connects

One story that touches almost everything:

```mermaid
sequenceDiagram
  participant G as Guardian
  participant C as Child
  participant S as Server
  participant D as Database
  G->>S: Add Rafi, Class 5, give consent
  S->>D: Child, link, consent
  G->>S: Set up this phone
  C->>S: What should I do next?
  S->>D: Read Rafi's scores
  C->>S: Open lesson, answer questions
  S->>D: Attempts and new scores
  C->>S: Exercise 5 question 3?
  S-->>C: Page and hint
  C->>S: Plan my exam
  S->>D: Weak topics become a workbook
  G->>S: How is Rafi doing?
  S-->>G: Totals and weak topics
```

**The loop that makes it adaptive:** answer → diagnose → update score → choose next step → show it on Today → answer again. The same scores also feed the exam planner and the guardian dashboard.

### What each server function does

| Function | Who calls it | Job |
|---|---|---|
| `student-create` | Guardian | Make a child account |
| `consent` | Guardian | Record permissions |
| `student-update-grade` | Guardian | Change class |
| `pairing-create` / `pairing-redeem` | Guardian / child's phone | Pair a phone with a code |
| `shared-device-enroll` / `device-revoke` | Guardian | Add or remove a phone |
| `tutor-turn` | Child | Next step, marking, hints, chat |
| `lesson-content` | Child | Write or fetch a lesson |
| `textbook-lookup` | Child | Find the page |
| `exam-planner` | Child | Workbook and routine |
| `guardian-summary` | Guardian | Dashboard totals |
| `account-export` / `account-delete` | Guardian | Export or erase |
| `transcribe` | No screen yet | Voice to text |
| `explanation-check` | No screen yet | Judge a child's explanation |

Functions check who is asking (token), their role (from the database), how often they have asked (rate limit) and the shape of the request. The one exception to the token check is `pairing-redeem`, because the child has no login yet; it relies on the one-time code and strict limits. The log records only a request ID, route, status, time taken and a scrambled user code.

### Main tables

| Table | Holds | Who can read it from the app |
|---|---|---|
| `students`, `guardian_student_links`, `consents`, `devices` | Family and permissions | The child or their guardian, own rows |
| `concept_mastery`, `attempts`, `exam_plans` | Learning records | That child only |
| `items` | Practice questions | Everyone signed in, **without answers** |
| `lesson_content`, `concepts`, `curriculum_chunks` | Textbook material | Everyone signed in |
| `pairing_codes`, `rate_limits`, `audit_log`, `session_events` | Internal records | Nobody; server only |

---

## 10. Where AI is used, and where it is not

| Job | AI? |
|---|---|
| Writing lesson steps, examples and new practice problems | Yes |
| Tutor chat replies | Yes |
| Judging a differently worded practice answer | Yes, only when code cannot |
| Understanding an unusual page reference | Yes, only when the parser fails |
| Searching the textbook by meaning (embeddings) | Yes |
| Reading Classes 3, 4, 6 textbooks (done in advance) | Yes |
| Mastery score and next step | **No** |
| Mistake diagnosis and first hint | **No** |
| Exam planner | **No** |
| Guardian dashboard | **No** |
| Read aloud | **No** (the phone's own voice) |

The model is set by configuration (`gemini-3.1-flash-lite` in our setup). All calls go through one file, `llm.ts`, with the strictest safety settings and provider storage turned off.

---

## 11. Safety and privacy, layer by layer

1. **On the phone:** login passes in encrypted storage; separate users; locked guardian mode.
2. **At the door:** every request needs a valid token and the right role, with rate limits.
3. **In the database:** row locks on every table; answers hidden; guardians get totals only.
4. **Before the AI:** phone numbers and emails removed; the child is an anonymous code.
5. **After the AI:** language check, output filter, safe fallback.
6. **In logs:** no names, messages or tokens.
7. **Over time:** old pairing codes, rate-limit records and activity events are cleaned up.

Demo data is synthetic. The free AI key is for synthetic data only.

---

## 12. How we know it works

| Check | Result on 26 December |
|---|---|
| Server code tests | 105 passed |
| Database access tests | 29 passed |
| App tests | 20 passed |
| Textbook search (40 queries) | Right lesson in the top 4 for 97.5% |
| Local open models judging 62 explanations | Best 34 correct, so not used |

An end-to-end script (36 checks) passed earlier and was not re-run. The search test is easy, because most queries are lesson titles.

---

## 13. What is not finished

Say these calmly if asked.

- **Teach-it-back** is on the lesson-complete screen (optional). The marking guides are drafts.
- **Gemini voice transcription** is built but not used on purpose; voice uses the phone keyboard's microphone.
- **Page pictures** use each class's own page numbering. Class 6 Bangla pages are not aligned with the English book and are unverified.
- **Heatmap:** it shows 12 weeks, but activity older than 60 days is deleted.
- **Lesson completion** is not saved after leaving the lesson (question results and mastery are saved).
- **Hosted server is behind** the latest code.
- **Content** for Classes 3, 4 and 6 is unverified; no teacher has reviewed the marking guides.
- **No pilot yet,** so no claim about learning improvement.

---

## 14. Questions judges may ask

**How is this different from ChatGPT?**
It is tied to the child's own textbook and page, remembers what each child is weak at, diagnoses mistakes with our own code, gives hints instead of answers, and has guardian controls.

**What if the AI is wrong?**
Marking of clear answers, progress and planning do not depend on AI. AI-written text is limited to textbook pages, told to say when unsure, and needs teacher review.

**What if the AI is down?**
Marking of clear answers, hints, mastery, planner and dashboard still work. Chat gives a safe fallback. Already saved lessons still open.

**What does it cost to run?**
We have not measured it. We reduce it by writing each lesson once and by using rules before AI.

**Can one child see another's data?**
Database locks prevent it, and tests check it.

**Does it work offline?**
No. It needs a connection to the server.

**Why can't the child just get the answer?**
The answer is never sent to the phone for practice questions until all hints are used, and the tutor is told never to write the final answer. An AI can still slip, so we do not promise it is impossible.

**What is next?**
Teacher review, fixing the items in section 13, phone testing, textbook permission from NCTB, then a small pilot with consent.
