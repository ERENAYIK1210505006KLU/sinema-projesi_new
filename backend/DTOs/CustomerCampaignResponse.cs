namespace Sinema.Api.DTOs;

// MÜŞTERİYE GÖSTERİLEN KAMPANYA (GET /api/shop/campaigns)
// Yöneticinin gördüğü CampaignResponse'tan farklı olarak iç bilgiler
// (durum, oluşturulma tarihi, başlangıç tarihi) gönderilmez.
public class CustomerCampaignResponse
{
    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public decimal Value { get; set; }

    // kampanyanın son geçerli günü
    public DateTime EndDate { get; set; }

    // kalan kullanım hakkı (limitsiz kampanyada boş)
    public int? RemainingUses { get; set; }
}
