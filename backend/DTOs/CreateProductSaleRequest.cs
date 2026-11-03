using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// ÜRÜN SATIŞ İSTEĞİ: hangi üründen kaç adet satılacak.
// Satışı yapan görevliyi göndermiyoruz; backend onu oturum çerezinden alır (biletlerdeki gibi).
public class CreateProductSaleRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Geçerli bir ürün seçiniz.")]
    public int ProductId { get; set; }

    [Range(1, 50, ErrorMessage = "Adet 1 ile 50 arasında olmalıdır.")]
    public int Quantity { get; set; }
}
