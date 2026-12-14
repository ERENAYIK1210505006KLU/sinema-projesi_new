namespace Sinema.Api.DTOs;

// PERSONEL ÖZETİ (Personeller sayfasındaki karşılaştırma tablosunun bir satırı)
// Örnek: Eren → 12 bilet 7.200 TL + 8 ürün 960 TL = 8.160 TL ciro
public class StaffSummaryResponse
{
    public int Id { get; set; }

    public string FullName { get; set; } = string.Empty;

    public string Username { get; set; } = string.Empty;

    // "Admin" (Süper Admin) veya "Staff" (Personel)
    public string Role { get; set; } = string.Empty;

    // gişede sattığı bilet sayısı ve tutarı (iptal edilenler silindiği için dahil değil)
    public int TicketCount { get; set; }

    public decimal TicketRevenue { get; set; }

    // sattığı ürün adedi ve tutarı
    public int ProductQuantity { get; set; }

    public decimal ProductRevenue { get; set; }

    // toplam ciro = bilet + ürün
    public decimal TotalRevenue { get; set; }

    // yaptığı iptal sayısı (bilet + ürün)
    public int CancelCount { get; set; }

    // aralıktaki son işleminin zamanı (hiç işlemi yoksa boş)
    public DateTime? LastActivityAt { get; set; }
}
