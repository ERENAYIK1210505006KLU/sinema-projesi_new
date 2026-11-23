namespace Sinema.Api.Services;

// KOLTUK KURALLARI
//   1) VIP sıralar: her salonun EN ARKADAKİ 2 sırası VIP'tir. Koltuk haritamızda perde altta olduğu için
//      perdeye en uzak sıralar A ve B'dir. VIP koltuklar online satılmaz, sadece gişeden yüz yüze satılır.
//      (Salon çok küçükse, yani 3 sıra veya daha azsa VIP sıra yoktur.)
//   2) Yan yana koltuk: online alışverişte birden fazla koltuk alınıyorsa koltuklar AYNI sırada ve
//      YAN YANA olmalıdır (örn. C4-C5-C6). Biri başta biri ortada gibi dağınık seçime izin verilmez.
public static class SeatRules
{
    public const int VipRowCount = 2;

    // rowIndex: 0'dan başlayan sıra numarası (A = 0, B = 1 ...), rowCount: salondaki sıra sayısı
    public static bool IsVipRow(int rowIndex, int rowCount) =>
        rowCount > VipRowCount + 1 && rowIndex < VipRowCount;

    // Sıra harfiyle: "B" → 1. index
    public static bool IsVipRow(string rowLetter, int rowCount) =>
        IsVipRow(char.ToUpperInvariant(rowLetter[0]) - 'A', rowCount);

    // Koltuklar aynı sırada ve numaraları ardışık mı? (tek koltuk her zaman uygundur)
    public static bool AreAdjacent(IReadOnlyCollection<(string Row, int Number)> seats)
    {
        if (seats.Count <= 1)
        {
            return true;
        }

        if (seats.Select(seat => seat.Row).Distinct().Count() > 1)
        {
            return false;
        }

        var numbers = seats.Select(seat => seat.Number).OrderBy(number => number).ToList();

        // Ardışık mı? 4, 5, 6 → son - ilk = adet - 1
        return numbers[^1] - numbers[0] == numbers.Count - 1;
    }
}
