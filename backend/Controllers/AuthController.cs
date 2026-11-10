using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

//* GİRİŞ, KAYIT VE OTURUM İSTEKLERİNİ KARŞILAYAN YER
//* POST /api/auth/login     → giriş (görevli, yönetici veya müşteri)
//* POST /api/auth/register  → müşteri kaydı (kayıttan sonra otomatik giriş yapılır)
//* GET  /api/auth/me        → oturumdaki kullanıcı
//* POST /api/auth/logout    → çıkış
//*
//* Oturum çerezine kullanıcının numarası, adı ve ROLÜ yazılır.
//* Program.cs'teki yetki kuralı bu rol bilgisine bakarak müşterinin
//* yönetim adreslerine girmesini engeller.

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _context;

    public AuthController(AppDbContext context)
    {
        _context = context;
    }

    // Kullanıcı adıyla (müşteride e-posta) veritabanındaki kullanıcıyı bulur.
    // BCrypt.Verify ile gönderilen şifreyi kayıtlı hash üzerinden doğrular.
    // Kullanıcı adı veya şifre yanlışsa aynı mesajla 401 döndürür.
    // AllowAnonymous: giriş yapmamış kullanıcı da bu isteği gönderebilir.
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var username = request.Username.Trim();

        // Müşteriler e-postalarıyla kayıtlı ve e-postalar küçük harfle saklanıyor.
        // "Ali@Mail.com" yazan müşteri de girebilsin diye küçük harfli halini de deniyoruz.
        var lowerUsername = username.ToLowerInvariant();

        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(user =>
                user.Username == username || user.Username == lowerUsername);

        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
        {
            return Unauthorized(new ErrorResponse
            {
                Message = "Kullanıcı adı veya şifre hatalı."
            });
        }

        await SignInAsync(user);

        return Ok(ToUserResponse(user));
    }

    // Müşteri kaydı. Kayıt olan herkesin rolü Customer'dır; rol istekten alınmaz.
    // Aynı e-postayla ikinci hesap açılamaz.
    [AllowAnonymous]
    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest request)
    {
        var email = request.Email.Trim().ToLowerInvariant();

        var emailExists = await _context.Users
            .AnyAsync(user => user.Username == email);

        if (emailExists)
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Bu e-posta adresiyle kayıtlı bir hesap var. Giriş yapmayı deneyin."
            });
        }

        var user = new User
        {
            Username = email,
            FullName = request.FullName.Trim(),
            Role = UserRoles.Customer,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        // Kayıttan sonra müşteriyi ayrıca giriş yapmaya zorlamıyoruz.
        await SignInAsync(user);

        return StatusCode(StatusCodes.Status201Created, ToUserResponse(user));
    }

    // Oturumdaki kullanıcıyı getirir. Her rol (müşteri de) kullanabilir.
    // Kullanıcı numarasını istekten değil, doğrulanmış oturumdan alır.
    // Kullanıcı silinmişse oturumu kapatıp 401 döndürür.
    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> GetCurrentUser()
    {
        var userIdText = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdText, out var userId))
        {
            return Unauthorized();
        }

        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(user => user.Id == userId);

        if (user is null)
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Unauthorized();
        }

        return Ok(ToUserResponse(user));
    }

    // Kullanıcının oturumunu kapatır.
    [Authorize]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);

        return NoContent();
    }

    // Oturum çerezini oluşturur. Çereze yazılan bilgilere "claim" denir:
    //   NameIdentifier → kullanıcı numarası (satışlarda "kim yaptı" için)
    //   Name           → kullanıcı adı
    //   Role           → rol; [Authorize(Roles = ...)] ve Program.cs'teki kural buna bakar
    private async Task SignInAsync(User user)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.Username),
            new(ClaimTypes.Role, user.Role)
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);

        await HttpContext.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            new ClaimsPrincipal(identity),
            new AuthenticationProperties { IsPersistent = false });
    }

    // Kullanıcıyı dışarıya gönderirken şifre hash'ini ASLA göndermiyoruz.
    private static object ToUserResponse(User user) => new
    {
        user.Id,
        user.Username,
        user.FullName,
        user.Role
    };
}
