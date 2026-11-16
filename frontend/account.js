//* =====================================================================
//* account.js — Müşteri paneli ("Hesabım")
//* 1) GET /api/auth/me ile oturumu kontrol eder:
//*      - giriş yoksa (401) → api.js giriş sayfasına yönlendirir
//*      - görevli/yönetici ise → yönetim ana sayfasına gönderir (bu sayfa müşteri içindir)
//* 2) GET /api/me/tickets ile müşterinin biletlerini alır ve listeleri çizer:
//*      yaklaşan biletler (bilet kodlarıyla, iptal butonuyla), gittiği filmler ve iadeler.
//* 3) Seansa 2 saatten fazla varsa bilet POST /api/me/tickets/{id}/cancel ile iptal edilebilir.
//* =====================================================================

const accountGreeting = document.getElementById("account-greeting");
const accountEmail = document.getElementById("account-email");
const accountMessage = document.getElementById("account-message");
const accountContent = document.getElementById("account-content");

//* Bir seansın biletleri için kart:
//*   [afiş]  Film adı                        ₺800,00
//*           Dram · Salon 1 · 12 Kasım Perşembe, 20:00
//*           [C5  SNM-7K3P9Q] [C6  SNM-…]
function createBookingCard(booking, isPast) {
    const item = document.createElement("li");
    item.className = isPast ? "booking-card is-past" : "booking-card";

    const poster = createPosterElement(
        { title: booking.movieTitle, posterUrl: booking.posterUrl }, "booking-poster");

    const body = document.createElement("div");
    body.className = "booking-body";

    const head = document.createElement("div");
    head.className = "booking-head";

    const title = document.createElement("h3");
    title.textContent = booking.movieTitle;

    const total = document.createElement("strong");
    total.className = "booking-total";
    total.textContent = formatPrice(booking.totalPrice);

    head.append(title, total);

    const meta = document.createElement("p");
    meta.className = "muted";
    meta.textContent =
        `${booking.genre} · ${booking.hallName} · ` +
        `${formatDayHeading(toDateKey(booking.startTime))}, ${formatTime(booking.startTime)}`;

    const seats = document.createElement("ul");
    seats.className = "booking-seats";

    for (const ticket of booking.tickets) {
        const seat = document.createElement("li");

        const label = document.createElement("strong");
        label.textContent = seatLabel(ticket.seatRow, ticket.seatNumber);

        //* Geçmiş biletlerde kod artık işe yaramaz; sadece koltuk görünür.
        seat.appendChild(label);

        if (!isPast && ticket.code) {
            const code = document.createElement("span");
            code.textContent = ticket.code;
            seat.appendChild(code);
        }

        //* Hediye bilet kampanyasında ücretsiz verilen bilet
        if (ticket.isGift) {
            const gift = document.createElement("em");
            gift.className = "campaign-tag";
            gift.textContent = "Hediye";
            seat.appendChild(gift);
        }

        //* Yaklaşan ve iptal süresi geçmemiş biletlerde "İptal" butonu
        if (!isPast && booking.canCancel) {
            const cancelButton = document.createElement("button");
            cancelButton.type = "button";
            cancelButton.className = "small-button danger";
            cancelButton.textContent = "İptal";
            cancelButton.addEventListener("click", () => cancelTicket(ticket, booking, cancelButton));
            seat.appendChild(cancelButton);
        }

        seats.appendChild(seat);
    }

    body.append(head, meta);

    //* Bu seansın biletleri kampanyayla alındıysa kampanyanın adı
    const campaignTicket = booking.tickets.find(ticket => ticket.campaignName);

    if (campaignTicket) {
        const campaign = document.createElement("p");
        campaign.className = "booking-campaign";
        campaign.textContent = `Kampanya: ${campaignTicket.campaignName}`;
        body.appendChild(campaign);
    }

    body.appendChild(seats);

    //* İptal bilgisi: son iptal zamanı ya da sürenin geçtiği
    if (!isPast) {
        const cancelInfo = document.createElement("p");
        cancelInfo.className = "booking-cancel-info";
        cancelInfo.textContent = booking.canCancel
            ? `Son iptal: ${formatDayHeading(toDateKey(booking.cancelDeadline))}, ${formatTime(booking.cancelDeadline)}`
            : "Seansa 2 saatten az kaldığı için iptal edilemez.";
        body.appendChild(cancelInfo);
    }

    if (isPast) {
        const badge = document.createElement("span");
        badge.className = "booking-badge";
        badge.textContent = "İzlendi";
        body.appendChild(badge);
    }

    item.append(poster, body);
    return item;
}

//* Bileti iptal eder. Kampanyalı alışverişte aynı alışverişin bütün biletleri birlikte iptal olur.
async function cancelTicket(ticket, booking, button) {
    const hasCampaign = booking.tickets.some(item => item.campaignName);

    const question = hasCampaign
        ? `${seatLabel(ticket.seatRow, ticket.seatNumber)} kampanyayla alındığı için aynı alışverişteki ` +
          "bütün biletler birlikte iptal edilecek. Devam etmek istiyor musunuz?"
        : `${booking.movieTitle} filmi için ${seatLabel(ticket.seatRow, ticket.seatNumber)} koltuğunu ` +
          "iptal etmek istiyor musunuz?";

    if (!window.confirm(question)) {
        return;
    }

    button.disabled = true;

    try {
        const result = await api.cancelMyTicket(ticket.id);
        await loadAccount();
        accountMessage.classList.remove("is-error");
        accountMessage.textContent = result.message;
    } catch (error) {
        accountMessage.classList.add("is-error");
        accountMessage.textContent = error.message;
        button.disabled = false;
    }
}

//* İade satırı:  Cars · B8, B9          ₺720,00   [Bekliyor]
//*               Garanti BBVA **** 1123 · 16.11.2026 14:05
function createRefundItem(refund) {
    const item = document.createElement("li");

    const info = document.createElement("div");

    const title = document.createElement("strong");
    title.textContent = `${refund.movieTitle} · ${refund.seats}`;

    const detail = document.createElement("p");
    detail.className = "muted";
    detail.textContent =
        `${refund.bankName ?? ""} **** ${refund.cardLast4 ?? "----"} · ${formatDateTime(refund.cancelledAt)}`;

    info.append(title, detail);

    const amount = document.createElement("strong");
    amount.textContent = formatPrice(refund.amount);

    const status = document.createElement("span");
    status.className = refund.status === "Tamamlandı" ? "stock-badge stock-ok" : "stock-badge stock-low";
    status.textContent = refund.status === "Tamamlandı" ? "İade edildi" : "İade bekliyor";

    item.append(info, amount, status);
    return item;
}

function renderList(listId, emptyId, bookings, isPast) {
    const list = document.getElementById(listId);
    list.replaceChildren(...bookings.map(booking => createBookingCard(booking, isPast)));
    document.getElementById(emptyId).hidden = bookings.length > 0;
}

//* Biletleri, özet kutularını ve iadeleri (yeniden) yükler. İptalden sonra da çağrılır.
async function loadAccount() {
    const data = await api.getMyTickets();

    document.getElementById("stat-tickets").textContent = data.ticketCount;
    document.getElementById("stat-movies").textContent = data.watchedMovieCount;
    document.getElementById("stat-spent").textContent = formatPrice(data.totalSpent);

    renderList("upcoming-list", "upcoming-empty", data.upcoming, false);
    renderList("past-list", "past-empty", data.past, true);

    document.getElementById("refund-list").replaceChildren(...data.refunds.map(createRefundItem));
    document.getElementById("refunds-section").hidden = data.refunds.length === 0;
}

async function initializeAccountPage() {
    try {
        const user = await api.getCurrentUser();

        if (user.role !== "Customer") {
            window.location.replace("/index.html");
            return;
        }

        accountGreeting.textContent = `Merhaba, ${user.fullName}`;
        accountEmail.textContent = user.username;

        await loadAccount();
        accountContent.hidden = false;
    } catch (error) {
        if (error.status !== 401) {
            accountMessage.textContent = error.message;
        }
    }
}

document.getElementById("account-logout").addEventListener("click", async (event) => {
    event.preventDefault();

    try {
        await api.logout();
    } catch {
        //* Oturum zaten düşmüşse de giriş sayfasına gitmek yeterli.
    }

    window.location.replace("/login.html");
});

initializeAccountPage();
