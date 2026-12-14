namespace Sinema.Api.Models;

// PERSONEL İŞLEM TÜRLERİ
// İşlem adlarını tek yerde sabit tutuyoruz (UserRoles ile aynı mantık).
// Ekranda Türkçe adları gösterilir: Label() metodu çeviriyi yapar.
public static class StaffActions
{
    public const string TicketSale = "TicketSale";
    public const string TicketCancel = "TicketCancel";
    public const string ProductSale = "ProductSale";
    public const string ProductSaleCancel = "ProductSaleCancel";
    public const string RefundComplete = "RefundComplete";

    public static string Label(string action) => action switch
    {
        TicketSale => "Bilet satışı",
        TicketCancel => "Bilet iptali",
        ProductSale => "Ürün satışı",
        ProductSaleCancel => "Ürün satışı iptali",
        RefundComplete => "İade tamamlandı",
        _ => action
    };
}
