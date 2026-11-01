using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;

namespace Sinema.Api.Controllers;

// RAPOR İSTEKLERİNİ KARŞILAYAN YER
// Örnek: GET /api/reports/daily?date=2026-11-01
[ApiController]
[Route("api/reports")]
public class ReportsController : ControllerBase
{
    private readonly AppDbContext _context;

    public ReportsController(AppDbContext context)
    {
        _context = context;
    }

    // Seçilen günde SATILAN biletleri (SoldAt) sayar ve ciroyu toplar.
    // Tarih gönderilmezse bugünün raporunu verir.
    // İptal edilen biletler veritabanından silindiği için rapora girmez.
    // Ciro, biletin satıldığı andaki fiyattan (SalePrice) hesaplanır;
    // böylece seans fiyatı sonradan değişse bile rapor doğru kalır.
    [HttpGet("daily")]
    [ProducesResponseType(typeof(DailyReportResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetDailyReport([FromQuery] DateTime? date)
    {
        var startOfDay = (date ?? DateTime.Today).Date;
        var endOfDay = startOfDay.AddDays(1);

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

        // SQLite decimal toplama işlemini veritabanında yapamadığı için
        // kayıtları önce belleğe alıp toplamı C# tarafında hesaplıyoruz.
        var report = new DailyReportResponse
        {
            Date = startOfDay,
            TicketCount = soldTickets.Count,
            TotalRevenue = soldTickets.Sum(ticket => ticket.SalePrice),
            Movies = soldTickets
                .GroupBy(ticket => ticket.MovieTitle)
                .Select(group => new MovieReportItem
                {
                    MovieTitle = group.Key,
                    TicketCount = group.Count(),
                    Revenue = group.Sum(ticket => ticket.SalePrice)
                })
                .OrderByDescending(item => item.Revenue)
                .ToList()
        };

        return Ok(report);
    }
}
