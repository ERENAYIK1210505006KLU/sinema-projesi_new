//* =====================================================================
//* ticket.js — Bilet satış ekranı
//* Akış: Film seç → Seans seç → Koltuk seç → Müşteri adı → Sat → success.html
//* Adreste ?sessionId=5 varsa (ana sayfadaki "Bilet Al"), koltuklar doğrudan açılır.
//* =====================================================================

const welcomeMessage = document.getElementById("welcome-message");
const ticketContent = document.getElementById("ticket-content");
const pageMessage = document.getElementById("page-message");

const moviesList = document.getElementById("movies-list");
const moviesMessage = document.getElementById("movies-message");

const sessionsSection = document.getElementById("sessions-section");
const sessionsHeading = document.getElementById("sessions-heading");
const sessionsMessage = document.getElementById("sessions-message");
const sessionsList = document.getElementById("sessions-list");

const seatsSection = document.getElementById("seats-section");
const seatsHeading = document.getElementById("seats-heading");
const seatsMessage = document.getElementById("seats-message");
const seatsContainer = document.getElementById("seats-container");
const selectedSeatMessage = document.getElementById("selected-seat-message");

const ticketForm = document.getElementById("ticket-form");
const customerNameInput = document.getElementById("customer-name");
const sellTicketButton = document.getElementById("sell-ticket-button");
const isStudentInput = document.getElementById("is-student");
const ticketPricePreview = document.getElementById("ticket-price-preview");

//* Öğrenci indirimi oranı (backend'deki StudentPricing ile aynı)
const STUDENT_DISCOUNT_PERCENT = 15;

//* Formdaki "Tutar" satırı: öğrenci kutusu işaretliyse %15 indirimli fiyat gösterilir.
//* Asıl fiyatı satışta backend hesaplar; burası sadece görevliye bilgi verir.
function updatePricePreview() {
    if (!selectedSeat) {
        ticketPricePreview.textContent = "";
        return;
    }

    const price = selectedSeat.session.price;

    if (isStudentInput.checked) {
        const studentPrice = Math.round(price * (100 - STUDENT_DISCOUNT_PERCENT)) / 100;
        ticketPricePreview.textContent =
            `Tutar: ${formatPrice(studentPrice)} (öğrenci · tam fiyat ${formatPrice(price)})`;
    } else {
        ticketPricePreview.textContent = `Tutar: ${formatPrice(price)} (yetişkin)`;
    }
}

isStudentInput.addEventListener("change", updatePricePreview);
const ticketMessage = document.getElementById("ticket-message");

//* Seçilen koltuğun bilgisi: { sessionId, seatRow, seatNumber }
let selectedSeat = null;

//* Kullanıcı hızlıca farklı filmlere/seanslara tıklarsa eski isteklerin cevabı
//* yeni ekranın üstüne yazmasın diye her isteğe sıra numarası veriyoruz.
//* Cevap geldiğinde numara değişmişse o cevabı yok sayıyoruz.
let sessionsRequestNumber = 0;
let seatsRequestNumber = 0;

//* Koltuk seçimini ve satış formunu sıfırlar.
function resetSeatSelection() {
    selectedSeat = null;
    selectedSeatMessage.textContent = "";
    ticketForm.hidden = true;
    ticketForm.reset();
    ticketMessage.textContent = "";
}

// ---------------------------------------------------------------------
// 1) FİLMLER
// ---------------------------------------------------------------------
async function loadMovies() {
    moviesList.replaceChildren();
    moviesMessage.textContent = "Filmler yükleniyor...";

    const movies = await api.getMovies();

    if (movies.length === 0) {
        moviesMessage.textContent = "Henüz film eklenmemiş.";
        return;
    }

    // Her film için başlık, tür ve süre bilgisi ile bir buton oluşturur.
    for (const movie of movies) {
        const item = document.createElement("li");
        item.className = "movie-card";

        const body = document.createElement("div");
        body.className = "movie-card-body";

        const title = document.createElement("h3");
        title.textContent = movie.title;

        const details = document.createElement("p");
        details.textContent = `${movie.genre} — ${movie.durationMinutes} dakika`;

        const sessionsButton = document.createElement("button");
        sessionsButton.type = "button";
        sessionsButton.textContent = "Seansları göster";
        sessionsButton.addEventListener("click", () => loadSessions(movie));

        body.append(title, details, sessionsButton);
        item.append(createPosterElement(movie), body);
        moviesList.appendChild(item);
    }

    moviesMessage.textContent = `${movies.length} film listelendi.`;
}

// ---------------------------------------------------------------------
// 2) SEANSLAR
// ---------------------------------------------------------------------
async function loadSessions(movie) {
    const requestNumber = ++sessionsRequestNumber;

    //* Başka film seçildiğinde önceki seansın koltuklarını gizler.
    seatsRequestNumber++;
    seatsSection.hidden = true;
    resetSeatSelection();

    sessionsSection.hidden = false;
    sessionsHeading.textContent = `2. Seans seçin — ${movie.title}`;
    sessionsMessage.textContent = "Seanslar yükleniyor...";
    sessionsList.replaceChildren();

    try {
        const sessions = await api.getSessions();

        if (requestNumber !== sessionsRequestNumber) {
            return;
        }

        //* Yalnızca seçilen filme ait ve henüz başlamamış seansları gösterir.
        const now = new Date();
        const movieSessions = sessions.filter(session =>
            session.movieId === movie.id && new Date(session.startTime) > now);

        if (movieSessions.length === 0) {
            sessionsMessage.textContent =
                "Bu filme ait henüz başlamamış seans bulunamadı.";
            return;
        }

        for (const session of movieSessions) {
            const item = document.createElement("li");

            const details = document.createElement("span");
            details.textContent =
                `${session.hallName} — ${formatDateTime(session.startTime)} — ` +
                formatPrice(session.price);

            const seatsButton = document.createElement("button");
            seatsButton.type = "button";
            seatsButton.className = "small-button";
            seatsButton.textContent = "Koltukları göster";
            seatsButton.addEventListener("click", () => loadSeats(session));

            item.append(details, seatsButton);
            sessionsList.appendChild(item);
        }

        sessionsMessage.textContent = `${movieSessions.length} seans listelendi.`;
        sessionsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        if (requestNumber === sessionsRequestNumber) {
            sessionsMessage.textContent = error.message;
        }
    }
}

// ---------------------------------------------------------------------
// 3) KOLTUKLAR
// ---------------------------------------------------------------------
//* session: { id, movieTitle, hallName, startTime, price }
async function loadSeats(session) {
    const requestNumber = ++seatsRequestNumber;
    resetSeatSelection();

    seatsSection.hidden = false;
    seatsHeading.textContent =
        `3. Koltuk seçin — ${session.movieTitle} — ${session.hallName} — ` +
        `${formatDateTime(session.startTime)} — ${formatPrice(session.price)}`;
    seatsMessage.textContent = "Koltuklar yükleniyor...";
    seatsContainer.replaceChildren();

    try {
        const seats = await api.getSeats(session.id);

        if (requestNumber !== seatsRequestNumber) {
            return;
        }

        renderSeatMap(session, seats);

        const soldCount = seats.filter(seat => seat.isSold).length;
        seatsMessage.textContent =
            `${seats.length - soldCount} boş, ${soldCount} dolu koltuk.`;

        seatsSection.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        if (requestNumber === seatsRequestNumber) {
            seatsMessage.textContent = error.message;
        }
    }
}

//* Koltukları sinema düzeninde çizer:
//*
//*        1  2  3  4  5  6  7  8      ← üstte sütun (koltuk) numaraları
//*    A   □  □  ■  ■  □  □  □  □      ← solda sıra harfi
//*    B   □  □  □  □  □  □  □  □
//*        [        PERDE        ]     ← en altta perde
//*
//* CSS grid kullanıyoruz: ilk sütun sıra harfleri için, kalan sütunlar koltuklar için.
function renderSeatMap(session, seats) {
    seatsContainer.replaceChildren();

    //* Backend'den gelen listeden sıra harflerini (A, B, C...) ve
    //* bir sıradaki koltuk sayısını buluyoruz.
    const rowLetters = [...new Set(seats.map(seat => seat.seatRow))].sort();
    const seatsPerRow = Math.max(...seats.map(seat => seat.seatNumber));

    seatsContainer.style.gridTemplateColumns =
        `var(--row-label-width) repeat(${seatsPerRow}, var(--seat-size))`;

    // --- Üst satır: sol köşe boş + 1, 2, 3 ... numaraları
    seatsContainer.appendChild(document.createElement("span"));

    for (let number = 1; number <= seatsPerRow; number++) {
        const columnLabel = document.createElement("span");
        columnLabel.className = "seat-col-label";
        columnLabel.textContent = number;
        seatsContainer.appendChild(columnLabel);
    }

    // --- Her sıra: solda harf + o sıranın koltukları
    for (const rowLetter of rowLetters) {
        const rowLabel = document.createElement("span");
        rowLabel.className = "seat-row-label";
        rowLabel.textContent = rowLetter;
        seatsContainer.appendChild(rowLabel);

        const rowSeats = seats
            .filter(seat => seat.seatRow === rowLetter)
            .sort((first, second) => first.seatNumber - second.seatNumber);

        for (const seat of rowSeats) {
            seatsContainer.appendChild(createSeatButton(session, seat));
        }
    }

    // --- En alt: perde (tüm sütunları kaplar)
    const screen = document.createElement("div");
    screen.className = "screen";
    screen.textContent = "PERDE";
    screen.style.gridColumn = "1 / -1";
    seatsContainer.appendChild(screen);
}

//* Tek bir koltuk butonu oluşturur.
//* Dolu koltuk: kırmızı ve tıklanamaz. Boş koltuk: yeşil, tıklanınca mavi (seçili) olur.
function createSeatButton(session, seat) {
    const label = seatLabel(seat.seatRow, seat.seatNumber);
    const button = document.createElement("button");

    button.type = "button";
    button.className = "seat-button";
    button.textContent = seat.seatNumber;
    button.title = label;
    button.setAttribute("aria-label", `${label} — ${seat.isSold ? "Dolu" : "Boş"}`);

    if (seat.isSold) {
        button.classList.add("sold");
        button.disabled = true;
        return button;
    }

    //* VIP koltuk (en arka 2 sıra): online satılmaz ama gişede satılabilir; farklı renkte gösteriyoruz.
    if (seat.isVip) {
        button.classList.add("vip");
        button.title = `${label} (VIP)`;
    }

    button.setAttribute("aria-pressed", "false");

    button.addEventListener("click", () => {
        const previous = seatsContainer.querySelector(".seat-button.selected");

        if (previous) {
            previous.classList.remove("selected");
            previous.setAttribute("aria-pressed", "false");
        }

        button.classList.add("selected");
        button.setAttribute("aria-pressed", "true");

        selectedSeat = {
            sessionId: session.id,
            seatRow: seat.seatRow,
            seatNumber: seat.seatNumber,
            session: session
        };

        //* Dokümandaki "Seçilen koltuk: C5" yazısı
        selectedSeatMessage.textContent = `Seçilen koltuk: ${label}`;
        ticketForm.hidden = false;
        updatePricePreview();
        ticketMessage.textContent = "";
        customerNameInput.focus();
    });

    return button;
}

// ---------------------------------------------------------------------
// 4) SATIŞ
// ---------------------------------------------------------------------
//* POST /api/tickets ile bileti satar; başarılıysa success.html'e geçer.
//* Satan kullanıcının numarasını göndermiyoruz: backend onu oturum çerezinden alır.
ticketForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!selectedSeat) {
        ticketMessage.textContent = "Önce boş bir koltuk seçiniz.";
        return;
    }

    const customerName = customerNameInput.value.trim();

    if (!customerName) {
        ticketMessage.textContent = "Müşteri adını giriniz.";
        return;
    }

    const seatToSell = selectedSeat;

    sellTicketButton.disabled = true;
    ticketMessage.textContent = "Bilet satılıyor...";

    try {
        const ticket = await api.sellTicket({
            sessionId: seatToSell.sessionId,
            seatRow: seatToSell.seatRow,
            seatNumber: seatToSell.seatNumber,
            customerName: customerName,
            isStudent: isStudentInput.checked
        });

        window.location.assign(
            `/success.html?ticketId=${encodeURIComponent(ticket.id)}`);
    } catch (error) {
        //* Örneğin "Bu koltuk dolu." — başka bir görevli aynı anda satmış olabilir.
        //* Koltuk haritasını yenileyip güncel durumu gösteriyoruz.
        await loadSeats(seatToSell.session);
        ticketMessage.textContent = error.message;
    } finally {
        sellTicketButton.disabled = false;
    }
});

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeTicketPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        ticketContent.hidden = false;

        await loadMovies();

        //* ticket.html?sessionId=5 ile gelindiyse o seansın koltuklarını açar.
        const sessionId = Number(
            new URLSearchParams(window.location.search).get("sessionId"));

        if (Number.isInteger(sessionId) && sessionId > 0) {
            const session = await api.getSession(sessionId);
            await loadSeats(session);
        }
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeTicketPage();
