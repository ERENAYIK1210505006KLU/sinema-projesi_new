using Microsoft.EntityFrameworkCore;
using Sinema.Api.Models;

namespace Sinema.Api.Data;

//* Uygulamanın başlangıç verilerini (seed data) hazırlayan sınıf.
//* Uygulama her açıldığında çalışır ama her veriyi yalnızca bir kez ekler:
//*   1) Görevli hesabını ayarlardaki bilgilerle ekler/günceller (şifre BCrypt ile hashlenir).
//*   2) Film türü hiç yoksa varsayılan türleri ekler.
//*   3) Hiç film ve salon yoksa örnek film, salon ve seansları ekler
//*     (dokümandaki "en az 3 film, 2 salon, 5 seans" şartı için).
public static class DbInitializer
{
    //* configuration: appsettings.json + User Secrets birleşimi (Program.cs'ten gelir).
    public static async Task SeedAsync(AppDbContext context, IConfiguration configuration)
    {
        await SeedUserAsync(context, configuration);
        await SeedGenresAsync(context);
        await SeedSampleDataAsync(context);
    }

    //* GİRİŞ BİLGİLERİ ARTIK KODDA DEĞİL, AYARLARDA:
    //*   SeedUser:Username ve SeedUser:FullName → appsettings.json (gizli değil, depoya girer)
    //*   SeedUser:Password                     → User Secrets (gizli, depoya ASLA girmez)
    //* Şifreyi ayarlamak/değiştirmek için backend klasöründe:
    //*   dotnet user-secrets set "SeedUser:Password" "yeni-şifre"
    //* sonra uygulamayı yeniden başlat (Ctrl+C, dotnet run).
    //*
    //* Görevli hesabını bu bilgilerle eşitler:
    //*   - Hiç kullanıcı yoksa yeni hesap oluşturur.
    //*   - Varsa (eski adıyla bile olsa) adını, ad soyadını ve şifresini günceller.
    //* Hesabın Id'si değişmediği için daha önce sattığı biletler ona bağlı kalır.
    private static async Task SeedUserAsync(AppDbContext context, IConfiguration configuration)
    {
        // configuration["Bölüm:Anahtar"] → ayar dosyalarındaki { "Bölüm": { "Anahtar": ... } } değerini okur.
        var username = configuration["SeedUser:Username"];
        var fullName = configuration["SeedUser:FullName"];
        var password = configuration["SeedUser:Password"];

        // Ayar eksikse uygulamayı açmıyoruz; şifresiz bir hesap oluşmasın.
        // Hata mesajı, eksik olanı nasıl tamamlayacağını da söyler.
        if (string.IsNullOrWhiteSpace(username) ||
            string.IsNullOrWhiteSpace(fullName) ||
            string.IsNullOrWhiteSpace(password))
        {
            throw new InvalidOperationException(
                "Görevli hesabı ayarları eksik. Username ve FullName appsettings.json içinde, " +
                "şifre ise User Secrets içinde olmalı. backend klasöründe şunu çalıştırın: " +
                "dotnet user-secrets set \"SeedUser:Password\" \"şifreniz\"");
        }

        // Önce bu kullanıcı adıyla arar; bulamazsa ilk kayıtlı personel hesabını (eski hesap) alır.
        // Müşteri hesapları burada hiçbir zaman yöneticiye dönüştürülmez.
        var user = await context.Users
                       .FirstOrDefaultAsync(u => u.Username == username)
                   ?? await context.Users
                       .Where(u => u.Role != UserRoles.Customer)
                       .OrderBy(u => u.Id)
                       .FirstOrDefaultAsync();

        if (user is null)
        {
            context.Users.Add(new User
            {
                Username = username,
                FullName = fullName,
                Role = UserRoles.Admin,
                PasswordHash = BCrypt.Net.BCrypt.HashPassword(password)
            });

            await context.SaveChangesAsync();
            return;
        }

        user.Username = username;
        user.FullName = fullName;

        // Ayarlardaki hesap sistemin yöneticisidir.
        user.Role = UserRoles.Admin;

        // Verify, ayardaki şifre ile kayıtlı hash'in eşleşip eşleşmediğine bakar.
        // Eşleşmiyorsa şifre değişmiş demektir; yeni hash'i kaydederiz.
        if (!BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
        {
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(password);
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
