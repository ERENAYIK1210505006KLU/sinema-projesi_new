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
