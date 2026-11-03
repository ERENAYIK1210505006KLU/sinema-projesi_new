//* =====================================================================
//* visitor.js — Ziyaretçi ekranı (lobi ekranı)
//* 1) GET /api/visitor/program ile bugünün başlamamış seanslarını alır.
//* 2) Her film için afiş, ad, tür/süre ve seans "kutucukları" çizer.
//* 3) Her dakika programı yeniler, saati de sürekli günceller.
//* Bugün başka seans kalmadıysa otomatik olarak yarının programını gösterir.
//* =====================================================================

const visitorDay = document.getElementById("visitor-day");
const visitorClock = document.getElementById("visitor-clock");
const visitorMessage = document.getElementById("visitor-message");
const visitorMovies = document.getElementById("visitor-movies");
const visitorUpdated = document.getElementById("visitor-updated");
const fullscreenButton = document.getElementById("fullscreen-button");

//* Programın kaç milisaniyede bir yenileneceği (60.000 ms = 1 dakika)
const REFRESH_INTERVAL = 60 * 1000;

//* Boş koltuk sayısı bu sayıya eşit veya azsa "Son X koltuk" diye uyarı gösterilir.
const LOW_SEAT_LIMIT = 10;

// ---------------------------------------------------------------------
// SAAT
// ---------------------------------------------------------------------
function updateClock() {
    const now = new Date();
    visitorClock.textContent = formatTime(now);
    visitorClock.dateTime = now.toISOString();
}

// ---------------------------------------------------------------------
// PROGRAM
// ---------------------------------------------------------------------

//* Yarının tarihini "YYYY-AA-GG" biçiminde verir.
function tomorrowAsDateString() {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return toDateKey(tomorrow);
}

async function loadProgram() {
    try {
        //* Önce bugün; bugün başlamamış seans kalmadıysa yarın.
        let program = await api.getVisitorProgram();

        if (program.movies.length === 0) {
            program = await api.getVisitorProgram(tomorrowAsDateString());
        }

        renderProgram(program);
        visitorUpdated.textContent = `Son güncelleme: ${formatTime(new Date())}`;
    } catch (error) {
        //* İnternet/sunucu bir anlığına giderse eski liste ekranda kalsın,
        //* sadece altta küçük bir uyarı görünsün. Bir dakika sonra tekrar denenir.
        visitorUpdated.textContent = "Program şu an güncellenemiyor, birazdan tekrar denenecek.";

        if (visitorMovies.childElementCount === 0) {
            visitorMessage.textContent = error.message;
            visitorMessage.hidden = false;
        }
    }
}

function renderProgram(program) {
    const dayKey = toDateKey(program.date);

    //* "Bugün, 3 Kasım Salı" → başlıkta "Bugün, 3 Kasım Salı"
    visitorDay.textContent = formatDayHeading(dayKey);

    visitorMovies.replaceChildren();

    if (program.movies.length === 0) {
        visitorMessage.textContent = "Şu an planlanmış seans bulunmuyor.";
        visitorMessage.hidden = false;
        return;
    }

    visitorMessage.hidden = true;

    for (const movie of program.movies) {
        visitorMovies.appendChild(createMovieRow(movie));
    }
}

//* Tek film satırı:  [afiş]  Film adı
//*                          Dram · 135 dakika
//*                          [20:00 Salon 1 ...] [22:30 Salon 2 ...]
function createMovieRow(movie) {
    const item = document.createElement("li");
    item.className = "visitor-movie";

    const poster = createPosterElement(movie, "visitor-poster");

    const body = document.createElement("div");
    body.className = "visitor-movie-body";

    const title = document.createElement("h2");
    title.textContent = movie.title;

    const meta = document.createElement("p");
    meta.className = "visitor-movie-meta";
    meta.textContent = `${movie.genre} · ${movie.durationMinutes} dakika`;

    const times = document.createElement("ul");
    times.className = "visitor-times";

    for (const session of movie.sessions) {
        times.appendChild(createSessionChip(session));
    }

    body.append(title, meta, times);
    item.append(poster, body);
    return item;
}

//* Koltuk durumuna göre CSS sınıfı ve yazı:
//*   0 boş koltuk          → "Dolu"            (kırmızı)
//*   1–10 boş koltuk       → "Son 4 koltuk"    (kehribar)
//*   10'dan fazla          → "42 boş koltuk"   (yeşil)
function seatStatus(availableSeats) {
    if (availableSeats === 0) {
        return { className: "status-full", text: "Dolu" };
    }

    if (availableSeats <= LOW_SEAT_LIMIT) {
        return { className: "status-low", text: `Son ${availableSeats} koltuk` };
    }

    return { className: "status-free", text: `${availableSeats} boş koltuk` };
}

function createSessionChip(session) {
    const status = seatStatus(session.availableSeats);

    const chip = document.createElement("li");
    chip.className = `visitor-time ${status.className}`;

    const time = document.createElement("strong");
    time.textContent = formatTime(session.startTime);

    const hall = document.createElement("span");
    hall.className = "visitor-time-hall";
    hall.textContent = `${session.hallName} · ${formatPrice(session.price)}`;

    const seats = document.createElement("span");
    seats.className = "visitor-time-seats";
    seats.textContent = status.text;

    chip.append(time, hall, seats);
    return chip;
}

// ---------------------------------------------------------------------
// TAM EKRAN
// ---------------------------------------------------------------------
fullscreenButton.addEventListener("click", () => {
    document.documentElement.requestFullscreen?.();
});

//* Tam ekrana girince buton gizlenir, ESC ile çıkınca tekrar görünür.
document.addEventListener("fullscreenchange", () => {
    fullscreenButton.hidden = Boolean(document.fullscreenElement);
});

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
updateClock();
setInterval(updateClock, 1000);

loadProgram();
setInterval(loadProgram, REFRESH_INTERVAL);
