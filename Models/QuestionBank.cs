using System.Text.Json.Serialization;

namespace StarPractice.Web.Models;

public class Subject
{
    public string Id { get; set; } = "";
    public string Name { get; set; } = "";
    public string NativeName { get; set; } = "";
    public string Book { get; set; } = "";
    public string Icon { get; set; } = "";
    public string Theme { get; set; } = "";
    public int Order { get; set; }

    /// <summary>Voice used by the Listen button, e.g. "en-IN" or "hi-IN".</summary>
    public string SpeechLang { get; set; } = "en-IN";

    /// <summary>True for subjects that only have Learn lessons (no Practice tests), e.g. GK.</summary>
    public bool LearnOnly { get; set; }
    public List<Chapter> Chapters { get; set; } = new();
}

public class Chapter
{
    public string Id { get; set; } = "";
    public int Number { get; set; }
    public string Title { get; set; } = "";
    public string? Unit { get; set; }
    public string Icon { get; set; } = "";
    /// <summary>Optional read-aloud language for this chapter (e.g. "hi-IN"); falls back to the subject's.</summary>
    public string? SpeechLang { get; set; }
    public List<Question> Questions { get; set; } = new();

    /// <summary>Attached at load time from Data/Lessons/{subject}.json; null if the chapter has no lesson yet.</summary>
    [JsonIgnore]
    public Lesson? Lesson { get; set; }
}

public class Question
{
    /// <summary>Assigned at load time: "{subjectId}-{chapterId}-{index}".</summary>
    [JsonIgnore]
    public string Key { get; set; } = "";

    /// <summary>"mcq" (choose one) or "fill" (type the answer).</summary>
    public string Type { get; set; } = "mcq";
    public string Text { get; set; } = "";

    /// <summary>Notebook-style heading shown above the question, e.g. "Make a sentence" or "कठिन शब्द".</summary>
    public string? Section { get; set; }
    public List<string> Options { get; set; } = new();

    /// <summary>For mcq: the exact correct option. For fill: one or more accepted answers.</summary>
    public List<string> Answer { get; set; } = new();
    public string? Explain { get; set; }

    [JsonIgnore]
    public bool IsMcq => Type.Equals("mcq", StringComparison.OrdinalIgnoreCase);
}
