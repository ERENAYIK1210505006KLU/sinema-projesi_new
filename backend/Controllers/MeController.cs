using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

//* GİRİŞ YAPAN MÜŞTERİNİN KENDİ BİLGİLERİ
//* GET /api/me/tickets → müşterinin yaklaşan biletleri ve gittiği filmler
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

        // 2) Aynı seansın biletlerini tek kartta topla (bellekte; SQLite decimal toplayamıyor)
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
                            IsGift = row.CampaignType == CampaignTypes.GiftTicket && row.SalePrice == 0
                        })
                        .ToList()
                };
            })
            .ToList();

        // 3) Yaklaşan / geçmiş ayrımı: seans başladıysa "gittiği film" sayılır
        var now = DateTime.Now;

        var past = rows.Where(row => row.StartTime <= now).ToList();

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
                .ToList()
        });
    }
}
