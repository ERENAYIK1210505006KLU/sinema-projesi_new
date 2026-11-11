//* =====================================================================
//* shop.js — Online bilet satın alma (müşteri tarafı)
//* 1) Gün seçilir, o günün seansları film film listelenir (GET /api/visitor/program)
//* 2) Seans seçilir, koltuk haritası açılır (GET /api/shop/sessions/{id}); 1–6 koltuk seçilir
//* 3) Satın al → POST /api/shop/tickets → bilet kodları gösterilir
//* Müşteri hesabıyla giriş yapılmışsa ad/e-posta istenmez, biletler hesaba bağlanır.
//* =====================================================================

const MAX_SEATS = 6;      //* bir seferde alınabilecek en fazla koltuk (backend ile aynı)
const DAY_COUNT = 7;      //* bugünden itibaren kaç gün gösterilecek

const stepSessions = document.getElementById("step-sessions");
const stepSeats = document.getElementById("step-seats");
const stepDone = document.getElementById("step-done");

const shopNav = document.getElementById("shop-nav");
const shopDays = document.getElementById("shop-days");
const shopMovies = document.getElementById("shop-movies");
const sessionsMessage = document.getElementById("sessions-message");

const sessionHead = document.getElementById("session-head");
const seatsContainer = document.getElementById("seats-container");
const seatsMessage = document.getElementById("seats-message");
const summarySeats = document.getElementById("summary-seats");
const summaryTotal = document.getElementById("summary-total");

const buyForm = document.getElementById("buy-form");
const buyerAccount = document.getElementById("buyer-account");
const guestFields = document.getElementById("guest-fields");
const guestName = document.getElementById("guest-name");
const guestEmail = document.getElementById("guest-email");
const buyerPhone = document.getElementById("buyer-phone");
const buyButton = document.getElementById("buy-button");
const buyMessage = document.getElementById("buy-message");

//* Sayfanın durumu
let currentUser = null;        //* giriş yapan kullanıcı (yoksa null = misafir)
let currentSession = null;     //* seçilen seans
let selectedSeats = [];        //* seçilen koltuklar: [{ seatRow: "C", seatNumber: 5 }, ...]
let selectedDay = todayAsDateString();

const isCustomer = () => currentUser?.role === "Customer";

// ---------------------------------------------------------------------
// ÜST MENÜ: misafire "Giriş / Kayıt", müşteriye "Hesabım / Çıkış"
// ---------------------------------------------------------------------
function renderNav() {
    shopNav.replaceChildren();

    const addLink = (text, href) => {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = text;
        shopNav.appendChild(link);
    };

    if (isCustomer()) {
        addLink(`Hesabım (${currentUser.fullName})`, "account.html");
    } else if (currentUser) {
        //* Görevli/yönetici bu sayfayı açarsa yönetim paneline dönüş bağlantısı
        addLink("Yönetim paneli", "index.html");
    } else {
        addLink("Giriş yap", "login.html");
        addLink("Kayıt ol", "register.html");
    }
}

// ---------------------------------------------------------------------
// 1) GÜNLER VE SEANSLAR
// ---------------------------------------------------------------------
function renderDays() {
    shopDays.replaceChildren();

    for (let offset = 0; offset < DAY_COUNT; offset++) {
        const date = new Date();
        date.setDate(date.getDate() + offset);
        const key = toDateKey(date);

        const button = document.createElement("button");
        button.type = "button";
        button.className = key === selectedDay ? "shop-day is-active" : "shop-day";
        button.setAttribute("aria-pressed", String(key === selectedDay));

        const name = document.createElement("strong");
        name.textContent = offset === 0 ? "Bugün" : offset === 1
            ? "Yarın"
            : date.toLocaleDateString("tr-TR", { weekday: "short" });

        const day = document.createElement("span");
        day.textContent = date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });

        button.append(name, day);
        button.addEventListener("click", () => {
            selectedDay = key;
            renderDays();
            loadPrograms();
        });

        shopDays.appendChild(button);
    }
}

async function loadPrograms() {
    shopMovies.replaceChildren();
    sessionsMessage.textContent = "Seanslar yükleniyor...";

    try {
        const program = await api.getVisitorProgram(selectedDay);

        if (program.movies.length === 0) {
            sessionsMessage.textContent = "Bu gün için satışta seans yok. Başka bir gün seçin.";
            return;
        }

        sessionsMessage.textContent = "";

        for (const movie of program.movies) {
            shopMovies.appendChild(createMovieCard(movie));
        }
    } catch (error) {
        sessionsMessage.textContent = error.message;
    }
}

function createMovieCard(movie) {
    const item = document.createElement("li");
    item.className = "shop-movie";

    const body = document.createElement("div");
    body.className = "shop-movie-body";

    const title = document.createElement("h2");
    title.textContent = movie.title;

    const meta = document.createElement("p");
    meta.className = "muted";
    meta.textContent = `${movie.genre} · ${movie.durationMinutes} dakika`;

    const times = document.createElement("div");
    times.className = "shop-times";

    for (const session of movie.sessions) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "shop-time";
        button.disabled = session.availableSeats === 0;

        const time = document.createElement("strong");
        time.textContent = formatTime(session.startTime);

        const info = document.createElement("span");
        info.textContent = session.availableSeats === 0
            ? `${session.hallName} · Dolu`
            : `${session.hallName} · ${formatPrice(session.price)}`;

        button.append(time, info);
        button.addEventListener("click", () => openSession(session.sessionId));
        times.appendChild(button);
    }

    body.append(title, meta, times);
    item.append(createPosterElement(movie, "shop-poster"), body);
    return item;
}

// ---------------------------------------------------------------------
// 2) KOLTUK SEÇİMİ
// ---------------------------------------------------------------------
function showStep(step) {
    stepSessions.hidden = step !== "sessions";
    stepSeats.hidden = step !== "seats";
    stepDone.hidden = step !== "done";
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function openSession(sessionId) {
    selectedSeats = [];
    buyMessage.textContent = "";
    showStep("seats");
    sessionHead.replaceChildren();
    seatsContainer.replaceChildren();
    seatsMessage.textContent = "Koltuklar yükleniyor...";
    updateSummary();

    try {
        currentSession = await api.getShopSession(sessionId);
        renderSessionHead();
        renderSeatMap();
        seatsMessage.textContent = currentSession.isOnSale
            ? `En fazla ${MAX_SEATS} koltuk seçebilirsiniz.`
            : "Bu seans başladı, satış kapandı.";
    } catch (error) {
        seatsMessage.textContent = error.message;
    }
}

function renderSessionHead() {
    const info = document.createElement("div");

    const title = document.createElement("h1");
    title.textContent = currentSession.movieTitle;

    const details = document.createElement("p");
    details.className = "muted";
    details.textContent =
        `${currentSession.hallName} · ${formatDayHeading(toDateKey(currentSession.startTime))}, ` +
        `${formatTime(currentSession.startTime)} · Bilet ${formatPrice(currentSession.price)}`;

    info.append(title, details);
    sessionHead.replaceChildren(
        createPosterElement({ title: currentSession.movieTitle, posterUrl: currentSession.posterUrl }, "shop-poster-small"),
        info);
}

//* Koltukları sinema düzeninde çizer (ticket.js'teki gişe ekranıyla aynı yöntem):
//* ilk sütun sıra harfleri, üstte koltuk numaraları, en altta perde.
function renderSeatMap() {
    const seats = currentSession.seats;
    const rowLetters = [...new Set(seats.map(seat => seat.seatRow))].sort();
    const seatsPerRow = Math.max(...seats.map(seat => seat.seatNumber));

    seatsContainer.replaceChildren();
    seatsContainer.style.gridTemplateColumns =
        `var(--row-label-width) repeat(${seatsPerRow}, var(--seat-size))`;

    seatsContainer.appendChild(document.createElement("span"));

    for (let number = 1; number <= seatsPerRow; number++) {
        const label = document.createElement("span");
        label.className = "seat-col-label";
        label.textContent = number;
        seatsContainer.appendChild(label);
    }

    for (const rowLetter of rowLetters) {
        const rowLabel = document.createElement("span");
        rowLabel.className = "seat-row-label";
        rowLabel.textContent = rowLetter;
        seatsContainer.appendChild(rowLabel);

        seats
            .filter(seat => seat.seatRow === rowLetter)
            .sort((first, second) => first.seatNumber - second.seatNumber)
            .forEach(seat => seatsContainer.appendChild(createSeatButton(seat)));
    }

    const screen = document.createElement("div");
    screen.className = "screen";
    screen.textContent = "PERDE";
    screen.style.gridColumn = "1 / -1";
    seatsContainer.appendChild(screen);
}

function createSeatButton(seat) {
    const label = seatLabel(seat.seatRow, seat.seatNumber);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "seat-button";
    button.textContent = seat.seatNumber;
    button.title = label;
    button.setAttribute("aria-label", `${label} — ${seat.isSold ? "Dolu" : "Boş"}`);

    if (seat.isSold || !currentSession.isOnSale) {
        button.classList.toggle("sold", seat.isSold);
        button.disabled = true;
        return button;
    }

    button.setAttribute("aria-pressed", "false");

    //* Tıklanınca seç / seçimi kaldır. 6'dan fazla seçilemez.
    button.addEventListener("click", () => {
        const index = selectedSeats.findIndex(selected =>
            selected.seatRow === seat.seatRow && selected.seatNumber === seat.seatNumber);

        if (index >= 0) {
            selectedSeats.splice(index, 1);
        } else if (selectedSeats.length >= MAX_SEATS) {
            seatsMessage.textContent = `Bir seferde en fazla ${MAX_SEATS} koltuk seçebilirsiniz.`;
            return;
        } else {
            selectedSeats.push({ seatRow: seat.seatRow, seatNumber: seat.seatNumber });
        }

        const isSelected = index < 0;
        button.classList.toggle("selected", isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
        seatsMessage.textContent = `En fazla ${MAX_SEATS} koltuk seçebilirsiniz.`;
        updateSummary();
    });

    return button;
}

//* Sepet: seçilen koltuklar, adet × fiyat ve toplam
function updateSummary() {
    const count = selectedSeats.length;
    const price = currentSession?.price ?? 0;

    summarySeats.textContent = count === 0
        ? `Koltuk seçmediniz. (En fazla ${MAX_SEATS})`
        : `${selectedSeats.map(seat => seatLabel(seat.seatRow, seat.seatNumber)).join(", ")} · ` +
          `${count} × ${formatPrice(price)}`;

    summaryTotal.textContent = formatPrice(count * price);
    buyButton.disabled = count === 0;
}

//* Müşteri girişliyse ad/e-posta alanlarını gizler, bilgiyi hesaptan gösterir.
function renderBuyerFields() {
    buyerAccount.hidden = !isCustomer();
    guestFields.hidden = isCustomer();
    guestName.required = !isCustomer();
    guestEmail.required = !isCustomer();

    if (isCustomer()) {
        buyerAccount.textContent =
            `Biletler ${currentUser.fullName} (${currentUser.username}) hesabına kaydedilecek.`;
    }
}

// ---------------------------------------------------------------------
// 3) SATIN ALMA
// ---------------------------------------------------------------------
buyForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (selectedSeats.length === 0) {
        return;
    }

    buyButton.disabled = true;
    buyMessage.textContent = "";

    try {
        const order = await api.buyTickets({
            sessionId: currentSession.id,
            seats: selectedSeats,
            customerName: isCustomer() ? null : guestName.value.trim(),
            customerEmail: isCustomer() ? null : guestEmail.value.trim(),
            customerPhone: buyerPhone.value.trim() || null
        });

        showDone(order);
    } catch (error) {
        buyMessage.textContent = error.message;

        //* Koltuklardan biri bu arada satıldıysa haritayı yenileyip seçimi sıfırla.
        if (error.message.includes("dolu") || error.message.includes("satıldı")) {
            await openSession(currentSession.id);
            buyMessage.textContent = error.message;
        }
    } finally {
        buyButton.disabled = selectedSeats.length === 0;
    }
});

function showDone(order) {
    document.getElementById("done-details").textContent =
        `${order.movieTitle} · ${order.hallName} · ` +
        `${formatDayHeading(toDateKey(order.startTime))}, ${formatTime(order.startTime)} · ` +
        `Toplam ${formatPrice(order.totalPrice)}`;

    const list = document.getElementById("done-tickets");
    list.replaceChildren();

    for (const ticket of order.tickets) {
        const item = document.createElement("li");

        const seat = document.createElement("span");
        seat.textContent = `Koltuk ${seatLabel(ticket.seatRow, ticket.seatNumber)}`;

        const code = document.createElement("strong");
        code.textContent = ticket.code;

        item.append(seat, code);
        list.appendChild(item);
    }

    document.getElementById("done-account-link").hidden = order.isGuest;
    buyForm.reset();
    showStep("done");
}

document.getElementById("back-to-sessions").addEventListener("click", () => {
    showStep("sessions");
    loadPrograms();
});

document.getElementById("buy-again").addEventListener("click", () => {
    showStep("sessions");
    loadPrograms();
});

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeShop() {
    try {
        currentUser = await api.getCurrentUser();
    } catch {
        currentUser = null;   //* 401 → misafir
    }

    renderNav();
    renderBuyerFields();
    renderDays();
    await loadPrograms();
}

initializeShop();
