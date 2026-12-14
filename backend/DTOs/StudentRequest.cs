using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// ÖĞRENCİ TANIMLAMA İSTEĞİ (Hesabım → "Öğrenciyim")
// Formalite kontrolü: okul adı dolu olmalı, okul numarası tam 10 karakter (harf veya rakam) olmalı.
public class StudentRequest
{
    [Required(ErrorMessage = "Okul adı zorunludur.")]
    [MinLength(3, ErrorMessage = "Okul adı en az 3 karakter olmalıdır.")]
    [MaxLength(100, ErrorMessage = "Okul adı en fazla 100 karakter olabilir.")]
    public string SchoolName { get; set; } = string.Empty;

    [Required(ErrorMessage = "Okul numarası zorunludur.")]
    [RegularExpression("^[A-Za-z0-9]{10}$",
        ErrorMessage = "Okul numarası 10 karakter olmalı ve sadece harf ve rakam içermelidir.")]
    public string StudentNumber { get; set; } = string.Empty;
}
