using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// GİDER EKLEME VE GÜNCELLEME İSTEĞİ
// Ekleme (POST) ve güncelleme (PUT) aynı alanları istediği için tek DTO kullanıyoruz.
public class ExpenseRequest
{
    [Required(ErrorMessage = "Gider açıklaması zorunludur.")]
    [MaxLength(100, ErrorMessage = "Gider açıklaması en fazla 100 karakter olabilir.")]
    public string Title { get; set; } = string.Empty;

    [Required(ErrorMessage = "Gider kategorisi zorunludur.")]
    public string Category { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.01", "10000000",
        ParseLimitsInInvariantCulture = true,
        ErrorMessage = "Tutar 0'dan büyük olmalıdır.")]
    public decimal Amount { get; set; }

    // DateTime? (boş olabilir) + Required: tarih hiç gönderilmezse 400 döner.
    // Sadece DateTime yazsaydık gönderilmediğinde 01.01.0001 kabul edilirdi.
    [Required(ErrorMessage = "Gider tarihi zorunludur.")]
    public DateTime? ExpenseDate { get; set; }

    [MaxLength(300, ErrorMessage = "Not en fazla 300 karakter olabilir.")]
    public string? Note { get; set; }
}
