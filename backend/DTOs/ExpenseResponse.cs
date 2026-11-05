namespace Sinema.Api.DTOs;

// GİDER LİSTESİNDE DÖNEN BİLGİ
// Expense modeline ek olarak gideri kaydeden görevlinin adını da gönderiyoruz.
public class ExpenseResponse
{
    public int Id { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Category { get; set; } = string.Empty;

    public decimal Amount { get; set; }

    public DateTime ExpenseDate { get; set; }

    public string? Note { get; set; }

    public string RecordedBy { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }
}
