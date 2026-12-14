using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* GİRİŞ YAPAN MÜŞTERİNİN KENDİ BİLGİLERİ
//* GET  /api/me/tickets            → müşterinin yaklaşan biletleri, gittiği filmler ve iadeleri
//* POST /api/me/tickets/5/cancel   → müşterinin kendi biletini iptal etmesi (seansa 2 saatten fazla varsa)
//*                                    gövde: { "refundMethod": "Card" | "Wallet" } (iade karta mı, bakiyeye mi)
//* GET  /api/me/wallet              → sinema bakiyesi ve bakiyeyle ödemedeki indirim tutarı
//*
//* [Authorize(Roles = Customer)]: sadece müşteri rolü girebilir. Görevli/yönetici 403 alır;
//* onlar bütün biletleri zaten /api/tickets adresinden görüyor.
//* Müşterinin numarası İSTEKTEN değil OTURUMDAN alınır. Böylece kimse adrese başka
//* bir numara yazıp başkasının biletlerini göremez.
[ApiController]
[Route("api/me")]
[Authorize(Roles = UserRoles.Customer)]
public class MeController : ControllerBase
{
    private readonly AppDbContext _context;

    public MeController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("tickets")]
    [ProducesResponseType(typeof(MyTicketsResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetMyTickets()
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        // 1) Müşterinin online aldığı bütün biletler; film, tür ve salon bilgisiyle
        var rows = await (
            from ticket in _context.Tickets.AsNoTracking()
            join session in _context.Sessions on ticket.SessionId equals session.Id
            join movie in _context.Movies on session.MovieId equals movie.Id
            join genre in _context.Genres on movie.GenreId equals genre.Id
            join hall in _context.Halls on session.HallId equals hall.Id
            // kampanyasız biletler de gelsin diye "left join" (kampanya yoksa campaign null olur)
            join c in _context.Campaigns on ticket.CampaignId equals (int?)c.Id into ticketCampaigns
            from campaign in ticketCampaigns.DefaultIfEmpty()
            where ticket.CustomerUserId == userId
            select new
            {
                ticket.Id,
                ticket.SeatRow,
                ticket.SeatNumber,
                ticket.Code,
                ticket.SalePrice,
                ticket.PaymentMethod,
                ticket.SoldAt,
                ticket.CampaignId,
                CampaignValue = campaign != null ? campaign.Value : 0,
                SessionId = session.Id,
                session.StartTime,
                MovieId = movie.Id,
                movie.Title,
                movie.PosterUrl,
                Genre = genre.Name,
                HallName = hall.Name,
                CampaignName = campaign != null ? campaign.Name : null,
                CampaignType = campaign != null ? campaign.Type : null
            })
            .ToListAsync();

        // 2) Hediye bilet kampanyalı alışverişlerde biletler sırayla iptal edilir (önce hediye, sonra ücretli).
        //    Her alışverişte sıradaki iptal edilecek bileti bulup sadece onda "İptal" butonu gösteriyoruz.
        var nextGiftCancelIds = rows
            .Where(row => row.CampaignType == CampaignTypes.GiftTicket)
            .GroupBy(row => new { row.SessionId, row.SoldAt, row.CampaignId })
            .Select(purchase => TicketCancellation.ChooseNextGiftCancel(
                purchase.Select(row => (row.Id, row.SalePrice, row.SeatRow, row.SeatNumber)),
                (int)purchase.First().CampaignValue))
            .ToHashSet();

        // 3) Aynı seansın biletlerini tek kartta topla (bellekte; SQLite decimal toplayamıyor)
        var bookings = rows
            .GroupBy(row => row.SessionId)
            .Select(group =>
            {
                var first = group.First();

                return new MyBookingItem
                {
                    SessionId = first.SessionId,
                    MovieTitle = first.Title,
                    Genre = first.Genre,
                    PosterUrl = first.PosterUrl,
                    HallName = first.HallName,
                    StartTime = first.StartTime,
                    TotalPrice = group.Sum(row => row.SalePrice),
                    CanCancel = TicketCancellation.CanCustomerCancel(first.StartTime),
                    // bakiyeyle alınan biletin iadesi her zaman bakiyeye yapılır (seçim sorulmaz)
                    PaidWithWallet = first.PaymentMethod == PaymentMethods.Wallet,
                    CancelDeadline = TicketCancellation.CancelDeadline(first.StartTime),
                    Tickets = group
                        .OrderBy(row => row.SeatRow)
                        .ThenBy(row => row.SeatNumber)
                        .Select(row => new MyTicketItem
                        {
                            Id = row.Id,
                            SeatRow = row.SeatRow,
                            SeatNumber = row.SeatNumber,
                            Code = row.Code,
                            SalePrice = row.SalePrice,
                            CampaignName = row.CampaignName,
                            // fiyat karşılaştırmasını bellekte yapıyoruz (SQLite decimal karşılaştıramıyor)
                            IsGift = row.CampaignType == CampaignTypes.GiftTicket && row.SalePrice == 0,
                            // hediye kampanyalı alışverişte sadece sıradaki bilet iptal edilebilir
                            CanCancelThis = row.CampaignType != CampaignTypes.GiftTicket
                                || nextGiftCancelIds.Contains(row.Id)
                        })
                        .ToList()
                };
            })
            .ToList();

        // 4) Yaklaşan / geçmiş ayrımı: seans başladıysa "gittiği film" sayılır
        var now = DateTime.Now;

        var past = rows.Where(row => row.StartTime <= now).ToList();

        // 5) Sinema bakiyesi
        var walletBalance = await _context.Users
            .Where(user => user.Id == userId)
            .Select(user => user.WalletBalance)
            .FirstOrDefaultAsync();

        // 6) Müşterinin iadeleri
        var refunds = await _context.Refunds
            .AsNoTracking()
            .Where(refund => refund.CustomerUserId == userId)
            .OrderByDescending(refund => refund.CancelledAt)
            .Select(refund => new MyRefundItem
            {
                MovieTitle = refund.MovieTitle,
                Seats = refund.Seats,
                Amount = refund.Amount,
                CardLast4 = refund.CardLast4,
                BankName = refund.BankName,
                Status = refund.Status,
                RefundMethod = refund.RefundMethod,
                CancelledAt = refund.CancelledAt
            })
            .ToListAsync();

        return Ok(new MyTicketsResponse
        {
            TicketCount = rows.Count,
            WatchedMovieCount = past.Select(row => row.MovieId).Distinct().Count(),
            TotalSpent = rows.Sum(row => row.SalePrice),
            Upcoming = bookings
                .Where(booking => booking.StartTime > now)
                .OrderBy(booking => booking.StartTime)
                .ToList(),
            Past = bookings
                .Where(booking => booking.StartTime <= now)
                .OrderByDescending(booking => booking.StartTime)
                .ToList(),
            Refunds = refunds,
            WalletBalance = walletBalance
        });
    }

    // Müşterinin kendi biletini iptal etmesi.
    // Kurallar:
    //   - Bilet bu müşteriye ait olmalı (numara adresten gelir ama sahibi oturumdan kontrol edilir).
    //   - Seansa en az 2 saat olmalı.
    //   - Kampanyalı alışverişte aynı alışverişin bütün biletleri birlikte iptal olur (bkz. TicketCancellation).
    //   - Biletler silinir, ödenen tutar için "Bekliyor" durumunda iade kaydı açılır.
    [HttpPost("tickets/{id:int}/cancel")]
    public async Task<IActionResult> CancelMyTicket(int id, [FromBody] CancelTicketRequest request)
    {
        if (!PaymentMethods.IsValid(request.RefundMethod))
        {
            return BadRequest(new ErrorResponse { Message = "İadenin nereye yapılacağını seçiniz." });
        }

        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        var ticket = await _context.Tickets
            .FirstOrDefaultAsync(ticket => ticket.Id == id && ticket.CustomerUserId == userId);

        // Başkasının biletiyse de "bulunamadı" diyoruz (başkasının bileti var mı bilgisini vermeyelim).
        if (ticket is null)
        {
            return NotFound(new ErrorResponse { Message = "Bilet bulunamadı." });
        }

        var info = await (
            from session in _context.Sessions
            join movie in _context.Movies on session.MovieId equals movie.Id
            where session.Id == ticket.SessionId
            select new { movie.Title, session.StartTime })
            .FirstAsync();

        if (!TicketCancellation.CanCustomerCancel(info.StartTime))
        {
            return BadRequest(new ErrorResponse
            {
                Message = $"Seansa {TicketCancellation.CancelLimitHours} saatten az kaldığı için bu bilet iptal edilemez."
            });
        }

        var tickets = await TicketCancellation.GetTicketsToCancelAsync(_context, ticket);
        var refund = TicketCancellation.CreateRefund(
            tickets, info.Title, info.StartTime, "Müşteri", request.RefundMethod);

        // Bakiyeye iade seçildiyse tutar hemen bakiyeye eklenir
        var newWalletBalance = await TicketCancellation.ApplyWalletRefundAsync(_context, refund);

        _context.Tickets.RemoveRange(tickets);

        if (refund is not null)
        {
            _context.Refunds.Add(refund);
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            CancelledCount = tickets.Count,
            Seats = tickets.Select(t => $"{t.SeatRow}{t.SeatNumber}"),
            RefundAmount = refund?.Amount ?? 0,
            RefundMethod = refund?.RefundMethod,
            NewWalletBalance = newWalletBalance,
            Message = TicketCancellation.RefundMessage(refund, newWalletBalance)
        });
    }

    // Müşterinin sinema bakiyesi (bilet alma ekranındaki "Bakiye ile öde" seçeneği için)
    [HttpGet("wallet")]
    public async Task<IActionResult> GetWallet()
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        var balance = await _context.Users
            .Where(user => user.Id == userId)
            .Select(user => user.WalletBalance)
            .FirstOrDefaultAsync();

        return Ok(new { Balance = balance, Discount = WalletPayment.Discount });
    }

    // ÖĞRENCİ BİLGİSİ
    //* GET  /api/me/student → müşteri öğrenci mi, okulu ve numarası, indirim oranı
    //* POST /api/me/student → okul adı + 10 karakterli okul numarasıyla öğrenci olarak tanımlanır
    [HttpGet("student")]
    public async Task<IActionResult> GetStudent()
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        var user = await _context.Users.AsNoTracking().FirstOrDefaultAsync(user => user.Id == userId);

        if (user is null)
        {
            return Unauthorized();
        }

        return Ok(ToStudentResponse(user));
    }

    // Öğrenci tanımlama BİR KEZ yapılır. Tanımlandıktan sonra bilgiler değiştirilemez
    // (yanlışlık olursa sinema yönetimi düzeltir). Kontrol formalite usulüdür.
    [HttpPost("student")]
    public async Task<IActionResult> RegisterStudent([FromBody] StudentRequest request)
    {
        if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            return Unauthorized();
        }

        var user = await _context.Users.FirstOrDefaultAsync(user => user.Id == userId);

        if (user is null)
        {
            return Unauthorized();
        }

        if (user.IsStudent)
        {
            return BadRequest(new ErrorResponse { Message = "Hesabınız zaten öğrenci olarak tanımlı." });
        }

        user.IsStudent = true;
        user.SchoolName = request.SchoolName.Trim();
        user.StudentNumber = request.StudentNumber.Trim().ToUpperInvariant();
        user.StudentRegisteredAt = DateTime.Now;

        await _context.SaveChangesAsync();

        return Ok(ToStudentResponse(user));
    }

    private static object ToStudentResponse(Sinema.Api.Models.User user) => new
    {
        user.IsStudent,
        user.SchoolName,
        user.StudentNumber,
        user.StudentRegisteredAt,
        DiscountPercent = StudentPricing.DiscountPercent
    };
}
