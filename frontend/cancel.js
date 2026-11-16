//* =====================================================================
//* cancel.js — Bilet numarasıyla iptal (misafir)
//* 1) Bilet numarası + e-posta → POST /api/shop/tickets/lookup → bilet bilgileri, iade tutarı
//* 2) "Bileti iptal et" → onay → POST /api/shop/tickets/cancel → iade mesajı
//* Kampanyalı alışverişte aynı alışverişin bütün biletleri birlikte iptal olur (backend kuralı).
//* =====================================================================

const lookupForm = document.getElementById("lookup-form");
const lookupButton = document.getElementById("lookup-button");
const lookupMessage = document.getElementById("lookup-message");
const codeInput = document.getElementById("ticket-code");
const emailInput = document.getElementById("ticket-email");

const detailsSection = document.getElementById("ticket-details");
const cancelButton = document.getElementById("cancel-button");
const detailWarning = document.getElementById("detail-warning");
const doneSection = document.getElementById("cancel-done");

//* Bulunan biletin numarası ve e-postası (iptal isteğinde tekrar gönderilir)
let foundTicket = null;

//* 1) BİLETİ BUL
lookupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const code = codeInput.value.trim();
    const email = emailInput.value.trim();

    lookupButton.disabled = true;
    lookupMessage.textContent = "";
    detailsSection.hidden = true;

    try {
        const ticket = await api.lookupTicket(code, email);
        foundTicket = { code, email };
        showDetails(ticket);
    } catch (error) {
        lookupMessage.textContent = error.message;
    } finally {
        lookupButton.disabled = false;
    }
});

//* Bilet bilgilerini, iade tutarını ve iptal edilebilir olup olmadığını gösterir.
function showDetails(ticket) {
    document.getElementById("detail-movie").textContent = ticket.movieTitle;
    document.getElementById("detail-session").textContent =
        `${ticket.hallName} · ${formatDayHeading(toDateKey(ticket.startTime))}, ${formatTime(ticket.startTime)} · ` +
        `${ticket.customerName}`;

    const list = document.getElementById("detail-tickets");
    list.replaceChildren();

    for (const item of ticket.tickets) {
        const row = document.createElement("li");

        const seat = document.createElement("span");
        seat.textContent = `Koltuk ${seatLabel(item.seatRow, item.seatNumber)} · ${formatPrice(item.salePrice)}`;

        const code = document.createElement("strong");
        code.textContent = item.code;

        row.append(seat, code);
        list.appendChild(row);
    }

    //* Kampanyalı alışverişte bütün biletlerin birlikte iptal olacağını açıkça söylüyoruz.
    const campaign = document.getElementById("detail-campaign");
    campaign.hidden = !ticket.campaignName;

    if (ticket.campaignName) {
        campaign.textContent =
            `Bu biletler "${ticket.campaignName}" kampanyasıyla birlikte alındığı için hepsi birlikte iptal edilir.`;
    }

    document.getElementById("detail-refund").textContent = formatPrice(ticket.refundAmount);
    document.getElementById("detail-card").textContent = ticket.refundMethod === "Wallet"
        ? "Bilet sinema bakiyesiyle alındığı için iade bakiyenize yapılacaktır."
        : (ticket.cardLast4
            ? `İade, ödeme yaptığınız ${ticket.bankName} **** ${ticket.cardLast4} numaralı karta yapılacaktır.`
            : "");

    if (ticket.canCancel) {
        detailWarning.textContent =
            `Son iptal zamanı: ${formatDayHeading(toDateKey(ticket.cancelDeadline))}, ${formatTime(ticket.cancelDeadline)}`;
        detailWarning.classList.remove("is-error");
    } else {
        detailWarning.textContent = ticket.message;
        detailWarning.classList.add("is-error");
    }

    cancelButton.hidden = !ticket.canCancel;
    detailsSection.hidden = false;
}

//* 2) İPTAL ET
cancelButton.addEventListener("click", async () => {
    const confirmed = window.confirm("Biletleriniz iptal edilecek. Bu işlem geri alınamaz. Devam etmek istiyor musunuz?");

    if (!confirmed || !foundTicket) {
        return;
    }

    cancelButton.disabled = true;

    try {
        const result = await api.cancelTicketByCode(foundTicket.code, foundTicket.email);

        document.getElementById("done-seats").textContent = `İptal edilen koltuklar: ${result.seats.join(", ")}`;
        document.getElementById("done-message").textContent = result.message;

        lookupForm.hidden = true;
        detailsSection.hidden = true;
        doneSection.hidden = false;
    } catch (error) {
        detailWarning.textContent = error.message;
        detailWarning.classList.add("is-error");
        cancelButton.disabled = false;
    }
});
