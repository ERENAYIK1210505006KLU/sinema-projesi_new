namespace Sinema.Api.Models;

// KULLANICI ROLLERİ
// Sistemde üç tür kullanıcı var:
//   Admin    → SÜPER ADMİN (yönetici): her şeyi yapar. İadeler, kampanyalar, rapor,
//              muhasebe (giderler dahil) ve personel denetimi SADECE bu role açıktır.
//              Ekranda "Süper Admin" olarak görünür; veritabanındaki değeri "Admin" kalır
//              (mevcut hesaplar bozulmasın, migration gerekmesin diye adını değiştirmedik).
//   Staff    → personel (görevli): gişede bilet/ürün satar, film/seans/salon yönetir
//   Customer → müşteri: kendisi kayıt olur, online bilet alır, biletlerini görür
// Rol adlarını tek bir yerde sabit olarak tutuyoruz ki "Admin" / "admin" gibi
// yazım farkları yüzünden yetki kontrolü bozulmasın.
public static class UserRoles
{
    public const string Admin = "Admin";
    public const string Staff = "Staff";
    public const string Customer = "Customer";
}
