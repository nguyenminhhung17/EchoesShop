using System.ComponentModel.DataAnnotations;
using EchoesShop.Api.Models;
using EchoesShop.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EchoesShop.Api.Controllers;

[ApiController, Route("api/auth")]
public class AuthController(UserManager<AppUser> users, TokenService tokens, CaptchaService captchas) : ControllerBase
{
    public record RegisterRequest(string DisplayName, string Email, string Password, string CaptchaToken, string CaptchaAnswer);
    public record LoginRequest(string Email, string Password);

    [EnableRateLimiting("captcha")]
    [HttpGet("captcha")]
    public ActionResult<CaptchaChallenge> Captcha() => Ok(captchas.Create());

    [EnableRateLimiting("register")]
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.DisplayName) || request.DisplayName.Length > 80)
            return BadRequest(new { message = "Tên hiển thị không hợp lệ." });

        var email = request.Email?.Trim() ?? "";
        if (!new EmailAddressAttribute().IsValid(email) ||
            !email.EndsWith("@gmail.com", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Vui lòng nhập địa chỉ Gmail hợp lệ (ví dụ: ten@gmail.com)." });

        if (string.IsNullOrWhiteSpace(request.Password))
            return BadRequest(new { message = "Vui lòng nhập mật khẩu." });

        if (!captchas.TryConsume(request.CaptchaToken, request.CaptchaAnswer))
            return BadRequest(new { message = "CAPTCHA không đúng hoặc đã hết hạn. Vui lòng thử lại." });

        var user = new AppUser { UserName = email, Email = email, DisplayName = request.DisplayName.Trim() };
        var result = await users.CreateAsync(user, request.Password);
        if (!result.Succeeded) return BadRequest(new { errors = result.Errors.Select(e => e.Description) });
        return Ok(new { token = tokens.Create(user), displayName = user.DisplayName });
    }

    [EnableRateLimiting("login")]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var user = await users.FindByEmailAsync(request.Email);
        if (user is null || !await users.CheckPasswordAsync(user, request.Password))
            return Unauthorized(new { message = "Email hoặc mật khẩu không đúng." });
        return Ok(new { token = tokens.Create(user), displayName = user.DisplayName, isAdmin = user.IsAdmin });
    }
}
