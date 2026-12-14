using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Sinema.Api.Models;

//* Frontend klasöründeki dosyaları tarayıcıya sunmak için kullanılır.
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

//* veritabanına SQLite ile bağlanma
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseSqlite(
        builder.Configuration.GetConnectionString("DefaultConnection")
    ));

builder.Services.AddControllers();

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

//* Kullanıcı oturumunu şifrelenmiş ve imzalanmış çerezle doğrular. 
builder.Services
    .AddAuthentication(
        CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "Sinema.Oturum";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;

        options.ExpireTimeSpan = TimeSpan.FromHours(2);
        options.SlidingExpiration = true;

        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode =
                StatusCodes.Status401Unauthorized;

            return Task.CompletedTask;
        };

        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode =
                StatusCodes.Status403Forbidden;

            return Task.CompletedTask;
        };
    });

//* YETKİ KURALI (FallbackPolicy = "varsayılan kural"):2
//* Üstünde hiçbir yetki etiketi olmayan her API adresi SADECE yönetici (Admin) ve
//* görevli (Staff) rolüne açıktır. Yani film, seans, satış, rapor, muhasebe gibi
//* bütün yönetim adresleri müşteriye kapalıdır; müşteri girerse 403 alır.
//* Etiketi olan adresler kendi kuralını kullanır:
//*   [AllowAnonymous]  → herkese açık (giriş, kayıt, ziyaretçi programı)
//*   [Authorize]       → giriş yapmış herkes (müşteri de)
//* Yeni bir yönetim adresi eklendiğinde etiket yazmayı unutsak bile güvenli tarafta kalırız.
builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireRole(UserRoles.Admin, UserRoles.Staff)
        .Build();
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var context = scope.ServiceProvider
        .GetRequiredService<AppDbContext>();

    //* Bekleyen migration'ları uygular. Veritabanı dosyası yoksa sıfırdan oluşturur.
    //* Böylece projeyi yeni indiren biri "dotnet ef database update" çalıştırmak zorunda kalmaz.
    await context.Database.MigrateAsync();

    //* app.Configuration: appsettings.json + appsettings.Development.json + User Secrets
    //* (User Secrets sadece Development ortamında, yani kendi bilgisayarımızda okunur).
    await DbInitializer.SeedAsync(context, app.Configuration);
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

// ContentRootPath, backend klasörünün yolunu verir.
var frontendPath = Path.GetFullPath(
    Path.Combine(app.Environment.ContentRootPath, "..", "frontend"));

// PhysicalFileProvider, bu klasördeki dosyalara erişir.
var frontendFiles = new PhysicalFileProvider(frontendPath);

// UseDefaultFiles, ana adrese gelindiğinde index.html dosyasını seçer.
app.UseDefaultFiles(new DefaultFilesOptions
{
    FileProvider = frontendFiles
});

// UseStaticFiles, HTML, CSS ve JavaScript dosyalarını tarayıcıya gönderir.
app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = frontendFiles
});

// Yüklenen afiş dosyaları backend/uploads klasöründe durur ve
// tarayıcıya /uploads/... adresiyle sunulur (ör. /uploads/posters/abc.jpg).
var uploadsPath = Path.Combine(app.Environment.ContentRootPath, "uploads");
Directory.CreateDirectory(uploadsPath);

app.UseStaticFiles(new StaticFileOptions
{
    FileProvider = new PhysicalFileProvider(uploadsPath),
    RequestPath = "/uploads"
});


app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

app.Run();
