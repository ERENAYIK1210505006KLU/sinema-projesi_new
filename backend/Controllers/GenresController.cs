using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

// FİLM TÜRLERİ
// GET  /api/genres  → türleri listeler (film formundaki açılır liste)
// POST /api/genres  → yeni tür ekler (formda "Diğer" seçilince)
[ApiController]
[Route("api/genres")]
public class GenresController : ControllerBase
{
    private readonly AppDbContext _context;

    public GenresController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetGenres()
    {
        var genres = await _context.Genres
            .AsNoTracking()
            .OrderBy(genre => genre.Name)
            .Select(genre => new
            {
                genre.Id,
                genre.Name
            })
            .ToListAsync();

        return Ok(genres);
    }

    // Yeni tür ekler. Aynı isimde tür zaten varsa yenisini eklemez,
    // var olanı döndürür (ör. "dram" yazıldığında mevcut "Dram" kullanılır).
    // Karşılaştırma Türkçe kurallarıyla, büyük/küçük harf ayırmadan yapılır
    // (I/ı ve İ/i harfleri doğru eşleşsin diye "tr-TR" kültürü kullanılır).
    [HttpPost]
    public async Task<IActionResult> CreateGenre(
        [FromBody] CreateGenreRequest request)
    {
        var name = request.Name.Trim();

        var turkish = CultureInfo.GetCultureInfo("tr-TR");

        // Tür sayısı az olduğu için hepsini belleğe alıp karşılaştırmak yeterli.
        var genres = await _context.Genres.ToListAsync();

        var existing = genres.FirstOrDefault(genre =>
            string.Compare(genre.Name.Trim(), name, turkish,
                CompareOptions.IgnoreCase) == 0);

        if (existing is not null)
        {
            return Ok(new
            {
                existing.Id,
                existing.Name
            });
        }

        var newGenre = new Genre { Name = name };

        _context.Genres.Add(newGenre);
        await _context.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, new
        {
            newGenre.Id,
            newGenre.Name
        });
    }
}
