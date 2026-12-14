using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

// MUHASEBE ÖZETİ İSTEKLERİNİ KARŞILAYAN YER
// Örnek: GET /api/accounting/summary?from=2026-11-01&to=2026-11-30
//
// Gelirler: o aralıkta satılan biletler (SalePrice) + ürün satışları (TotalPrice)
// Giderler: o aralıktaki gider kayıtları (Expenses)
// Net kâr  = toplam gelir − toplam gider
// Ayrıca: gişe/online ayrımı, kampanya indirimi, iadeler, film ve ürün kırılımları,
// personel cirosu ve bir önceki dönemle karşılaştırma (muhasebe paneli için).
// [Authorize(Roles = Admin)]: Muhasebe sadece Süper Admin'e açıktır; personel (Staff) 403 alır.
[ApiController]
[Route("api/accounting")]
[Authorize(Roles = UserRoles.Admin)]
public class AccountingController : ControllerBase
{
    // Çok uzun aralıklar sunucuyu yormasın diye en fazla bir yıllık özet veriyoruz.
    private const int MaxDays = 366;

    private readonly AppDbContext _context;

    public AccountingController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("summary")]
    [ProducesResponseType(typeof(AccountingSummaryResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetSummary(
        [FromQuery(Name = "from")] DateTime? fromDate,
        [FromQuery(Name = "to")] DateTime? toDate)
    {
        // Parametre adları C#'ta "fromDate/toDate", adreste ise ?from=...&to=... olarak görünür.
        // ("from" C#'ta LINQ sorgularında kullanılan bir anahtar kelime olduğu için değişken adı yapmadık.)
        var (start, end) = DateRange.Resolve(fromDate, toDate);

        if (end < start)
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Bitiş tarihi başlangıç tarihinden önce olamaz."
            });
        }

        if ((end - start).TotalDays >= MaxDays)
        {
            return BadRequest(new ErrorResponse
            {
                Message = "En fazla 1 yıllık özet alınabilir."
            });
        }

        // "to" günü de dahil olsun diye bir sonraki günün 00:00'ına kadar alıyoruz.
        var endExclusive = end.AddDays(1);

        // SQLite decimal toplayamadığı için (rapor sayfasındaki gibi) satırları çekip
        // toplamları bellekte C# ile hesaplıyoruz.

        // Biletler: film adı, seans fiyatı (indirim hesabı için), satış kanalı ve satan personelle
        var tickets = await (
            from ticket in _context.Tickets.AsNoTracking()
            join session in _context.Sessions on ticket.SessionId equals session.Id
            join movie in _context.Movies on session.MovieId equals movie.Id
            where ticket.SoldAt >= start && ticket.SoldAt < endExclusive
            select new
            {
                ticket.SoldAt,
                ticket.SalePrice,
                SessionPrice = session.Price,
                ticket.CampaignId,
                ticket.IsStudent,
                ticket.SalesChannel,
                ticket.UserId,
                MovieTitle = movie.Title
            })
            .ToListAsync();

        // Ürün satışları: ürün adı ve kategorisiyle
        var productSales = await (
            from sale in _context.ProductSales.AsNoTracking()
            join product in _context.Products on sale.ProductId equals product.Id
            where sale.SoldAt >= start && sale.SoldAt < endExclusive
            select new
            {
                sale.SoldAt,
                sale.Quantity,
                sale.TotalPrice,
                sale.UserId,
                ProductName = product.Name,
                product.Category
            })
            .ToListAsync();

        var expenses = await _context.Expenses
            .AsNoTracking()
            .Where(expense => expense.ExpenseDate >= start && expense.ExpenseDate < endExclusive)
            .Select(expense => new { expense.ExpenseDate, expense.Category, expense.Amount })
            .ToListAsync();

        // Aralıkta iptal edilip iade kaydı açılan online biletler
        var refunds = await _context.Refunds
            .AsNoTracking()
            .Where(refund => refund.CancelledAt >= start && refund.CancelledAt < endExclusive)
            .Select(refund => new { refund.Amount, refund.Status })
            .ToListAsync();

        // Personel adları (personel cirosu tablosu için)
        var staffNames = await _context.Users
            .AsNoTracking()
            .Where(user => user.Role == UserRoles.Staff || user.Role == UserRoles.Admin)
            .ToDictionaryAsync(user => user.Id, user => user.FullName);

        var ticketRevenue = tickets.Sum(ticket => ticket.SalePrice);
        var productRevenue = productSales.Sum(sale => sale.TotalPrice);
        var totalIncome = ticketRevenue + productRevenue;
        var totalExpense = expenses.Sum(expense => expense.Amount);
        var netProfit = totalIncome - totalExpense;

        // Kategori bazında giderler: en büyük gider en üstte
        var byCategory = expenses
            .GroupBy(expense => expense.Category)
            .Select(group => new ExpenseCategoryItem
            {
                Category = group.Key,
                Amount = group.Sum(expense => expense.Amount),
                Count = group.Count()
            })
            .OrderByDescending(item => item.Amount)
            .ToList();

        // Gişe / online ayrımı
        var boxOffice = tickets.Where(ticket => ticket.SalesChannel == TicketChannels.BoxOffice).ToList();
        var online = tickets.Where(ticket => ticket.SalesChannel == TicketChannels.Online).ToList();

        // Öğrenci indirimi: öğrenci biletlerinde (seans fiyatı − öğrenci fiyatı)
        var studentTickets = tickets.Where(ticket => ticket.IsStudent).ToList();
        var studentDiscount = studentTickets
            .Sum(ticket => ticket.SessionPrice - StudentPricing.Apply(ticket.SessionPrice));

        // Kampanya indirimi: kampanyalı biletlerde (temel fiyat − ödenen fiyat).
        // Temel fiyat öğrenci biletinde öğrenci fiyatıdır; böylece öğrenci indirimi iki kez sayılmaz.
        var campaignTickets = tickets.Where(ticket => ticket.CampaignId != null).ToList();
        var campaignDiscount = campaignTickets
            .Sum(ticket => Math.Max(0,
                (ticket.IsStudent ? StudentPricing.Apply(ticket.SessionPrice) : ticket.SessionPrice) - ticket.SalePrice));

        // Personel cirosu: gişe biletleri + ürün satışları, satan kişiye göre
        var staffRevenue = boxOffice
            .Where(ticket => ticket.UserId != null)
            .Select(ticket => new { UserId = ticket.UserId!.Value, Amount = ticket.SalePrice, Count = 1 })
            .Concat(productSales.Select(sale => new { sale.UserId, Amount = sale.TotalPrice, Count = sale.Quantity }))
            .GroupBy(item => item.UserId)
            .Select(group => new NamedAmountItem
            {
                Name = staffNames.TryGetValue(group.Key, out var name) ? name : "Bilinmeyen",
                Count = group.Sum(item => item.Count),
                Amount = group.Sum(item => item.Amount)
            })
            .OrderByDescending(item => item.Amount)
            .ToList();

        // Gün gün gelir (bilet + ürün ayrı) ve gider
        var days = new SortedDictionary<DateTime, (decimal Ticket, decimal Product, decimal Expense)>();

        void AddToDay(DateTime date, decimal ticket, decimal product, decimal expense)
        {
            var day = date.Date;
            days.TryGetValue(day, out var current);
            days[day] = (current.Ticket + ticket, current.Product + product, current.Expense + expense);
        }

        foreach (var ticket in tickets) AddToDay(ticket.SoldAt, ticket.SalePrice, 0, 0);
        foreach (var sale in productSales) AddToDay(sale.SoldAt, 0, sale.TotalPrice, 0);
        foreach (var expense in expenses) AddToDay(expense.ExpenseDate, 0, 0, expense.Amount);

        // ---- Önceki dönem: seçilen aralıkla aynı uzunlukta, hemen öncesindeki dönem
        var dayCount = (end - start).Days + 1;
        var previousStart = start.AddDays(-dayCount);
        var previousEnd = start.AddDays(-1);

        var previousTicketPrices = await _context.Tickets
            .AsNoTracking()
            .Where(ticket => ticket.SoldAt >= previousStart && ticket.SoldAt < start)
            .Select(ticket => ticket.SalePrice)
            .ToListAsync();

        var previousSaleTotals = await _context.ProductSales
            .AsNoTracking()
            .Where(sale => sale.SoldAt >= previousStart && sale.SoldAt < start)
            .Select(sale => sale.TotalPrice)
            .ToListAsync();

        var previousExpenseAmounts = await _context.Expenses
            .AsNoTracking()
            .Where(expense => expense.ExpenseDate >= previousStart && expense.ExpenseDate < start)
            .Select(expense => expense.Amount)
            .ToListAsync();

        var previousIncome = previousTicketPrices.Sum() + previousSaleTotals.Sum();
        var previousExpense = previousExpenseAmounts.Sum();

        return Ok(new AccountingSummaryResponse
        {
            From = start,
            To = end,
            TicketRevenue = ticketRevenue,
            TicketCount = tickets.Count,
            ProductRevenue = productRevenue,
            ProductQuantity = productSales.Sum(sale => sale.Quantity),
            TotalIncome = totalIncome,
            TotalExpense = totalExpense,
            ExpenseCount = expenses.Count,
            NetProfit = netProfit,
            ProfitMargin = totalIncome == 0
                ? null
                : Math.Round(netProfit / totalIncome * 100, 1),
            ExpensesByCategory = byCategory,

            BoxOfficeRevenue = boxOffice.Sum(ticket => ticket.SalePrice),
            BoxOfficeCount = boxOffice.Count,
            OnlineRevenue = online.Sum(ticket => ticket.SalePrice),
            OnlineCount = online.Count,

            CampaignDiscount = campaignDiscount,
            StudentDiscount = studentDiscount,
            StudentTicketCount = studentTickets.Count,
            CampaignTicketCount = campaignTickets.Count,

            RefundTotal = refunds.Sum(refund => refund.Amount),
            RefundCount = refunds.Count,
            PendingRefundTotal = refunds
                .Where(refund => refund.Status == RefundStatuses.Pending)
                .Sum(refund => refund.Amount),
            PendingRefundCount = refunds.Count(refund => refund.Status == RefundStatuses.Pending),

            Movies = tickets
                .GroupBy(ticket => ticket.MovieTitle)
                .Select(group => new MovieIncomeItem
                {
                    MovieTitle = group.Key,
                    TicketCount = group.Count(),
                    Revenue = group.Sum(ticket => ticket.SalePrice)
                })
                .OrderByDescending(item => item.Revenue)
                .ToList(),

            ProductCategories = productSales
                .GroupBy(sale => sale.Category)
                .Select(group => new ProductCategoryIncomeItem
                {
                    Category = group.Key,
                    Quantity = group.Sum(sale => sale.Quantity),
                    Revenue = group.Sum(sale => sale.TotalPrice)
                })
                .OrderByDescending(item => item.Revenue)
                .ToList(),

            // En çok ciro yapan 5 ürün
            TopProducts = productSales
                .GroupBy(sale => sale.ProductName)
                .Select(group => new NamedAmountItem
                {
                    Name = group.Key,
                    Count = group.Sum(sale => sale.Quantity),
                    Amount = group.Sum(sale => sale.TotalPrice)
                })
                .OrderByDescending(item => item.Amount)
                .Take(5)
                .ToList(),

            StaffRevenue = staffRevenue,

            PreviousFrom = previousStart,
            PreviousTo = previousEnd,
            PreviousIncome = previousIncome,
            PreviousExpense = previousExpense,
            PreviousNet = previousIncome - previousExpense,

            Days = days
                .Select(day => new DailyAccountingItem
                {
                    Date = day.Key,
                    TicketIncome = day.Value.Ticket,
                    ProductIncome = day.Value.Product,
                    Income = day.Value.Ticket + day.Value.Product,
                    Expense = day.Value.Expense,
                    Net = day.Value.Ticket + day.Value.Product - day.Value.Expense
                })
                .ToList()
        });
    }
}
