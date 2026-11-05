namespace Sinema.Api.DTOs;

// MUHASEBE ÖZETİ
// Seçilen tarih aralığında: gelirler (bilet + ürün), giderler (kategori bazında) ve net kâr.
public class AccountingSummaryResponse
{
    public DateTime From { get; set; }

    public DateTime To { get; set; }

    // --- Gelirler
    public decimal TicketRevenue { get; set; }

    public int TicketCount { get; set; }

    public decimal ProductRevenue { get; set; }

    public int ProductQuantity { get; set; }

    public decimal TotalIncome { get; set; }

    // --- Giderler
    public decimal TotalExpense { get; set; }

    public int ExpenseCount { get; set; }

    // --- Sonuç
    // Net = gelir − gider. Eksi çıkarsa o dönem zarar edilmiş demektir.
    public decimal NetProfit { get; set; }

    // Kâr marjı (%) = net kâr / gelir × 100. Gelir yoksa hesaplanamaz, null döner.
    public decimal? ProfitMargin { get; set; }

    public List<ExpenseCategoryItem> ExpensesByCategory { get; set; } = new();

    // Sadece hareket olan günler (gelir veya gider) listelenir.
    public List<DailyAccountingItem> Days { get; set; } = new();
}

public class ExpenseCategoryItem
{
    public string Category { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public int Count { get; set; }
}

public class DailyAccountingItem
{
    public DateTime Date { get; set; }

    public decimal Income { get; set; }

    public decimal Expense { get; set; }

    public decimal Net { get; set; }
}
