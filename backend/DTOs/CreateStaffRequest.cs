using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// YENİ PERSONEL HESABI İSTEĞİ
// Personel hesabını sadece Süper Admin açar. Rol istekte yok: bu adresten açılan
// her hesap Staff (personel) olur; kimse kendine yönetici hesabı açamaz.
public class CreateStaffRequest
{
    [Required(ErrorMessage = "Ad soyad zorunludur.")]
    [MaxLength(100, ErrorMessage = "Ad soyad en fazla 100 karakter olabilir.")]
    public string FullName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Kullanıcı adı zorunludur.")]
    [MinLength(3, ErrorMessage = "Kullanıcı adı en az 3 karakter olmalıdır.")]
    [MaxLength(50, ErrorMessage = "Kullanıcı adı en fazla 50 karakter olabilir.")]
    public string Username { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şifre zorunludur.")]
    [MinLength(8, ErrorMessage = "Şifre en az 8 karakter olmalıdır.")]
    [MaxLength(100, ErrorMessage = "Şifre en fazla 100 karakter olabilir.")]
    public string Password { get; set; } = string.Empty;
}
