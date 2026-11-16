namespace Sinema.Api.Models;

// İADELER
// Online alınan bir bilet iptal edildiğinde bilet tablodan silinir (koltuk tekrar satışa açılsın diye),
// ödenen tutarın müşteriye geri verilebilmesi için de burada bir iade kaydı açılır.
// Sistemde sanal POS olmadığı için iade otomatik yapılmaz: görevli, kayıttaki kart özetine
// (son 4 hane, kart sahibi, banka) bakarak iadeyi yapar ve kaydı "Tamamlandı" olarak işaretler.
// Bilet silindiği için film, seans ve koltuk bilgileri burada metin olarak saklanır.
public class Refund
{
    public int Id { get; set; }

    // iptal edilen biletlerin kodları ve koltukları örn: "SNM-7K3P9Q, SNM-2LESFY" / "C5, C6"
    public string TicketCodes { get; set; } = string.Empty;

    public string Seats { get; set; } = string.Empty;

    public int TicketCount { get; set; }

    // iptal edilen seansın bilgileri
    public string MovieTitle { get; set; } = string.Empty;

    public DateTime SessionStartTime { get; set; }

    // müşteriye geri ödenecek tutar (biletlerin satış fiyatlarının toplamı)
    public decimal Amount { get; set; }

    // bileti alan kişi; hesabıyla aldıysa CustomerUserId dolu, misafirse boş
    public string CustomerName { get; set; } = string.Empty;

    public string? CustomerEmail { get; set; }

    public int? CustomerUserId { get; set; }

    // ödemenin yapıldığı kartın özeti (iade bu karta yapılır)
    public string? CardLast4 { get; set; }

    public string? CardHolderName { get; set; }

    public string? BankName { get; set; }

    // iade nereye yapılacak: "Card" (ödeme yapılan karta) veya "Wallet" (sinema bakiyesine).
    // Bakiyeye iade anında yapılır, kayıt doğrudan "Tamamlandı" olur.
    public string RefundMethod { get; set; } = PaymentMethods.Card;

    // iptali kim yaptı: "Müşteri", "Misafir" veya "Görevli"
    public string CancelledBy { get; set; } = string.Empty;

    public DateTime CancelledAt { get; set; }

    // "Bekliyor" veya "Tamamlandı" (bkz. RefundStatuses)
    public string Status { get; set; } = RefundStatuses.Pending;

    // iadeyi tamamlayan görevlinin adı ve tamamlama zamanı
    public string? CompletedBy { get; set; }

    public DateTime? CompletedAt { get; set; }
}
