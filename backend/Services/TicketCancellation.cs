using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.Models;

namespace Sinema.Api.Services;

// ONLINE BİLET İPTALİ VE İADE KAYDI
// Müşteri (Biletlerim), misafir (bilet numarası + e-posta) ve görevli (Satılan biletler)
// aynı kuralları kullansın diye iptal işlemleri tek bir yerde duruyor.
public static class TicketCancellation
{
    // Müşteri ve misafir, seansın başlamasına en az bu kadar saat kala iptal edebilir.
    public const int CancelLimitHours = 2;

    // Seansa 2 saatten fazla var mı?
    public static bool CanCustomerCancel(DateTime sessionStartTime) =>
        sessionStartTime - DateTime.Now >= TimeSpan.FromHours(CancelLimitHours);

    // İptal için son an: seans saatinden 2 saat önce
    public static DateTime CancelDeadline(DateTime sessionStartTime) =>
        sessionStartTime.AddHours(-CancelLimitHours);

    // Bu iptal isteğinde hangi bilet iptal edilir? Biletler artık TEK TEK iptal edilir.
    //   - Kampanyasız ve yüzde/tutar indirimli biletler: müşterinin seçtiği bilet.
    //   - Hediye bilet kampanyası ("2 al 1 öde" gibi): iptal SIRAYLA yapılır: önce hediye, sonra ücretli,
    //     sonra yine hediye... Böylece kalan biletler her zaman kampanya kuralına uyar ve müşteri
    //     ücretli bileti iade alıp hediye bileti bedavaya elinde tutamaz.
    //     Örn. 2 al 1 öde, 4 bilet (2 ücretli + 2 hediye): hediye → ücretli → hediye → ücretli.
    // Aynı alışveriş = aynı seans, aynı alıcı, aynı satış anı, aynı kampanya.
    public static async Task<List<Ticket>> GetTicketsToCancelAsync(AppDbContext context, Ticket ticket)
    {
        if (ticket.CampaignId is null)
        {
            return new List<Ticket> { ticket };
        }

        var campaign = await context.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(c => c.Id == ticket.CampaignId);

        if (campaign is null || campaign.Type != CampaignTypes.GiftTicket)
        {
            return new List<Ticket> { ticket };
        }

        var purchase = await context.Tickets
            .Where(other => other.SessionId == ticket.SessionId
                && other.CustomerEmail == ticket.CustomerEmail
                && other.SoldAt == ticket.SoldAt
                && other.CampaignId == ticket.CampaignId)
            .ToListAsync();

        var nextId = ChooseNextGiftCancel(
            purchase.Select(t => (t.Id, t.SalePrice, t.SeatRow, t.SeatNumber)), (int)campaign.Value, ticket.Id);

        return new List<Ticket> { purchase.First(t => t.Id == nextId) };
    }

    // Hediye bilet kampanyalı bir alışverişte sıradaki iptal edilecek biletin numarasını seçer.
    //   giftEvery: kampanyanın değeri (her kaç bilete 1 hediye)
    //   preferredId: müşterinin tıkladığı bilet; uygun türdeyse onu seçeriz
    // Kural: iptalden sonra kalan bilet sayısının hak ettiğinden fazla hediye kalmamalı.
    //   Hak edilen hediye = kalan bilet / giftEvery (tam sayı bölmesi).
    //   Elimizdeki hediye bundan fazlaysa bir HEDİYE bilet, değilse bir ÜCRETLİ bilet iptal edilir.
    public static int ChooseNextGiftCancel(
        IEnumerable<(int Id, decimal Price, string Row, int Number)> purchase, int giftEvery, int? preferredId = null)
    {
        var tickets = purchase.ToList();
        var gifts = tickets.Where(t => t.Price == 0).ToList();
        var paid = tickets.Where(t => t.Price > 0).ToList();

        var allowedGiftsAfter = (tickets.Count - 1) / Math.Max(giftEvery, 1);
        var candidates = gifts.Count > allowedGiftsAfter ? gifts : paid;

        if (candidates.Count == 0)
        {
            candidates = tickets;
        }

        if (preferredId is not null && candidates.Any(t => t.Id == preferredId))
        {
            return preferredId.Value;
        }

        // Tercih yoksa en arkadaki koltuktan başla (sıra harfi ve numarası en büyük olan)
        return candidates
            .OrderByDescending(t => t.Row)
            .ThenByDescending(t => t.Number)
            .First().Id;
    }

    // İptal edilen biletler için iade kaydı oluşturur (kaydetmez; çağıran SaveChanges yapar).
    // Ücretsiz (tamamı hediye) biletlerde geri ödenecek para olmadığı için null döner.
    //   requestedMethod: müşterinin seçtiği iade yöntemi (misafir ve görevli iptalinde null)
    public static Refund? CreateRefund(
        List<Ticket> tickets, string movieTitle, DateTime sessionStartTime, string cancelledBy,
        string? requestedMethod = null)
    {
        // Toplamı bellekte alıyoruz (SQLite decimal toplayamıyor; liste zaten bellekte)
        var amount = tickets.Sum(ticket => ticket.SalePrice);

        if (amount <= 0)
        {
            return null;
        }

        var first = tickets[0];

        return new Refund
        {
            TicketCodes = string.Join(", ", tickets.Select(ticket => ticket.Code)),
            Seats = string.Join(", ", tickets.Select(ticket => $"{ticket.SeatRow}{ticket.SeatNumber}")),
            TicketCount = tickets.Count,
            MovieTitle = movieTitle,
            SessionStartTime = sessionStartTime,
            Amount = amount,
            CustomerName = first.CustomerName,
            CustomerEmail = first.CustomerEmail,
            CustomerUserId = first.CustomerUserId,
            CardLast4 = first.CardLast4,
            CardHolderName = first.CardHolderName,
            BankName = first.BankName,
            RefundMethod = ResolveRefundMethod(first, requestedMethod),
            CancelledBy = cancelledBy,
            CancelledAt = DateTime.Now,
            Status = RefundStatuses.Pending
        };
    }

    // İade nereye yapılacak?
    //   - Misafir (hesabı yok) → bakiyesi olamayacağı için karta
    //   - Bilet bakiyeyle alındıysa → bakiyeye (karttan para çekilmedi ki karta dönsün)
    //   - Kartla alan müşteri → seçtiği yere (seçmediyse karta)
    public static string ResolveRefundMethod(Ticket ticket, string? requestedMethod)
    {
        if (ticket.CustomerUserId is null)
        {
            return PaymentMethods.Card;
        }

        if (ticket.PaymentMethod == PaymentMethods.Wallet)
        {
            return PaymentMethods.Wallet;
        }

        return requestedMethod == PaymentMethods.Wallet ? PaymentMethods.Wallet : PaymentMethods.Card;
    }

    // Bakiyeye iadeyi hemen uygular: tutar müşterinin bakiyesine eklenir, kayıt "Tamamlandı" olur.
    // Karta iadede bir şey yapmaz (kayıt "Bekliyor" kalır, görevli İadeler ekranından kapatır).
    // Kaydetmez; çağıran SaveChanges yapar. Müşterinin yeni bakiyesini döner (karta iadede null).
    public static async Task<decimal?> ApplyWalletRefundAsync(AppDbContext context, Refund? refund)
    {
        if (refund is null || refund.RefundMethod != PaymentMethods.Wallet || refund.CustomerUserId is null)
        {
            return null;
        }

        var customer = await context.Users.FirstAsync(user => user.Id == refund.CustomerUserId);

        customer.WalletBalance += refund.Amount;

        refund.Status = RefundStatuses.Completed;
        refund.CompletedAt = DateTime.Now;
        refund.CompletedBy = "Sinema bakiyesine aktarıldı";

        return customer.WalletBalance;
    }

    // Müşteriye gösterilecek iade cümlesi
    public static string RefundMessage(Refund? refund, decimal? newWalletBalance = null)
    {
        if (refund is null)
        {
            return "Biletleriniz iptal edildi. Ücretsiz (hediye) bilet olduğu için iade yapılacak bir tutar yoktur.";
        }

        var turkish = new CultureInfo("tr-TR");

        if (refund.RefundMethod == PaymentMethods.Wallet)
        {
            var balanceText = newWalletBalance is null
                ? ""
                : $" Yeni bakiyeniz: {newWalletBalance.Value.ToString("N2", turkish)} TL.";

            return $"Biletleriniz iptal edildi. {refund.Amount.ToString("N2", turkish)} TL sinema bakiyenize eklendi." +
                   balanceText;
        }

        var card = refund.CardLast4 is null
            ? "ödeme yaptığınız karta"
            : $"{refund.BankName} **** {refund.CardLast4} numaralı kartınıza";

        return $"Biletleriniz iptal edildi. {refund.Amount.ToString("N2", new CultureInfo("tr-TR"))} TL tutarındaki iadeniz {card} yapılacaktır.";
    }
}
