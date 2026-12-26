# TutorFren: presentation summary

Team Future Frame · AI Builders Congress 2026 · AI Teacher track · Status as of 26 December 2026

For the full technical explanation, see `HOW_IT_WORKS.md`.

## In one sentence
TutorFren is a Bangla and English maths tutor for children in Classes 3 to 6 in Bangladesh that teaches from their own NCTB textbook, giving hints and finding gaps instead of handing out answers.

## The idea
A general chatbot can give a child the answer, can drift away from the school book, and is not designed around a child's privacy. TutorFren stays with the textbook, makes the child do the step, and checks that the gap has closed.

## What a child can do
- **Today:** see one next step, with the reason for it.
- **Lessons:** Learn (try each example first, then reveal the steps), Try, Practice, and a final check.
- **Ask:** type "Exercise 5 Ques 3 can't do it", in English or Bangla, and get that exact textbook page plus a first hint. For voice, the child uses the phone keyboard's microphone.
- **Smarter feedback:** a wrong answer is judged *almost*, *partial* or *wrong*, and the first hint matches the mistake (for example, forgot to carry).
- **Exams:** get a workbook weighted to weak topics and a day-by-day revision plan.

## What a guardian can do
- Add a child and pick their class. Children have no password: they use a one-time code or share the guardian's phone.
- See progress as charts and topics to practise, never chat text or voice.
- Control consent, devices, data export and account deletion, behind a lock.

## How it works
- **App:** Expo (React Native), built for Android.
- **Backend:** Supabase (Postgres, 16 server functions).
- **AI:** Google Gemini, called only from the server. The model has no tools and no database access.
- **Plain code first:** textbook references, mastery, next step and mistake diagnosis use rules, not AI.

## Safety and privacy
- Voice recordings are never stored.
- One child cannot see another child's data (tested in the database).
- Phone numbers and emails are removed before text reaches the AI.
- Practice answers stay on the server.
- All demo data is synthetic.

## Numbers you can quote
| What | Number |
|---|---|
| Class 5 textbook index | 10 chapters, 70 lessons, 486 questions |
| Function tests / database tests / app tests | 105 / 29 / 20, all passing |
| Textbook search, right lesson in top 4 | 97.5% of 40 test queries (an easy test) |
| Best local open model judging explanations | 34 of 62 correct, so we do not use it |

## Demo script (about 3 minutes)
1. Log in as the demo guardian and show the dashboard.
2. Open Rafi's learning and show the next step on Today.
3. Open a lesson, then answer a practice question wrongly on purpose (add an extra zero) and show the hint.
4. In Ask, type `Exercise 5 Ques 3 can't do it` and show the textbook page.
5. Switch the language.
6. Tap the Guardian tile to show that it is locked.

**Before presenting:** rehearse on the actual phone. Run the demo on the local setup, because the hosted project is out of date. Lessons generated earlier keep their old wording, so open the demo lesson beforehand and check it. Have a screen recording as a backup, and say so if you use it.

## Be honest about these
- This is a prototype. No children have used it in a pilot, so do not claim learning gains.
- There is no teach-it-back screen in the app yet, and Gemini voice transcription is not connected.
- Page pictures may fail for Classes 3 and 6, so demo with Class 5.
- Classes 3, 4 and 6 content is machine-extracted and unverified.
- Only 8 topic marking guides (rubrics) exist, and no teacher has reviewed them.
- The hosted version is behind the latest code.
- **Confirm before saying it:** the submission answers say the team tested on a real Android phone, but the build notes say it was never run on one.

## Likely questions
**Is it just a ChatGPT wrapper?** No. The textbook page lookup, mastery tracking, mistake diagnosis and exam planning are our own rules; the AI writes lessons, hints and replies from textbook pages.

**Can it give wrong information?** Yes, AI can. We limit it to textbook context, ask it to say when it is unsure, and keep practice checking on the server. Teacher review is still needed.

**Is it safe for children?** The protections above are built, but a real pilot still needs a paid AI key, teacher and native Bangla review, guardian consent testing and textbook permission.

**How was it built?** With Claude Code, under written project rules and automated checks.

## What comes next
Update the hosted version, test on phones, get a teacher to review the content, get NCTB permission, then run a small pilot with consent.
