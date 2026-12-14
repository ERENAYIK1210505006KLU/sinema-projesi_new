namespace Sinema.Api.Models;

// ÜRÜNLER
//* Sinemada bilet dışında satılan ürünler: mısır, içecek, çikolata gibi.
//* Örnek: "Büyük Boy Mısır", Yiyecek kategorisi, 120 TL, stokta 50 adet.
public class Product
{
    public int Id { get; set; }

    // ürünün adı örn: Orta Boy Kola
    public string Name { get; set; } = string.Empty;

    // ürünün kategorisi örn: Yiyecek, İçecek, Atıştırmalık
    public string Category { get; set; } = string.Empty;

    // satış fiyatı (TL)
    public decimal Price { get; set; }

    // depoda kalan adet; her satışta azalır, satış iptal edilince geri artar
    public int Stock { get; set; }


}
