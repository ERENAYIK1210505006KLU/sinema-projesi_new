namespace Sinema.Api.Models;


    // bilet ile alakalı kısımlar burada
public class Ticket
{

    
    public int Id { get; set; }

    //biletin ait oldugu seans 
    public int SessionId { get; set; }

    // Koltuğun sıra harfi örn: H
    public string SeatRow { get; set; } = string.Empty;

    //koltuk numarası örn:5 ..
    public int SeatNumber { get; set; }

    //müşteri ismi biletteki
    public string CustomerName { get; set; } = string.Empty;


    //burası bilet satan kişini ID sisteme girip satış işlemini yapan kişi 
    public int UserId { get; set; }

    //satişin yapıldıgı tarih ve saat
    public DateTime SoldAt { get; set; }
    
// Biletin satıldığı andaki fiyatı saklar.
    public decimal SalePrice {get; set;}

  
}