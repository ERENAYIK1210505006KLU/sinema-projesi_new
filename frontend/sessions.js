//* Filmleri ve salonları backendden alarak seçim kutularını doldurur.
//* Mevcut seansları tarih, salon ve fiyat bilgileriyle listeler.
//* Form gönderildiğinde seçilen bilgileri POST /api/sessions adresine yollar.
//* Geçmiş tarih ve geçersiz fiyat girişlerini kontrol eder.
//* Seans çakışması gibi backend hatalarını ekranda gösterir.
// *Başarılı kayıttan sonra formu temizler ve seans listesini yeniler.

const welcomeMessage = document.getElementById("welcome-message");
const sessionsContent = document.getElementById("sessions-content");
const pageMessage = document.getElementById("page-message");

const sessionForm = document.getElementById("session-form");
const movieSelect = document.getElementById("session-movie");
const hallSelect = document.getElementById("session-hall");
const startTimeInput = document.getElementById("session-start-time");
const priceInput = document.getElementById("session-price");
const saveButton = document.getElementById("save-session-button");
const formMessage = document.getElementById("session-form-message");

const sessionsList = document.getElementById("sessions-list");
const sessionsMessage = document.getElementById("sessions-message");
const endHint = document.getElementById("session-end-hint");

//* Film numarasından filme ulaşmak için (süre ve afiş bilgisi lazım).
//* Map, "anahtar → değer" şeklinde hızlı arama yapan bir JavaScript yapısıdır.
let moviesById = new Map();

function fillSelect(select, items, placeholder, getLabel) {
    select.replaceChildren();

    const placeholderOption = document.createElement("option");
    placeholderOption.value = "";
    placeholderOption.textContent = placeholder;
    select.appendChild(placeholderOption);

    for (const item of items) {
        const option = document.createElement("option");

        option.value = item.id;
        option.textContent = getLabel(item);

        select.appendChild(option);
    }

    select.disabled = items.length === 0;
}

async function loadFormOptions() {
    const [movies, halls] = await Promise.all([
        api.getMovies(),
        api.getHalls()
    ]);

    moviesById = new Map(movies.map(movie => [movie.id, movie]));

    fillSelect(
        movieSelect,
        movies,
        "Film seçiniz",
        movie => `${movie.title} — ${movie.durationMinutes} dakika`
    );

    fillSelect(
        hallSelect,
        halls,
        "Salon seçiniz",
        hall =>
            `${hall.name} — ${hall.rowCount * hall.seatsPerRow} koltuk`
    );

    saveButton.disabled = movies.length === 0 || halls.length === 0;

    if (saveButton.disabled) {
        formMessage.textContent =
            "Seans oluşturmak için önce film ve salon eklemelisiniz.";
    }
}

//* Seçilen film ve başlangıç saatine göre seansın bitiş saatini gösterir.
//* Aynı salonda seanslar çakışamadığı için bitiş saatini bilmek işe yarar.
function updateEndHint() {
    const movie = moviesById.get(Number(movieSelect.value));
    const start = new Date(startTimeInput.value);

    if (!movie || Number.isNaN(start.getTime())) {
        endHint.textContent = "";
        return;
    }

    const end = new Date(start.getTime() + movie.durationMinutes * 60000);
    endHint.textContent =
        `Bitiş: ${formatTime(end)} (${movie.durationMinutes} dakika)`;
}

movieSelect.addEventListener("change", updateEndHint);
startTimeInput.addEventListener("input", updateEndHint);

async function loadSessions() {
    sessionsMessage.textContent = "Seanslar yükleniyor...";

    //* Tarih seçilmişse backende date parametresi gönderir.
    //* Tarih alanı boşsa bütün seansları getirir.
    //* Örnek istek: /api/sessions?date=2026-11-02
    const selectedDate =
        document.getElementById("session-filter-date").value;

    const sessions = await api.getSessions(selectedDate);
    sessionsList.replaceChildren();

    //* Seansları güne göre gruplar: { "2026-11-02": [seans, seans], ... }
    //* Backend seansları zaten saate göre sıralı gönderiyor.
    const sessionsByDay = new Map();

    for (const session of sessions) {
        const dayKey = toDateKey(session.startTime);

        if (!sessionsByDay.has(dayKey)) {
            sessionsByDay.set(dayKey, []);
        }

        sessionsByDay.get(dayKey).push(session);
    }

    for (const [dayKey, daySessions] of sessionsByDay) {
        const dayItem = document.createElement("li");
        dayItem.className = "session-day";

        const heading = document.createElement("h3");
        heading.textContent = formatDayHeading(dayKey);

        const rows = document.createElement("ul");
        rows.className = "session-rows";

        for (const session of daySessions) {
            rows.appendChild(createSessionRow(session));
        }

        dayItem.append(heading, rows);
        sessionsList.appendChild(dayItem);
    }

    sessionsMessage.textContent = sessions.length === 0
        ? "Bu tarihte seans yok. Soldaki formdan yeni seans ekleyebilirsiniz."
        : `${sessions.length} seans listelendi.`;
}

//* Tek bir seans satırı:  [20:00–22:15]  [afiş]  Film adı / Salon, fiyat  [Bilet sat] [Sil]
function createSessionRow(session) {
    const movie = moviesById.get(session.movieId);
    const start = new Date(session.startTime);
    const isPast = start <= new Date();

    const row = document.createElement("li");
    row.className = isPast ? "session-row is-past" : "session-row";

    // --- Saat aralığı
    const time = document.createElement("div");
    time.className = "session-time";

    const startText = document.createElement("strong");
    startText.textContent = formatTime(start);
    time.appendChild(startText);

    if (movie) {
        const end = new Date(start.getTime() + movie.durationMinutes * 60000);
        const endText = document.createElement("span");
        endText.textContent = `– ${formatTime(end)}`;
        time.appendChild(endText);
    }

    // --- Küçük afiş
    const poster = createPosterElement({
        title: session.movieTitle,
        posterUrl: movie?.posterUrl
    }, "session-poster");

    // --- Film, salon, fiyat
    const info = document.createElement("div");
    info.className = "session-info";

    const title = document.createElement("strong");
    title.textContent = session.movieTitle;

    const details = document.createElement("span");
    details.textContent = `${session.hallName}, ${formatPrice(session.price)}`;

    info.append(title, details);

    // --- İşlemler
    const actions = document.createElement("div");
    actions.className = "session-actions";

    if (isPast) {
        const badge = document.createElement("span");
        badge.className = "session-badge";
        badge.textContent = "Geçti";
        actions.appendChild(badge);
    } else {
        const sellLink = document.createElement("a");
        sellLink.className = "button-link small-button";
        sellLink.href = `ticket.html?sessionId=${session.id}`;
        sellLink.textContent = "Bilet sat";
        actions.appendChild(sellLink);
    }

    //* Silme butonu: kullanıcı onaylarsa DELETE isteği gönderir.
    //* Seansa bilet satılmışsa backend silmeyi reddeder ve mesajı gösteririz.
    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Sil";
    deleteButton.className = "small-button danger";

    deleteButton.addEventListener("click", async () => {
        const confirmed = window.confirm(
            `${session.movieTitle} — ${formatDateTime(session.startTime)} ` +
            "seansını silmek istiyor musunuz?"
        );

        if (!confirmed) {
            return;
        }

        deleteButton.disabled = true;

        try {
            await api.deleteSession(session.id);
        } catch (error) {
            sessionsMessage.textContent = error.message;
            deleteButton.disabled = false;
            return;
        }

        try {
            await loadSessions();
            sessionsMessage.textContent += " Seans silindi.";
        } catch (error) {
            sessionsMessage.textContent =
                "Seans silindi ancak liste yenilenemedi. Sayfayı yenileyiniz.";
        }
    });

    actions.appendChild(deleteButton);

    row.append(time, poster, info, actions);
    return row;
}

async function initializeSessionsPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        sessionsContent.hidden = false;

        await loadFormOptions();
        await loadSessions();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        pageMessage.textContent = error.message;
    }
}

sessionForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (saveButton.disabled) {
        return;
    }

    const movieId = Number(movieSelect.value);
    const hallId = Number(hallSelect.value);
    const startTime = startTimeInput.value;
    const price = Number(priceInput.value);

    if (
        !Number.isInteger(movieId) ||
        movieId < 1 ||
        !Number.isInteger(hallId) ||
        hallId < 1
    ) {
        formMessage.textContent = "Film ve salon seçiniz.";
        return;
    }

    const startDate = new Date(startTime);

    if (
        !startTime ||
        Number.isNaN(startDate.getTime()) ||
        startDate <= new Date()
    ) {
        formMessage.textContent =
            "Gelecekte bir başlangıç tarihi ve saati seçiniz.";
        return;
    }

    if (!Number.isFinite(price) || price <= 0) {
        formMessage.textContent = "Bilet fiyatı 0'dan büyük olmalıdır.";
        return;
    }

    saveButton.disabled = true;
    formMessage.textContent = "Seans kaydediliyor...";

    try {
        await api.createSession({
            movieId,
            hallId,
            startTime,
            price
        });
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        formMessage.textContent = error.message;
        return;
    } finally {
        saveButton.disabled = false;
    }

    sessionForm.reset();
    updateEndHint();
    formMessage.textContent = "Seans başarıyla kaydedildi.";

    try {
        await loadSessions();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        sessionsMessage.textContent =
            "Seans kaydedildi ancak liste yenilenemedi. Sayfayı yenileyiniz.";
    }
});

initializeSessionsPage();

//* Seçilen tarihe göre seans listesini yeniler.
//* Tüm seansları göster butonuna basıldığında tarihi temizler
async function refreshFilteredSessions() {
    try {
        await loadSessions();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        sessionsMessage.textContent = error.message;
    }
}

document.getElementById("session-filter-form")
    .addEventListener("submit", async (event) => {
        event.preventDefault();

        await refreshFilteredSessions();
    });

document.getElementById("clear-session-filter")
    .addEventListener("click", async () => {
        document.getElementById("session-filter-date").value = "";

        await refreshFilteredSessions();
    });