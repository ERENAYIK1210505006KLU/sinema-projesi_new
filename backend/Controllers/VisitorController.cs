using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;

namespace Sinema.Api.Controllers;

// ZİYARETÇİ EKRANI İSTEKLERİNİ KARŞILAYAN YER
// Örnek: GET /api/visitor/program            → bugünün kalan seansları
//        GET /api/visitor/program?date=2026-11-05 → seçilen günün seansları
//
// [AllowAnonymous]: Program.cs'deki AuthorizeFilter bütün adresleri girişe kapatıyor.
// Lobideki ekranda kimse giriş yapmayacağı için bu controller'ı herkese açıyoruz.
// Bu yüzden burada SADECE okuma (GET) var ve iç bilgiler (müşteri adı vb.) gönderilmiyor.
[ApiController]
[Route("api/visitor")]
[AllowAnonymous]
public class VisitorController : ControllerBase
{
    private readonly AppDbContext _context;

    public VisitorController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("program")]
    [ProducesResponseType(typeof(VisitorProgramResponse), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetProgram([FromQuery] DateTime? date)
    {
        var startOfDay = (date ?? DateTime.Today).Date;
        var endOfDay = startOfDay.AddDays(1);

        // Başlamış seanslar ziyaretçiyi ilgilendirmez; o yüzden "şu andan" sonrasını alıyoruz.
        // Gelecek bir gün seçildiyse şu an o günden önce olduğu için günün tamamı gelir.
        var fromTime = startOfDay > DateTime.Now ? startOfDay : DateTime.Now;

        // 1) O günün başlamamış seansları: film, tür ve salon bilgisiyle birlikte
        var sessions = await (
            from session in _context.Sessions.AsNoTracking()
            join movie in _context.Movies on session.MovieId equals movie.Id
            join genre in _context.Genres on movie.GenreId equals genre.Id
            join hall in _context.Halls on session.HallId equals hall.Id
            where session.StartTime >= fromTime && session.StartTime < endOfDay
            orderby session.StartTime
            select new
            {
                SessionId = session.Id,
                session.StartTime,
                session.Price,
                MovieId = movie.Id,
                movie.Title,
                Genre = genre.Name,
                movie.DurationMinutes,
                movie.PosterUrl,
                HallName = hall.Name,
                Capacity = hall.RowCount * hall.SeatsPerRow
            })
            .ToListAsync();

        // 2) Bu seanslarda kaçar bilet satıldığı: { seansNo → bilet sayısı }
        //    Her seans için ayrı sorgu atmak yerine tek sorguda GroupBy ile sayıyoruz.
        var sessionIds = sessions.Select(session => session.SessionId).ToList();

        var soldCounts = await _context.Tickets
            .AsNoTracking()
            .Where(ticket => sessionIds.Contains(ticket.SessionId))
            .GroupBy(ticket => ticket.SessionId)
            .Select(group => new { SessionId = group.Key, Count = group.Count() })
            .ToDictionaryAsync(item => item.SessionId, item => item.Count);

        // 3) Seansları filme göre gruplayıp ekranın beklediği şekle çeviriyoruz.
        //    Liste saate göre sıralı olduğu için ilk seansı en erken olan film en üstte kalır.
        var movies = sessions
            .GroupBy(session => session.MovieId)
            .Select(group =>
            {
                var first = group.First();

                return new VisitorMovieItem
                {
                    MovieId = first.MovieId,
                    Title = first.Title,
                    Genre = first.Genre,
                    DurationMinutes = first.DurationMinutes,
                    PosterUrl = first.PosterUrl,
                    Sessions = group.Select(session => new VisitorSessionItem
                    {
                        SessionId = session.SessionId,
                        StartTime = session.StartTime,
                        EndTime = session.StartTime.AddMinutes(session.DurationMinutes),
                        HallName = session.HallName,
                        Price = session.Price,
                        Capacity = session.Capacity,
                        // Math.Max: veride bir tutarsızlık olsa bile eksi sayı göstermeyelim
                        AvailableSeats = Math.Max(0,
                            session.Capacity - soldCounts.GetValueOrDefault(session.SessionId))
                    }).ToList()
                };
            })
            .ToList();

        return Ok(new VisitorProgramResponse
        {
            Date = startOfDay,
            Movies = movies
        });
    }
}
