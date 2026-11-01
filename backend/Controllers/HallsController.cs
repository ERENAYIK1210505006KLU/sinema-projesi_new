using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

    //BURASIDA SALONLARLA İLGİLİ HTTP İSTEKLERİMİZİ KARŞILAYAN YER 

[ApiController]
[Route("api/halls")]
public class HallsController : ControllerBase
{
    private readonly AppDbContext _context;

    public HallsController(AppDbContext context)
    {
        _context = context;
    }

    // Salonları Listeleme isteği
    [HttpGet]
    public async Task<IActionResult> GetHalls()
    {
        var halls = await _context.Halls
            .AsNoTracking()
            //orderby isime göre sıralamayı burada yaptık
            .OrderBy(hall => hall.Name)
            .ToListAsync();

        return Ok(halls);
    }


    // yeni salon oluşturma istediğimiz
    [HttpPost]
    public async Task<IActionResult> CreateHall(
        [FromBody] CreateHallRequest request)
    {
        var hall = new Hall
        {
            Name = request.Name.Trim(),
            RowCount = request.RowCount,
            SeatsPerRow = request.SeatsPerRow
        };

        _context.Halls.Add(hall);
        // veri tabanına kaydetme kısmı
        await _context.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, hall);
    }
}