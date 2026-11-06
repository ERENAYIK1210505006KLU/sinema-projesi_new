using Microsoft.EntityFrameworkCore;
using Sinema.Api.Models;

namespace Sinema.Api.Data;

//* Uygulamanın başlangıç verilerini (seed data) hazırlayan sınıf.
//* Uygulama her açıldığında çalışır ama her veriyi yalnızca bir kez ekler:
//*   1) "gorevli" kullanıcısı yoksa ekler (şifre BCrypt ile hashlenir).
//*   2) Film türü hiç yoksa varsayılan türleri ekler.
//*   3) Hiç film ve salon yoksa örnek film, salon ve seansları ekler
//*     (dokümandaki "en az 3 film, 2 salon, 5 seans" şartı için).
public static class DbInitializer
{
    public static async Task SeedAsync(AppDbContext context)
    {
        await SeedUserAsync(context);
        await SeedGenresAsync(context);
        await SeedSampleDataAsync(context);
    }

       //* GİRİŞ BİLGİLERİ
    //* Değiştirmek için sadece bu üç satırı düzenle ve uygulamayı yeniden başlat (Ctrl+C, dotnet run).
    private const string SeedUsername = "eren";
    private const string SeedPassword = "eren123!";
    private const string SeedFullName = "Eren AYIK";

    //* Görevli hesabını yukarıdaki bilgilerle eşitler:
    //*   - Hiç kullanıcı yoksa yeni hesap oluşturur.
    //*   - Varsa (eski adıyla bile olsa) adını, ad soyadını ve şifresini günceller.
    //* Hesabın Id'si değişmediği için daha önce sattığı biletler ona bağlı kalır.
    private static async Task SeedUserAsync(AppDbContext context)
    {
        // Önce yeni kullanıcı adıyla arar; bulamazsa ilk kayıtlı kullanıcıyı (eski hesap) alır.
        var user = await context.Users
                       .FirstOrDefaultAsync(u => u.Username == SeedUsername)
                   ?? await context.Users
                       .OrderBy(u => u.Id)
                       .FirstOrDefaultAsync();

        if (user is null)
        {
            context.Users.Add(new User
            {
                Username = SeedUsername,
                FullName = SeedFullName,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(SeedPassword)
            });

            await context.SaveChangesAsync();
            return;
        }

        user.Username = SeedUsername;
        user.FullName = SeedFullName;

        // Verify, yazdığımız şifre ile kayıtlı hash'in eşleşip eşleşmediğine bakar.
        // Eşleşmiyorsa şifre değişmiş demektir; yeni hash'i kaydederiz.
        if (!BCrypt.Net.BCrypt.Verify(SeedPassword, user.PasswordHash))
        {
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(SeedPassword);
        }

        await context.SaveChangesAsync();
    }

    //* Film ekleme formundaki tür listesi boş kalmasın diye
    //* veritabanında hiç tür yoksa varsayılan türleri ekliyoruz.
    private static async Task SeedGenresAsync(AppDbContext context)
    {
        if (await context.Genres.AnyAsync())
        {
            return;
        }

        var genreNames = new[]
        {
            "Aksiyon", "Animasyon", "Bilim Kurgu",
            "Dram", "Komedi", "Korku"
        };

        foreach (var name in genreNames)
        {
            context.Genres.Add(new Genre { Name = name });
        }

        await context.SaveChangesAsync();
    }

    //* Veritabanı tamamen boşsa (yeni kurulum) örnek veri ekler.
    // Mevcut verisi olan bir veritabanına dokunmaz.
    private static async Task SeedSampleDataAsync(AppDbContext context)
    {
        if (await context.Movies.AnyAsync() || await context.Halls.AnyAsync())
        {
            return;
        }

        var genres = await context.Genres.ToListAsync();

        // Tür adına göre Id bulur; bulamazsa ilk türü kullanır.
        int GenreId(string name) =>
            (genres.FirstOrDefault(genre => genre.Name == name) ?? genres[0]).Id;

        var movies = new List<Movie>
        {
            new() { Title = "Yıldızlararası Yolculuk", GenreId = GenreId("Bilim Kurgu"),
                    DurationMinutes = 150, Description = "Uzayın derinliklerinde geçen bir macera." },
            new() { Title = "Mahalle Kahvesi", GenreId = GenreId("Komedi"),
                    DurationMinutes = 95, Description = "Bir mahallenin komik bir günü." },
            new() { Title = "Son Kale", GenreId = GenreId("Aksiyon"),
                    DurationMinutes = 120, Description = "Şehri korumaya çalışan bir ekip." }
        };

        var halls = new List<Hall>
        {
            new() { Name = "Salon 1", RowCount = 5, SeatsPerRow = 8 },
            new() { Name = "Salon 2", RowCount = 6, SeatsPerRow = 10 }
        };

        context.Movies.AddRange(movies);
        context.Halls.AddRange(halls);

        // Id'lerin oluşması için önce film ve salonları kaydediyoruz.
        await context.SaveChangesAsync();

        // Seansları yarından itibaren oluşturuyoruz ki
        // "geçmiş seansa bilet satılamaz" kuralına takılmasın.
        var tomorrow = DateTime.Today.AddDays(1);

        context.Sessions.AddRange(
            new Session { MovieId = movies[0].Id, HallId = halls[0].Id, StartTime = tomorrow.AddHours(13), Price = 180 },
            new Session { MovieId = movies[1].Id, HallId = halls[0].Id, StartTime = tomorrow.AddHours(17), Price = 150 },
            new Session { MovieId = movies[2].Id, HallId = halls[0].Id, StartTime = tomorrow.AddHours(20), Price = 200 },
            new Session { MovieId = movies[1].Id, HallId = halls[1].Id, StartTime = tomorrow.AddHours(14), Price = 150 },
            new Session { MovieId = movies[2].Id, HallId = halls[1].Id, StartTime = tomorrow.AddDays(1).AddHours(19), Price = 200 }
        );

        await context.SaveChangesAsync();
    }
}
