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
}
