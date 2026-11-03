namespace Sinema.Api.DTOs;

// ZİYARETÇİ EKRANINA GİDEN CEVAP
// Lobideki ekranda görünecek bilgiler: hangi film, hangi saatte, hangi salonda,
// kaç liraya ve kaç boş koltuk kaldı.
// Müşteri adı, satan görevli, ciro gibi iç bilgiler BİLEREK bu cevapta yok;
// çünkü bu adres giriş yapmadan herkese açık.
public class VisitorProgramResponse
{
    // Programın ait olduğu gün
    public DateTime Date { get; set; }

    // O gün seansı olan filmler (ilk seansı en erken olan film en üstte)
    public List<VisitorMovieItem> Movies { get; set; } = new();
}

public class VisitorMovieItem
{
    public int MovieId { get; set; }

    public string Title { get; set; } = string.Empty;

    public string Genre { get; set; } = string.Empty;

    public int DurationMinutes { get; set; }

    public string? PosterUrl { get; set; }

    // Filmin o günkü seansları (saate göre sıralı)
    public List<VisitorSessionItem> Sessions { get; set; } = new();
}

public class VisitorSessionItem
{
    public int SessionId { get; set; }

    public DateTime StartTime { get; set; }

    // Bitiş = başlangıç + film süresi (ekranda "20:00–22:15" yazmak için)
    public DateTime EndTime { get; set; }

    public string HallName { get; set; } = string.Empty;

    public decimal Price { get; set; }

    // Salonun toplam koltuk sayısı (sıra sayısı × sıradaki koltuk)
    public int Capacity { get; set; }

    // Boş koltuk = kapasite − satılan bilet sayısı
    public int AvailableSeats { get; set; }
}
