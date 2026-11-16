using System.ComponentModel.DataAnnotations;

namespace Sinema.Api.DTOs;

// ONLINE BİLET SATIN ALMA İSTEĞİ (shop.html → POST /api/shop/tickets)
// Bir seferde aynı seanstan 1–6 koltuk alınabilir.
// Müşteri hesabıyla giriş yapmışsa ad ve e-posta hesabından alınır, buradakiler dikkate alınmaz.
// Misafir alışverişinde ad ve e-posta zorunludur (kontrolü controller yapar).
// Kampanya kodu gönderilirse indirim backend'de yeniden hesaplanır (tarayıcıdaki tutara güvenilmez).
public class OnlineTicketRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Geçerli bir seans seçiniz.")]
    public int SessionId { get; set; }

    [Required(ErrorMessage = "En az bir koltuk seçiniz.")]
    [MinLength(1, ErrorMessage = "En az bir koltuk seçiniz.")]
    [MaxLength(6, ErrorMessage = "Bir seferde en fazla 6 koltuk alınabilir.")]
    public List<SeatSelection> Seats { get; set; } = new();

    [MaxLength(100, ErrorMessage = "Ad soyad en fazla 100 karakter olabilir.")]
    public string? CustomerName { get; set; }

    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi giriniz.")]
    [MaxLength(100, ErrorMessage = "E-posta en fazla 100 karakter olabilir.")]
    public string? CustomerEmail { get; set; }

    [MaxLength(20, ErrorMessage = "Telefon en fazla 20 karakter olabilir.")]
    public string? CustomerPhone { get; set; }

    // isteğe bağlı kampanya / kupon kodu (sadece giriş yapmış müşteri kullanabilir)
    [MaxLength(20, ErrorMessage = "Kampanya kodu en fazla 20 karakter olabilir.")]
    public string? CampaignCode { get; set; }

    // ÖDEME YÖNTEMİ: "Card" (kart, varsayılan) veya "Wallet" (sinema bakiyesi, sadece müşteri).
    public string PaymentMethod { get; set; } = "Card";

    // ÖDEME ÖZETİ (sadece kartla ödemede zorunlu; kontrolü controller yapar):
    // kart numarasının TAMAMI gönderilmez, sadece son 4 hanesi.
    // Son kullanma tarihi ve CVV hiç gönderilmez (sadece tarayıcıda biçim kontrolü yapılır).
    [RegularExpression("^[0-9]{4}$", ErrorMessage = "Kart numarasının son 4 hanesi geçersiz.")]
    public string? CardLast4 { get; set; }

    [MaxLength(50, ErrorMessage = "Kart üzerindeki isim en fazla 50 karakter olabilir.")]
    public string? CardHolderName { get; set; }

    public string? BankName { get; set; }
}

// Seçilen tek bir koltuk: { "seatRow": "C", "seatNumber": 5 }
public class SeatSelection
{
    [Required(ErrorMessage = "Koltuk sırası zorunludur.")]
    [RegularExpression("^[A-Za-z]$", ErrorMessage = "Koltuk sırası A ile Z arasında tek harf olmalıdır.")]
    public string SeatRow { get; set; } = string.Empty;

    [Range(1, int.MaxValue, ErrorMessage = "Koltuk numarası 0'dan büyük olmalıdır.")]
    public int SeatNumber { get; set; }
}
