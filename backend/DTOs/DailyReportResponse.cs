namespace Sinema.Api.DTOs;

// GET /api/reports/daily isteğinin cevabı.
// Seçilen günün bilet ve ürün satışlarını ayrı ayrı, bir de toplam olarak taşır.
//   TotalRevenue = TicketRevenue + ProductRevenue
// Movies ve Products listeleri aynı bilgiyi film ve ürün bazında kırar.
public class DailyReportResponse
{
    public DateTime Date { get; set; }

    // ---- Toplam ----
    public decimal TotalRevenue { get; set; }

    // ---- Biletler ----
    public int TicketCount { get; set; }

    public decimal TicketRevenue { get; set; }

    public List<MovieReportItem> Movies { get; set; } = new();

    // ---- Ürünler ----
    // satılan toplam ürün adedi (ör. 2 kola + 1 mısır = 3)
    public int ProductQuantity { get; set; }

    public decimal ProductRevenue { get; set; }

    public List<ProductReportItem> Products { get; set; } = new();
}

public class MovieReportItem
{
    public string MovieTitle { get; set; } = string.Empty;

    public int TicketCount { get; set; }

    public decimal Revenue { get; set; }
}

public class ProductReportItem
{
    public string ProductName { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public decimal Revenue { get; set; }
}
