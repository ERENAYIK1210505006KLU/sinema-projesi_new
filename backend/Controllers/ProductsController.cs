using System.Globalization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;

namespace Sinema.Api.Controllers;

//* ÜRÜNLERLE İLGİLİ HTTP İSTEKLERİNİ KARŞILAYAN YER
//* GET    /api/products        → ürünleri listeler
//* GET    /api/products/5      → tek ürünü getirir
//* POST   /api/products        → yeni ürün ekler
//* PUT    /api/products/5      → ürünü günceller (stok eklemek de buradan yapılır)
//* DELETE /api/products/5      → ürünü siler (satışı yoksa)

[ApiController]
[Route("api/products")]
public class ProductsController : ControllerBase
{
    private readonly AppDbContext _context;

    public ProductsController(AppDbContext context)
    {
        _context = context;
    }

    // Ürünleri önce kategoriye, sonra ada göre sıralayarak listeler.
    [HttpGet]
    public async Task<IActionResult> GetProducts()
    {
        var products = await _context.Products
            .AsNoTracking()
            .OrderBy(product => product.Category)
            .ThenBy(product => product.Name)
            .ToListAsync();

        return Ok(products);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetProduct(int id)
    {
        var product = await _context.Products
            .AsNoTracking()
            .FirstOrDefaultAsync(product => product.Id == id);

        if (product is null)
        {
            return NotFound(new ErrorResponse { Message = "Ürün bulunamadı." });
        }

        return Ok(product);
    }

    // Yeni ürün ekler. Aynı isimde ikinci ürün eklenemez.
    [HttpPost]
    public async Task<IActionResult> CreateProduct([FromBody] ProductRequest request)
    {
        var name = request.Name.Trim();

        if (await NameExistsAsync(name, exceptId: null))
        {
            return BadRequest(new ErrorResponse { Message = "Bu isimde bir ürün zaten var." });
        }

        var product = new Product
        {
            Name = name,
            Category = request.Category.Trim(),
            Price = request.Price,
            Stock = request.Stock
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        return Created($"/api/products/{product.Id}", product);
    }

    // Ürünün adını, kategorisini, fiyatını ve stoğunu günceller.
    // Fiyat değişikliği eski satışları etkilemez; onlar kendi UnitPrice değerini saklar.
    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateProduct(int id, [FromBody] ProductRequest request)
    {
        var product = await _context.Products.FindAsync(id);

        if (product is null)
        {
            return NotFound(new ErrorResponse { Message = "Ürün bulunamadı." });
        }

        var name = request.Name.Trim();

        if (await NameExistsAsync(name, exceptId: id))
        {
            return BadRequest(new ErrorResponse { Message = "Bu isimde bir ürün zaten var." });
        }

        product.Name = name;
        product.Category = request.Category.Trim();
        product.Price = request.Price;
        product.Stock = request.Stock;

        await _context.SaveChangesAsync();

        return Ok(product);
    }

    // Satışı yapılmış ürün silinemez; geçmiş satış kayıtları ürüne bağlıdır.
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> DeleteProduct(int id)
    {
        var product = await _context.Products.FindAsync(id);

        if (product is null)
        {
            return NotFound(new ErrorResponse { Message = "Ürün bulunamadı." });
        }

        var hasSales = await _context.ProductSales
            .AnyAsync(sale => sale.ProductId == id);

        if (hasSales)
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Satışı yapılmış ürün silinemez. Stoğunu 0 yaparak satışa kapatabilirsiniz."
            });
        }

        _context.Products.Remove(product);
        await _context.SaveChangesAsync();

        return NoContent();
    }

    // Aynı isimde başka ürün var mı? Türkçe kurallarla, büyük/küçük harf ayırmadan bakar.
    // exceptId: güncellemede ürünün kendisini karşılaştırmaya katmamak için.
    private async Task<bool> NameExistsAsync(string name, int? exceptId)
    {
        var turkish = CultureInfo.GetCultureInfo("tr-TR");

        var names = await _context.Products
            .AsNoTracking()
            .Where(product => exceptId == null || product.Id != exceptId.Value)
            .Select(product => product.Name)
            .ToListAsync();

        return names.Any(existing =>
            string.Compare(existing, name, turkish, CompareOptions.IgnoreCase) == 0);
    }
}
