using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;

namespace Sinema.Api.Controllers;

//* BURASI FİLMLERLE İLGİLİ HTTP İSTEKLERİMİZİ KARŞILAYAN YER 

[ApiController]
[Route("api/movies")]
public class MoviesController : ControllerBase
{
    private readonly AppDbContext _context;

    // Yüklenen afiş dosyalarının kaydedileceği klasörü bulmak için kullanılır.
    private readonly IWebHostEnvironment _environment;

    // Afiş dosyası için izin verilen uzantılar ve en büyük boyut (5 MB).
    private static readonly string[] AllowedPosterExtensions = { ".jpg", ".jpeg", ".png", ".webp" };
    private const long MaxPosterBytes = 5 * 1024 * 1024;

    public MoviesController(AppDbContext context, IWebHostEnvironment environment)
    {
        _context = context;
        _environment = environment;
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
                movie.Yapimci,
                movie.PosterUrl
            })
            .ToListAsync();

        return Ok(movies);
    }

    //* bu kısmı geliştireceğim suanlık böyle kalsın.
    // [HttpGet("count")]
    // public async Task<IActionResult> GetMovieCount()
    //     {
    //         var count = await _context.Movies.CountAsync();

    //         return Ok(new { count });
    //     }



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

        if (!IsValidPosterUrl(request.PosterUrl))
        {
            return BadRequest(new
            {
                message = "Afiş adresi http:// veya https:// ile başlamalıdır."
            });
        }

        var movie = new Movie
        {
            Title = request.Title.Trim(),
            GenreId = genre.Id,
            DurationMinutes = request.DurationMinutes,
            Description = request.Description?.Trim(),
            Yapimci = request.Yapimci?.Trim(),
            PosterUrl = NormalizePosterUrl(request.PosterUrl),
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
                selectedMovie.Yapimci,
                selectedMovie.PosterUrl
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
        if (!IsValidPosterUrl(request.PosterUrl))
        {
            return BadRequest(new
            {
                message = "Afiş adresi http:// veya https:// ile başlamalıdır."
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

        // Afiş değiştiyse ve eskisi bizim yüklediğimiz bir dosyaysa, eski dosyayı sileriz.
        var oldPosterUrl = movie.PosterUrl;
        movie.PosterUrl = NormalizePosterUrl(request.PosterUrl);

        await _context.SaveChangesAsync();

        if (oldPosterUrl != movie.PosterUrl)
        {
            DeleteUploadedPoster(oldPosterUrl);
        }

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

        // Film silinince yüklenmiş afiş dosyası da silinir.
        DeleteUploadedPoster(movie.PosterUrl);

        return NoContent();
    }

    // AFİŞ DOSYASI YÜKLEME
    // POST /api/movies/5/poster  (form-data, alan adı: file)
    // Dosyayı backend/uploads/posters klasörüne rastgele bir isimle kaydeder
    // ve filmin PosterUrl alanını "/uploads/posters/<dosya>" yapar.
    // Rastgele isim (Guid) kullanıyoruz: aynı isimli iki dosya birbirini ezmesin
    // ve kullanıcının verdiği dosya adı klasör yolu gibi kötüye kullanılamasın.
    [HttpPost("{id:int}/poster")]
    [RequestSizeLimit(MaxPosterBytes + 64 * 1024)]
    public async Task<IActionResult> UploadPoster(int id, IFormFile? file)
    {
        var movie = await _context.Movies.FindAsync(id);

        if (movie is null)
        {
            return NotFound(new
            {
                message = "Film bulunamadı."
            });
        }

        if (file is null || file.Length == 0)
        {
            return BadRequest(new
            {
                message = "Lütfen bir afiş dosyası seçiniz."
            });
        }

        if (file.Length > MaxPosterBytes)
        {
            return BadRequest(new
            {
                message = "Afiş dosyası en fazla 5 MB olabilir."
            });
        }

        var extension = Path.GetExtension(file.FileName).ToLowerInvariant();

        if (!AllowedPosterExtensions.Contains(extension))
        {
            return BadRequest(new
            {
                message = "Afiş dosyası JPG, PNG veya WEBP olmalıdır."
            });
        }

        var postersFolder = GetPostersFolder();
        Directory.CreateDirectory(postersFolder);

        var fileName = $"{Guid.NewGuid():N}{extension}";
        var filePath = Path.Combine(postersFolder, fileName);

        // System.IO.File yazıyoruz çünkü ControllerBase'in de File() adlı bir metodu var.
        await using (var stream = System.IO.File.Create(filePath))
        {
            await file.CopyToAsync(stream);
        }

        var oldPosterUrl = movie.PosterUrl;
        movie.PosterUrl = $"/uploads/posters/{fileName}";

        await _context.SaveChangesAsync();

        DeleteUploadedPoster(oldPosterUrl);

        return Ok(new
        {
            movie.Id,
            movie.PosterUrl
        });
    }

    // Boş adres geçerlidir (afiş yok). Dolu ise ya bizim yüklediğimiz bir dosya
    // (/uploads/posters/...) ya da http/https ile başlayan tam bir adres olmalı.
    private static bool IsValidPosterUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return true;
        }

        url = url.Trim();

        if (url.StartsWith("/uploads/posters/"))
        {
            return true;
        }

        return Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
               (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
    }

    private static string? NormalizePosterUrl(string? url) =>
        string.IsNullOrWhiteSpace(url) ? null : url.Trim();

    private string GetPostersFolder() =>
        Path.Combine(_environment.ContentRootPath, "uploads", "posters");

    // Sadece bizim yüklediğimiz dosyaları siler; internet adreslerine dokunmaz.
    // Path.GetFileName, adresin içinde "../" gibi klasör atlamaları olsa bile
    // yalnızca dosya adını alır; böylece posters klasörü dışına çıkılamaz.
    private void DeleteUploadedPoster(string? posterUrl)
    {
        if (string.IsNullOrEmpty(posterUrl) || !posterUrl.StartsWith("/uploads/posters/"))
        {
            return;
        }

        var filePath = Path.Combine(GetPostersFolder(), Path.GetFileName(posterUrl));

        if (System.IO.File.Exists(filePath))
        {
            System.IO.File.Delete(filePath);
        }
    }


}