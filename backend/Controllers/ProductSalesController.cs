using System.Security.Claims;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* ÜRÜN SATIŞLARIYLA İLGİLİ HTTP İSTEKLERİNİ KARŞILAYAN YER
//* POST   /api/product-sales                   → ürün satar, stoğu düşürür
//* GET    /api/product-sales?date=2026-11-03   → o günün ürün satışlarını listeler
//* DELETE /api/product-sales/5                 → satışı iptal eder, stoğu geri ekler

[ApiController]
[Route("api/product-sales")]
public class ProductSalesController : ControllerBase
{
    private readonly AppDbContext _context;

    public ProductSalesController(AppDbContext context)
    {
        _context = context;
    }

    // İş kuralları:
    //   - Ürün var olmalı.
    //   - Stoktan fazla satılamaz.
    //   - Satış anındaki fiyat saklanır (UnitPrice).
    // Stok düşürme ve satış kaydı TEK SaveChangesAsync ile kaydedilir;
    // EF ikisini aynı işlemde (transaction) yazar, biri olmadan diğeri kaydedilmez.
    [HttpPost]
    public async Task<IActionResult> CreateSale([FromBody] CreateProductSaleRequest request)
    {
        // Satışı yapan görevliyi oturumdan alıyoruz (TicketsController ile aynı yöntem).
        var userIdText = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdText, out var userId))
        {
            return Unauthorized();
        }

        var product = await _context.Products.FindAsync(request.ProductId);

        if (product is null)
        {
            return BadRequest(new ErrorResponse { Message = "Seçilen ürün bulunamadı." });
        }

        if (request.Quantity > product.Stock)
        {
            return BadRequest(new ErrorResponse
            {
                Message = product.Stock == 0
                    ? $"{product.Name} stokta kalmadı."
                    : $"Yeterli stok yok. {product.Name} için stokta {product.Stock} adet var."
            });
        }

        product.Stock -= request.Quantity;

        var sale = new ProductSale
        {
            ProductId = product.Id,
            Quantity = request.Quantity,
            UnitPrice = product.Price,
            TotalPrice = product.Price * request.Quantity,
            UserId = userId,
            SoldAt = DateTime.Now
        };

        _context.ProductSales.Add(sale);

        //* Personel denetimi için işlem kaydı
        ActivityLog.Add(_context, userId, StaffActions.ProductSale,
            $"{product.Name} × {request.Quantity}", sale.TotalPrice);

        await _context.SaveChangesAsync();

        return StatusCode(StatusCodes.Status201Created, ToResponse(sale, product));
    }

    // Satışları listeler. Tarih verilirse sadece o günün satışlarını getirir.
    [HttpGet]
    public async Task<IActionResult> GetSales([FromQuery] DateTime? date)
    {
        var query =
            from sale in _context.ProductSales.AsNoTracking()
            join product in _context.Products on sale.ProductId equals product.Id
            select new { sale, product };

        if (date.HasValue)
        {
            var startOfDay = date.Value.Date;
            var endOfDay = startOfDay.AddDays(1);

            query = query.Where(item =>
                item.sale.SoldAt >= startOfDay && item.sale.SoldAt < endOfDay);
        }

        var items = await query
            .OrderByDescending(item => item.sale.Id)
            .ToListAsync();

        return Ok(items.Select(item => ToResponse(item.sale, item.product)));
    }

    // Satışı iptal eder ve satılan adetleri stoğa geri ekler.
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> CancelSale(int id)
    {
        var sale = await _context.ProductSales.FindAsync(id);

        if (sale is null)
        {
            return NotFound(new ErrorResponse { Message = "Satış bulunamadı." });
        }

        var userIdText = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdText, out var userId))
        {
            return Unauthorized();
        }

        var product = await _context.Products.FindAsync(sale.ProductId);

        if (product is not null)
        {
            product.Stock += sale.Quantity;
        }

        //* İptali kimin yaptığı kaydedilir (satış silindiği için başka türlü görülemez).
        ActivityLog.Add(_context, userId, StaffActions.ProductSaleCancel,
            $"{product?.Name ?? "Ürün"} × {sale.Quantity}", sale.TotalPrice);

        _context.ProductSales.Remove(sale);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    // Satış kaydını, ürün adı ve kategorisiyle birlikte cevap biçimine çevirir.
    private static ProductSaleResponse ToResponse(ProductSale sale, Product product) => new()
    {
        Id = sale.Id,
        ProductId = sale.ProductId,
        ProductName = product.Name,
        Category = product.Category,
        Quantity = sale.Quantity,
        UnitPrice = sale.UnitPrice,
        TotalPrice = sale.TotalPrice,
        UserId = sale.UserId,
        SoldAt = sale.SoldAt
    };
}
