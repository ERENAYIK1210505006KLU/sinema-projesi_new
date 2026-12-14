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



    // gişede satan görevli (online satışta boş)
    public int? UserId { get; set; }

    // satış kanalı: BoxOffice (gişe) veya Online
    // öğrenci bileti mi (tarife: Öğrenci %15 indirimli / Yetişkin)
    public bool IsStudent { get; set; }

    public string SalesChannel { get; set; } = string.Empty;

    // online bilet kodu (gişe biletlerinde boş)
    public string? Code { get; set; }

    // online alışverişteki e-posta (gişe biletlerinde boş)
    public string? CustomerEmail { get; set; }

    public DateTime SoldAt { get; set; }

//* Biletin satış fiyatını frontend'e göndermek için kullanılır.
    public decimal SalePrice {get; set; }

    // bilet kampanyayla alındıysa kampanyanın adı ve türü (kampanyasız biletlerde boş)
    // Türü "GiftTicket" ve fiyatı 0 olan bilet hediye bilettir.
    public string? CampaignName { get; set; }

    public string? CampaignType { get; set; }
}