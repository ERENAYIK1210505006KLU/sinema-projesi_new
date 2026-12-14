using System.Security.Claims; // doğrulanmış oturumdaki kullanıcı bilgilerini okumamızı sağlar
using Microsoft.AspNetCore.Authorization;
using Microsoft.Data.Sqlite;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

// Bilet işlemlerine gelen API isteklerini karşılar.


//* Etiket yok → Program.cs'teki varsayılan kural geçerli: sadece yönetici ve görevli.
[ApiController]
[Route("api/tickets")]
[Produces("application/json")]
public class TicketsController : ControllerBase
{
    private readonly AppDbContext _context;

    public TicketsController(AppDbContext context)
    {
        _context = context;
    }

// Seansın varlığını ve henüz başlamadığını kontrol ediyoruz
// Satışı yapan kullanıcıyı ve koltuğun salon sınırlarını doğruluyoruz
// Küçük sıra harflerini büyük harfe dönüştürür.
// Dolu koltuğa ikinci bilet satılmasını engeller.
// Eş zamanlı satışlarda veritabanının benzersizlik hatasını yakalar.

[HttpPost]
[ProducesResponseType(typeof(Ticket), StatusCodes.Status201Created)]
[ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status400BadRequest)]public async Task<IActionResult> CreateTicket(
    [FromBody] CreateTicketRequest request)
{

    // Giriş sırasında oturuma eklediğimiz kullanıcı numarasını okur.
    // Kullanıcı numarası oturumda metin olarak tutulur.
    // TryParse, bu metni tam sayıya dönüştürmeyi dener.
    // Dönüştürülemiyorsa 401 döndürüp işlemi bitirir.
    // Başarılıysa kullanıcı numarası userId değişkeninde tutulur.
    var userIdText =User.FindFirstValue(
        ClaimTypes.NameIdentifier);
    if(!int.TryParse(userIdText, out var userId))
        {
            return Unauthorized();
        }
    
    var session = await _context.Sessions
        .AsNoTracking()
        .FirstOrDefaultAsync(session =>
            session.Id == request.SessionId);

    if (session is null)
    {
        return BadRequest(new
        {
            message = "Seçilen seans bulunamadı."
        });
    }

    // İş kuralı 3: geçmiş (veya başlamış) seansa bilet satılamaz.
    if (session.StartTime <= DateTime.Now)
    {
        return BadRequest(new ErrorResponse
        {
            Message = "Bu seans başlamış veya geçmiş. Geçmiş seansa bilet satılamaz."
        });
    }

var userExists = await _context.Users
    .AnyAsync(user => user.Id == userId);

    if (!userExists)
    {
        return BadRequest(new
        {
            message = "Satışı yapan kullanıcı bulunamadı."
        });
    }

    var hall = await _context.Halls
        .AsNoTracking()
        .FirstOrDefaultAsync(hall =>
            hall.Id == session.HallId);

    if (hall is null)
    {
        return BadRequest(new
        {
            message = "Seansın salonu bulunamadı."
        });
    }

    var seatRow = request.SeatRow.ToUpperInvariant();
    var rowIndex = seatRow[0] - 'A';

    if (rowIndex >= hall.RowCount ||
        request.SeatNumber > hall.SeatsPerRow)
    {
        return BadRequest(new
        {
            message = "Seçilen koltuk bu salonda bulunmuyor."
        });
    }

    var isSold = await _context.Tickets
        .AnyAsync(ticket =>
            ticket.SessionId == request.SessionId &&
            ticket.SeatRow == seatRow &&
            ticket.SeatNumber == request.SeatNumber);

    if (isSold)
    {
        return BadRequest(new
        {
            message = "Bu koltuk dolu."
        });
    }
    // biletteki bilgiler 
    var ticket = new Ticket
    {
        SessionId = request.SessionId,
        SeatRow = seatRow,
        SeatNumber = request.SeatNumber,
        CustomerName = request.CustomerName.Trim(),
        UserId = userId,
        SalesChannel = TicketChannels.BoxOffice,
        SoldAt = DateTime.Now,
        //* Öğrenci kartı gösterildiyse %15 indirimli öğrenci fiyatı, değilse tam (yetişkin) fiyat
        SalePrice = request.IsStudent ? StudentPricing.Apply(session.Price) : session.Price,
        IsStudent = request.IsStudent
    };

    _context.Tickets.Add(ticket);

    //* Personel denetimi için işlem kaydı (bilet ile aynı SaveChangesAsync'te yazılır).
    var movieTitle = await _context.Movies
        .Where(movie => movie.Id == session.MovieId)
        .Select(movie => movie.Title)
        .FirstOrDefaultAsync() ?? "Film";

    ActivityLog.Add(_context, userId, StaffActions.TicketSale,
        $"{movieTitle} · {hall.Name} · {seatRow}{request.SeatNumber} koltuğu · {ticket.CustomerName}" +
            (ticket.IsStudent ? " · öğrenci" : ""),
        ticket.SalePrice);

    try
    {
        await _context.SaveChangesAsync();
    }
    catch (DbUpdateException exception)
        when (exception.InnerException is SqliteException sqlite &&
              sqlite.SqliteExtendedErrorCode == 2067)
    {
        return BadRequest(new
        {
            message = "Bu koltuk dolu."
        });
    }

return CreatedAtAction(
    nameof(GetTicketById),
    new { id = ticket.Id },
    ticket);}

// Biletleri isteğe bağlı seans numarasıyla filtreler.
// Seans numarası gönderilmişse yalnızca o seansın biletlerini seçer.
// Gönderilmemişse tüm biletleri listeler.

// Biletleri seans, film ve salon tablolarıyla birleştirir.
// Her bilete film adını, salon adını ve seans saatini ekler.
// Seans numarası gönderilirse yalnızca o seansın biletlerini seçer.
// Seans numarası boş bırakılırsa tüm biletleri listeler.

[HttpGet]
[ProducesResponseType(typeof(List<TicketResponse>), StatusCodes.Status200OK)]
public async Task<IActionResult> GetTickets(
    [FromQuery] int? sessionId)
{
    var query =
        from t in _context.Tickets.AsNoTracking()
        join s in _context.Sessions
            on t.SessionId equals s.Id
        join m in _context.Movies
            on s.MovieId equals m.Id
        join h in _context.Halls
            on s.HallId equals h.Id
        // Kampanyasız biletler de listelensin diye "left join": kampanya yoksa c boş (null) olur.
        join campaign in _context.Campaigns
            on t.CampaignId equals (int?)campaign.Id into ticketCampaigns
        from c in ticketCampaigns.DefaultIfEmpty()
        select new TicketResponse
{
    Id = t.Id,
    SessionId = t.SessionId,
    MovieTitle = m.Title,
    HallName = h.Name,
    StartTime = s.StartTime,
    SeatRow = t.SeatRow,
    SeatNumber = t.SeatNumber,
    CustomerName = t.CustomerName,
    UserId = t.UserId,
    SalesChannel = t.SalesChannel,
    IsStudent = t.IsStudent,
    Code = t.Code,
    CustomerEmail = t.CustomerEmail,
    SoldAt = t.SoldAt,
    SalePrice = t.SalePrice,
    CampaignName = c != null ? c.Name : null,
    CampaignType = c != null ? c.Type : null
};

    if (sessionId.HasValue)
    {
        query = query.Where(ticket =>
            ticket.SessionId == sessionId.Value);
    }

    var tickets = await query
        .OrderByDescending(ticket => ticket.Id)
        .ToListAsync();

    return Ok(tickets);
}
    // bilet numarasıyla tek bir bileti sorgulşama isteği
    // Bilet kaydını seans, film ve salon tablolarıyla birleştirir.
    // join işlemleri, tabloları ilişkili numaraları üzerinden eşleştirir.
    // Bilet bilgilerine film adını, salon adını ve seans saatini ekler.
    

[HttpGet("{id:int}")]
[ProducesResponseType(typeof(TicketResponse), StatusCodes.Status200OK)]
[ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status404NotFound)]public async Task<IActionResult> GetTicketById(int id)
{
    var ticket = await (
        from t in _context.Tickets.AsNoTracking()
        join s in _context.Sessions
            on t.SessionId equals s.Id
        join m in _context.Movies
            on s.MovieId equals m.Id
        join h in _context.Halls
            on s.HallId equals h.Id
        // Kampanyasız biletler de listelensin diye "left join": kampanya yoksa c boş (null) olur.
        join campaign in _context.Campaigns
            on t.CampaignId equals (int?)campaign.Id into ticketCampaigns
        from c in ticketCampaigns.DefaultIfEmpty()
        where t.Id == id
       select new TicketResponse
{
    Id = t.Id,
    SessionId = t.SessionId,
    MovieTitle = m.Title,
    HallName = h.Name,
    StartTime = s.StartTime,
    SeatRow = t.SeatRow,
    SeatNumber = t.SeatNumber,
    CustomerName = t.CustomerName,
    UserId = t.UserId,
    SalesChannel = t.SalesChannel,
    IsStudent = t.IsStudent,
    Code = t.Code,
    CustomerEmail = t.CustomerEmail,
    SoldAt = t.SoldAt,
    SalePrice = t.SalePrice,
    CampaignName = c != null ? c.Name : null,
    CampaignType = c != null ? c.Type : null
})
        .FirstOrDefaultAsync();

    if (ticket is null)
    {
       return NotFound(new ErrorResponse
{
    Message = "Bilet bulunamadı."
});
    }

    return Ok(ticket);
}


    // Belirtilen bileti iptal etme isteği
[HttpDelete("{id:int}")]
[ProducesResponseType(StatusCodes.Status204NoContent)]
[ProducesResponseType(typeof(ErrorResponse), StatusCodes.Status404NotFound)]public async Task<IActionResult> DeleteTicket(int id)
{
    var ticket = await _context.Tickets
        .FirstOrDefaultAsync(ticket => ticket.Id == id);

    if (ticket is null)
    {
        return NotFound(new ErrorResponse
{
    Message = "Bilet bulunamadı."
});
    }

    //* İptali yapan personel: işlem kaydına yazmak için oturumdan alıyoruz.
    var userIdText = User.FindFirstValue(ClaimTypes.NameIdentifier);

    if (!int.TryParse(userIdText, out var userId))
    {
        return Unauthorized();
    }

    var ticketInfo = await (
        from session in _context.Sessions
        join movie in _context.Movies on session.MovieId equals movie.Id
        where session.Id == ticket.SessionId
        select movie.Title)
        .FirstOrDefaultAsync() ?? "Film";

    var channelText = ticket.SalesChannel == TicketChannels.Online ? "online bilet" : "gişe bileti";

    ActivityLog.Add(_context, userId, StaffActions.TicketCancel,
        $"{ticketInfo} · {ticket.SeatRow}{ticket.SeatNumber} koltuğu · {channelText}",
        ticket.SalePrice);

    // Online alınmış ücretli bir bileti görevli iptal ederse müşterinin parası geri ödenmeli:
    // bu durumda da iade kaydı açılır. (Gişe biletinin parası kasadan elden iade edilir, kayıt açılmaz.)
    // Görevli iptalinde 2 saat kuralı yoktur ve sadece seçilen bilet iptal edilir.
    if (ticket.SalesChannel == TicketChannels.Online)
    {
        var info = await (
            from session in _context.Sessions
            join movie in _context.Movies on session.MovieId equals movie.Id
            where session.Id == ticket.SessionId
            select new { movie.Title, session.StartTime })
            .FirstAsync();

        var refund = TicketCancellation.CreateRefund(
            new List<Ticket> { ticket }, info.Title, info.StartTime, "Görevli");

        // Bakiyeyle alınmış biletin parası müşterinin bakiyesine hemen geri eklenir
        await TicketCancellation.ApplyWalletRefundAsync(_context, refund);

        if (refund is not null)
        {
            _context.Refunds.Add(refund);
        }
    }

    _context.Tickets.Remove(ticket);
    await _context.SaveChangesAsync();

    return NoContent();
}


}