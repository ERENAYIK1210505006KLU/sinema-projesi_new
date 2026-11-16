using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// KAMPANYA EKLEME VE GÜNCELLEME İSTEĞİ
// Ekleme (POST) ve güncelleme (PUT) aynı alanları istediği için tek DTO kullanıyoruz.
public class CampaignRequest
{
    [Required(ErrorMessage = "Kampanya adı zorunludur.")]
    [MaxLength(100, ErrorMessage = "Kampanya adı en fazla 100 karakter olabilir.")]
    public string Name { get; set; } = string.Empty;

    [MaxLength(300, ErrorMessage = "Açıklama en fazla 300 karakter olabilir.")]
    public string? Description { get; set; }

    // Sadece harf ve rakam, 3–20 karakter. Türkçe karakter kullanılmaz (müşteri kolay yazsın diye).
    [Required(ErrorMessage = "Kampanya kodu zorunludur.")]
    [RegularExpression("^[A-Za-z0-9]{3,20}$",
        ErrorMessage = "Kampanya kodu 3–20 karakter olmalı ve sadece harf (Türkçe karakter hariç) ve rakam içermelidir.")]
    public string Code { get; set; } = string.Empty;

    [Required(ErrorMessage = "Kampanya türü zorunludur.")]
    public string Type { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.01", "100000",
        ParseLimitsInInvariantCulture = true,
        ErrorMessage = "Kampanya değeri 0'dan büyük olmalıdır.")]
    public decimal Value { get; set; }

    [Required(ErrorMessage = "Başlangıç tarihi zorunludur.")]
    public DateTime? StartDate { get; set; }

    [Required(ErrorMessage = "Bitiş tarihi zorunludur.")]
    public DateTime? EndDate { get; set; }

    public bool IsActive { get; set; } = true;

    // isteğe bağlı kullanım limiti: boş bırakılırsa kod sınırsız kullanılabilir
    [Range(1, 100000, ErrorMessage = "Kullanım limiti 1 ile 100.000 arasında olmalıdır.")]
    public int? UsageLimit { get; set; }
}
