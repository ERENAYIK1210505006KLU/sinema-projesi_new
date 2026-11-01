using Microsoft.EntityFrameworkCore;
using Sinema.Api.Models;

namespace Sinema.Api.Data;

// Uygulamanın başlangıç verilerini hazırlayan sınıf
// "gorevli" kullanıcısı veritabanında yoksa oluşturuyoruz
// Şifreyi BCrypt ile hashleyerek kaydeder.
// Kullanıcı zaten varsa tekrar eklemez.
public static class DbInitializer
{
    public static async Task SeedAsync(AppDbContext context)
    {
        var userExists = await context.Users
            .AnyAsync(user => user.Username == "gorevli");

        if (userExists)
        {
            return;
        }

        var user = new User
        {
            Username = "gorevli",
            FullName = "Sinema Görevlisi",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Sinema123!")
        };

        context.Users.Add(user);
        await context.SaveChangesAsync();
    }
}