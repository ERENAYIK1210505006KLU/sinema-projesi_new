namespace Sinema.Api.Models;

// KAMPANYALAR
// Yönetici (Admin) panelden indirimli bilet veya hediye bilet kampanyası tanımlar.
// Giriş yapmış müşteriler online bilet alırken geçerli kampanyaları görüp kullanabilecek.
public class Campaign
{
    public int Id { get; set; }

    // kampanyanın adı örn: "Kasım öğrenci indirimi"
    public string Name { get; set; } = string.Empty;

    // müşteriye gösterilecek kısa açıklama (isteğe bağlı)
    public string? Description { get; set; }

    // kampanya kodu örn: "KASIM20" (benzersiz, büyük harfle saklanır)
    public string Code { get; set; } = string.Empty;

    // kampanya türü (izin verilen değerler CampaignTypes sınıfında)
    public string Type { get; set; } = string.Empty;

    // türe göre indirim oranı, indirim tutarı veya hediye için gereken bilet sayısı
    public decimal Value { get; set; }

    // kampanyanın geçerli olduğu ilk ve son gün (iki gün de dahil)
    public DateTime StartDate { get; set; }

    public DateTime EndDate { get; set; }

    // kampanya kodu en fazla kaç alışverişte kullanılabilir (boş = sınırsız)
    // örn: 10 → kod 10 kez kullanıldıktan sonra "kullanım hakkı dolmuştur" hatası verir
    public int? UsageLimit { get; set; }

    // kodun şimdiye kadar kaç alışverişte kullanıldığı (her başarılı satın almada 1 artar)
    public int UsedCount { get; set; }

    // yönetici kampanyayı tarihini beklemeden durdurabilir
    public bool IsActive { get; set; } = true;

    // kaydın sisteme girildiği an
    public DateTime CreatedAt { get; set; }
}
