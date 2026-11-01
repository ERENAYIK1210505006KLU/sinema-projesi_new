using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// Giriş isteğinde gönderilen kullanıcı adı ve şifreyi taşır.
// Şifre burada doğrulama amacıyla alınır; veritabanına bu hâliyle kaydedilmez.
public class LoginRequest
{
    [Required(ErrorMessage = "Kullanıcı adı zorunludur.")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şifre zorunludur.")]
    public string Password { get; set; } = string.Empty;
}