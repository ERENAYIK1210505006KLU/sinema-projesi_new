namespace Sinema.Api.DTOs;

// TEK PERSONELİN DETAYI
// Süper Admin listeden bir personel seçtiğinde gelen cevap:
// özet + sattığı biletler + sattığı ürünler + bütün işlem geçmişi.
public class StaffDetailResponse
{
    public StaffSummaryResponse Summary { get; set; } = new();

    public DateTime From { get; set; }

    public DateTime To { get; set; }

    public List<StaffTicketItem> Tickets { get; set; } = new();

    public List<StaffProductSaleItem> ProductSales { get; set; } = new();

    public List<StaffActivityItem> Activities { get; set; } = new();
}

public class StaffTicketItem
{
    public int Id { get; set; }

    public string MovieTitle { get; set; } = string.Empty;

    public string HallName { get; set; } = string.Empty;

    public DateTime SessionStartTime { get; set; }

    // örn: H5
    public string Seat { get; set; } = string.Empty;

    public string CustomerName { get; set; } = string.Empty;

    public decimal SalePrice { get; set; }

    public DateTime SoldAt { get; set; }
}

public class StaffProductSaleItem
{
    public int Id { get; set; }

    public string ProductName { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public decimal TotalPrice { get; set; }

    public DateTime SoldAt { get; set; }
}

public class StaffActivityItem
{
    public int Id { get; set; }

    public string Action { get; set; } = string.Empty;

    // işlemin Türkçe adı örn: "Bilet iptali"
    public string ActionLabel { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public DateTime CreatedAt { get; set; }
}
