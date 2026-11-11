namespace Sinema.Api.Models;

// BİLETİN SATILDIĞI YER (SATIŞ KANALI)
//   BoxOffice → gişede görevli sattı (ticket.html)
//   Online    → müşteri internetten kendisi aldı (shop.html), hesapla ya da misafir olarak
public static class TicketChannels
{
    public const string BoxOffice = "BoxOffice";
    public const string Online = "Online";
}
