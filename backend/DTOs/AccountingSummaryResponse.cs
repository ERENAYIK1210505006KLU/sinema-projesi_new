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

    // --- Gelirin kaynağı: gişe mi, online mı?
    public decimal BoxOfficeRevenue { get; set; }

    public int BoxOfficeCount { get; set; }

    public decimal OnlineRevenue { get; set; }

    public int OnlineCount { get; set; }

    // --- Kampanya indirimi: kampanyalı biletlerde seans fiyatı ile satış fiyatı arasındaki fark.
    // Bu para kasaya girmedi; "verilen indirim" olarak gösterilir.
    public decimal CampaignDiscount { get; set; }

    public int CampaignTicketCount { get; set; }

    // --- Öğrenci indirimi: öğrenci biletlerinde seans fiyatı ile öğrenci fiyatı arasındaki fark
    public decimal StudentDiscount { get; set; }

    public int StudentTicketCount { get; set; }

    // --- İadeler: aralıkta iptal edilen online biletlerin iade tutarları.
    // İptal edilen bilet silindiği için gelirden zaten düşmüştür; burada bilgi olarak gösterilir.
    public decimal RefundTotal { get; set; }

    public int RefundCount { get; set; }

    // henüz karta yapılmamış (Bekliyor durumundaki) iadeler
    public decimal PendingRefundTotal { get; set; }

    public int PendingRefundCount { get; set; }

    // --- Kırılımlar
    public List<MovieIncomeItem> Movies { get; set; } = new();

    public List<ProductCategoryIncomeItem> ProductCategories { get; set; } = new();

    public List<NamedAmountItem> TopProducts { get; set; } = new();

    public List<NamedAmountItem> StaffRevenue { get; set; } = new();

    // --- Önceki dönemle karşılaştırma (aynı uzunluktaki bir önceki dönem)
    // Örn: 01–30 Kasım seçildiyse önceki dönem 02–31 Ekim olur.
    public DateTime PreviousFrom { get; set; }

    public DateTime PreviousTo { get; set; }

    public decimal PreviousIncome { get; set; }

    public decimal PreviousExpense { get; set; }

    public decimal PreviousNet { get; set; }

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

    // gelirin bilet ve ürün olarak ayrımı (grafikte iki renk)
    public decimal TicketIncome { get; set; }

    public decimal ProductIncome { get; set; }

    public decimal Expense { get; set; }

    public decimal Net { get; set; }
}

// Film bazında gelir: hangi film kaç bilet sattı, ne kadar ciro yaptı
public class MovieIncomeItem
{
    public string MovieTitle { get; set; } = string.Empty;

    public int TicketCount { get; set; }

    public decimal Revenue { get; set; }
}

// Ürün kategorisi bazında gelir (Yiyecek, İçecek, ...)
public class ProductCategoryIncomeItem
{
    public string Category { get; set; } = string.Empty;

    public int Quantity { get; set; }

    public decimal Revenue { get; set; }
}

// Ad + adet + tutar: en çok satan ürünler ve personel cirosu için ortak satır
public class NamedAmountItem
{
    public string Name { get; set; } = string.Empty;

    public int Count { get; set; }

    public decimal Amount { get; set; }
}
