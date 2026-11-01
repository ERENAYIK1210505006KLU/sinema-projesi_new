namespace Sinema.Api.Models;

    // SEANSLAR
    // Burada bir filmin hangi salonda, ne zaman ve kaç paraya bileti satacağımız tutuluyor.
    // Örnek verecek olursam 1 numaralı film, 2 numaralı salonda, 20 Ekim saat 20.00 de , 478tl ye gösterilecek gibisinden..
public class Session
{
    public int Id { get; set; }

    //gösterilecek film numarası
    public int MovieId { get; set; }

    //gösterilecek salonun numarası
    public int HallId { get; set; }

    //seans tarih ve saat
    public DateTime StartTime { get; set; }

    //Bilet fiyatı
    public decimal Price { get; set; }
}