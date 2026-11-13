//* =====================================================================
//* account.js — Müşteri paneli ("Hesabım")
//* 1) GET /api/auth/me ile oturumu kontrol eder:
//*      - giriş yoksa (401) → api.js giriş sayfasına yönlendirir
//*      - görevli/yönetici ise → yönetim ana sayfasına gönderir (bu sayfa müşteri içindir)
//* 2) GET /api/me/tickets ile müşterinin biletlerini alır ve iki liste çizer:
//*      yaklaşan biletler (bilet kodlarıyla) ve gittiği filmler.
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

    if (isPast) {
        const badge = document.createElement("span");
        badge.className = "booking-badge";
        badge.textContent = "İzlendi";
        body.appendChild(badge);
    }

    item.append(poster, body);
    return item;
}

function renderList(listId, emptyId, bookings, isPast) {
    const list = document.getElementById(listId);
    list.replaceChildren(...bookings.map(booking => createBookingCard(booking, isPast)));
    document.getElementById(emptyId).hidden = bookings.length > 0;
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

        const data = await api.getMyTickets();

        document.getElementById("stat-tickets").textContent = data.ticketCount;
        document.getElementById("stat-movies").textContent = data.watchedMovieCount;
        document.getElementById("stat-spent").textContent = formatPrice(data.totalSpent);

        renderList("upcoming-list", "upcoming-empty", data.upcoming, false);
        renderList("past-list", "past-empty", data.past, true);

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
