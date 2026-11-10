using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// MÜŞTERİ KAYIT İSTEĞİ
// Müşteri e-posta adresiyle kayıt olur; e-posta aynı zamanda giriş adı olarak kullanılır.
// Rol bilgisi istekte YOK: kayıt olan herkes müşteri olur. Biri isteğe "Role": "Admin"
// yazsa bile kendini yönetici yapamaz.
public class RegisterRequest
{
    [Required(ErrorMessage = "Ad soyad zorunludur.")]
    [MaxLength(100, ErrorMessage = "Ad soyad en fazla 100 karakter olabilir.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "E-posta zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi giriniz.")]
    [MaxLength(100, ErrorMessage = "E-posta en fazla 100 karakter olabilir.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şifre zorunludur.")]
    [MinLength(8, ErrorMessage = "Şifre en az 8 karakter olmalıdır.")]
    [MaxLength(100, ErrorMessage = "Şifre en fazla 100 karakter olabilir.")]
    public string Password { get; set; } = string.Empty;
}
