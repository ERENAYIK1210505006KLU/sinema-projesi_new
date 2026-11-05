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

    // Satışı yapan kullanıcı ile bileti ilişkilendir.
    modelBuilder.Entity<Ticket>()
        .HasOne<User>()
        .WithMany()
        .HasForeignKey(ticket => ticket.UserId)
        .OnDelete(DeleteBehavior.Restrict);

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
}

}