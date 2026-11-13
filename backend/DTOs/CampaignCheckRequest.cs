using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// KAMPANYA KODU KONTROLÜ (shop.html sepetindeki "Uygula" → POST /api/shop/campaigns/check)
// Hangi seanstan kaç bilet alınacağı gönderilir, backend indirimi hesaplayıp döner.
public class CampaignCheckRequest
{
    [Required(ErrorMessage = "Kampanya kodunu giriniz.")]
    [MaxLength(20, ErrorMessage = "Kampanya kodu en fazla 20 karakter olabilir.")]
    public string Code { get; set; } = string.Empty;

    [Range(1, int.MaxValue, ErrorMessage = "Geçerli bir seans seçiniz.")]
    public int SessionId { get; set; }

    [Range(1, 6, ErrorMessage = "Koltuk sayısı 1 ile 6 arasında olmalıdır.")]
    public int SeatCount { get; set; }
}
