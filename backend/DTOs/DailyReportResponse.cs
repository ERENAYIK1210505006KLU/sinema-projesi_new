namespace Sinema.Api.DTOs;

// GET /api/reports/daily isteğinin cevabı.
// Seçilen günde satılan bilet sayısını ve toplam ciroyu taşır.
// Movies listesi, aynı bilgiyi film bazında kırar (demoda kolay anlatım için).
public class DailyReportResponse
{
    public DateTime Date { get; set; }

    public int TicketCount { get; set; }

    public decimal TotalRevenue { get; set; }

    public List<MovieReportItem> Movies { get; set; } = new();
}

public class MovieReportItem
{
    public string MovieTitle { get; set; } = string.Empty;

    public int TicketCount { get; set; }

    public decimal Revenue { get; set; }
}
