using Sinema.Api.Models;

namespace Sinema.Api.Services;

// KAMPANYA İNDİRİMİ HESABI
// Hem "kodu kontrol et" (CustomerCampaignsController) hem de "satın al" (ShopController)
// aynı hesabı kullansın diye kurallar tek bir yerde duruyor.
// Böylece müşterinin sepette gördüğü tutar ile backend'in kaydettiği tutar her zaman aynı olur.
public static class CampaignPricing
{
    // "kasim20 " → "KASIM20" (kampanya kodları veritabanında büyük harfle saklanıyor)
    public static string NormalizeCode(string code) => code.Trim().ToUpperInvariant();

    // Kampanya bugün kullanılabilir mi? (durdurulmamış ve bugün başlangıç–bitiş aralığında)
    public static bool IsValidToday(Campaign campaign)
    {
        var today = DateTime.Today;

        return campaign.IsActive && today >= campaign.StartDate && today <= campaign.EndDate;
    }

    // Kampanya bu alışverişte kullanılabilir mi? Sorun yoksa null, varsa Türkçe hata mesajı döner.
    public static string? Validate(Campaign? campaign, int ticketCount)
    {
        if (campaign is null)
        {
            return "Kampanya kodu bulunamadı. Lütfen kodu kontrol ediniz.";
        }

        if (!campaign.IsActive)
        {
            return "Bu kampanya şu anda geçerli değil.";
        }

        if (DateTime.Today < campaign.StartDate)
        {
            return $"Bu kampanya {campaign.StartDate:dd.MM.yyyy} tarihinde başlayacak.";
        }

        if (DateTime.Today > campaign.EndDate)
        {
            return "Bu kampanyanın süresi dolmuş.";
        }

        if (campaign.Type == CampaignTypes.GiftTicket && ticketCount < campaign.Value)
        {
            return $"Bu kampanyadan yararlanmak için en az {campaign.Value:0} bilet seçmelisiniz.";
        }

        return null;
    }

    // Her biletin kampanyalı fiyatını hesaplar. Listedeki sıra koltukların sırasıyla aynıdır.
    //   Percent    → her biletin fiyatından %Value düşülür
    //   Amount     → toplamdan Value TL düşülür (toplam 0'ın altına inmez), indirim biletlere dağıtılır
    //   GiftTicket → bilet sayısı Value'ya ulaştıysa son bilet hediye (fiyatı 0)
    public static List<decimal> CalculatePrices(Campaign campaign, decimal ticketPrice, int ticketCount)
    {
        var prices = Enumerable.Repeat(ticketPrice, ticketCount).ToList();

        if (campaign.Type == CampaignTypes.Percent)
        {
            var discountedPrice = Math.Round(ticketPrice * (100 - campaign.Value) / 100, 2);

            for (var i = 0; i < prices.Count; i++)
            {
                prices[i] = discountedPrice;
            }
        }
        else if (campaign.Type == CampaignTypes.Amount)
        {
            var subtotal = ticketPrice * ticketCount;

            // İndirim, toplamdan büyük olamaz: 100 TL'lik sepete 150 TL indirim → 100 TL indirim
            var discount = Math.Round(Math.Min(campaign.Value, subtotal), 2);

            // İndirimi biletlere kuruşu kuruşuna dağıtıyoruz ki bilet fiyatlarının toplamı
            // ödenen tutara tam eşit olsun. Örn. 10 TL indirim, 3 bilet → 3,34 + 3,33 + 3,33
            var share = Math.Floor(discount * 100 / ticketCount) / 100;
            var extraCents = (int)((discount - share * ticketCount) * 100);

            for (var i = 0; i < prices.Count; i++)
            {
                var ticketDiscount = i < extraCents ? share + 0.01m : share;
                prices[i] = ticketPrice - ticketDiscount;
            }
        }
        else if (campaign.Type == CampaignTypes.GiftTicket && ticketCount >= campaign.Value)
        {
            prices[^1] = 0;   // ^1 = listenin son elemanı
        }

        return prices;
    }
}
