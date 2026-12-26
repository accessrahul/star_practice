namespace StarPractice.Web.Models;

/// <summary>One file per subject in Data/Lessons: lessons keyed by chapter id.</summary>
public class LessonFile
{
    public string Subject { get; set; } = "";
    public Dictionary<string, Lesson> Lessons { get; set; } = new();
}

public class Lesson
{
    public List<LessonCard> Cards { get; set; } = new();

    /// <summary>Optional teacher script for the audio lesson: full sentences only.</summary>
    public LessonAudio? Audio { get; set; }
}

/// <summary>What the voice says in an audio lesson: facts to teach and repeat, then questions with full-sentence answers.</summary>
public class LessonAudio
{
    public List<AudioFact> Facts { get; set; } = new();
    public List<LessonExample> Qa { get; set; } = new();
    /// <summary>When set, the whole lesson exactly as written, line by line (intro, teach, quiz, ask, answer, praise, recap, end).</summary>
    public List<ScriptLine> Script { get; set; } = new();
}

public class AudioFact
{
    public string Emoji { get; set; } = "";
    public string Text { get; set; } = "";
}

/// <summary>
/// One idea per card. <see cref="Type"/> decides how it is shown:
/// "info" (default) — picture, text and tap-to-see examples;
/// "match" — tap matching pairs (uses <see cref="Pairs"/>);
/// "build" — tap words in the right order (uses <see cref="Words"/>);
/// "count" — count the pictures (uses <see cref="Pictures"/>).
/// </summary>
public class LessonCard
{
    public string Type { get; set; } = "info";
    public string Emoji { get; set; } = "";
    public string Title { get; set; } = "";
    public string Text { get; set; } = "";

    /// <summary>Optional row of big pictures, e.g. "🍎🍎🍎" or "🐱 ➡️ 📦".</summary>
    public string? Pictures { get; set; }
    public List<LessonExample> Examples { get; set; } = new();

    /// <summary>Match game: left side is Q, right side is A.</summary>
    public List<LessonExample> Pairs { get; set; } = new();

    /// <summary>Build game: the words of the sentence in the correct order.</summary>
    public List<string> Words { get; set; } = new();

    public bool IsGame => Type is "match" or "build" or "count";
}

/// <summary>A "tap to see the answer" example, or one pair in a match game.</summary>
public class LessonExample
{
    public string Q { get; set; } = "";
    public string A { get; set; } = "";
}

/// <summary>One line of a hand-written lesson script, spoken exactly as written.</summary>
public class ScriptLine
{
    public string Kind { get; set; } = "";
    public string Text { get; set; } = "";
    public string Emoji { get; set; } = "";
}
