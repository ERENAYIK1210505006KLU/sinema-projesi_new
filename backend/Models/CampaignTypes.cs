namespace Sinema.Api.Models;

// KAMPANYA TÜRLERİ
// Kampanyanın türü serbest metin olmasın diye sabit bir liste kullanıyoruz (gider kategorilerindeki gibi).
// Value alanının anlamı türe göre değişir:
//   Percent    → yüzde indirim,  Value = indirim oranı (örn. 20 → %20 indirim)
//   Amount     → tutar indirimi, Value = alışveriş toplamından düşülecek TL (örn. 50 → 50 TL indirim)
//   GiftTicket → hediye bilet,   Value = en az kaç bilet alınınca 1 biletin hediye olacağı (örn. 4 → 4 bilete 1 hediye)
public static class CampaignTypes
{
    public const string Percent = "Percent";
    public const string Amount = "Amount";
    public const string GiftTicket = "GiftTicket";

    public static readonly string[] All = { Percent, Amount, GiftTicket };

    public static bool IsValid(string type) => All.Contains(type);
}
