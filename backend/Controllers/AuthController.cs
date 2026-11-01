using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;

namespace Sinema.Api.Controllers;

// Kullanıcı adıyla veritabanındaki kullanıcıyı bulur.
// BCrypt.Verify ile gönderilen şifreyi kayıtlı hash üzerinden doğrular.
// Kullanıcı adı veya şifre yanlışsa aynı mesajla 401 döndürür.
// Giriş başarılıysa yalnızca kullanıcı numarası, adı ve tam adını döndürür.

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _context;

    public AuthController(AppDbContext context)
    {
        _context = context;
    }

    // AllowAnonymous: giriş yapmamış kullanıcı da bu isteği gönderebilir.
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request)
    {
        var username = request.Username.Trim();

        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(user =>
                user.Username == username);

        if (user is null)
        {
            return Unauthorized(new
            {
                message = "Kullanıcı adı veya şifre hatalı."
            });
        }

        var passwordIsValid = BCrypt.Net.BCrypt.Verify(
            request.Password,
            user.PasswordHash);

        if (!passwordIsValid)
        {
            return Unauthorized(new
            {
                message = "Kullanıcı adı veya şifre hatalı."
            });
        }

        var claims = new List<Claim>
{
    new Claim(
        ClaimTypes.NameIdentifier,
        user.Id.ToString()),

    new Claim(
        ClaimTypes.Name,
        user.Username)
};

var identity = new ClaimsIdentity(
    claims,
    CookieAuthenticationDefaults.AuthenticationScheme);

var principal = new ClaimsPrincipal(identity);

await HttpContext.SignInAsync(
    CookieAuthenticationDefaults.AuthenticationScheme,
    principal,
    new AuthenticationProperties
    {
        IsPersistent = false
    });

return Ok(new
{
    user.Id,
    user.Username,
    user.FullName
});
    }

    // Bu istekle oturumdaki kullanıcıyı getirir.
    // Authorize, giriş yapılmadan bu metodun çalışmasını engeller.
    // Kullanıcı numarasını istekten değil, doğrulanmış oturumdan alır.
    // Kullanıcıyı veritabanından sorgular; şifre bilgilerini döndürmez.
    // Kullanıcı silinmişse oturumu kapatıp 401 döndürür.
    // Geçerli oturumda kullanıcı bilgilerini 200 OK ile döndürür.

[Authorize]
[HttpGet("me")]
[ProducesResponseType(StatusCodes.Status200OK)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
public async Task<IActionResult> GetCurrentUser()
{
    var userIdText = User.FindFirstValue(
        ClaimTypes.NameIdentifier);

    if (!int.TryParse(userIdText, out var userId))
    {
        return Unauthorized();
    }

    var user = await _context.Users
        .AsNoTracking()
        .Where(user => user.Id == userId)
        .Select(user => new
        {
            user.Id,
            user.Username,
            user.FullName
        })
        .FirstOrDefaultAsync();

    if (user is null)
    {
        await HttpContext.SignOutAsync(
            CookieAuthenticationDefaults.AuthenticationScheme);

        return Unauthorized();
    }

    return Ok(user);
}

//logout isteğiyle kullanıcının oturumunu kapatır.
// Authorize, bu işlemin giriş yapılmışken kullanılmasını sağlar.

[Authorize]
[HttpPost("logout")]
[ProducesResponseType(StatusCodes.Status204NoContent)]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
public async Task<IActionResult> Logout()
{
    await HttpContext.SignOutAsync(
        CookieAuthenticationDefaults.AuthenticationScheme);

    return NoContent();
}


}