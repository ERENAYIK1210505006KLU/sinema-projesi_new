using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// ÜRÜN EKLEME VE GÜNCELLEME İSTEĞİ
// Ekleme (POST) ve güncelleme (PUT) aynı alanları istediği için tek DTO kullanıyoruz.
// Köşeli parantezli kurallar (Required, Range...) [ApiController] sayesinde otomatik kontrol edilir.
public class ProductRequest
{
    [Required(ErrorMessage = "Ürün adı zorunludur.")]
    [MaxLength(100, ErrorMessage = "Ürün adı en fazla 100 karakter olabilir.")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Ürün kategorisi zorunludur.")]
    [MaxLength(30, ErrorMessage = "Kategori en fazla 30 karakter olabilir.")]
    public string Category { get; set; } = string.Empty;

    [Range(typeof(decimal), "0.01", "100000",
        ParseLimitsInInvariantCulture = true,
        ErrorMessage = "Ürün fiyatı 0'dan büyük olmalıdır.")]
    public decimal Price { get; set; }

    [Range(0, 100000, ErrorMessage = "Stok 0 ile 100000 arasında olmalıdır.")]
    public int Stock { get; set; }
}
