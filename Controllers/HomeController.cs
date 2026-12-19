using Microsoft.AspNetCore.Mvc;
using StarPractice.Web.Services;

namespace StarPractice.Web.Controllers;

public class HomeController(QuestionBankService bank) : Controller
{
    public IActionResult Index() => View(bank.Subjects);

    [Route("/about")]
    public IActionResult About() => View();

    [Route("/error")]
    public IActionResult Error() => View();
}
