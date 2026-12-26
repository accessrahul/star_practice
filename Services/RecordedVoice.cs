using System.Security.Cryptography;
using System.Text;

namespace StarPractice.Web.Services;

/// <summary>
/// Finds the studio-quality recording of a spoken line (made once with the Kokoro voice "af_heart"),
/// so every phone and computer hears the same clear voice. Lines without a recording fall back to the device's own voice.
/// A recording is named by the first 16 hex digits of the SHA-1 of the exact text: wwwroot/audio/gk/{hash}.mp3.
/// </summary>
public class RecordedVoice
{
    private readonly HashSet<string> _have;

    public RecordedVoice(IWebHostEnvironment env)
    {
        var dir = Path.Combine(env.WebRootPath, "audio", "gk");
        _have = Directory.Exists(dir)
            ? Directory.EnumerateFiles(dir, "*.mp3").Select(Path.GetFileNameWithoutExtension).OfType<string>().ToHashSet()
            : new();
    }

    public static string Key(string text) => Convert.ToHexString(SHA1.HashData(Encoding.UTF8.GetBytes(text)))[..16].ToLowerInvariant();

    /// <summary>The recording's URL, or null when this line has none.</summary>
    public string? Url(string text)
    {
        var k = Key(text);
        return _have.Contains(k) ? $"/audio/gk/{k}.mp3" : null;
    }
}
