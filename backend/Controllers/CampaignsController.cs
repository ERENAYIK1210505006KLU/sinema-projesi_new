using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* KAMPANYALARLA İLGİLİ HTTP İSTEKLERİNİ KARŞILAYAN YER (sadece yönetici)
//* GET    /api/campaigns      → bütün kampanyaları durumlarıyla listeler
//* GET    /api/campaigns/5    → tek kampanyayı getirir
//* POST   /api/campaigns      → yeni kampanya ekler
//* PUT    /api/campaigns/5    → kampanyayı günceller (durdurma / yeniden başlatma dahil)
//* DELETE /api/campaigns/5    → kampanyayı siler (biletlerde kullanılmadıysa)
//* Görevli (Staff) ve müşteri (Customer) bu adreslere giremez: 403 döner.

[ApiController]
[Route("api/campaigns")]
[Authorize(Roles = UserRoles.Admin)]
public class CampaignsController : ControllerBase
{
    private readonly AppDbContext _context;

    public CampaignsController(AppDbContext context)
    {
        _context = context;
    }

    // En son başlayan kampanya en üstte olacak şekilde sıralanır.
    [HttpGet]
    public async Task<IActionResult> GetCampaigns()
    {
        var campaigns = await _context.Campaigns
            .AsNoTracking()
            .OrderByDescending(campaign => campaign.StartDate)
            .ThenByDescending(campaign => campaign.Id)
            .ToListAsync();

        return Ok(campaigns.Select(ToResponse));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetCampaign(int id)
    {
        var campaign = await _context.Campaigns
            .AsNoTracking()
            .FirstOrDefaultAsync(campaign => campaign.Id == id);

        if (campaign is null)
        {
            return NotFound(new ErrorResponse { Message = "Kampanya bulunamadı." });
        }

        return Ok(ToResponse(campaign));
    }

    [HttpPost]
    public async Task<IActionResult> CreateCampaign([FromBody] CampaignRequest request)
    {
        var error = await ValidateAsync(request, null);

        if (error is not null)
        {
            return BadRequest(new ErrorResponse { Message = error });
        }

        var campaign = new Campaign { CreatedAt = DateTime.Now };
        Apply(campaign, request);

        _context.Campaigns.Add(campaign);
        await _context.SaveChangesAsync();

        return Created($"/api/campaigns/{campaign.Id}", ToResponse(campaign));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateCampaign(int id, [FromBody] CampaignRequest request)
    {
        var campaign = await _context.Campaigns.FindAsync(id);

        if (campaign is null)
        {
            return NotFound(new ErrorResponse { Message = "Kampanya bulunamadı." });
        }

        var error = await ValidateAsync(request, id);

        if (error is not null)
        {
            return BadRequest(new ErrorResponse { Message = error });
        }

        Apply(campaign, request);
        await _context.SaveChangesAsync();

        return Ok(ToResponse(campaign));
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteCampaign(int id)
    {
        var campaign = await _context.Campaigns.FindAsync(id);

        if (campaign is null)
        {
            return NotFound(new ErrorResponse { Message = "Kampanya bulunamadı." });
        }

        var isUsed = await _context.Tickets
            .AnyAsync(ticket => ticket.CampaignId == id);

        if (isUsed)
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Bu kampanya satılan biletlerde kullanıldığı için silinemez. Kampanyayı durdurabilirsiniz."
            });
        }

        _context.Campaigns.Remove(campaign);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    // İstekteki bilgileri modele aktarır (POST ve PUT ortak).
    // Kod büyük harfe çevrilir: "kasim20" ve "KASIM20" aynı kod sayılır.
    private static void Apply(Campaign campaign, CampaignRequest request)
    {
        campaign.Name = request.Name.Trim();
        campaign.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        campaign.Code = request.Code.Trim().ToUpperInvariant();
        campaign.Type = request.Type;
        campaign.Value = request.Value;
        // Saat bilgisine ihtiyacımız yok; sadece gün saklanır.
        campaign.StartDate = request.StartDate!.Value.Date;
        campaign.EndDate = request.EndDate!.Value.Date;
        campaign.IsActive = request.IsActive;
        campaign.UsageLimit = request.UsageLimit;
    }

    // POST ve PUT'un ortak iş kuralları. Sorun yoksa null, varsa hata mesajı döner.
    // currentId: güncellenen kampanyanın numarası (kod kontrolünde kendisiyle çakışmasın diye).
    private async Task<string?> ValidateAsync(CampaignRequest request, int? currentId)
    {
        if (!CampaignTypes.IsValid(request.Type))
        {
            return "Geçersiz kampanya türü. Yüzde indirim, tutar indirimi veya hediye bilet seçiniz.";
        }

        var isWholeNumber = request.Value == Math.Floor(request.Value);

        if (request.Type == CampaignTypes.Percent && (!isWholeNumber || request.Value < 1 || request.Value > 90))
        {
            return "Yüzde indirim 1 ile 90 arasında tam sayı olmalıdır.";
        }

        if (request.Type == CampaignTypes.Amount && request.Value > 1000)
        {
            return "Tutar indirimi en fazla 1.000 TL olabilir.";
        }

        if (request.Type == CampaignTypes.GiftTicket && (!isWholeNumber || request.Value < 2 || request.Value > 6))
        {
            // Bir alışverişte en fazla 6 bilet alınabildiği için hediye kuralı da 2–6 bilet arasında olmalı.
            return "Hediye bilet için gereken bilet sayısı 2 ile 6 arasında olmalıdır.";
        }

        if (request.EndDate!.Value.Date < request.StartDate!.Value.Date)
        {
            return "Bitiş tarihi başlangıç tarihinden önce olamaz.";
        }

        var code = request.Code.Trim().ToUpperInvariant();

        var codeUsed = await _context.Campaigns
            .AnyAsync(campaign => campaign.Code == code && campaign.Id != currentId);

        if (codeUsed)
        {
            return "Bu kampanya kodu başka bir kampanyada kullanılıyor.";
        }

        return null;
    }

    // Kampanyanın bugünkü durumunu hesaplar (veritabanında tutulmaz, her istekte hesaplanır).
    private static string GetStatus(Campaign campaign)
    {
        var today = DateTime.Today;

        if (!campaign.IsActive)
        {
            return "Durduruldu";
        }

        if (today < campaign.StartDate)
        {
            return "Başlamadı";
        }

        if (today > campaign.EndDate)
        {
            return "Sona erdi";
        }

        if (CampaignPricing.IsUsedUp(campaign))
        {
            return "Tükendi";
        }

        return "Aktif";
    }

    private static CampaignResponse ToResponse(Campaign campaign)
    {
        return new CampaignResponse
        {
            Id = campaign.Id,
            Name = campaign.Name,
            Description = campaign.Description,
            Code = campaign.Code,
            Type = campaign.Type,
            Value = campaign.Value,
            StartDate = campaign.StartDate,
            EndDate = campaign.EndDate,
            IsActive = campaign.IsActive,
            UsageLimit = campaign.UsageLimit,
            UsedCount = campaign.UsedCount,
            Status = GetStatus(campaign),
            CreatedAt = campaign.CreatedAt
        };
    }
}
