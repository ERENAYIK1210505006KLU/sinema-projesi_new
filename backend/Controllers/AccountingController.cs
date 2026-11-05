using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;

namespace Sinema.Api.Controllers;

// MUHASEBE ÖZETİ İSTEKLERİNİ KARŞILAYAN YER
// Örnek: GET /api/accounting/summary?from=2026-11-01&to=2026-11-30
//
// Gelirler: o aralıkta satılan biletler (SalePrice) + ürün satışları (TotalPrice)
// Giderler: o aralıktaki gider kayıtları (Expenses)
// Net kâr  = toplam gelir − toplam gider
[ApiController]
[Route("api/accounting")]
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
        var tickets = await _context.Tickets
            .AsNoTracking()
            .Where(ticket => ticket.SoldAt >= start && ticket.SoldAt < endExclusive)
            .Select(ticket => new { ticket.SoldAt, ticket.SalePrice })
            .ToListAsync();

        var productSales = await _context.ProductSales
            .AsNoTracking()
            .Where(sale => sale.SoldAt >= start && sale.SoldAt < endExclusive)
            .Select(sale => new { sale.SoldAt, sale.Quantity, sale.TotalPrice })
            .ToListAsync();

        var expenses = await _context.Expenses
            .AsNoTracking()
            .Where(expense => expense.ExpenseDate >= start && expense.ExpenseDate < endExclusive)
            .Select(expense => new { expense.ExpenseDate, expense.Category, expense.Amount })
            .ToListAsync();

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

        // Gün gün gelir ve gider. Dictionary: { gün → (gelir, gider) }
        var days = new SortedDictionary<DateTime, (decimal Income, decimal Expense)>();

        void AddToDay(DateTime date, decimal income, decimal expense)
        {
            var day = date.Date;
            days.TryGetValue(day, out var current);
            days[day] = (current.Income + income, current.Expense + expense);
        }

        foreach (var ticket in tickets) AddToDay(ticket.SoldAt, ticket.SalePrice, 0);
        foreach (var sale in productSales) AddToDay(sale.SoldAt, sale.TotalPrice, 0);
        foreach (var expense in expenses) AddToDay(expense.ExpenseDate, 0, expense.Amount);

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
            Days = days
                .Select(day => new DailyAccountingItem
                {
                    Date = day.Key,
                    Income = day.Value.Income,
                    Expense = day.Value.Expense,
                    Net = day.Value.Income - day.Value.Expense
                })
                .ToList()
        });
    }
}
