namespace Sinema.Api.Models;

// ÜRÜN SATIŞLARI
// Her satır bir satış işlemidir: hangi üründen, kaç adet, kaça, kim, ne zaman sattı.
// Bilet tablosuna (Ticket) benzer; fark, burada koltuk yerine adet olmasıdır.
public class ProductSale
{
    public int Id { get; set; }

    // satılan ürün (Products tablosuna yabancı anahtar)
    public int ProductId { get; set; }

    // kaç adet satıldı
    public int Quantity { get; set; }

    // satış anındaki birim fiyat; ürün fiyatı sonradan değişse bile eski satış doğru kalır
    // (bilet tablosundaki SalePrice ile aynı mantık)
    public decimal UnitPrice { get; set; }

    // toplam tutar = adet × birim fiyat
    public decimal TotalPrice { get; set; }

    // satışı yapan görevli (Users tablosuna yabancı anahtar)
    public int UserId { get; set; }

    // satışın yapıldığı tarih ve saat
    public DateTime SoldAt { get; set; }
}
