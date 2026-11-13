namespace Sinema.Api.DTOs;

// KAMPANYA KODU KONTROLÜNÜN SONUCU
// Sepette "Ara toplam / İndirim (KOD) / Ödenecek" satırları bu bilgilerle çizilir.
public class CampaignCheckResponse
{
    public string CampaignName { get; set; } = string.Empty;

    public string Code { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    // indirimsiz toplam (bilet sayısı × seans fiyatı)
    public decimal Subtotal { get; set; }

    public decimal Discount { get; set; }

    // ödenecek tutar = Subtotal - Discount
    public decimal Total { get; set; }
}
