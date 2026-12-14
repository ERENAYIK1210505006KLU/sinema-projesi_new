using System.Security.Claims;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Sinema.Api.Data;
using Sinema.Api.DTOs;
using Sinema.Api.Models;
using Sinema.Api.Services;

namespace Sinema.Api.Controllers;

//* ONLINE BİLET SATIŞI (müşteri tarafı)
//* GET  /api/shop/sessions/5  → seansın bilgisi ve koltuk haritası (dolu/boş)
//* POST /api/shop/tickets     → bilet satın alma (hesapla veya misafir olarak, isteğe bağlı kampanya koduyla)
//* GET  /api/shop/banks       → ödeme ekranındaki banka listesi
//* POST /api/shop/tickets/lookup → bilet numarası + e-posta ile bileti bulur (iptal ekranı)
//* POST /api/shop/tickets/cancel → bilet numarası + e-posta ile bileti iptal eder (seansa 2 saatten fazla varsa)
//* Müşteri kampanyaları (liste ve kod kontrolü) CustomerCampaignsController'dadır.
//*
//* Seans listesi için ziyaretçi ekranının adresi (/api/visitor/program) kullanılıyor.
//* [AllowAnonymous]: misafir de bilet alabilmeli. Giriş yapılmışsa çerez yine okunur,
//* böylece müşteri hesabıyla alınan biletler hesaba bağlanır.
//* Bu adresler müşteri adı, satan görevli gibi iç bilgileri GÖNDERMEZ.
[ApiController]
[Route("api/shop")]
[AllowAnonymous]
public class ShopController : ControllerBase
{
    private readonly AppDbContext _context;

    public ShopController(AppDbContext context)
    {
        _context = context;
    }

    // Seansın film/salon/saat/fiyat bilgisi ve koltuklarının dolu/boş durumu.
    [HttpGet("sessions/{id:int}")]
    public async Task<IActionResult> GetSession(int id)
    {
        var session = await (
            from s in _context.Sessions.AsNoTracking()
            join movie in _context.Movies on s.MovieId equals movie.Id
            join hall in _context.Halls on s.HallId equals hall.Id
            where s.Id == id
            select new
            {
                s.Id,
                MovieTitle = movie.Title,
                movie.DurationMinutes,
                movie.PosterUrl,
                HallName = hall.Name,
                hall.RowCount,
                hall.SeatsPerRow,
                s.StartTime,
                s.Price
            })
            .FirstOrDefaultAsync();

        if (session is null)
        {
            return NotFound(new ErrorResponse { Message = "Seans bulunamadı." });
        }

        var soldSeats = (await _context.Tickets
                .AsNoTracking()
                .Where(ticket => ticket.SessionId == id)
                .Select(ticket => new { ticket.SeatRow, ticket.SeatNumber })
                .ToListAsync())
            .Select(seat => (seat.SeatRow, seat.SeatNumber))
            .ToHashSet();

        var seats = new List<SeatResponse>();

        for (var row = 0; row < session.RowCount; row++)
        {
            var rowLetter = ((char)('A' + row)).ToString();

            for (var number = 1; number <= session.SeatsPerRow; number++)
            {
                seats.Add(new SeatResponse
                {
                    SeatRow = rowLetter,
                    SeatNumber = number,
                    IsSold = soldSeats.Contains((rowLetter, number)),
                    IsVip = SeatRules.IsVipRow(row, session.RowCount)
                });
            }
        }

        return Ok(new
        {
            session.Id,
            session.MovieTitle,
            session.DurationMinutes,
            session.PosterUrl,
            session.HallName,
            session.StartTime,
            session.Price,
            // Öğrenci hesabıyla alınırsa her biletin fiyatı (%15 indirimli)
            StudentPrice = StudentPricing.Apply(session.Price),
            // Başlamış seansa bilet alınamaz; ekran bunu bilsin diye gönderiyoruz.
            IsOnSale = session.StartTime > DateTime.Now,
            Seats = seats
        });
    }

    // Ödeme ekranındaki "Banka" seçim kutusunun listesi
    [HttpGet("banks")]
    public IActionResult GetBanks()
    {
        return Ok(PaymentBanks.All);
    }

    // Online bilet satın alma.
    // İş kuralları:
    //   - Seans var olmalı ve henüz başlamamış olmalı.
    //   - Koltuklar salonun içinde olmalı, istekte aynı koltuk iki kez yazılamaz, dolu koltuk alınamaz.
    //   - Misafirse ad ve e-posta zorunlu. Müşteri hesabıyla giriş yapılmışsa bilgiler hesaptan alınır.
    //   - Kampanya kodu sadece müşteri hesabıyla kullanılabilir. İndirim burada YENİDEN hesaplanır;
    //     tarayıcının gösterdiği tutara güvenilmez (biri isteği değiştirip fiyatı düşüremesin).
    //   - Kampanyanın kullanım limiti varsa her başarılı alışveriş kodu 1 kez kullanmış sayılır.
    //   - Kartın sadece özeti (son 4 hane, kart sahibi, banka) iade için saklanır.
    //   - Bütün koltuklar TEK SaveChangesAsync ile kaydedilir: biri dolu çıkarsa hiçbiri satılmaz.
    [HttpPost("tickets")]
    public async Task<IActionResult> BuyTickets([FromBody] OnlineTicketRequest request)
    {
        var session = await _context.Sessions
            .AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == request.SessionId);

        if (session is null)
        {
            return BadRequest(new ErrorResponse { Message = "Seçilen seans bulunamadı." });
        }

        if (session.StartTime <= DateTime.Now)
        {
            return BadRequest(new ErrorResponse { Message = "Bu seans başlamış. Başka bir seans seçiniz." });
        }

        var hall = await _context.Halls
            .AsNoTracking()
            .FirstAsync(h => h.Id == session.HallId);

        // Koltukları büyük harfe çevir: "c" → "C"
        var seats = request.Seats
            .Select(seat => (Row: seat.SeatRow.ToUpperInvariant(), Number: seat.SeatNumber))
            .ToList();

        if (seats.Distinct().Count() != seats.Count)
        {
            return BadRequest(new ErrorResponse { Message = "Aynı koltuk birden fazla kez seçilmiş." });
        }

        if (seats.Any(seat => seat.Row[0] - 'A' >= hall.RowCount || seat.Number > hall.SeatsPerRow))
        {
            return BadRequest(new ErrorResponse { Message = "Seçilen koltuklardan biri bu salonda bulunmuyor." });
        }

        // VIP koltuklar (en arka 2 sıra) online satılmaz
        if (seats.Any(seat => SeatRules.IsVipRow(seat.Row, hall.RowCount)))
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Seçilen koltuklardan biri VIP koltuk. VIP koltuklar sadece gişeden yüz yüze satılır."
            });
        }

        // Birden fazla koltuk alınıyorsa aynı sırada ve yan yana olmalı
        if (!SeatRules.AreAdjacent(seats))
        {
            return BadRequest(new ErrorResponse
            {
                Message = "Birden fazla bilet alırken koltuklar aynı sırada ve yan yana olmalıdır."
            });
        }

        // Bu seansın dolu koltukları
        var soldSeats = (await _context.Tickets
                .AsNoTracking()
                .Where(ticket => ticket.SessionId == session.Id)
                .Select(ticket => new { ticket.SeatRow, ticket.SeatNumber })
                .ToListAsync())
            .Select(seat => (Row: seat.SeatRow, Number: seat.SeatNumber))
            .ToHashSet();

        var taken = seats.Where(soldSeats.Contains).ToList();

        if (taken.Count > 0)
        {
            var labels = string.Join(", ", taken.Select(seat => $"{seat.Row}{seat.Number}"));
            return BadRequest(new ErrorResponse { Message = $"Seçilen koltuklar dolu: {labels}. Lütfen başka koltuk seçiniz." });
        }

        // Alıcı kim? Müşteri hesabıyla giriş yapılmışsa hesap bilgileri, değilse formdaki bilgiler.
        int? customerUserId = null;
        string customerName;
        string? customerEmail;
        var isStudent = false;   // öğrenci hesabıysa bütün biletler öğrenci fiyatından

        var isCustomer = User.Identity?.IsAuthenticated == true && User.IsInRole(UserRoles.Customer);

        if (isCustomer && int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            var customer = await _context.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId);

            if (customer is null)
            {
                return Unauthorized();
            }

            customerUserId = customer.Id;
            customerName = customer.FullName;
            isStudent = customer.IsStudent;
            customerEmail = customer.Username;   // müşterinin giriş adı e-postasıdır
        }
        else
        {
            if (string.IsNullOrWhiteSpace(request.CustomerName) || string.IsNullOrWhiteSpace(request.CustomerEmail))
            {
                return BadRequest(new ErrorResponse
                {
                    Message = "Misafir alışverişinde ad soyad ve e-posta zorunludur."
                });
            }

            customerName = request.CustomerName.Trim();
            customerEmail = request.CustomerEmail.Trim().ToLowerInvariant();
        }

        // Biletin temel fiyatı: öğrenci hesabıysa %15 indirimli öğrenci fiyatı, değilse seans fiyatı.
        // Kampanya indirimi bu temel fiyatın üstüne uygulanır (öğrenci + kampanya üst üste).
        var basePrice = isStudent ? StudentPricing.Apply(session.Price) : session.Price;

        // Kampanya kodu: her biletin fiyatını kampanyaya göre hesapla (kod yoksa hepsi temel fiyat)
        Campaign? campaign = null;
        var prices = Enumerable.Repeat(basePrice, seats.Count).ToList();

        if (!string.IsNullOrWhiteSpace(request.CampaignCode))
        {
            if (customerUserId is null)
            {
                return BadRequest(new ErrorResponse { Message = "Kampanyalardan yararlanmak için giriş yapın." });
            }

            var code = CampaignPricing.NormalizeCode(request.CampaignCode);

            campaign = await _context.Campaigns
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.Code == code);

            var campaignError = CampaignPricing.Validate(campaign, seats.Count);

            if (campaignError is not null)
            {
                return BadRequest(new ErrorResponse { Message = campaignError });
            }

            prices = CampaignPricing.CalculatePrices(campaign!, basePrice, seats.Count);
        }

        // ÖDEME YÖNTEMİ: kart veya sinema bakiyesi
        var turkish = new System.Globalization.CultureInfo("tr-TR");
        var paymentMethod = request.PaymentMethod;
        string? cardHolder = null;
        var walletDiscount = 0m;

        if (!PaymentMethods.IsValid(paymentMethod))
        {
            return BadRequest(new ErrorResponse { Message = "Geçersiz ödeme yöntemi." });
        }

        if (paymentMethod == PaymentMethods.Card)
        {
            // Kartla ödemede iade için kart özeti zorunlu
            if (string.IsNullOrWhiteSpace(request.CardLast4) || string.IsNullOrWhiteSpace(request.CardHolderName))
            {
                return BadRequest(new ErrorResponse { Message = "Kart bilgilerini giriniz." });
            }

            if (request.BankName is null || !PaymentBanks.IsValid(request.BankName))
            {
                return BadRequest(new ErrorResponse { Message = "Geçersiz banka. Listeden bir banka seçiniz." });
            }

            cardHolder = request.CardHolderName.Trim().ToUpper(turkish);
        }
        else
        {
            // Bakiye sadece müşteri hesabında olur
            if (customerUserId is null)
            {
                return BadRequest(new ErrorResponse { Message = "Sinema bakiyesiyle ödemek için giriş yapın." });
            }

            // Bakiyeyle ödemede (kampanya indiriminden sonra) toplamdan 100 TL daha indirim
            var beforeWallet = prices.Sum();
            prices = CampaignPricing.ApplyAmountDiscount(prices, WalletPayment.Discount);
            walletDiscount = beforeWallet - prices.Sum();
        }

        var phone = string.IsNullOrWhiteSpace(request.CustomerPhone) ? null : request.CustomerPhone.Trim();
        var now = DateTime.Now;

        // Select'in ikinci parametresi (index) koltuğun sırasıdır; fiyatı prices listesinden aynı sırayla alırız.
        var tickets = seats.Select((seat, index) => new Ticket
        {
            SessionId = session.Id,
            SeatRow = seat.Row,
            SeatNumber = seat.Number,
            CustomerName = customerName,
            UserId = null,                       // online satışta satan görevli yok
            CustomerUserId = customerUserId,
            CustomerEmail = customerEmail,
            CustomerPhone = phone,
            SalesChannel = TicketChannels.Online,
            Code = CreateTicketCode(),
            SoldAt = now,
            SalePrice = prices[index],
            IsStudent = isStudent,
            CampaignId = campaign?.Id,
            PaymentMethod = paymentMethod,
            // bakiyeyle ödemede kart bilgisi yok
            CardLast4 = paymentMethod == PaymentMethods.Card ? request.CardLast4 : null,
            CardHolderName = cardHolder,
            BankName = paymentMethod == PaymentMethods.Card ? request.BankName : null
        }).ToList();

        // Kullanım sayısını artırma ve biletleri kaydetme birlikte olmalı: biri başarısız olursa
        // diğeri de geri alınsın diye ikisini tek bir veritabanı işleminde (transaction) yapıyoruz.
        // "await using": metottan transaction onaylanmadan (Commit) çıkılırsa her şey geri alınır.
        await using var transaction = await _context.Database.BeginTransactionAsync();

        if (campaign is not null)
        {
            // "Limit dolmadıysa kullanım sayısını 1 artır" tek bir SQL komutu olarak çalışır.
            // Böylece son hakkı aynı anda iki kişi kullanmaya çalışırsa sadece biri başarılı olur.
            var updatedRows = await _context.Campaigns
                .Where(c => c.Id == campaign.Id
                    && (c.UsageLimit == null || c.UsedCount < c.UsageLimit))
                .ExecuteUpdateAsync(setters =>
                    setters.SetProperty(c => c.UsedCount, c => c.UsedCount + 1));

            if (updatedRows == 0)
            {
                return BadRequest(new ErrorResponse { Message = "Bu kampanya kodunun kullanım hakkı dolmuştur." });
            }
        }

        // Bakiyeyle ödeme: bakiye yetiyorsa düş. Bu da aynı transaction'ın içinde;
        // bilet kaydı başarısız olursa bakiye de eski haline döner.
        decimal? newWalletBalance = null;

        if (paymentMethod == PaymentMethods.Wallet)
        {
            var walletOwner = await _context.Users.FirstAsync(user => user.Id == customerUserId);
            var amountToPay = prices.Sum();

            if (walletOwner.WalletBalance < amountToPay)
            {
                return BadRequest(new ErrorResponse
                {
                    Message = $"Sinema bakiyeniz yetersiz. Bakiyeniz: {walletOwner.WalletBalance.ToString("N2", turkish)} TL, " +
                              $"ödenecek tutar: {amountToPay.ToString("N2", turkish)} TL."
                });
            }

            walletOwner.WalletBalance -= amountToPay;
            newWalletBalance = walletOwner.WalletBalance;
        }

        _context.Tickets.AddRange(tickets);

        try
        {
            await _context.SaveChangesAsync();
            await transaction.CommitAsync();
        }
        catch (DbUpdateException exception)
            when (exception.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 })
        {
            // 2067 = benzersizlik ihlali: biz kontrol ettikten hemen sonra başka biri aynı koltuğu almış.
            return BadRequest(new ErrorResponse
            {
                Message = "Seçtiğiniz koltuklardan biri az önce satıldı. Lütfen koltukları yeniden seçiniz."
            });
        }

        var movieTitle = await _context.Movies
            .Where(movie => movie.Id == session.MovieId)
            .Select(movie => movie.Title)
            .FirstAsync();

        var subtotal = session.Price * tickets.Count;
        var totalPrice = tickets.Sum(ticket => ticket.SalePrice);

        // Öğrenci indirimi ayrı satır olarak gösterilsin diye ayrıca hesaplanır
        var studentDiscount = (session.Price - basePrice) * tickets.Count;

        return StatusCode(StatusCodes.Status201Created, new
        {
            MovieTitle = movieTitle,
            HallName = hall.Name,
            session.StartTime,
            CustomerName = customerName,
            CustomerEmail = customerEmail,
            IsGuest = customerUserId is null,
            // ara toplam: indirimsiz tutar, indirim: kampanyanın kazandırdığı, toplam: ödenen tutar
            Subtotal = subtotal,
            IsStudent = isStudent,
            StudentDiscount = studentDiscount,
            // Discount: kampanya (ve bakiye) indirimi; öğrenci indirimi StudentDiscount'ta ayrı
            Discount = subtotal - studentDiscount - totalPrice,
            TotalPrice = totalPrice,
            CampaignName = campaign?.Name,
            CampaignCode = campaign?.Code,
            PaymentMethod = paymentMethod,
            WalletDiscount = walletDiscount,
            NewWalletBalance = newWalletBalance,
            Tickets = tickets.Select(ticket => new
            {
                ticket.Id,
                ticket.Code,
                ticket.SeatRow,
                ticket.SeatNumber,
                ticket.SalePrice,
                IsGift = campaign?.Type == CampaignTypes.GiftTicket && ticket.SalePrice == 0
            })
        });
    }

    // ---------------------------------------------------------------------
    // MİSAFİR (veya hesabıyla alan müşteri) İÇİN BİLET NUMARASIYLA İPTAL
    // ---------------------------------------------------------------------

    // Bilet numarası ve e-postayla bileti bulur; iptal edilebilir mi, ne kadar iade alınır gösterir.
    [HttpPost("tickets/lookup")]
    public async Task<IActionResult> LookupTicket([FromBody] GuestTicketRequest request)
    {
        var ticket = await FindTicketByCodeAsync(request);

        if (ticket is null)
        {
            return NotFound(new ErrorResponse { Message = TicketNotFoundMessage });
        }

        var tickets = await TicketCancellation.GetTicketsToCancelAsync(_context, ticket);
        var info = await GetSessionInfoAsync(ticket.SessionId);
        var canCancel = TicketCancellation.CanCustomerCancel(info.StartTime);

        string? campaignName = null;

        if (ticket.CampaignId is not null)
        {
            campaignName = await _context.Campaigns
                .Where(c => c.Id == ticket.CampaignId)
                .Select(c => c.Name)
                .FirstOrDefaultAsync();
        }

        return Ok(new
        {
            info.MovieTitle,
            info.HallName,
            info.StartTime,
            ticket.CustomerName,
            CampaignName = campaignName,
            // kampanyalı alışverişte bütün biletler birlikte iptal olur; ekran bunu listeler
            Tickets = tickets.Select(t => new { t.Code, t.SeatRow, t.SeatNumber, t.SalePrice }),
            RefundAmount = tickets.Sum(t => t.SalePrice),
            ticket.CardLast4,
            ticket.BankName,
            RefundMethod = TicketCancellation.ResolveRefundMethod(ticket, null),
            // hediye kampanyasında iptal sırası yüzünden girilen bilet yerine başka bilet iptal edilebilir
            CancelNote = tickets.Count == 1 && tickets[0].Id != ticket.Id
                ? "Bu bilet hediye bilet kampanyasıyla alındı. Bu kampanyada biletler sırayla iptal edilir " +
                  "(önce hediye bilet, sonra ücretli bilet), bu yüzden aşağıdaki bilet iptal edilecek."
                : null,
            CanCancel = canCancel,
            CancelDeadline = TicketCancellation.CancelDeadline(info.StartTime),
            Message = canCancel
                ? null
                : $"Seansa {TicketCancellation.CancelLimitHours} saatten az kaldığı için bu bilet iptal edilemez."
        });
    }

    // Bileti iptal eder: biletler silinir (koltuk tekrar satışa açılır) ve iade kaydı açılır.
    [HttpPost("tickets/cancel")]
    public async Task<IActionResult> CancelTicket([FromBody] GuestTicketRequest request)
    {
        var ticket = await FindTicketByCodeAsync(request);

        if (ticket is null)
        {
            return NotFound(new ErrorResponse { Message = TicketNotFoundMessage });
        }

        var info = await GetSessionInfoAsync(ticket.SessionId);

        if (!TicketCancellation.CanCustomerCancel(info.StartTime))
        {
            return BadRequest(new ErrorResponse
            {
                Message = $"Seansa {TicketCancellation.CancelLimitHours} saatten az kaldığı için bu bilet iptal edilemez."
            });
        }

        var tickets = await TicketCancellation.GetTicketsToCancelAsync(_context, ticket);
        var cancelledBy = ticket.CustomerUserId is null ? "Misafir" : "Müşteri";
        var refund = TicketCancellation.CreateRefund(tickets, info.MovieTitle, info.StartTime, cancelledBy);
        var newWalletBalance = await TicketCancellation.ApplyWalletRefundAsync(_context, refund);

        _context.Tickets.RemoveRange(tickets);

        if (refund is not null)
        {
            _context.Refunds.Add(refund);
        }

        await _context.SaveChangesAsync();

        return Ok(new
        {
            CancelledCount = tickets.Count,
            Seats = tickets.Select(t => $"{t.SeatRow}{t.SeatNumber}"),
            RefundAmount = refund?.Amount ?? 0,
            Message = TicketCancellation.RefundMessage(refund, newWalletBalance)
        });
    }

    // Bilet ya da e-posta yanlışsa aynı mesajı veriyoruz: "bu numarada bilet var ama e-posta yanlış"
    // dersek, başkasının bilet numarasının var olduğunu öğrenmiş olurlar.
    private const string TicketNotFoundMessage =
        "Bilet bulunamadı. Bilet numarasını ve bileti alırken yazdığınız e-posta adresini kontrol ediniz.";

    // "snm-7k3p9q", "7K3P9Q" gibi yazımları "SNM-7K3P9Q" biçimine çevirip online bileti arar.
    private async Task<Ticket?> FindTicketByCodeAsync(GuestTicketRequest request)
    {
        var code = request.Code.Trim().ToUpperInvariant();

        if (!code.StartsWith("SNM-"))
        {
            code = "SNM-" + code;
        }

        var email = request.Email.Trim().ToLowerInvariant();

        return await _context.Tickets.FirstOrDefaultAsync(ticket =>
            ticket.Code == code
            && ticket.CustomerEmail == email
            && ticket.SalesChannel == TicketChannels.Online);
    }

    // Seansın film adı, salon adı ve başlama saati
    private async Task<(string MovieTitle, string HallName, DateTime StartTime)> GetSessionInfoAsync(int sessionId)
    {
        var info = await (
            from session in _context.Sessions
            join movie in _context.Movies on session.MovieId equals movie.Id
            join hall in _context.Halls on session.HallId equals hall.Id
            where session.Id == sessionId
            select new { movie.Title, HallName = hall.Name, session.StartTime })
            .FirstAsync();

        return (info.Title, info.HallName, info.StartTime);
    }

    // Girişte gösterilecek kısa bilet kodu: SNM- + 6 karakter.
    // 0/O ve 1/I gibi karışabilecek karakterler kullanılmıyor.
    // RandomNumberGenerator, tahmin edilmesi zor (kriptografik) rastgele sayı üretir.
    private static string CreateTicketCode()
    {
        const string alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        var chars = new char[6];

        for (var i = 0; i < chars.Length; i++)
        {
            chars[i] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
        }

        return "SNM-" + new string(chars);
    }
}
