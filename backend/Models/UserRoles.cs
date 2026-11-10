namespace Sinema.Api.Models;

// KULLANICI ROLLERİ
// Sistemde üç tür kullanıcı var:
//   Admin    → yönetici: her şeyi yapar (kampanya yönetimi de dahil)
//   Staff    → görevli: gişede bilet/ürün satar, film/seans/salon yönetir
//   Customer → müşteri: kendisi kayıt olur, online bilet alır, biletlerini görür
// Rol adlarını tek bir yerde sabit olarak tutuyoruz ki "Admin" / "admin" gibi
// yazım farkları yüzünden yetki kontrolü bozulmasın.
public static class UserRoles
{
    public const string Admin = "Admin";
    public const string Staff = "Staff";
    public const string Customer = "Customer";
}
