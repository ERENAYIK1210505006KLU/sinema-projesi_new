namespace Sinema.Api.DTOs;

// MÜŞTERİNİN BİLET İPTAL İSTEĞİ (Biletlerim → POST /api/me/tickets/5/cancel)
// Müşteri iadenin nereye yapılacağını seçer:
//   "Card"   → ödeme yaptığı karta (görevli bankadan yapar, birkaç iş günü sürebilir)
//   "Wallet" → sinema bakiyesine (anında eklenir, bakiyeyle alışverişte 100 TL indirim)
// Bilet zaten bakiyeyle alındıysa iade her zaman bakiyeye yapılır.
public class CancelTicketRequest
{
    public string RefundMethod { get; set; } = "Card";
}
