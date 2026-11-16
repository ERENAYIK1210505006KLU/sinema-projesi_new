namespace Sinema.Api.Models;

// İADE DURUMLARI
// Bilet iptal edilince iade kaydı "Bekliyor" olarak açılır.
// Muhasebe/görevli iadeyi bankadan karta yaptıktan sonra İadeler ekranından "Tamamlandı" olarak işaretler.
public static class RefundStatuses
{
    public const string Pending = "Bekliyor";
    public const string Completed = "Tamamlandı";
}
