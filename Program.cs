using Microsoft.AspNetCore.HttpOverrides;
using StarPractice.Web.Services;

var builder = WebApplication.CreateBuilder(args);

// Hosts like Render tell the app which port to listen on through the PORT variable.
var port = Environment.GetEnvironmentVariable("PORT");
if (!string.IsNullOrEmpty(port))
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");

// Render (and most hosts) end HTTPS at their proxy and forward plain HTTP to the app.
builder.Services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    o.KnownNetworks.Clear();
    o.KnownProxies.Clear();
});

builder.Services.AddControllersWithViews();
builder.Services.AddSingleton<QuestionBankService>();
builder.Services.AddSingleton<RecordedVoice>();

var app = builder.Build();

app.UseForwardedHeaders();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/error");
    app.UseHsts();
}

app.UseStatusCodePagesWithReExecute("/error");
app.UseStaticFiles();
app.UseRouting();

app.MapControllers();
app.MapControllerRoute(name: "default", pattern: "{controller=Home}/{action=Index}");

app.Run();
