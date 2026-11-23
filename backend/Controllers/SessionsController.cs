using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

    //BURASIDA SEANSLARLA İLGİLİ HTTP İSTEKLERİMİZİ KARŞILAYAN YER 


[ApiController]
[Route("api/sessions")]
public class SessionsController : ControllerBase
{
    private readonly AppDbContext _context;

    public SessionsController(AppDbContext context)
    {
        _context = context;
    }


    //Film var mı? Gönderilen film numarasını veritabanında arıyourz
    //Salon var mı? Salon numarasını kontrol ediyoz
    //Aynı salonda aynı başlangıç zamanı var mı? Varsa yeni seansı reddediyorz.
[HttpPost]
public async Task<IActionResult> CreateSession(
    [FromBody] CreateSessionRequest request)
{
    var movie = await _context.Movies
        .AsNoTracking()
        .FirstOrDefaultAsync(movie =>
            movie.Id == request.MovieId);

    if (movie is null)
    {
        return BadRequest(new ErrorResponse
        {
            Message = "Seçilen film bulunamadı."
        });
    }

    var hallExists = await _context.Halls
        .AnyAsync(hall => hall.Id == request.HallId);

    if (!hallExists)
    {
        return BadRequest(new ErrorResponse
        {
            Message = "Seçilen salon bulunamadı."
        });
    }
// Yeni seansın başlangıcını şu anki zamanla karşılaştırır.
// Başlangıç zamanı geçmişteyse veya şu ana eşitse 400 döndürür.
// Gelecek tarihliyse bitiş hesabına ve çakışma kontrolüne devam eder.
var startTime = request.StartTime!.Value;

if (startTime <= DateTime.Now)
{
    return BadRequest(new ErrorResponse
    {
        Message = "Seans başlangıcı gelecekte bir tarih ve saat olmalıdır."
    });
}
var endTime = startTime.AddMinutes(movie.DurationMinutes);


   var existingSessions = await (
    from existingSession in _context.Sessions.AsNoTracking()
    join existingMovie in _context.Movies
        on existingSession.MovieId equals existingMovie.Id
    where existingSession.HallId == request.HallId
        && existingSession.StartTime < endTime
    select new
    {
        existingSession.StartTime,
        existingMovie.DurationMinutes
    })
    .ToListAsync();

    var hasOverlap = existingSessions.Any(existing =>
        startTime < existing.StartTime
            .AddMinutes(existing.DurationMinutes));

    if (hasOverlap)
    {
        return BadRequest(new ErrorResponse
        {
            Message = "Bu salonda seçilen saat aralığı başka bir seansla çakışıyor."
        });
    }

    var session = new Session
    {
        MovieId = request.MovieId,
        HallId = request.HallId,
        StartTime = startTime,
        Price = request.Price
    };

    _context.Sessions.Add(session);
    await _context.SaveChangesAsync();

    return StatusCode(StatusCodes.Status201Created, session);
}

[HttpGet]
public async Task<IActionResult> GetSessions(
    [FromQuery] DateTime? date)
{
    var query = _context.Sessions.AsNoTracking();

    if (date.HasValue)
    {
        var startOfDay = date.Value.Date;
        var endOfDay = startOfDay.AddDays(1);

        query = query.Where(session =>
            session.StartTime >= startOfDay &&
            session.StartTime < endOfDay);
    }

    var sessions = await (
        from session in query
        join movie in _context.Movies
            on session.MovieId equals movie.Id
        join hall in _context.Halls
            on session.HallId equals hall.Id
        orderby session.StartTime
        select new
        {
            session.Id,
            session.MovieId,
            MovieTitle = movie.Title,
            session.HallId,
            HallName = hall.Name,
            session.StartTime,
            session.Price
        }
    ).ToListAsync();

    return Ok(sessions);
}
    // Tek bir seansı film ve salon bilgisiyle getirir.
    // ticket.html?sessionId=5 adresi açıldığında koltuk ekranını doğrudan
    // açabilmek için kullanılır (ana sayfadaki "Bilet Al" butonu).
[HttpGet("{id:int}")]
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
            s.MovieId,
            MovieTitle = movie.Title,
            s.HallId,
            HallName = hall.Name,
            s.StartTime,
            s.Price
        })
        .FirstOrDefaultAsync();

    if (session is null)
    {
        return NotFound(new ErrorResponse
        {
            Message = "Seans bulunamadı."
        });
    }

    return Ok(session);
}

    // bilet varsa seansı silmeyi engelleyiyoırz
[HttpDelete("{id:int}")]
public async Task<IActionResult> DeleteSession(int id)
{
    var session = await _context.Sessions.FindAsync(id);

    if (session is null)
    {
        return NotFound(new
        {
            message = "Seans bulunamadı."
        });
    }

    var hasTickets = await _context.Tickets
        .AnyAsync(ticket => ticket.SessionId == id);

    if (hasTickets)
    {
        return BadRequest(new
        {
            message = "Bileti satılmış seans silinemez. Önce biletleri iptal edin."
        });
    }

    _context.Sessions.Remove(session);
    await _context.SaveChangesAsync();

    return NoContent();
}

    // Burada seansın bağlı oldugu salonu bulduk
    // bu seansa ait satılmış biletlerin koltuk bilgilerini okuduk
    // Salon bilgilerin göre bütün koltukları oluşturduk
    // her koltuğun satılmış olup olmadığını belirleyip listeyi döndürdük.

[HttpGet("{id:int}/seats")]
public async Task<IActionResult> GetSeats(int id)
{
    var session = await _context.Sessions
        .AsNoTracking()
        .FirstOrDefaultAsync(session => session.Id == id);

    if (session is null)
    {
        return NotFound(new
        {
            message = "Seans bulunamadı."
        });
    }

    var hall = await _context.Halls
        .AsNoTracking()
        .FirstOrDefaultAsync(hall => hall.Id == session.HallId);

    if (hall is null)
    {
        return NotFound(new
        {
            message = "Salon bulunamadı."
        });
    }

    var soldTickets = await _context.Tickets
        .AsNoTracking()
        .Where(ticket => ticket.SessionId == id)
        .Select(ticket => new
        {
            ticket.SeatRow,
            ticket.SeatNumber
        })
        .ToListAsync();

    var soldSeats = soldTickets
        .Select(ticket => (ticket.SeatRow, ticket.SeatNumber))
        .ToHashSet();

    var seats = new List<SeatResponse>();

    for (int row = 0; row < hall.RowCount; row++)
    {
        // içe içe döngü kullanarak koltukları oluşturduk
        // burada dış döngü A,B,C... sıraları , iç dögü de her sıradaki 1,2,3 ... ayarlıyoır
        var rowLetter = ((char)('A' + row)).ToString();

        for (int number = 1; number <= hall.SeatsPerRow; number++)
        {
            seats.Add(new SeatResponse
            {
                SeatRow = rowLetter,
                SeatNumber = number,
                IsSold = soldSeats.Contains((rowLetter, number)),
                // VIP koltuklar gişede satılabilir; ekranda ayrıca gösterilsin diye işaretliyoruz
                IsVip = SeatRules.IsVipRow(row, hall.RowCount)
            });
        }
    }

    return Ok(seats);
}

}