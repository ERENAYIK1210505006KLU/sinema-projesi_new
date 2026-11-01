//* =====================================================================
//* format.js — Birden fazla sayfada kullanılan küçük yardımcı fonksiyonlar.
//* Tarih, saat, para ve koltuk yazımı her sayfada aynı görünsün diye
//* tek bir yerde tanımlanır.
//* =====================================================================

const currencyFormatter = new Intl.NumberFormat("tr-TR", {
    style: "currency",
    currency: "TRY"
});

//* 180 → "₺180,00"
function formatPrice(value) {
    return currencyFormatter.format(value);
}

//* "2026-11-02T20:00:00" → "02.11.2026 20:00"
function formatDateTime(value) {
    return new Date(value).toLocaleString("tr-TR", {
        dateStyle: "short",
        timeStyle: "short"
    });
}

//* "2026-11-02T20:00:00" → "20:00"
function formatTime(value) {
    return new Date(value).toLocaleTimeString("tr-TR", {
        hour: "2-digit",
        minute: "2-digit"
    });
}

//* Bugünün tarihini <input type="date"> ve API'nin beklediği
//* "YYYY-AA-GG" biçiminde verir. toISOString() kullanmıyoruz çünkü
//* o UTC'ye çevirir ve gece yarısına yakın saatlerde bir önceki günü verebilir.
function todayAsDateString() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");

    return `${now.getFullYear()}-${month}-${day}`;
}

//* ("C", 5) → "C5"
function seatLabel(seatRow, seatNumber) {
    return `${seatRow}${seatNumber}`;
}

//* Film afişi elemanı oluşturur.
//* posterUrl varsa resmi gösterir; yoksa (veya resim açılamazsa)
//* film adının yazdığı renkli bir "afiş" gösterir.
//* Renk, film adından hesaplanır: aynı film hep aynı renkte görünür.
//* extraClass verilirse (ör. "session-poster") hem resme hem yedek afişe eklenir.
function createPosterElement(movie, extraClass = "") {
    const placeholder = document.createElement("div");
    placeholder.className = `poster poster-placeholder ${extraClass}`.trim();
    placeholder.textContent = movie.title || "Afiş";
    placeholder.style.setProperty("--poster-hue", titleToHue(movie.title || ""));
    placeholder.setAttribute("aria-hidden", "true");

    if (!movie.posterUrl) {
        return placeholder;
    }

    const image = document.createElement("img");
    image.className = `poster ${extraClass}`.trim();
    image.src = movie.posterUrl;
    image.alt = `${movie.title} afişi`;
    image.loading = "lazy";

    //* Adres yanlışsa veya resim silinmişse, kırık resim yerine yedek afiş gösterilir.
    image.addEventListener("error", () => image.replaceWith(placeholder));

    return image;
}

//* Yedek afiş için temaya uyan renk tonları: mor, bordo, kiremit,
//* çelik mavisi, petrol yeşili, kahve.
const POSTER_HUES = [265, 340, 15, 210, 175, 35];

//* Film adını bu paletteki bir renge çevirir (FNV-1a özet algoritması).
//* Aynı ad her zaman aynı rengi verir.
function titleToHue(text) {
    let hash = 2166136261;

    for (const character of text) {
        hash ^= character.codePointAt(0);
        hash = Math.imul(hash, 16777619) >>> 0;
    }

    return POSTER_HUES[hash % POSTER_HUES.length];
}

//* Salonun küçük koltuk planını çizer: her nokta bir koltuk, altta perde çizgisi.
//* Salon listesinde ve salon formundaki önizlemede kullanılır.
function createHallMap(rowCount, seatsPerRow) {
    const map = document.createElement("div");
    map.className = "hall-map";
    map.setAttribute("aria-hidden", "true");

    //* Plan her salonda aynı kutuya (yaklaşık 100×70 px) sığsın diye
    //* nokta boyutunu sıra ve koltuk sayısına göre hesaplıyoruz.
    const cell = Math.min(100 / seatsPerRow, 70 / rowCount, 14);
    const seats = document.createElement("div");
    seats.className = "hall-map-seats";
    seats.style.gridTemplateColumns = `repeat(${seatsPerRow}, ${cell * 0.7}px)`;
    seats.style.gap = `${cell * 0.3}px`;

    for (let index = 0; index < rowCount * seatsPerRow; index++) {
        seats.appendChild(document.createElement("span"));
    }

    const screen = document.createElement("div");
    screen.className = "hall-map-screen";

    map.append(seats, screen);
    return map;
}

//* "2026-11-02T20:00:00" → "2026-11-02" (yerel tarihe göre gün anahtarı)
function toDateKey(value) {
    const date = new Date(value);
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${date.getFullYear()}-${month}-${day}`;
}

//* Gün başlığı: "Bugün", "Yarın" veya "4 Kasım Çarşamba"
function formatDayHeading(dateKey) {
    const date = new Date(`${dateKey}T00:00:00`);
    const longText = date.toLocaleDateString("tr-TR", {
        day: "numeric",
        month: "long",
        weekday: "long"
    });

    const today = todayAsDateString();
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (dateKey === today) {
        return `Bugün, ${longText}`;
    }

    if (dateKey === toDateKey(tomorrow)) {
        return `Yarın, ${longText}`;
    }

    return longText;
}
