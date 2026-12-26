using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using StarPractice.Web.Models;

namespace StarPractice.Web.Services;

/// <summary>One spoken step of an audio lesson.</summary>
/// <param name="Kind">intro, teach, repeat, quiz, ask, answer, praise, recap, end</param>
/// <param name="Say">What the voice says (no emoji).</param>
/// <param name="Show">Short caption on screen (may contain emoji).</param>
/// <param name="Emoji">Big picture shown while this step plays.</param>
/// <param name="PauseMs">Silence after speaking, so the child can repeat or answer aloud.</param>
/// <param name="Expect">On a question: the right answer, so a spoken answer can be checked.</param>
/// <param name="Audio">A recording of <paramref name="Say"/>, played instead of the device's voice when present.</param>
public record ListenStep(string Kind, string Say, string Show, string Emoji, int PauseMs, string? Expect = null, string? Audio = null);

/// <summary>
/// Turns a chapter's lesson cards and questions into a "teacher talking" script:
/// teach a fact, say it again together, then ask questions with a pause to answer aloud,
/// then a short recap. Works for English and Hindi chapters.
/// </summary>
public static partial class ListenScript
{
    private record Phrases(string Hello, string Listen, string SayWithMe, string GameTime, string Options, string Or,
        string TrueFalse, string AnswerIs, string[] Praise, string Remember, string Bye, string Blank, string Stop = ".");

    private static readonly Phrases En = new(
        "Hello, little star! Today we will learn: {0}.", "Listen carefully.",
        "Say it with me.", "Now, a fun game! I will ask. You answer out loud.", "Is it", "or",
        "True, or false?", "The answer is", new[] { "Well done!", "Super!", "Very good!", "Great job!" },
        "Let us remember everything once more.", "Great job, little star! You learned: {0}. Come back tomorrow and listen again!",
        "blank");

    private static readonly Phrases Hi = new(
        "नमस्ते बच्चो! आज हम सीखेंगे: {0}।", "ध्यान से सुनो।",
        "मेरे साथ बोलो।", "अब एक खेल! मैं पूछूँगी, तुम ज़ोर से जवाब दो।", "क्या उत्तर है:", "या",
        "सही या गलत?", "सही उत्तर है:", new[] { "शाबाश!", "बहुत बढ़िया!", "वाह!", "बहुत अच्छे!" },
        "चलो, सब कुछ एक बार फिर याद करते हैं।", "बहुत बढ़िया, नन्हे सितारे! तुमने सीखा: {0}। कल फिर सुनना!",
        "खाली", "।");

    public static List<ListenStep> Build(Subject subject, Chapter chapter)
    {
        var lang = chapter.SpeechLang ?? subject.SpeechLang;
        var p = lang.StartsWith("hi", StringComparison.OrdinalIgnoreCase) ? Hi : En;
        var audio = chapter.Lesson?.Audio;
        if (audio is not null && audio.Script.Count > 0) return FromScript(chapter, audio.Script);
        if (audio is not null && (audio.Facts.Count > 0 || audio.Qa.Count > 0)) return FromAudio(p, chapter, audio);

        var steps = new List<ListenStep>();
        var facts = new List<(string say, string show, string emoji)>();

        foreach (var card in chapter.Lesson?.Cards ?? new())
        {
            if (card.Emoji == "❓") continue; // auto question-and-answer cards: the quiz covers these
            var emoji = !string.IsNullOrWhiteSpace(card.Pictures) && card.Type == "info" ? card.Pictures!.Split('\n')[0] : card.Emoji;
            if (card.Type == "info")
            {
                foreach (var line in card.Text.Split('\n', StringSplitOptions.RemoveEmptyEntries))
                    facts.Add((Speakable(line), line, emoji));
                foreach (var ex in card.Examples)
                    facts.Add((Speakable(Pair(ex.Q, ex.A)), $"{ex.Q} → {ex.A}", emoji));
            }
            else if (card.Type == "match")
            {
                foreach (var pr in card.Pairs)
                    facts.Add((Speakable(Pair(pr.Q, pr.A)), $"{pr.Q} → {pr.A}", Emojis(pr.Q + pr.A) ?? card.Emoji));
            }
            else if (card.Type == "build" && card.Words.Count > 0)
            {
                var s = string.Join(' ', card.Words);
                facts.Add((Speakable(s), s, "🗣️"));
            }
        }
        // the same fact can appear on an info card and in a game: say it once
        facts = facts.Where(f => f.say.Length > 1).GroupBy(f => f.say.ToLowerInvariant()).Select(g => g.First()).ToList();

        steps.Add(new("intro", string.Format(p.Hello, chapter.Title), chapter.Title, chapter.Icon, 600));
        steps.Add(new("intro", p.Listen, "👂🗣️", "🦉", 500));
        foreach (var (say, show, emoji) in facts)
        {
            steps.Add(new("teach", say, show, emoji, 1200));
        }

        var qs = chapter.Questions;
        if (qs.Count > 0)
        {
            steps.Add(new("quiz", p.GameTime, "🎤", "🎯", 800));
            var n = 0;
            foreach (var q in qs)
            {
                var text = Speakable(q.Text.Replace("____", $" {p.Blank} ").Replace("___", $" {p.Blank} "));
                var ask = text;
                var isTf = q.IsMcq && q.Options.Count == 2;
                if (isTf) ask += " " + p.TrueFalse;
                else if (q.IsMcq && q.Options.Count > 0)
                    ask += $" {p.Options} " + string.Join(", ", q.Options.Take(q.Options.Count - 1).Select(Speakable)) + $", {p.Or} {Speakable(q.Options[^1])}?";
                steps.Add(new("ask", ask, q.Text, "🤔", 4500));
                var a = Speakable(q.Answer[0]);
                // a fill-in-the-blank question becomes a full sentence to remember: "We hear with our ears."
                var full = q.Text.Contains("___") ? Speakable(Regex.Replace(q.Text, "_{3,}", q.Answer[0])) : null;
                var sayAnswer = full is null ? $"{p.AnswerIs} {a}{p.Stop}" : $"{p.AnswerIs} {a}! {full}";
                steps.Add(new("answer", sayAnswer, "✅ " + (full ?? q.Answer[0]), "✅", 900));
                if (++n % 3 == 0) steps.Add(new("praise", p.Praise[(n / 3) % p.Praise.Length], "⭐", "⭐", 300));
            }
        }

        if (facts.Count > 0)
        {
            steps.Add(new("recap", p.Remember, "🔁", "🧠", 500));
            foreach (var (say, show, emoji) in facts) steps.Add(new("recap", say, show, emoji, 400));
        }
        steps.Add(new("end", string.Format(p.Bye, chapter.Title), "🌟 🌟 🌟", "🏆", 0));
        return steps;
    }

    /// <summary>A hand-written teacher script: every fact and answer is already a full sentence.</summary>
    private static List<ListenStep> FromAudio(Phrases p, Chapter chapter, LessonAudio audio)
    {
        var steps = new List<ListenStep>
        {
            new("intro", string.Format(p.Hello, chapter.Title), chapter.Title, chapter.Icon, 600),
            new("intro", p.Listen, "👂🗣️", "🦉", 500),
        };
        foreach (var f in audio.Facts)
        {
            var say = Speakable(f.Text);
            steps.Add(new("teach", say, f.Text, f.Emoji, 1200));
        }
        if (audio.Qa.Count > 0)
        {
            steps.Add(new("quiz", p.GameTime, "🎤", "🎯", 800));
            var n = 0;
            foreach (var qa in audio.Qa)
            {
                steps.Add(new("ask", Speakable(qa.Q), qa.Q, "🤔", 5000, qa.A));
                steps.Add(new("answer", Speakable(qa.A), "✅ " + qa.A, "✅", 1200));
                if (++n % 3 == 0) steps.Add(new("praise", p.Praise[(n / 3) % p.Praise.Length], "⭐", "⭐", 300));
            }
        }
        if (audio.Facts.Count > 0)
        {
            steps.Add(new("recap", p.Remember, "🔁", "🧠", 500));
            foreach (var f in audio.Facts) steps.Add(new("recap", Speakable(f.Text), f.Text, f.Emoji, 500));
        }
        steps.Add(new("end", string.Format(p.Bye, chapter.Title), "🌟 🌟 🌟", "🏆", 0));
        return steps;
    }

    /// <summary>A teacher's own script, spoken line by line exactly as written.</summary>
    private static List<ListenStep> FromScript(Chapter chapter, List<ScriptLine> script)
    {
        var steps = new List<ListenStep>();
        for (var n = 0; n < script.Count; n++)
        {
            var line = script[n];
            var text = line.Text.Trim();
            var say = Speakable(text);
            steps.Add(line.Kind switch
            {
                "intro" => new("intro", say, n == 0 ? chapter.Title : "👂🗣️", n == 0 ? chapter.Icon : "🦉", 600),
                "teach" => new("teach", say, text, Pick(line.Emoji, chapter.Icon), 1200),
                "quiz" => new("quiz", say, "🎤", "🎯", 800),
                // the next line is the answer: keep it with the question so a spoken answer can be checked
                "ask" => new("ask", say, text, "🤔", 5000, n + 1 < script.Count && script[n + 1].Kind == "answer" ? script[n + 1].Text.Trim() : null),
                "answer" => new("answer", say, "✅ " + text, "✅", 1200),
                "praise" => new("praise", say, "⭐", "⭐", 300),
                "recap" => new("recap", say, text, Pick(line.Emoji, "🧠"), 500),
                "end" => new("end", say, "🌟 🌟 🌟", "🏆", 0),
                _ => new("teach", say, text, chapter.Icon, 800),
            });
        }
        return steps;
    }

    private static string Pick(string a, string b) => string.IsNullOrWhiteSpace(a) ? b : a;

    private static string Pair(string q, string a) => q.TrimEnd().EndsWith("…") || q.TrimEnd().EndsWith("...") ? $"{q} {a}" : $"{q} — {a}";

    /// <summary>Time for a child to say the sentence back: about half a second a word.</summary>
    private static int RepeatPause(string s) => Math.Clamp(1200 + s.Split(' ', StringSplitOptions.RemoveEmptyEntries).Length * 450, 2000, 7000);

    /// <summary>Removes emoji and symbols the voice would read out ("red apple emoji"), and arrows.</summary>
    public static string Speakable(string s)
    {
        s = s.Replace("(₹)", "").Replace("₹", "").Replace(" – ", ", ").Replace("→", " — ").Replace("↔", " — ").Replace("➡️", " — ").Replace("…", "...").Replace("✅", "").Replace("❌", "");
        var sb = new StringBuilder();
        var e = StringInfo.GetTextElementEnumerator(s);
        while (e.MoveNext())
        {
            var t = (string)e.Current;
            if (!IsEmoji(t)) sb.Append(t);
        }
        var r = Spaces().Replace(sb.ToString(), " ");
        r = r.Replace(" ,", ",").Replace(" .", ".").Replace(" ?", "?").Replace(" ।", "।").Replace("... —", "...").Replace("()", "");
        return Spaces().Replace(r, " ").Trim(' ', ',', '—');
    }

    private static string? Emojis(string s)
    {
        var sb = new StringBuilder();
        var e = StringInfo.GetTextElementEnumerator(s);
        while (e.MoveNext()) { var t = (string)e.Current; if (IsEmoji(t)) sb.Append(t); }
        return sb.Length > 0 ? sb.ToString() : null;
    }

    private static bool IsEmoji(string element)
    {
        var r = char.ConvertToUtf32(element, 0);
        return r >= 0x1F000 || (r >= 0x2600 && r <= 0x27BF) || (r >= 0x2B00 && r <= 0x2BFF) || (r >= 0x2190 && r <= 0x21FF && element.Length > 1)
               || element.Contains('\uFE0F') || element.Contains('\u20E3');
    }

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
