using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Caching.Memory;

namespace EchoesShop.Api.Services;

public record CaptchaChallenge(string Token, string Question);

public class CaptchaService(IMemoryCache cache)
{
    public CaptchaChallenge Create()
    {
        var left = RandomNumberGenerator.GetInt32(1, 10);
        var right = RandomNumberGenerator.GetInt32(1, 10);
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
        cache.Set(CacheKey(token), (left + right).ToString(), TimeSpan.FromMinutes(5));
        return new CaptchaChallenge(token, $"{left} + {right} = ?");
    }

    public bool TryConsume(string? token, string? answer)
    {
        if (string.IsNullOrWhiteSpace(token) || string.IsNullOrWhiteSpace(answer))
            return false;

        var key = CacheKey(token);
        if (!cache.TryGetValue<string>(key, out var expected) || expected is null)
            return false;

        cache.Remove(key);
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(expected),
            Encoding.UTF8.GetBytes(answer.Trim()));
    }

    private static string CacheKey(string token) => $"registration-captcha:{token}";
}
