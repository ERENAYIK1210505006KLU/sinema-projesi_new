namespace Sinema.Api.Services;

// ÖĞRENCİ TARİFESİ
//* Sinemada iki tarife var: Yetişkin (tam fiyat) ve Öğrenci (%15 indirimli).
//* Online: müşteri Hesabım sayfasında okul adı ve okul numarasıyla BİR KEZ öğrenci olarak
//*         tanımlanır; ondan sonra aldığı bütün biletler otomatik öğrenci fiyatından hesaplanır.
//* Gişe:   görevli öğrenci kartına bakar ve satışta "Öğrenci" kutusunu işaretler.
//* Kampanya indirimi öğrenci fiyatının ÜSTÜNE uygulanır (üst üste):
//*   seans fiyatı → %15 öğrenci indirimi → kampanya indirimi → (bakiyeyle ödemede) 100 TL
public static class StudentPricing
{
    public const decimal DiscountPercent = 15m;

    // Okul numarası tam olarak bu kadar karakter olmalı (formalite kontrolü)
    public const int StudentNumberLength = 10;

    // 400 TL → 340 TL (kuruşa yuvarlanır)
    public static decimal Apply(decimal price) =>
        Math.Round(price * (100 - DiscountPercent) / 100, 2);
}
