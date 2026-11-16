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

    // Kampanyanın kullanım hakkı bitti mi? (UsageLimit boşsa sınırsızdır)
    public static bool IsUsedUp(Campaign campaign) =>
        campaign.UsageLimit is not null && campaign.UsedCount >= campaign.UsageLimit;

    // Kalan kullanım hakkı (sınırsızsa null)
    public static int? RemainingUses(Campaign campaign) =>
        campaign.UsageLimit is null ? null : Math.Max(0, campaign.UsageLimit.Value - campaign.UsedCount);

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

        // Kullanım limiti: limit konmuşsa ve kullanım sayısı limite ulaştıysa kod artık geçmez.
        if (IsUsedUp(campaign))
        {
            return "Bu kampanya kodunun kullanım hakkı dolmuştur.";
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
    //   GiftTicket → her Value bilete 1 bilet hediye (fiyatı 0).
    //                Örn. Value = 2: 2 bilete 1, 4 bilete 2, 6 bilete 3 hediye.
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
            prices = ApplyAmountDiscount(prices, campaign.Value);
        }
        else if (campaign.Type == CampaignTypes.GiftTicket)
        {
            // Kaç bilet hediye? Tam sayı bölmesi: 5 bilet / 2 = 2 hediye (artan 1 bilet ücretli kalır)
            var giftCount = ticketCount / (int)campaign.Value;

            // Hediyeleri listenin sonundaki biletlere veriyoruz.
            for (var i = 0; i < giftCount; i++)
            {
                prices[prices.Count - 1 - i] = 0;
            }
        }

        return prices;
    }

    // Toplamdan sabit bir tutar düşer ve indirimi biletlere dağıtır.
    // Hem "tutar indirimi" kampanyası hem de sinema bakiyesiyle ödemedeki 100 TL indirim bunu kullanır.
    //   - İndirim toplamdan büyük olamaz: 100 TL'lik sepete 150 TL indirim → 100 TL indirim (toplam 0 olur)
    //   - Bir bilet 0'ın altına inmesin diye indirim, biletlerin fiyatı oranında değil sırayla dağıtılır.
    //   - Kuruşu kuruşuna dağıtıyoruz ki bilet fiyatlarının toplamı ödenen tutara tam eşit olsun.
    //     Örn. 10 TL indirim, 3 bilet → 3,34 + 3,33 + 3,33
    public static List<decimal> ApplyAmountDiscount(List<decimal> prices, decimal amount)
    {
        var result = prices.ToList();
        var total = result.Sum();
        var discount = Math.Round(Math.Min(amount, total), 2);

        // Önce indirimi eşit paylara bölmeyi dene (hediye bilet gibi 0 TL'lik biletler hariç)
        var paidIndexes = Enumerable.Range(0, result.Count).Where(i => result[i] > 0).ToList();

        if (paidIndexes.Count == 0 || discount <= 0)
        {
            return result;
        }

        var share = Math.Floor(discount * 100 / paidIndexes.Count) / 100;
        var extraCents = (int)((discount - share * paidIndexes.Count) * 100);
        var remaining = 0m;   // bir biletin fiyatından büyük düşen pay, sonraki biletlerden düşülür

        for (var k = 0; k < paidIndexes.Count; k++)
        {
            var i = paidIndexes[k];
            var ticketDiscount = (k < extraCents ? share + 0.01m : share) + remaining;
            var applied = Math.Min(ticketDiscount, result[i]);

            result[i] -= applied;
            remaining = ticketDiscount - applied;
        }

        return result;
    }
}
