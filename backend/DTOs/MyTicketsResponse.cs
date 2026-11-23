namespace Sinema.Api.DTOs;

// MÜŞTERİNİN BİLETLERİ (GET /api/me/tickets)
// Biletler seans seans gruplanır: aynı seans için alınan 3 koltuk tek bir "kart" olur.
//   Upcoming → henüz başlamamış seanslar (en yakını en üstte)
//   Past     → başlamış/geçmiş seanslar, yani gittiği filmler (en yenisi en üstte)
public class MyTicketsResponse
{
    public int TicketCount { get; set; }

    // gittiği (seansı geçmiş) farklı film sayısı
    public int WatchedMovieCount { get; set; }

    public decimal TotalSpent { get; set; }

    public List<MyBookingItem> Upcoming { get; set; } = new();

    public List<MyBookingItem> Past { get; set; } = new();

    // sinema bakiyesi (cüzdan)
    public decimal WalletBalance { get; set; }

    // müşterinin iptal ettiği biletlerin iadeleri (en yenisi en üstte)
    public List<MyRefundItem> Refunds { get; set; } = new();
}

// Bir iade kaydı: hangi film, hangi koltuklar, ne kadar, hangi karta, durumu ne
public class MyRefundItem
{
    public string MovieTitle { get; set; } = string.Empty;

    public string Seats { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public string? CardLast4 { get; set; }

    public string? BankName { get; set; }

    // "Bekliyor" veya "Tamamlandı"
    public string Status { get; set; } = string.Empty;

    // "Card" (karta iade) veya "Wallet" (bakiyeye iade)
    public string RefundMethod { get; set; } = string.Empty;

    public DateTime CancelledAt { get; set; }
}

// Bir seans için alınan biletler
public class MyBookingItem
{
    public int SessionId { get; set; }

    public string MovieTitle { get; set; } = string.Empty;

    public string Genre { get; set; } = string.Empty;

    public string? PosterUrl { get; set; }

    public string HallName { get; set; } = string.Empty;

    public DateTime StartTime { get; set; }

    public decimal TotalPrice { get; set; }

    // seansa 2 saatten fazla varsa biletler iptal edilebilir
    public bool CanCancel { get; set; }

    // bu biletler sinema bakiyesiyle mi alındı
    public bool PaidWithWallet { get; set; }

    // iptal için son an (seanstan 2 saat önce)
    public DateTime CancelDeadline { get; set; }

    public List<MyTicketItem> Tickets { get; set; } = new();
}

public class MyTicketItem
{
    public int Id { get; set; }

    public string SeatRow { get; set; } = string.Empty;

    public int SeatNumber { get; set; }

    public string? Code { get; set; }

    public decimal SalePrice { get; set; }

    // bilet kampanyayla alındıysa kampanyanın adı (yoksa boş)
    public string? CampaignName { get; set; }

    // hediye bilet mi? (hediye bilet kampanyasında ücretsiz verilen bilet)
    public bool IsGift { get; set; }

    // bu bilet şu an iptal edilebilir mi? Hediye bilet kampanyasında biletler sırayla
    // (önce hediye, sonra ücretli) iptal edildiği için sadece sıradaki bilette true olur.
    public bool CanCancelThis { get; set; }
}
