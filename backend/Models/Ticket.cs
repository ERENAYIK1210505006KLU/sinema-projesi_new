namespace Sinema.Api.Models;

// BİLETLER
// Her satır bir koltuğun bir seans için satılmasıdır.
// Bilet iki yerden satılabilir (SalesChannel):
//   - Gişe (BoxOffice): görevli satar → UserId doludur.
//   - Online: müşteri kendisi alır → UserId boştur; hesabıyla aldıysa CustomerUserId doludur,
//     misafir olarak aldıysa CustomerUserId de boştur, iletişim için e-posta saklanır.
public class Ticket
{
    public int Id { get; set; }

    // biletin ait olduğu seans
    public int SessionId { get; set; }

    // koltuğun sıra harfi örn: H
    public string SeatRow { get; set; } = string.Empty;

    // koltuk numarası örn: 5
    public int SeatNumber { get; set; }

    // biletteki müşteri adı
    public string CustomerName { get; set; } = string.Empty;

    // bileti GİŞEDE satan görevli. Online satışta satan görevli olmadığı için boştur (null).
    public int? UserId { get; set; }

    // bileti ONLINE alan müşteri hesabı. Misafir alışverişinde ve gişe satışında boştur.
    // "Biletlerim" sayfası bu alana göre müşterinin biletlerini bulur.
    public int? CustomerUserId { get; set; }

    // online alışverişte müşterinin e-postası (misafir için zorunlu) ve telefonu (isteğe bağlı)
    public string? CustomerEmail { get; set; }

    public string? CustomerPhone { get; set; }

    // biletin satıldığı yer: BoxOffice (gişe) veya Online (bkz. TicketChannels)
    public string SalesChannel { get; set; } = TicketChannels.BoxOffice;

    // online biletlerde girişte gösterilecek kısa kod örn: SNM-7K3P9Q (gişe biletlerinde boş)
    public string? Code { get; set; }

    // satışın yapıldığı tarih ve saat
    public DateTime SoldAt { get; set; }

    // biletin satıldığı andaki fiyat (seans fiyatı sonradan değişse de rapor doğru kalır)
    public decimal SalePrice { get; set; }

    // online alışverişte kullanılan kampanya (kampanyasız biletlerde boş).
    // Kampanya indirimi SalePrice'a zaten yansıtılmıştır; bu alan "hangi kampanyayla alındı" bilgisidir.
    public int? CampaignId { get; set; }

    // ONLINE ÖDEMENİN ÖZETİ (iade yapabilmek için)
    // Gerçek bir ödeme altyapısı (sanal POS) olmadığı için kart numarasının TAMAMI, son kullanma tarihi
    // ve CVV hiçbir yerde SAKLANMAZ. Sadece iadede kartı bulabilmek için gereken özet bilgi tutulur:
    // kart numarasının son 4 hanesi, kart üzerindeki isim ve banka adı. (Gişe biletlerinde boş.)
    public string? CardLast4 { get; set; }

    public string? CardHolderName { get; set; }

    public string? BankName { get; set; }

    // online ödemenin nasıl yapıldığı: "Card" (kart) veya "Wallet" (sinema bakiyesi). Gişe biletinde boş.
    public string? PaymentMethod { get; set; }

    // ÖĞRENCİ BİLETİ Mİ? (tarife: false = Yetişkin, true = Öğrenci %15 indirimli)
    // Gişede görevli öğrenci kartını görünce işaretler; online alışverişte öğrenci hesabının
    // bütün biletleri otomatik öğrenci bileti olur. İndirim SalePrice'a zaten yansıtılmıştır.
    public bool IsStudent { get; set; }
}
