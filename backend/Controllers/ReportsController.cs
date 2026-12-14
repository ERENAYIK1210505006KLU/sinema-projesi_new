using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

// RAPOR İSTEKLERİNİ KARŞILAYAN YER
// Örnek: GET /api/reports/daily?date=2026-11-01
// [Authorize(Roles = Admin)]: Rapor sadece Süper Admin'e açıktır; personel (Staff) 403 alır.
[ApiController]
[Route("api/reports")]
[Authorize(Roles = UserRoles.Admin)]
public class ReportsController : ControllerBase
{
    private readonly AppDbContext _context;

    public ReportsController(AppDbContext context)
    {
        _context = context;
    }

    // Seçilen günün raporunu hazırlar. Tarih gönderilmezse bugünün raporunu verir.
    //   - Biletler: o gün SATILAN biletler (SoldAt), satış anındaki fiyatla (SalePrice).
    //   - Ürünler:  o gün yapılan ürün satışları (SoldAt), satış anındaki tutarla (TotalPrice).
    // İptal edilen bilet ve ürün satışları veritabanından silindiği için rapora girmez.
    // Fiyatlar satış anında saklandığı için, fiyatlar sonradan değişse bile rapor doğru kalır.
    [HttpGet("daily")]
    [ProducesResponseType(typeof(DailyReportResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDailyReport([FromQuery] DateTime? date)
    {
        var startOfDay = (date ?? DateTime.Today).Date;
        var endOfDay = startOfDay.AddDays(1);

        // ---- 1) O günün bilet satışları (film adıyla birlikte)
        var soldTickets = await (
            from ticket in _context.Tickets.AsNoTracking()
            join session in _context.Sessions on ticket.SessionId equals session.Id
            join movie in _context.Movies on session.MovieId equals movie.Id
            where ticket.SoldAt >= startOfDay && ticket.SoldAt < endOfDay
            select new
            {
                MovieTitle = movie.Title,
                ticket.SalePrice
            })
            .ToListAsync();

        // ---- 2) O günün ürün satışları (ürün adı ve kategorisiyle birlikte)
        var soldProducts = await (
            from sale in _context.ProductSales.AsNoTracking()
            join product in _context.Products on sale.ProductId equals product.Id
            where sale.SoldAt >= startOfDay && sale.SoldAt < endOfDay
            select new
            {
                ProductName = product.Name,
                product.Category,
                sale.Quantity,
                sale.TotalPrice
            })
            .ToListAsync();

        // SQLite decimal toplama işlemini veritabanında yapamadığı için
        // kayıtları önce belleğe alıp toplamları C# tarafında hesaplıyoruz.
        var ticketRevenue = soldTickets.Sum(ticket => ticket.SalePrice);
        var productRevenue = soldProducts.Sum(sale => sale.TotalPrice);

        var report = new DailyReportResponse
        {
            Date = startOfDay,
            TotalRevenue = ticketRevenue + productRevenue,

            TicketCount = soldTickets.Count,
            TicketRevenue = ticketRevenue,
            Movies = soldTickets
                .GroupBy(ticket => ticket.MovieTitle)
                .Select(group => new MovieReportItem
                {
                    MovieTitle = group.Key,
                    TicketCount = group.Count(),
                    Revenue = group.Sum(ticket => ticket.SalePrice)
                })
                .OrderByDescending(item => item.Revenue)
                .ToList(),

            ProductQuantity = soldProducts.Sum(sale => sale.Quantity),
            ProductRevenue = productRevenue,
            Products = soldProducts
                .GroupBy(sale => new { sale.ProductName, sale.Category })
                .Select(group => new ProductReportItem
                {
                    ProductName = group.Key.ProductName,
                    Category = group.Key.Category,
                    Quantity = group.Sum(sale => sale.Quantity),
                    Revenue = group.Sum(sale => sale.TotalPrice)
                })
                .OrderByDescending(item => item.Revenue)
                .ToList()
        };

        return Ok(report);
    }
}
