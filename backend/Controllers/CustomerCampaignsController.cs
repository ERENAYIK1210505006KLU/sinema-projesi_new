using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* MÜŞTERİ KAMPANYALARI (sadece giriş yapmış müşteri)
//* GET  /api/shop/campaigns        → şu an geçerli kampanyalar (offers.html)
//* POST /api/shop/campaigns/check  → kodu kontrol eder, sepetin indirimini hesaplar (shop.html)
//*
//* Neden ShopController'da değil? ShopController'ın tamamı [AllowAnonymous] (misafir de bilet alabilsin).
//* [AllowAnonymous] olan bir controller'da metodun üstüne [Authorize] yazmak işe yaramaz,
//* bu yüzden müşteriye özel adresleri ayrı bir controller'a koyduk.
//* Misafir 401, görevli/yönetici 403 alır.
[ApiController]
[Route("api/shop/campaigns")]
[Authorize(Roles = UserRoles.Customer)]
public class CustomerCampaignsController : ControllerBase
{
    private readonly AppDbContext _context;

    public CustomerCampaignsController(AppDbContext context)
    {
        _context = context;
    }

    // Bugün geçerli kampanyalar: durdurulmamış ve bugün başlangıç–bitiş aralığında.
    // Bitişi en yakın olan en üstte (müşteri kaçırmasın).
    [HttpGet]
    public async Task<IActionResult> GetActiveCampaigns()
    {
        var today = DateTime.Today;

        var campaigns = await _context.Campaigns
            .AsNoTracking()
            .Where(campaign => campaign.IsActive
                && campaign.StartDate <= today
                && campaign.EndDate >= today
                // kullanım hakkı dolan kampanya müşteriye gösterilmez
                && (campaign.UsageLimit == null || campaign.UsedCount < campaign.UsageLimit))
            .OrderBy(campaign => campaign.EndDate)
            .ThenBy(campaign => campaign.Name)
            .Select(campaign => new CustomerCampaignResponse
            {
                Name = campaign.Name,
                Description = campaign.Description,
                Code = campaign.Code,
                Type = campaign.Type,
                Value = campaign.Value,
                EndDate = campaign.EndDate,
                RemainingUses = campaign.UsageLimit == null ? null : campaign.UsageLimit - campaign.UsedCount
            })
            .ToListAsync();

        return Ok(campaigns);
    }

    // Sepetteki "Uygula" butonu: kod geçerliyse ara toplam, indirim ve ödenecek tutarı döner.
    // Buradaki hesap sadece GÖSTERMEK içindir; satın almada ShopController aynı hesabı yeniden yapar.
    [HttpPost("check")]
    public async Task<IActionResult> CheckCode([FromBody] CampaignCheckRequest request)
    {
        var session = await _context.Sessions
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == request.SessionId);

        if (session is null)
        {
            return BadRequest(new ErrorResponse { Message = "Seçilen seans bulunamadı." });
        }

        var code = CampaignPricing.NormalizeCode(request.Code);

        var campaign = await _context.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(campaign => campaign.Code == code);

        var error = CampaignPricing.Validate(campaign, request.SeatCount);

        if (error is not null)
        {
            return BadRequest(new ErrorResponse { Message = error });
        }

        // Öğrenci hesabıysa kampanya öğrenci fiyatının üstüne uygulanır (satın almadaki hesabın aynısı)
        var isStudent = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId)
            && await _context.Users.AnyAsync(user => user.Id == userId && user.IsStudent);

        var basePrice = isStudent ? StudentPricing.Apply(session.Price) : session.Price;

        var prices = CampaignPricing.CalculatePrices(campaign!, basePrice, request.SeatCount);
        var subtotal = session.Price * request.SeatCount;
        var studentDiscount = (session.Price - basePrice) * request.SeatCount;
        var total = prices.Sum();

        return Ok(new CampaignCheckResponse
        {
            CampaignName = campaign!.Name,
            Code = campaign.Code,
            Type = campaign.Type,
            Subtotal = subtotal,
            StudentDiscount = studentDiscount,
            Discount = subtotal - studentDiscount - total,
            Total = total
        });
    }
}
