using Microsoft.AspNetCore.Mvc;
using StarPractice.Web.Models;
using StarPractice.Web.Services;

namespace StarPractice.Web.Controllers;

public class PracticeController(QuestionBankService bank, RecordedVoice voice) : Controller
{
    private const int QuestionsPerTest = 10;

    [HttpGet("/{subjectId}")]
    public IActionResult Subject(string subjectId)
    {
        var subject = bank.GetSubject(subjectId);
        return subject is null ? NotFound() : View(subject);
    }

    [HttpGet("/{subjectId}/{chapterId}/learn")]
    public IActionResult Learn(string subjectId, string chapterId)
    {
        var subject = bank.GetSubject(subjectId);
        var chapter = subject is null ? null : bank.GetChapter(subject, chapterId);
        if (subject is null || chapter is null) return NotFound();
        if (chapter.Lesson is null && !subject.LearnOnly) return RedirectToAction(nameof(Test), new { subjectId, chapterId });
        if (chapter.Lesson is null) return NotFound();

        // Learn-only subjects (GK) are taught by voice: a teacher-style audio lesson.
        if (subject.LearnOnly)
            return View("Listen", new ListenViewModel
            {
                Subject = subject,
                Chapter = chapter,
                Steps = ListenScript.Build(subject, chapter).Select(s => s with { Audio = voice.Url(s.Say) }).ToList(),
                Replies = ListenViewModel.ReplyLines.ToDictionary(t => t, t => voice.Url(t)),
                NextChapter = subject.Chapters.SkipWhile(c => c != chapter).Skip(1).FirstOrDefault(),
            });

        return View(new LearnViewModel
        {
            Subject = subject,
            Chapter = chapter,
            Lesson = chapter.Lesson,
            TryIt = bank.BuildTryIt(chapter, subject.LearnOnly ? 5 : 3),
            NextChapter = subject.Chapters.SkipWhile(c => c != chapter).Skip(1).FirstOrDefault(),
        });
    }

    [HttpGet("/{subjectId}/{chapterId}/test")]
    public IActionResult Test(string subjectId, string chapterId)
    {
        var subject = bank.GetSubject(subjectId);
        var chapter = subject is null ? null : bank.GetChapter(subject, chapterId);
        if (subject is null || chapter is null) return NotFound();
        if (subject.LearnOnly) return RedirectToAction(nameof(Learn), new { subjectId, chapterId });

        return View(new TestViewModel
        {
            Subject = subject,
            Chapter = chapter,
            Questions = bank.BuildTest(chapter, QuestionsPerTest),
        });
    }

    [HttpPost("/{subjectId}/{chapterId}/result")]
    [ValidateAntiForgeryToken]
    public IActionResult Result(string subjectId, string chapterId, SubmitModel form)
    {
        var subject = bank.GetSubject(subjectId);
        var chapter = subject is null ? null : bank.GetChapter(subject, chapterId);
        if (subject is null || chapter is null) return NotFound();
        if (subject.LearnOnly) return RedirectToAction(nameof(Learn), new { subjectId, chapterId });

        var items = form.Keys
            .Distinct()
            .Select(bank.GetQuestion)
            .OfType<Question>()
            .Where(q => q.Key.StartsWith($"{subject.Id}-{chapter.Id}-"))
            .Select(q =>
            {
                var given = form.Answers.GetValueOrDefault(q.Key);
                return new ReviewItem(q, given, QuestionBankService.IsCorrect(q, given));
            })
            .ToList();

        if (items.Count == 0)
            return RedirectToAction(nameof(Test), new { subjectId, chapterId });

        return View(new ResultViewModel { Subject = subject, Chapter = chapter, Items = items });
    }
}
