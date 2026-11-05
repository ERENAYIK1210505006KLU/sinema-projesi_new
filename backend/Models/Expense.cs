namespace Sinema.Api.Models;

// GİDERLER (ön muhasebe)
// Sinemanın yaptığı her harcama bir satırdır: kira, personel maaşı, elektrik faturası,
// film kirası, satılacak ürünlerin alımı gibi.
// Gelirleri ayrıca tutmuyoruz; gelir zaten bilet (Tickets) ve ürün satışlarından (ProductSales) geliyor.
public class Expense
{
    public int Id { get; set; }

    // giderin kısa açıklaması örn: "Kasım ayı kirası"
    public string Title { get; set; } = string.Empty;

    // gider türü örn: "Kira", "Personel" (izin verilen liste ExpenseCategories sınıfında)
    public string Category { get; set; } = string.Empty;

    // tutar (TL)
    public decimal Amount { get; set; }

    // giderin ait olduğu gün (faturanın / ödemenin tarihi)
    public DateTime ExpenseDate { get; set; }

    // isteğe bağlı not örn: fatura numarası
    public string? Note { get; set; }

    // gideri sisteme kaydeden görevli (Users tablosuna yabancı anahtar)
    public int UserId { get; set; }

    // kaydın sisteme girildiği an
    public DateTime CreatedAt { get; set; }
}
