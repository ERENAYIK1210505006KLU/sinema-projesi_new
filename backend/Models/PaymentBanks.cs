namespace Sinema.Api.Models;

// ONLINE ÖDEMEDE SEÇİLEBİLEN BANKALAR
// İade yapılırken paranın hangi bankanın kartına döneceği bu bilgiyle bulunur.
// Serbest metin yerine sabit liste kullanıyoruz (gider kategorilerindeki gibi);
// ödeme ekranındaki seçim kutusu da listeyi GET /api/shop/banks adresinden alır.
public static class PaymentBanks
{
    public static readonly string[] All =
    {
        "Akbank",
        "Denizbank",
        "Garanti BBVA",
        "Halkbank",
        "ING",
        "İş Bankası",
        "QNB",
        "VakıfBank",
        "Yapı Kredi",
        "Ziraat Bankası",
        "Diğer"
    };

    public static bool IsValid(string bank) => All.Contains(bank);
}
