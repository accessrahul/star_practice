# StarPractice (httpsstarpractice.in)

Online practice tests for CBSE Class 1 — Maths (Joyful Mathematics), English (Mridang), Hindi (Sarangi), English Grammar, Computer and GK (General Knowledge).
Built with ASP.NET Core 8 MVC. No database and no login: questions live in JSON files.

## Run it

1. Install the .NET 8 SDK: https://dotnet.microsoft.com/download/dotnet/8.0
2. In this folder run:

   ```
   dotnet run
   ```

3. Open the address it prints (for example http://localhost:5168).

Or open `StarPractice.Web.csproj` in Visual Studio 2022 and press F5.

## How it works

| Page | URL |
|---|---|
| Home (pick a subject) | `/` |
| Chapters of a subject | `/maths`, `/english`, `/hindi`, `/grammar`, `/computer`, `/gk` |
| Learn the chapter (lesson cards, Listen, Try it) | `/{subject}/{chapter}/learn` |
| Practice test (10 random questions) | `/{subject}/{chapter}/test` |
| Score, stars and answer review | `/{subject}/{chapter}/result` (form post) |

- Scoring happens on the server (`Services/QuestionBankService.cs`). Typed answers ignore capital letters, extra spaces and a full stop at the end.
- Layout is mobile-first and adapts at 640px (tablet) and 1024px (laptop): `wwwroot/css/site.css`.

## Adding or editing questions

Edit any file in `Data/` (`maths`, `english`, `hindi`, `grammar`, `computer`, `gk`). A new JSON file there becomes a new subject, then restart the app.

GK is a Learn-only subject (`"learnOnly": true` in `Data/gk.json`) with no Practice tests. Its Learn page is an audio lesson (`Views/Practice/Listen.cshtml`, `wwwroot/js/listen.js`). Each chapter's words come from a hand-written script (`audio.script` in `Data/Lessons/gk.json`: intro, teach, quiz, ask, answer, praise, recap, end), spoken line by line by `Services/ListenScript.cs`. A chapter can set `"speechLang": "hi-IN"` to read its lesson aloud in Hindi.

**Recorded voice:** every GK line is recorded once in one clear voice (Kokoro-82M, voice `af_heart`, Apache-2.0) and saved as `wwwroot/audio/gk/{first 16 hex digits of SHA-1 of the spoken text}.mp3`. `Services/RecordedVoice.cs` attaches the recording to each step, so all devices hear the same voice; a line without a recording falls back to the device's own speech. If you change a line of the script, record it again (the generator is kept outside the repo; ask for it) or it will be read by the device voice. Some Indian names are respelled only for the recording so they sound right (for example "Murmu" is recorded as "Moor-moo").

**Voice answers (optional):** the "Let me answer with my voice" button turns on speech recognition. After each question the page listens, the Whisper `tiny.en` model turns the child's words into text inside the browser (`wwwroot/js/hear.js`, using transformers.js and ONNX Runtime in `wwwroot/lib/whisper/`), and the voice says whether the answer is right before giving the answer. Recordings never leave the device. The model (about 40 MB, from Hugging Face `onnx-community/whisper-tiny.en`) and the speech engine (about 27 MB) download once and are cached by the browser. Answers are checked leniently: key words only, number words equal digits, and names may be slightly misheard.

```json
{ "type": "mcq",  "text": "Which season is hot?", "options": ["Summer", "Winter"], "answer": ["Summer"], "explain": "optional tip" }
{ "type": "fill", "text": "3 + 3 + 3 = __", "answer": ["9"], "section": "Fill in the box" }
```

- `mcq`: the answer must match one of the options exactly. Options are shuffled each time.
- `section` (optional): the notebook-style heading shown above the question, e.g. `Q. Make sentence` or `कठिन शब्द`. Each test mixes questions from different sections.
- `fill`: list every accepted answer, e.g. `["ten", "10"]`.
- The app refuses to start if an `mcq` answer is not in its options, so mistakes are caught early.

## Publish

```
dotnet publish -c Release -o publish
```

Upload the `publish` folder to any host that runs ASP.NET Core 8 (Windows IIS, Linux, or Azure App Service).

## Editing lessons (Learn page)

Lessons live in `Data/Lessons/{subject}.json`, one entry per chapter id:

```json
"a-an-the": { "cards": [
  { "emoji": "🍎", "title": "Use 'an'", "text": "Use 'an' before vowel sounds.\nSecond line.",
    "examples": [ { "q": "___ apple", "a": "an apple" } ] }
] }
```

- Each card is one idea. `\n` starts a new line. Examples show a "Tap to see" button.
- The Listen button reads the card aloud with the browser's own voice (`speechLang` in the subject file: `en-IN` or `hi-IN`).
- The "Try it" step at the end picks 3 multiple-choice questions from the chapter automatically.
- A chapter with no lesson simply shows only the Practice button.
- Restart the app after editing any file in `Data/`.

## Free hosting on Render (httpsstarpractice.in)

1. Push this folder to GitHub (repo root = this folder, with the `Dockerfile` at the top).
2. On https://render.com sign in with GitHub → **New → Blueprint** → pick the repo. Render reads `render.yaml` and creates a free Docker web service called `starpractice`.
   (Or **New → Web Service** → pick the repo → Runtime: Docker → Instance type: Free.)
3. Wait for the first deploy, then open the `https://starpractice.onrender.com` address Render shows.
4. Custom domain: in the service → **Settings → Custom Domains** add `httpsstarpractice.in` and `www.httpsstarpractice.in`. Render shows the DNS records to add at your domain registrar (an `A` record for `@` (httpsstarpractice.in) and a `CNAME` for `www`). HTTPS is added automatically once DNS works.

Notes: the free plan sleeps after 15 minutes without visitors, so the first visit after a break takes about 30 seconds. Every push to GitHub redeploys the site.

Run the container locally: `docker build -t starpractice .` then `docker run -p 8080:8080 starpractice` and open http://localhost:8080.
