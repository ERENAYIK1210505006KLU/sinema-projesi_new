namespace Sinema.Api.DTOs;

//* Bilet listeleme ve detay yanıtlarında kullanılacak bilgileri tanımlar.
//* Film, salon, seans, koltuk ve müşteri bilgilerini bir arada taşır.
//* Veritabanında yeni bir tablo oluşturmaz.
//* Ortak yanıt yapısını tek sınıfta tutarak tekrarları azaltır.

public class TicketResponse
{
    public int Id { get; set; }

    public int SessionId { get; set; }

    public string MovieTitle { get; set; } = string.Empty;

    public string HallName { get; set; } = string.Empty;

    public DateTime StartTime { get; set; }

    public string SeatRow { get; set; } = string.Empty;

    public int SeatNumber { get; set; }

    public string CustomerName { get; set; } = string.Empty;



    public int UserId { get; set; }

    public DateTime SoldAt { get; set; }

//* Biletin satış fiyatını frontend'e göndermek için kullanılır.
    public decimal SalePrice {get; set; }
}