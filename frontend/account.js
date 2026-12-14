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

        //* Yaklaşan ve iptal süresi geçmemiş biletlerde "İptal" butonu.
        //* Hediye kampanyalı alışverişte biletler sırayla iptal edildiği için buton sadece sıradaki bilette çıkar.
        if (!isPast && booking.canCancel && ticket.canCancelThis) {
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

    //* Hediye kampanyalı biletlerde iptal sırasını açıklayan not
    if (!isPast && booking.canCancel && booking.tickets.some(item => item.isGift)) {
        const giftNote = document.createElement("p");
        giftNote.className = "booking-cancel-info";
        giftNote.textContent =
            "Hediye bilet kampanyasıyla alınan biletler sırayla iptal edilir: önce hediye bilet, sonra ücretli bilet.";
        body.appendChild(giftNote);
    }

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
    const question = ticket.isGift
        ? `${booking.movieTitle} filmi için ${seatLabel(ticket.seatRow, ticket.seatNumber)} hediye bileti iptal edilecek. ` +
          "Hediye bilet olduğu için iade tutarı yoktur."
        : `${booking.movieTitle} filmi için ${seatLabel(ticket.seatRow, ticket.seatNumber)} koltuğu iptal edilecek.`;

    //* Pencereyi aç ve müşterinin seçimini bekle
    const refundMethod = await askRefundMethod(question, booking.paidWithWallet);

    if (!refundMethod) {
        return;   //* Vazgeç
    }

    button.disabled = true;

    try {
        const result = await api.cancelMyTicket(ticket.id, refundMethod);
        await loadAccount();
        accountMessage.classList.remove("is-error");
        accountMessage.textContent = result.message;
    } catch (error) {
        accountMessage.classList.add("is-error");
        accountMessage.textContent = error.message;
        button.disabled = false;
    }
}

//* İptal penceresini açar ve müşterinin seçtiği iade yöntemini döndürür ("Wallet" / "Card").
//* Vazgeçerse null döner. Bakiyeyle alınan biletlerde seçim sorulmaz, iade bakiyeye yapılır.
function askRefundMethod(question, paidWithWallet) {
    const dialog = document.getElementById("refund-dialog");

    document.getElementById("refund-dialog-text").textContent = paidWithWallet
        ? `${question} Bu biletler sinema bakiyesiyle alındığı için iade bakiyenize yapılacak.`
        : question;

    document.getElementById("refund-options").hidden = paidWithWallet;
    dialog.querySelector('input[value="Wallet"]').checked = true;

    //* Promise: pencere kapanınca (close olayı) hangi butona basıldığına göre cevap verir.
    return new Promise(resolve => {
        dialog.addEventListener("close", () => {
            if (dialog.returnValue !== "confirm") {
                resolve(null);
                return;
            }

            resolve(paidWithWallet
                ? "Wallet"
                : dialog.querySelector('input[name="refund-method"]:checked').value);
        }, { once: true });

        dialog.returnValue = "";
        dialog.showModal();
    });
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
    detail.textContent = refund.refundMethod === "Wallet"
        ? `Sinema bakiyesine · ${formatDateTime(refund.cancelledAt)}`
        : `${refund.bankName ?? ""} **** ${refund.cardLast4 ?? "----"} · ${formatDateTime(refund.cancelledAt)}`;

    info.append(title, detail);

    const amount = document.createElement("strong");
    amount.textContent = formatPrice(refund.amount);

    const status = document.createElement("span");
    status.className = refund.status === "Tamamlandı" ? "stock-badge stock-ok" : "stock-badge stock-low";
    status.textContent = refund.refundMethod === "Wallet"
        ? "Bakiyeye eklendi"
        : (refund.status === "Tamamlandı" ? "İade edildi" : "İade bekliyor");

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
    document.getElementById("stat-wallet").textContent = formatPrice(data.walletBalance);

    renderList("upcoming-list", "upcoming-empty", data.upcoming, false);
    renderList("past-list", "past-empty", data.past, true);

    document.getElementById("refund-list").replaceChildren(...data.refunds.map(createRefundItem));
    document.getElementById("refunds-section").hidden = data.refunds.length === 0;
}

// ---------------------------------------------------------------------
// ÖĞRENCİ TARİFESİ
// ---------------------------------------------------------------------
const studentForm = document.getElementById("student-form");
const studentMessage = document.getElementById("student-message");

//* Öğrenci bilgisini gösterir: tanımlıysa okul ve numara, değilse form.
function showStudent(student) {
    document.getElementById("student-active").hidden = !student.isStudent;
    studentForm.hidden = student.isStudent;

    if (student.isStudent) {
        document.getElementById("student-details").textContent =
            `${student.schoolName} · Okul no: ${student.studentNumber} · ` +
            `Tanımlanma: ${formatDateTime(student.studentRegisteredAt)}`;
    }
}

async function loadStudent() {
    const student = await api.getStudent();
    showStudent(student);
}

studentForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const studentNumber = document.getElementById("student-number").value.trim();

    //* Formalite kontrolü (backend de aynı kuralı kontrol eder): tam 10 karakter, harf veya rakam
    if (!/^[A-Za-z0-9]{10}$/.test(studentNumber)) {
        studentMessage.textContent = "Okul numarası 10 karakter olmalı ve sadece harf ve rakam içermelidir.";
        return;
    }

    const confirmed = window.confirm(
        "Öğrenci bilgileriniz bir kez kaydedilir ve sonradan değiştirilemez. Devam etmek istiyor musunuz?");

    if (!confirmed) {
        return;
    }

    const button = document.getElementById("student-button");
    button.disabled = true;
    studentMessage.textContent = "";

    try {
        const student = await api.registerStudent({
            schoolName: document.getElementById("school-name").value.trim(),
            studentNumber: studentNumber
        });

        showStudent(student);
        studentMessage.textContent = "Öğrenci tarifeniz tanımlandı. Bundan sonraki biletleriniz %15 indirimli.";
    } catch (error) {
        studentMessage.textContent = error.message;
    } finally {
        button.disabled = false;
    }
});

async function initializeAccountPage() {
    try {
        const user = await api.getCurrentUser();

        if (user.role !== "Customer") {
            window.location.replace("/index.html");
            return;
        }

        accountGreeting.textContent = `Merhaba, ${user.fullName}`;
        accountEmail.textContent = user.username;

        await Promise.all([loadAccount(), loadStudent()]);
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
