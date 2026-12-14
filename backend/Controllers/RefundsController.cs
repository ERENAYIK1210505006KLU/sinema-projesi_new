using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* İADELER (sadece Süper Admin)
//* GET  /api/refunds?status=Bekliyor  → iade kayıtları (status verilmezse hepsi)
//* POST /api/refunds/5/complete       → iadenin bankadan karta yapıldığını işaretler
//*
//* [Authorize(Roles = Admin)] → sadece Süper Admin girebilir; personel (Staff) 403 alır.
//* Sistemde sanal POS olmadığı için iadeyi para olarak sistem yapmaz; yönetici kayıttaki
//* kart özetine (banka, son 4 hane, kart sahibi) göre iadeyi yapıp buradan "Tamamlandı" der.
[ApiController]
[Route("api/refunds")]
[Authorize(Roles = UserRoles.Admin)]
public class RefundsController : ControllerBase
{
    private readonly AppDbContext _context;

    public RefundsController(AppDbContext context)
    {
        _context = context;
    }

    // Bekleyenler en üstte, sonra en yeni iptal en üstte
    [HttpGet]
    public async Task<IActionResult> GetRefunds([FromQuery] string? status)
    {
        var query = _context.Refunds.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(refund => refund.Status == status);
        }

        var refunds = await query
            .OrderBy(refund => refund.Status == RefundStatuses.Pending ? 0 : 1)
            .ThenByDescending(refund => refund.CancelledAt)
            .ToListAsync();

        return Ok(refunds);
    }

    [HttpPost("{id:int}/complete")]
    public async Task<IActionResult> CompleteRefund(int id)
    {
        var refund = await _context.Refunds.FindAsync(id);

        if (refund is null)
        {
            return NotFound(new ErrorResponse { Message = "İade kaydı bulunamadı." });
        }

        if (refund.Status == RefundStatuses.Completed)
        {
            return BadRequest(new ErrorResponse { Message = "Bu iade zaten tamamlanmış." });
        }

        // İadeyi tamamlayan görevli oturumdan bulunur, adı kayda yazılır.
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId);

        var staffName = await _context.Users
            .Where(user => user.Id == userId)
            .Select(user => user.FullName)
            .FirstOrDefaultAsync();

        refund.Status = RefundStatuses.Completed;
        refund.CompletedAt = DateTime.Now;
        refund.CompletedBy = staffName;

        //* İşlem kaydı: iadeyi kimin tamamladığı personel geçmişinde de görünsün.
        ActivityLog.Add(_context, userId, StaffActions.RefundComplete,
            $"{refund.MovieTitle} · iade tamamlandı", refund.Amount);

        await _context.SaveChangesAsync();

        return Ok(refund);
    }
}
