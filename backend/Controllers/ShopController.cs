using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* ONLINE BİLET SATIŞI (müşteri tarafı)
//* GET  /api/shop/sessions/5  → seansın bilgisi ve koltuk haritası (dolu/boş)
//* POST /api/shop/tickets     → bilet satın alma (hesapla veya misafir olarak, isteğe bağlı kampanya koduyla)
//* Müşteri kampanyaları (liste ve kod kontrolü) CustomerCampaignsController'dadır.
//*
//* Seans listesi için ziyaretçi ekranının adresi (/api/visitor/program) kullanılıyor.
//* [AllowAnonymous]: misafir de bilet alabilmeli. Giriş yapılmışsa çerez yine okunur,
//* böylece müşteri hesabıyla alınan biletler hesaba bağlanır.
//* Bu adresler müşteri adı, satan görevli gibi iç bilgileri GÖNDERMEZ.
[ApiController]
[Route("api/shop")]
[AllowAnonymous]
public class ShopController : ControllerBase
{
    private readonly AppDbContext _context;

    public ShopController(AppDbContext context)
    {
        _context = context;
    }

    // Seansın film/salon/saat/fiyat bilgisi ve koltuklarının dolu/boş durumu.
    [HttpGet("sessions/{id:int}")]
    public async Task<IActionResult> GetSession(int id)
    {
        var session = await (
            from s in _context.Sessions.AsNoTracking()
            join movie in _context.Movies on s.MovieId equals movie.Id
            join hall in _context.Halls on s.HallId equals hall.Id
            where s.Id == id
            select new
            {
                s.Id,
                MovieTitle = movie.Title,
                movie.DurationMinutes,
                movie.PosterUrl,
                HallName = hall.Name,
                hall.RowCount,
                hall.SeatsPerRow,
                s.StartTime,
                s.Price
            })
            .FirstOrDefaultAsync();

        if (session is null)
        {
            return NotFound(new ErrorResponse { Message = "Seans bulunamadı." });
        }

        var soldSeats = (await _context.Tickets
                .AsNoTracking()
                .Where(ticket => ticket.SessionId == id)
                .Select(ticket => new { ticket.SeatRow, ticket.SeatNumber })
                .ToListAsync())
            .Select(seat => (seat.SeatRow, seat.SeatNumber))
            .ToHashSet();

        var seats = new List<SeatResponse>();

        for (var row = 0; row < session.RowCount; row++)
        {
            var rowLetter = ((char)('A' + row)).ToString();

            for (var number = 1; number <= session.SeatsPerRow; number++)
            {
                seats.Add(new SeatResponse
                {
                    SeatRow = rowLetter,
                    SeatNumber = number,
                    IsSold = soldSeats.Contains((rowLetter, number))
                });
            }
        }

        return Ok(new
        {
            session.Id,
            session.MovieTitle,
            session.DurationMinutes,
            session.PosterUrl,
            session.HallName,
            session.StartTime,
            session.Price,
            // Başlamış seansa bilet alınamaz; ekran bunu bilsin diye gönderiyoruz.
            IsOnSale = session.StartTime > DateTime.Now,
            Seats = seats
        });
    }

    // Online bilet satın alma.
    // İş kuralları:
    //   - Seans var olmalı ve henüz başlamamış olmalı.
    //   - Koltuklar salonun içinde olmalı, istekte aynı koltuk iki kez yazılamaz, dolu koltuk alınamaz.
    //   - Misafirse ad ve e-posta zorunlu. Müşteri hesabıyla giriş yapılmışsa bilgiler hesaptan alınır.
    //   - Kampanya kodu sadece müşteri hesabıyla kullanılabilir. İndirim burada YENİDEN hesaplanır;
    //     tarayıcının gösterdiği tutara güvenilmez (biri isteği değiştirip fiyatı düşüremesin).
    //   - Bütün koltuklar TEK SaveChangesAsync ile kaydedilir: biri dolu çıkarsa hiçbiri satılmaz.
    [HttpPost("tickets")]
    public async Task<IActionResult> BuyTickets([FromBody] OnlineTicketRequest request)
    {
        var session = await _context.Sessions
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == request.SessionId);

        if (session is null)
        {
            return BadRequest(new ErrorResponse { Message = "Seçilen seans bulunamadı." });
        }

        if (session.StartTime <= DateTime.Now)
        {
            return BadRequest(new ErrorResponse { Message = "Bu seans başlamış. Başka bir seans seçiniz." });
        }

        var hall = await _context.Halls
            .AsNoTracking()
            .FirstAsync(h => h.Id == session.HallId);

        // Koltukları büyük harfe çevir: "c" → "C"
        var seats = request.Seats
            .Select(seat => (Row: seat.SeatRow.ToUpperInvariant(), Number: seat.SeatNumber))
            .ToList();

        if (seats.Distinct().Count() != seats.Count)
        {
            return BadRequest(new ErrorResponse { Message = "Aynı koltuk birden fazla kez seçilmiş." });
        }

        if (seats.Any(seat => seat.Row[0] - 'A' >= hall.RowCount || seat.Number > hall.SeatsPerRow))
        {
            return BadRequest(new ErrorResponse { Message = "Seçilen koltuklardan biri bu salonda bulunmuyor." });
        }

        // Bu seansın dolu koltukları
        var soldSeats = (await _context.Tickets
                .AsNoTracking()
                .Where(ticket => ticket.SessionId == session.Id)
                .Select(ticket => new { ticket.SeatRow, ticket.SeatNumber })
                .ToListAsync())
            .Select(seat => (Row: seat.SeatRow, Number: seat.SeatNumber))
            .ToHashSet();

        var taken = seats.Where(soldSeats.Contains).ToList();

        if (taken.Count > 0)
        {
            var labels = string.Join(", ", taken.Select(seat => $"{seat.Row}{seat.Number}"));
            return BadRequest(new ErrorResponse { Message = $"Seçilen koltuklar dolu: {labels}. Lütfen başka koltuk seçiniz." });
        }

        // Alıcı kim? Müşteri hesabıyla giriş yapılmışsa hesap bilgileri, değilse formdaki bilgiler.
        int? customerUserId = null;
        string customerName;
        string? customerEmail;

        var isCustomer = User.Identity?.IsAuthenticated == true && User.IsInRole(UserRoles.Customer);

        if (isCustomer && int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            var customer = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);

            if (customer is null)
            {
                return Unauthorized();
            }

            customerUserId = customer.Id;
            customerName = customer.FullName;
            customerEmail = customer.Username;   // müşterinin giriş adı e-postasıdır
        }
        else
        {
            if (string.IsNullOrWhiteSpace(request.CustomerName) || string.IsNullOrWhiteSpace(request.CustomerEmail))
            {
                return BadRequest(new ErrorResponse
                {
                    Message = "Misafir alışverişinde ad soyad ve e-posta zorunludur."
                });
            }

            customerName = request.CustomerName.Trim();
            customerEmail = request.CustomerEmail.Trim().ToLowerInvariant();
        }

        // Kampanya kodu: her biletin fiyatını kampanyaya göre hesapla (kod yoksa hepsi seans fiyatı)
        Campaign? campaign = null;
        var prices = Enumerable.Repeat(session.Price, seats.Count).ToList();

        if (!string.IsNullOrWhiteSpace(request.CampaignCode))
        {
            if (customerUserId is null)
            {
                return BadRequest(new ErrorResponse { Message = "Kampanyalardan yararlanmak için giriş yapın." });
            }

            var code = CampaignPricing.NormalizeCode(request.CampaignCode);

            campaign = await _context.Campaigns
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Code == code);

            var campaignError = CampaignPricing.Validate(campaign, seats.Count);

            if (campaignError is not null)
            {
                return BadRequest(new ErrorResponse { Message = campaignError });
            }

            prices = CampaignPricing.CalculatePrices(campaign!, session.Price, seats.Count);
        }

        var phone = string.IsNullOrWhiteSpace(request.CustomerPhone) ? null : request.CustomerPhone.Trim();
        var now = DateTime.Now;

        // Select'in ikinci parametresi (index) koltuğun sırasıdır; fiyatı prices listesinden aynı sırayla alırız.
        var tickets = seats.Select((seat, index) => new Ticket
        {
            SessionId = session.Id,
            SeatRow = seat.Row,
            SeatNumber = seat.Number,
            CustomerName = customerName,
            UserId = null,                       // online satışta satan görevli yok
            CustomerUserId = customerUserId,
            CustomerEmail = customerEmail,
            CustomerPhone = phone,
            SalesChannel = TicketChannels.Online,
            Code = CreateTicketCode(),
            SoldAt = now,
            SalePrice = prices[index],
            CampaignId = campaign?.Id
        }).ToList();

        _context.Tickets.AddRange(tickets);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 })
        {
            // 2067 = benzersizlik ihlali: biz kontrol ettikten hemen sonra başka biri aynı koltuğu almış.
            return BadRequest(new ErrorResponse
            {
                Message = "Seçtiğiniz koltuklardan biri az önce satıldı. Lütfen koltukları yeniden seçiniz."
            });
        }

        var movieTitle = await _context.Movies
            .Where(movie => movie.Id == session.MovieId)
            .Select(movie => movie.Title)
            .FirstAsync();

        var subtotal = session.Price * tickets.Count;
        var totalPrice = tickets.Sum(ticket => ticket.SalePrice);

        return StatusCode(StatusCodes.Status201Created, new
        {
            MovieTitle = movieTitle,
            HallName = hall.Name,
            session.StartTime,
            CustomerName = customerName,
            CustomerEmail = customerEmail,
            IsGuest = customerUserId is null,
            // ara toplam: indirimsiz tutar, indirim: kampanyanın kazandırdığı, toplam: ödenen tutar
            Subtotal = subtotal,
            Discount = subtotal - totalPrice,
            TotalPrice = totalPrice,
            CampaignName = campaign?.Name,
            CampaignCode = campaign?.Code,
            Tickets = tickets.Select(ticket => new
            {
                ticket.Id,
                ticket.Code,
                ticket.SeatRow,
                ticket.SeatNumber,
                ticket.SalePrice,
                IsGift = campaign?.Type == CampaignTypes.GiftTicket && ticket.SalePrice == 0
            })
        });
    }

    // Girişte gösterilecek kısa bilet kodu: SNM- + 6 karakter.
    // 0/O ve 1/I gibi karışabilecek karakterler kullanılmıyor.
    // RandomNumberGenerator, tahmin edilmesi zor (kriptografik) rastgele sayı üretir.
    private static string CreateTicketCode()
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var chars = new char[6];

        for (var i = 0; i < chars.Length; i++)
        {
            chars[i] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
        }

        return "SNM-" + new string(chars);
    }
}
