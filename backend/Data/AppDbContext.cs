using Microsoft.EntityFrameworkCore;
using Sinema.Api.Models;

namespace Sinema.Api.Data;


    
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }
        //* bizim veri tabanı kısmımız burası ney nerede tutulacak buradan belirliyoruz.
    public DbSet<Movie> Movies => Set<Movie>();

    public DbSet<Genre> Genres => Set<Genre>();

    public DbSet<Hall> Halls => Set<Hall>();

    public DbSet<Session> Sessions => Set<Session>();

    public DbSet<Ticket> Tickets => Set<Ticket>();

    public DbSet<User> Users => Set<User>();

    public DbSet<Product> Products => Set<Product>();

    public DbSet<ProductSale> ProductSales => Set<ProductSale>();

    // Giderler (muhasebe modülü)
    public DbSet<Expense> Expenses => Set<Expense>();

    // Kampanyalar (indirimli bilet / hediye bilet)
    public DbSet<Campaign> Campaigns => Set<Campaign>();

    // İadeler (iptal edilen online biletlerin geri ödemeleri)
    public DbSet<Refund> Refunds => Set<Refund>();

    // Personel işlem kayıtları (Süper Admin'in personel denetim ekranı için)
    public DbSet<StaffActivity> StaffActivities => Set<StaffActivity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
{
    base.OnModelCreating(modelBuilder);

    // buradaki HasIndex ve IsUnique aynı değerlerin tekrar kaydedilmesini engeller.
    // Örnek olarak: H6 koltuğuna aynı seansta ikinci bilet oluşamaz.

    // Kullanıcı adı benzersiz olmalı.
    modelBuilder.Entity<User>()
        .HasIndex(user => user.Username)
        .IsUnique();

    // Aynı salonda aynı saatte iki seans olamaz.
    modelBuilder.Entity<Session>()
        .HasIndex(session => new
        {
            session.HallId,
            session.StartTime
        })
        .IsUnique();

    // Aynı seansta aynı koltuk iki kez satılamaz.
    modelBuilder.Entity<Ticket>()
        .HasIndex(ticket => new
        {
            ticket.SessionId,
            ticket.SeatRow,
            ticket.SeatNumber
        })
        .IsUnique();

    // Seansı olan film silinemez.
    modelBuilder.Entity<Session>()
        .HasOne<Movie>()
        .WithMany()
        .HasForeignKey(session => session.MovieId)
        .OnDelete(DeleteBehavior.Restrict);

    // Seansı olan salon silinemez.
    modelBuilder.Entity<Session>()
        .HasOne<Hall>()
        .WithMany()
        .HasForeignKey(session => session.HallId)
        .OnDelete(DeleteBehavior.Restrict);

    // Bileti olan seans silinemez.
    modelBuilder.Entity<Ticket>()
        .HasOne<Session>()
        .WithMany()
        .HasForeignKey(ticket => ticket.SessionId)
        .OnDelete(DeleteBehavior.Restrict);

    // Gişede satışı yapan görevli ile bileti ilişkilendir (online satışta boş olabilir).
    modelBuilder.Entity<Ticket>()
        .HasOne<User>()
        .WithMany()
        .HasForeignKey(ticket => ticket.UserId)
        .OnDelete(DeleteBehavior.Restrict);

    // Bileti online alan müşteri hesabı ile bileti ilişkilendir (misafirde boş).
    modelBuilder.Entity<Ticket>()
        .HasOne<User>()
        .WithMany()
        .HasForeignKey(ticket => ticket.CustomerUserId)
        .OnDelete(DeleteBehavior.Restrict);

    // Satış kanalı sütununa veritabanı varsayılanı: bu özellikten ÖNCE satılmış
    // eski biletler migration sırasında "BoxOffice" (gişe) olarak işaretlenir.
    modelBuilder.Entity<Ticket>()
        .Property(ticket => ticket.SalesChannel)
        .HasDefaultValue(TicketChannels.BoxOffice);

    // Online bilet kodu benzersiz olmalı (gişe biletlerinde boş; boş değerler birbirini engellemez).
    modelBuilder.Entity<Ticket>()
        .HasIndex(ticket => ticket.Code)
        .IsUnique();

        modelBuilder.Entity<Movie>()
    .HasOne<Genre>()
    .WithMany()
    .HasForeignKey(movie => movie.GenreId)
    .OnDelete(DeleteBehavior.Restrict);

    // Satışı yapılmış ürün silinemez (geçmiş satış kayıtları bozulmasın diye).
    modelBuilder.Entity<ProductSale>()
        .HasOne<Product>()
        .WithMany()
        .HasForeignKey(sale => sale.ProductId)
        .OnDelete(DeleteBehavior.Restrict);

    // Ürün satışını yapan görevli ile satışı ilişkilendir.
    modelBuilder.Entity<ProductSale>()
        .HasOne<User>()
        .WithMany()
        .HasForeignKey(sale => sale.UserId)
        .OnDelete(DeleteBehavior.Restrict);

    // Gideri kaydeden görevli ile gideri ilişkilendir.
    modelBuilder.Entity<Expense>()
        .HasOne<User>()
        .WithMany()
        .HasForeignKey(expense => expense.UserId)
        .OnDelete(DeleteBehavior.Restrict);

    // Tarih aralığıyla sık arama yapacağımız için ExpenseDate'e indeks ekliyoruz.
    modelBuilder.Entity<Expense>()
        .HasIndex(expense => expense.ExpenseDate);

    // Biletlerde kullanılmış kampanya silinemez (geçmiş biletlerin indirim bilgisi kaybolmasın diye).
    modelBuilder.Entity<Ticket>()
        .HasOne<Campaign>()
        .WithMany()
        .HasForeignKey(ticket => ticket.CampaignId)
        .OnDelete(DeleteBehavior.Restrict);

    // Kampanya kodu benzersiz olmalı (aynı kodla iki kampanya olamaz).
    modelBuilder.Entity<Campaign>()
        .HasIndex(campaign => campaign.Code)
        .IsUnique();

    // İadeler ekranı "Bekliyor" olanları sık listeleyeceği için duruma indeks.
    modelBuilder.Entity<Refund>()
        .HasIndex(refund => refund.Status);
}

}