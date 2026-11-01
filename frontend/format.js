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
function createPosterElement(movie) {
    const placeholder = document.createElement("div");
    placeholder.className = "poster poster-placeholder";
    placeholder.textContent = movie.title || "Afiş";
    placeholder.style.setProperty("--poster-hue", titleToHue(movie.title || ""));
    placeholder.setAttribute("aria-hidden", "true");

    if (!movie.posterUrl) {
        return placeholder;
    }

    const image = document.createElement("img");
    image.className = "poster";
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
