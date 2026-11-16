namespace Sinema.Api.DTOs;

// KAMPANYA LİSTESİNDE DÖNEN BİLGİ
// Campaign modeline ek olarak kampanyanın bugünkü durumunu (Status) da gönderiyoruz.
public class CampaignResponse
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public string Code { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public decimal Value { get; set; }

    public DateTime StartDate { get; set; }

    public DateTime EndDate { get; set; }

    public bool IsActive { get; set; }

    // kullanım limiti (boşsa sınırsız) ve şimdiye kadarki kullanım sayısı
    public int? UsageLimit { get; set; }

    public int UsedCount { get; set; }

    // "Aktif", "Başlamadı", "Sona erdi", "Tükendi" veya "Durduruldu"
    public string Status { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}
