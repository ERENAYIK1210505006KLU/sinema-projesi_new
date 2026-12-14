using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

//* GİDERLERLE İLGİLİ HTTP İSTEKLERİNİ KARŞILAYAN YER (ön muhasebe)
//* GET    /api/expenses?from=2026-11-01&to=2026-11-30 → aralıktaki giderleri listeler
//* GET    /api/expenses/categories                   → izin verilen kategoriler
//* GET    /api/expenses/5                            → tek gideri getirir
//* POST   /api/expenses                              → yeni gider kaydeder
//* PUT    /api/expenses/5                            → gideri günceller
//* DELETE /api/expenses/5                            → gideri siler

// [Authorize(Roles = Admin)]: Giderler sadece Süper Admin'e açıktır; personel (Staff) 403 alır.
[ApiController]
[Route("api/expenses")]
[Authorize(Roles = UserRoles.Admin)]
public class ExpensesController : ControllerBase
{
    private readonly AppDbContext _context;

    public ExpensesController(AppDbContext context)
    {
        _context = context;
    }

    // Tarih verilmezse içinde bulunduğumuz ayın giderleri gelir.
    // En yeni gider en üstte olacak şekilde sıralanır.
    [HttpGet]
    public async Task<IActionResult> GetExpenses(
        [FromQuery(Name = "from")] DateTime? fromDate,
        [FromQuery(Name = "to")] DateTime? toDate)
    {
        // Parametre adları C#'ta "fromDate/toDate", adreste ise ?from=...&to=... olarak görünür.
        // ("from" C#'ta LINQ sorgularında kullanılan bir anahtar kelime olduğu için değişken adı yapmadık.)
        var (start, end) = DateRange.Resolve(fromDate, toDate);

        if (end < start)
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Bitiş tarihi başlangıç tarihinden önce olamaz."
            });
        }

        var expenses = await (
            from expense in _context.Expenses.AsNoTracking()
            join user in _context.Users on expense.UserId equals user.Id
            where expense.ExpenseDate >= start && expense.ExpenseDate < end.AddDays(1)
            orderby expense.ExpenseDate descending, expense.Id descending
            select new ExpenseResponse
            {
                Id = expense.Id,
                Title = expense.Title,
                Category = expense.Category,
                Amount = expense.Amount,
                ExpenseDate = expense.ExpenseDate,
                Note = expense.Note,
                RecordedBy = user.FullName,
                CreatedAt = expense.CreatedAt
            })
            .ToListAsync();

        return Ok(expenses);
    }

    [HttpGet("categories")]
    public IActionResult GetCategories()
    {
        return Ok(ExpenseCategories.All);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetExpense(int id)
    {
        var expense = await _context.Expenses
            .AsNoTracking()
            .FirstOrDefaultAsync(expense => expense.Id == id);

        if (expense is null)
        {
            return NotFound(new ErrorResponse { Message = "Gider bulunamadı." });
        }

        return Ok(expense);
    }

    // İş kuralları:
    //   - Kategori sabit listeden biri olmalı.
    //   - Gelecek tarihli gider kaydedilemez (henüz yapılmamış harcama muhasebeye girmez).
    //   - Kaydeden görevli oturumdan alınır, istekte gönderilmez.
    [HttpPost]
    public async Task<IActionResult> CreateExpense([FromBody] ExpenseRequest request)
    {
        var userIdText = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdText, out var userId))
        {
            return Unauthorized();
        }

        var error = Validate(request);

        if (error is not null)
        {
            return BadRequest(new ErrorResponse { Message = error });
        }

        var expense = new Expense
        {
            Title = request.Title.Trim(),
            Category = request.Category,
            Amount = request.Amount,
            // Saat bilgisine ihtiyacımız yok; sadece gün saklanır.
            ExpenseDate = request.ExpenseDate!.Value.Date,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(),
            UserId = userId,
            CreatedAt = DateTime.Now
        };

        _context.Expenses.Add(expense);
        await _context.SaveChangesAsync();

        return Created($"/api/expenses/{expense.Id}", expense);
    }

    // Gideri günceller. Kaydeden görevli ve kayıt zamanı değişmez.
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateExpense(int id, [FromBody] ExpenseRequest request)
    {
        var expense = await _context.Expenses.FindAsync(id);

        if (expense is null)
        {
            return NotFound(new ErrorResponse { Message = "Gider bulunamadı." });
        }

        var error = Validate(request);

        if (error is not null)
        {
            return BadRequest(new ErrorResponse { Message = error });
        }

        expense.Title = request.Title.Trim();
        expense.Category = request.Category;
        expense.Amount = request.Amount;
        expense.ExpenseDate = request.ExpenseDate!.Value.Date;
        expense.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

        await _context.SaveChangesAsync();

        return Ok(expense);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteExpense(int id)
    {
        var expense = await _context.Expenses.FindAsync(id);

        if (expense is null)
        {
            return NotFound(new ErrorResponse { Message = "Gider bulunamadı." });
        }

        _context.Expenses.Remove(expense);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    // POST ve PUT'un ortak iş kuralları. Sorun yoksa null, varsa hata mesajı döner.
    private static string? Validate(ExpenseRequest request)
    {
        if (!ExpenseCategories.IsValid(request.Category))
        {
            return "Geçersiz gider kategorisi. Kategorilerden birini seçiniz.";
        }

        if (request.ExpenseDate!.Value.Date > DateTime.Today)
        {
            return "Gelecek tarihli gider kaydedilemez.";
        }

        return null;
    }
}
