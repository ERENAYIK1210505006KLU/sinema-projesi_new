namespace Sinema.Api.Models;

// PERSONEL İŞLEM KAYDI (hareket geçmişi)
//* Personelin (ve yöneticinin) yaptığı her önemli işlem buraya bir satır olarak yazılır:
//* gişede bilet satışı, bilet iptali, ürün satışı, ürün satışı iptali, iade tamamlama.
//* Neden gerekli? Bilet ve ürün satışı iptal edilince veritabanından SİLİNİYOR.
//* Silinen kaydı kimin, ne zaman sildiğini sonradan göremezdik. Bu tablo silinmez,
//* böylece Süper Admin "Eren bugün neler yaptı?" sorusunun cevabını görebilir.
public class StaffActivity
{
    public int Id { get; set; }

    // işlemi yapan kullanıcı (Users tablosuna yabancı anahtar)
    public int UserId { get; set; }

    // işlemin türü: TicketSale, TicketCancel, ProductSale... (bkz. StaffActions)
    public string Action { get; set; } = string.Empty;

    // ekranda görünecek açıklama örn: "Ezel · Salon 1 · H5 koltuğu"
    public string Description { get; set; } = string.Empty;

    // işlemin tutarı (TL). İptallerde de pozitif yazılır; türünden iptal olduğu anlaşılır.
    public decimal Amount { get; set; }

    // işlemin yapıldığı tarih ve saat
    public DateTime CreatedAt { get; set; }
}
