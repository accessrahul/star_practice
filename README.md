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

GK is a Learn-only subject (`"learnOnly": true` in `Data/gk.json`) with no Practice tests. Its Learn page is an audio lesson (`Views/Practice/Listen.cshtml`, `wwwroot/js/listen.js`): a teacher voice reads each fact, says "say it with me", asks every question with a pause to answer aloud, then recaps. The script is built from the lesson cards and questions by `Services/ListenScript.cs`. A chapter can set `"speechLang": "hi-IN"` to read its lesson aloud in Hindi.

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
