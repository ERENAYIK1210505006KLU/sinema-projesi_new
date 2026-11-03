namespace Sinema.Api.DTOs;

//* Ürün satışlarını listelerken ve yeni satıştan sonra frontend'e dönen bilgiler.
//* Satış kaydına ürünün adını ve kategorisini de ekler (TicketResponse'taki mantık).
public class ProductSaleResponse
{
    public int Id { get; set; }

    public int ProductId { get; set; }

    public string ProductName { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public decimal UnitPrice { get; set; }

    public decimal TotalPrice { get; set; }

    public int UserId { get; set; }

    public DateTime SoldAt { get; set; }
}
