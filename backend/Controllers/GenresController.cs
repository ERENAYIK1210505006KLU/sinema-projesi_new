using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;

namespace Sinema.Api.Controllers;
// GET/api/genres  adresinden film türlerini listeler.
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
}