namespace Sinema.Api.Models;

public class User
{
    public int Id { get; set; }

    //Girişte Kullanılacak kullanıcı adı örn: erenayiks
    public string Username { get; set; } = string.Empty;

    //şifrenin hashlenmiş hali 
    public string PasswordHash { get; set; } = string.Empty;

    // menüde gösterilecek ad soyad örn : Eren Ayık
    public string FullName { get; set; } = string.Empty;

    // kullanıcının rolü: Admin, Staff veya Customer (bkz. UserRoles)
    // Yeni kayıt olan müşteriler Customer, gişe görevlileri Staff olur.
    public string Role { get; set; } = UserRoles.Staff;

    // SİNEMA BAKİYESİ (cüzdan): sadece müşteri hesaplarında kullanılır.
    // İptal edilen biletin parası müşteri isterse karta değil buraya iade edilir;
    // müşteri bu bakiyeyle bilet alırken her alışverişte 100 TL indirim kazanır.
    public decimal WalletBalance { get; set; }

    // ÖĞRENCİ BİLGİSİ (sadece müşteri hesaplarında)
    // Müşteri bir kez okul adı ve okul numarasını girince IsStudent true olur ve
    // online aldığı bütün biletler %15 indirimli öğrenci fiyatından hesaplanır (bkz. StudentPricing).
    // Kontrol formalite usulüdür: okul adı dolu, okul numarası 10 karakter olmalı.
    public bool IsStudent { get; set; }

    // örn: "Kırklareli Üniversitesi"
    public string? SchoolName { get; set; }

    // örn: "2021123456" (10 karakter)
    public string? StudentNumber { get; set; }

    // öğrenci olarak tanımlandığı an
    public DateTime? StudentRegisteredAt { get; set; }
}
