namespace StarPractice.Web.Models;

public record TestQuestionView(Question Question, IReadOnlyList<string> ShuffledOptions);

public class TestViewModel
{
    public required Subject Subject { get; init; }
    public required Chapter Chapter { get; init; }
    public required IReadOnlyList<TestQuestionView> Questions { get; init; }
}

public class SubmitModel
{
    public string Subject { get; set; } = "";
    public string Chapter { get; set; } = "";
    public List<string> Keys { get; set; } = new();
    public Dictionary<string, string?> Answers { get; set; } = new();
}

public record ReviewItem(Question Question, string? Given, bool IsCorrect);

public class ResultViewModel
{
    public required Subject Subject { get; init; }
    public required Chapter Chapter { get; init; }
    public required IReadOnlyList<ReviewItem> Items { get; init; }
    public int Correct => Items.Count(i => i.IsCorrect);
    public int Total => Items.Count;
    public int Percent => Total == 0 ? 0 : (int)Math.Round(100.0 * Correct / Total);
    public int Stars => Percent >= 90 ? 3 : Percent >= 60 ? 2 : Percent >= 30 ? 1 : 0;
}

public class ListenViewModel
{
    public required Subject Subject { get; init; }
    public required Chapter Chapter { get; init; }
    public required IReadOnlyList<StarPractice.Web.Services.ListenStep> Steps { get; init; }
    public Chapter? NextChapter { get; init; }
    /// <summary>What the voice says after a spoken answer, with its recording when there is one.</summary>
    public IReadOnlyDictionary<string, string?> Replies { get; init; } = new Dictionary<string, string?>();

    public static readonly string[] ReplyLines =
    [
        "Yes! That is right!", "Correct! Well done!", "You got it! Super!", "Yes! Very good!",
        "Good try! Listen to the answer.", "Nice try! Here is the answer.",
    ];
}

public class LearnViewModel
{
    public required Subject Subject { get; init; }
    public required Chapter Chapter { get; init; }
    public required Lesson Lesson { get; init; }
    public required IReadOnlyList<TestQuestionView> TryIt { get; init; }
    public Chapter? NextChapter { get; init; }
}
