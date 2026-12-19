using System.Globalization;
using System.Text;
using System.Text.Json;
using StarPractice.Web.Models;

namespace StarPractice.Web.Services;

/// <summary>Loads subjects, chapters and questions from the JSON files in the Data folder.</summary>
public class QuestionBankService
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        ReadCommentHandling = JsonCommentHandling.Skip,
        AllowTrailingCommas = true,
    };

    private readonly IReadOnlyList<Subject> _subjects;
    private readonly Dictionary<string, Question> _byKey = new();

    public QuestionBankService(IWebHostEnvironment env, ILogger<QuestionBankService> logger)
    {
        var dataDir = Path.Combine(env.ContentRootPath, "Data");
        var subjects = new List<Subject>();
        foreach (var file in Directory.EnumerateFiles(dataDir, "*.json"))
        {
            var subject = JsonSerializer.Deserialize<Subject>(File.ReadAllText(file), JsonOptions)
                          ?? throw new InvalidDataException($"Empty question file: {file}");
            foreach (var chapter in subject.Chapters)
            {
                for (var i = 0; i < chapter.Questions.Count; i++)
                {
                    var q = chapter.Questions[i];
                    q.Key = $"{subject.Id}-{chapter.Id}-{i}";
                    if (q.IsMcq && !q.Options.Contains(q.Answer.FirstOrDefault() ?? ""))
                        throw new InvalidDataException($"{q.Key}: answer is not one of the options.");
                    _byKey[q.Key] = q;
                }
            }
            subjects.Add(subject);
            logger.LogInformation("Loaded {Subject}: {Chapters} chapters, {Questions} questions",
                subject.Name, subject.Chapters.Count, subject.Chapters.Sum(c => c.Questions.Count));
        }
        _subjects = subjects.OrderBy(s => s.Order).ToList();
        LoadLessons(Path.Combine(dataDir, "Lessons"), logger);
    }

    private void LoadLessons(string lessonsDir, ILogger logger)
    {
        if (!Directory.Exists(lessonsDir)) return;
        foreach (var file in Directory.EnumerateFiles(lessonsDir, "*.json"))
        {
            var lessons = JsonSerializer.Deserialize<LessonFile>(File.ReadAllText(file), JsonOptions)
                          ?? throw new InvalidDataException($"Empty lesson file: {file}");
            var subject = GetSubject(lessons.Subject)
                          ?? throw new InvalidDataException($"{file}: unknown subject '{lessons.Subject}'.");
            foreach (var (chapterId, lesson) in lessons.Lessons)
            {
                var chapter = GetChapter(subject, chapterId)
                              ?? throw new InvalidDataException($"{file}: unknown chapter '{chapterId}'.");
                AddAutoGames(lesson);
                chapter.Lesson = lesson;
            }
            logger.LogInformation("Loaded lessons for {Subject}: {Count} chapters", subject.Name, lessons.Lessons.Count);
        }
    }

    /// <summary>
    /// Gives every lesson at least one game: a "Match it!" card made from its short examples,
    /// and a "Build the sentence" card from an example sentence, unless the lesson already has them.
    /// </summary>
    private static void AddAutoGames(Lesson lesson)
    {
        var examples = lesson.Cards.Where(c => !c.IsGame).SelectMany(c => c.Examples).ToList();

        if (!lesson.Cards.Any(c => c.Type == "match"))
        {
            var pairs = examples
                .Where(e => e.Q.Length <= 28 && e.A.Length <= 24)
                .DistinctBy(e => e.A)
                .Take(4)
                .ToList();
            if (pairs.Count >= 3)
                lesson.Cards.Add(new LessonCard { Type = "match", Emoji = "🧩", Title = "Match it!", Text = "Tap one on the left, then its partner on the right.", Pairs = pairs });
        }

        if (!lesson.Cards.Any(c => c.Type == "build"))
        {
            var sentence = examples
                .Select(e => e.A.Trim())
                .FirstOrDefault(a => (a.EndsWith('.') || a.EndsWith('।')) && a.Split(' ').Length is >= 3 and <= 7);
            if (sentence is not null)
                lesson.Cards.Add(new LessonCard { Type = "build", Emoji = "🧱", Title = "Build the sentence", Text = "Tap the words in the right order.", Words = sentence.Split(' ').ToList() });
        }
    }

    public IReadOnlyList<Subject> Subjects => _subjects;

    public Subject? GetSubject(string id) =>
        _subjects.FirstOrDefault(s => s.Id.Equals(id, StringComparison.OrdinalIgnoreCase));

    public Chapter? GetChapter(Subject subject, string chapterId) =>
        subject.Chapters.FirstOrDefault(c => c.Id.Equals(chapterId, StringComparison.OrdinalIgnoreCase));

    public Question? GetQuestion(string key) => _byKey.GetValueOrDefault(key);

    /// <summary>
    /// Picks up to <paramref name="count"/> random questions, taking them in turn from each
    /// section (Make sentence, कठिन शब्द, ...) so every test has a mix of question styles.
    /// MCQ options are shuffled too.
    /// </summary>
    public IReadOnlyList<TestQuestionView> BuildTest(Chapter chapter, int count)
    {
        var groups = chapter.Questions
            .GroupBy(q => q.Section ?? "")
            .Select(g => new Queue<Question>(g.OrderBy(_ => Random.Shared.Next())))
            .OrderBy(_ => Random.Shared.Next())
            .ToList();

        var picked = new List<Question>();
        while (picked.Count < count && groups.Any(g => g.Count > 0))
        {
            foreach (var g in groups.Where(g => g.Count > 0))
            {
                if (picked.Count == count) break;
                picked.Add(g.Dequeue());
            }
        }

        return picked
            .OrderBy(_ => Random.Shared.Next())
            .Select(q => new TestQuestionView(q, q.Options.OrderBy(_ => Random.Shared.Next()).ToList()))
            .ToList();
    }

    /// <summary>A few quick multiple-choice questions for the "Try it" step at the end of a lesson.</summary>
    public IReadOnlyList<TestQuestionView> BuildTryIt(Chapter chapter, int count = 3) =>
        chapter.Questions
            .Where(q => q.IsMcq)
            .OrderBy(_ => Random.Shared.Next())
            .Take(count)
            .Select(q => new TestQuestionView(q, q.Options.OrderBy(_ => Random.Shared.Next()).ToList()))
            .ToList();

    public static bool IsCorrect(Question q, string? given)
    {
        if (string.IsNullOrWhiteSpace(given)) return false;
        var g = Normalize(given);
        return q.Answer.Any(a => Normalize(a) == g);
    }

    /// <summary>Lower-case, trims, collapses spaces and drops trailing punctuation so "Clap." == "clap".</summary>
    private static string Normalize(string s)
    {
        var text = s.Normalize(NormalizationForm.FormC).Trim().ToLower(CultureInfo.InvariantCulture);
        var sb = new StringBuilder(text.Length);
        var lastSpace = false;
        foreach (var ch in text)
        {
            if (char.IsWhiteSpace(ch))
            {
                if (!lastSpace) sb.Append(' ');
                lastSpace = true;
                continue;
            }
            lastSpace = false;
            sb.Append(ch);
        }
        return sb.ToString().Trim().TrimEnd('.', '!', '?', '।', ',');
    }
}
