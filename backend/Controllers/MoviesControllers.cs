using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;

namespace Sinema.Api.Controllers;

    //BURASI FİLMLERLE İLGİLİ HTTP İSTEKLERİMİZİ KARŞILAYAN YER 

[ApiController]
[Route("api/movies")]
public class MoviesController : ControllerBase
{
    private readonly AppDbContext _context;

    public MoviesController(AppDbContext context)
    {
        _context = context;
    }
    // filmleri varsa gösterme
    [HttpGet]
public async Task<IActionResult> GetMovies()
{
    var movies = await (
        from movie in _context.Movies.AsNoTracking()
        join genre in _context.Genres
            on movie.GenreId equals (int?)genre.Id
            into movieGenres
        from genre in movieGenres.DefaultIfEmpty()
        orderby movie.Title
        select new
        {
            movie.Id,
            movie.Title,
            movie.GenreId,
            Genre = genre == null ? "Belirtilmemiş" : genre.Name,
            movie.DurationMinutes,
            movie.Description,
            movie.Yapimci
        })
        .ToListAsync();

    return Ok(movies);
}


    // film ekleme isteği 
    // Gönderilen GenreId numarasını Genres tablosunda arar.
    // Film türünü artık kullanıcı serbest metin olarak göndermieyecek böylelikle.
[HttpPost]
public async Task<IActionResult> CreateMovie(
    [FromBody] CreateMovieRequest request)
{
    var genre = await _context.Genres
        .AsNoTracking()
        .FirstOrDefaultAsync(genre => genre.Id == request.GenreId);

    if (genre is null)
    {
        return BadRequest(new
        {
            message = "Seçilen film türü bulunamadı."
        });
    }

    var movie = new Movie
    {
        Title = request.Title.Trim(),
        GenreId = genre.Id,
        DurationMinutes = request.DurationMinutes,
        Description = request.Description?.Trim(),
        Yapimci = request.Yapimci?.Trim()
    };

    _context.Movies.Add(movie);
    await _context.SaveChangesAsync();

    return Created($"/api/movies/{movie.Id}", movie);
}


    // burada film numarasını adres üzerinden alıp veritabanında arayan bir get metodu yazdık. 
    // film varsa 200 ,bulamazsa 404 dönecek
[HttpGet("{id:int}")]
public async Task<IActionResult> GetMovie(int id)
{
    var movie = await (
        from selectedMovie in _context.Movies.AsNoTracking()
        join genre in _context.Genres
            on selectedMovie.GenreId equals (int?)genre.Id
            into movieGenres
        from genre in movieGenres.DefaultIfEmpty()
        where selectedMovie.Id == id
        select new
        {
            selectedMovie.Id,
            selectedMovie.Title,
            selectedMovie.GenreId,
            Genre = genre == null ? "Belirtilmemiş" : genre.Name,
            selectedMovie.DurationMinutes,
            selectedMovie.Description,
            selectedMovie.Yapimci
        })
        .FirstOrDefaultAsync();

    if (movie is null)
    {
        return NotFound(new
        {
            message = "Film bulunamadı."
        });
    }

    return Ok(movie);
}
    // film güncelleme isteiği
    // Film süresi değişiyorsa mevcut seansları film süreleriyle getirir.
    // Güncellenen filme ait her seansın yeni bitiş saatini hesaplar.
    // Aynı salondaki diğer seanslarla zaman çakışması olup olmadığını kontrol eder.
    // Karşılaştırılan diğer seans da aynı filme aitse onun yeni süresini kullanır.
    // Bir seans kendisiyle karşılaştırılmaz.
    // Çakışma yoksa film bilgileri güncellenerek veritabanına kaydedilir.
[HttpPut("{id:int}")]
public async Task<IActionResult> UpdateMovie(
    int id,
    [FromBody] UpdateMovieRequest request)
{
    var movie = await _context.Movies.FindAsync(id);

    if (movie is null)
    {
        return NotFound(new
        {
            message = "Film bulunamadı."
        });
    }
    var genre = await _context.Genres
    .AsNoTracking()
    .FirstOrDefaultAsync(genre => genre.Id == request.GenreId);

if (genre is null)
{
    return BadRequest(new
    {
        message = "Seçilen film türü bulunamadı."
    });
}
    if (movie.DurationMinutes != request.DurationMinutes)
    {
        var sessions = await (
            from session in _context.Sessions.AsNoTracking()
            join sessionMovie in _context.Movies
                on session.MovieId equals sessionMovie.Id
            select new
            {
                session.Id,
                session.MovieId,
                session.HallId,
                session.StartTime,
                sessionMovie.DurationMinutes
            })
            .ToListAsync();

        var affectedSessions = sessions
            .Where(session => session.MovieId == id)
            .ToList();

        foreach (var affected in affectedSessions)
        {
            var newEndTime = affected.StartTime
                .AddMinutes(request.DurationMinutes);

            var hasOverlap = sessions.Any(other =>
                other.Id != affected.Id &&
                other.HallId == affected.HallId &&
                affected.StartTime < other.StartTime.AddMinutes(
                    other.MovieId == id
                        ? request.DurationMinutes
                        : other.DurationMinutes) &&
                other.StartTime < newEndTime);

            if (hasOverlap)
            {
                return BadRequest(new
                {
                    message = "Yeni film süresi mevcut seanslarda "
                        + "çakışmaya neden oluyor. "
                        + "Önce seans saatlerini düzenleyiniz."
                });
            }
        }
    }

    movie.Title = request.Title.Trim();
    movie.GenreId = genre.Id;
    movie.DurationMinutes = request.DurationMinutes;
    movie.Description = request.Description?.Trim();
    movie.Yapimci = request.Yapimci?.Trim();

    await _context.SaveChangesAsync();

    return Ok(movie);
}

    // Silme isteği (eger filme baglı seası varsa silmez hata döndürür )
[HttpDelete("{id:int}")]
public async Task<IActionResult> DeleteMovie(int id)
{
    var movie = await _context.Movies.FindAsync(id);

    if (movie is null)
    {
        return NotFound(new
        {
            message = "Film bulunamadı."
        });
    }
        // bu alttaki kısım filme bağlı bir seanas var mı diye kontrol ediyoruz
    var hasSessions = await _context.Sessions
        .AnyAsync(session => session.MovieId == id);

    if (hasSessions)
    {
        // eğer varsa hata mesajla 400 döner
        return BadRequest(new
        {
            message = "Seansı olan film silinemez."
        });
    }

    _context.Movies.Remove(movie);
    await _context.SaveChangesAsync();

    return NoContent();
}


}