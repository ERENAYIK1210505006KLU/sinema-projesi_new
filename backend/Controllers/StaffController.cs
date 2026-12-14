using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

//* PERSONEL DENETİMİ (sadece Süper Admin)
//* GET  /api/staff?from=2026-11-01&to=2026-11-30     → bütün personelin ciro özeti (karşılaştırma)
//* GET  /api/staff/5?from=2026-11-01&to=2026-11-30   → tek personelin biletleri, ürünleri ve işlem geçmişi
//* POST /api/staff                                   → yeni personel hesabı açar
//*
//* Bilet satışında UserId (satan görevli), ürün satışında UserId tutuluyor.
//* İptaller kayıtları sildiği için iptalleri StaffActivities tablosundan okuyoruz.
[ApiController]
[Route("api/staff")]
[Authorize(Roles = UserRoles.Admin)]
public class StaffController : ControllerBase
{
    private const int MaxDays = 366;

    private readonly AppDbContext _context;

    public StaffController(AppDbContext context)
    {
        _context = context;
    }

    // Bütün personel (Süper Admin dahil, çünkü o da gişede satış yapabilir) ve aralıktaki cirosu.
    // En çok ciro yapan en üstte.
    [HttpGet]
    public async Task<IActionResult> GetStaffSummaries(
        [FromQuery(Name = "from")] DateTime? fromDate,
        [FromQuery(Name = "to")] DateTime? toDate)
    {
        var (start, end, error) = ResolveRange(fromDate, toDate);

        if (error is not null)
        {
            return BadRequest(error);
        }

        var endExclusive = end.AddDays(1);

        var users = await _context.Users
            .AsNoTracking()
            .Where(user => user.Role == UserRoles.Staff || user.Role == UserRoles.Admin)
            .OrderBy(user => user.FullName)
            .ToListAsync();

        // SQLite decimal toplayamadığı için satırları çekip toplamları C# ile hesaplıyoruz
        // (muhasebe özetindeki yöntemin aynısı).
        var tickets = await _context.Tickets
            .AsNoTracking()
            .Where(ticket => ticket.UserId != null &&
                             ticket.SoldAt >= start && ticket.SoldAt < endExclusive)
            .Select(ticket => new { ticket.UserId, ticket.SalePrice, ticket.SoldAt })
            .ToListAsync();

        var productSales = await _context.ProductSales
            .AsNoTracking()
            .Where(sale => sale.SoldAt >= start && sale.SoldAt < endExclusive)
            .Select(sale => new { sale.UserId, sale.Quantity, sale.TotalPrice, sale.SoldAt })
            .ToListAsync();

        var activities = await _context.StaffActivities
            .AsNoTracking()
            .Where(activity => activity.CreatedAt >= start && activity.CreatedAt < endExclusive)
            .Select(activity => new { activity.UserId, activity.Action, activity.CreatedAt })
            .ToListAsync();

        var result = users
            .Select(user =>
            {
                var userTickets = tickets.Where(ticket => ticket.UserId == user.Id).ToList();
                var userSales = productSales.Where(sale => sale.UserId == user.Id).ToList();
                var userActivities = activities.Where(activity => activity.UserId == user.Id).ToList();

                var ticketRevenue = userTickets.Sum(ticket => ticket.SalePrice);
                var productRevenue = userSales.Sum(sale => sale.TotalPrice);

                // Son işlem: satışlar ve işlem kayıtları içindeki en yeni tarih
                var dates = userTickets.Select(ticket => ticket.SoldAt)
                    .Concat(userSales.Select(sale => sale.SoldAt))
                    .Concat(userActivities.Select(activity => activity.CreatedAt))
                    .ToList();

                return new StaffSummaryResponse
                {
                    Id = user.Id,
                    FullName = user.FullName,
                    Username = user.Username,
                    Role = user.Role,
                    TicketCount = userTickets.Count,
                    TicketRevenue = ticketRevenue,
                    ProductQuantity = userSales.Sum(sale => sale.Quantity),
                    ProductRevenue = productRevenue,
                    TotalRevenue = ticketRevenue + productRevenue,
                    CancelCount = userActivities.Count(activity =>
                        activity.Action == StaffActions.TicketCancel ||
                        activity.Action == StaffActions.ProductSaleCancel),
                    LastActivityAt = dates.Count == 0 ? null : dates.Max()
                };
            })
            .OrderByDescending(item => item.TotalRevenue)
            .ThenBy(item => item.FullName)
            .ToList();

        return Ok(result);
    }

    // Seçilen personelin detayı: sattığı biletler, ürünler ve bütün işlem geçmişi.
    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetStaffDetail(
        int id,
        [FromQuery(Name = "from")] DateTime? fromDate,
        [FromQuery(Name = "to")] DateTime? toDate)
    {
        var (start, end, error) = ResolveRange(fromDate, toDate);

        if (error is not null)
        {
            return BadRequest(error);
        }

        var endExclusive = end.AddDays(1);

        var user = await _context.Users
            .AsNoTracking()
            .FirstOrDefaultAsync(user => user.Id == id &&
                (user.Role == UserRoles.Staff || user.Role == UserRoles.Admin));

        if (user is null)
        {
            return NotFound(new ErrorResponse { Message = "Personel bulunamadı." });
        }

        // Biletleri seans, film ve salon bilgisiyle birlikte alıyoruz.
        var tickets = await (
            from ticket in _context.Tickets.AsNoTracking()
            join session in _context.Sessions on ticket.SessionId equals session.Id
            join movie in _context.Movies on session.MovieId equals movie.Id
            join hall in _context.Halls on session.HallId equals hall.Id
            where ticket.UserId == id &&
                  ticket.SoldAt >= start && ticket.SoldAt < endExclusive
            orderby ticket.SoldAt descending
            select new StaffTicketItem
            {
                Id = ticket.Id,
                MovieTitle = movie.Title,
                HallName = hall.Name,
                SessionStartTime = session.StartTime,
                Seat = ticket.SeatRow + ticket.SeatNumber.ToString(),
                CustomerName = ticket.CustomerName,
                SalePrice = ticket.SalePrice,
                SoldAt = ticket.SoldAt
            })
            .ToListAsync();

        var productSales = await (
            from sale in _context.ProductSales.AsNoTracking()
            join product in _context.Products on sale.ProductId equals product.Id
            where sale.UserId == id &&
                  sale.SoldAt >= start && sale.SoldAt < endExclusive
            orderby sale.SoldAt descending
            select new StaffProductSaleItem
            {
                Id = sale.Id,
                ProductName = product.Name,
                Quantity = sale.Quantity,
                TotalPrice = sale.TotalPrice,
                SoldAt = sale.SoldAt
            })
            .ToListAsync();

        var activities = await _context.StaffActivities
            .AsNoTracking()
            .Where(activity => activity.UserId == id &&
                               activity.CreatedAt >= start && activity.CreatedAt < endExclusive)
            .OrderByDescending(activity => activity.CreatedAt)
            .ToListAsync();

        var ticketRevenue = tickets.Sum(ticket => ticket.SalePrice);
        var productRevenue = productSales.Sum(sale => sale.TotalPrice);

        var lastDates = tickets.Select(ticket => ticket.SoldAt)
            .Concat(productSales.Select(sale => sale.SoldAt))
            .Concat(activities.Select(activity => activity.CreatedAt))
            .ToList();

        return Ok(new StaffDetailResponse
        {
            From = start,
            To = end,
            Summary = new StaffSummaryResponse
            {
                Id = user.Id,
                FullName = user.FullName,
                Username = user.Username,
                Role = user.Role,
                TicketCount = tickets.Count,
                TicketRevenue = ticketRevenue,
                ProductQuantity = productSales.Sum(sale => sale.Quantity),
                ProductRevenue = productRevenue,
                TotalRevenue = ticketRevenue + productRevenue,
                CancelCount = activities.Count(activity =>
                    activity.Action == StaffActions.TicketCancel ||
                    activity.Action == StaffActions.ProductSaleCancel),
                LastActivityAt = lastDates.Count == 0 ? null : lastDates.Max()
            },
            Tickets = tickets,
            ProductSales = productSales,
            Activities = activities
                .Select(activity => new StaffActivityItem
                {
                    Id = activity.Id,
                    Action = activity.Action,
                    ActionLabel = StaffActions.Label(activity.Action),
                    Description = activity.Description,
                    Amount = activity.Amount,
                    CreatedAt = activity.CreatedAt
                })
                .ToList()
        });
    }

    // Yeni personel hesabı. Rol her zaman Staff'tır.
    [HttpPost]
    public async Task<IActionResult> CreateStaff([FromBody] CreateStaffRequest request)
    {
        var username = request.Username.Trim();

        var exists = await _context.Users
            .AnyAsync(user => user.Username.ToLower() == username.ToLower());

        if (exists)
        {
            return BadRequest(new ErrorResponse { Message = "Bu kullanıcı adı zaten kullanılıyor." });
        }

        var user = new User
        {
            Username = username,
            FullName = request.FullName.Trim(),
            Role = UserRoles.Staff,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
        };

        _context.Users.Add(user);
        await _context.SaveChangesAsync();

        // Şifre hash'i cevaba konmaz; sadece gerekli bilgiler döner.
        return StatusCode(StatusCodes.Status201Created, new
        {
            user.Id,
            user.FullName,
            user.Username,
            user.Role
        });
    }

    // Tarih aralığını çözer ve kontrol eder (muhasebe özetindeki kuralların aynısı).
    private static (DateTime Start, DateTime End, ErrorResponse? Error) ResolveRange(
        DateTime? fromDate, DateTime? toDate)
    {
        var (start, end) = DateRange.Resolve(fromDate, toDate);

        if (end < start)
        {
            return (start, end, new ErrorResponse { Message = "Bitiş tarihi başlangıç tarihinden önce olamaz." });
        }

        if ((end - start).TotalDays >= MaxDays)
        {
            return (start, end, new ErrorResponse { Message = "En fazla 1 yıllık dönem seçilebilir." });
        }

        return (start, end, null);
    }
}
