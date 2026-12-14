//* staff.js — Personel denetimi (sadece Süper Admin)
//* 1) Seçilen tarih aralığında bütün personelin cirosu tablo hâlinde listelenir.
//* 2) "İncele" butonuyla bir personel seçilince o personelin sattığı biletler,
//*    ürünler ve bütün işlem geçmişi (iptaller dahil) gösterilir.
//* 3) Sağdaki formdan yeni personel hesabı açılır.

const welcomeMessage = document.getElementById("welcome-message");
const staffContent = document.getElementById("staff-content");
const pageMessage = document.getElementById("page-message");

const rangeForm = document.getElementById("range-form");
const rangeFromInput = document.getElementById("range-from");
const rangeToInput = document.getElementById("range-to");
const rangeButton = document.getElementById("range-button");
const rangeMessage = document.getElementById("range-message");

const staffBody = document.getElementById("staff-body");
const staffMessage = document.getElementById("staff-message");

const staffForm = document.getElementById("staff-form");
const saveStaffButton = document.getElementById("save-staff-button");
const staffFormMessage = document.getElementById("staff-form-message");

const detailSection = document.getElementById("detail-section");

//* Şu an detayı açık olan personelin numarası (tarih değişince detay da yenilensin diye)
let selectedStaffId = null;

// ---------------------------------------------------------------------
// TARİH YARDIMCILARI (muhasebe sayfasıyla aynı)
// ---------------------------------------------------------------------
function quickRange(name) {
    const today = new Date();

    if (name === "today") {
        return [todayAsDateString(), todayAsDateString()];
    }

    const monthOffset = name === "last-month" ? -1 : 0;
    const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const last = new Date(today.getFullYear(), today.getMonth() + monthOffset + 1, 0);

    return [toDateKey(first), toDateKey(last)];
}

function setRange([from, to]) {
    rangeFromInput.value = from;
    rangeToInput.value = to;
}

//* Tablo hücresi oluşturan küçük yardımcı
function cell(text, className) {
    const td = document.createElement("td");
    td.textContent = text;

    if (className) {
        td.className = className;
    }

    return td;
}

//* Tablo boşsa tek satırlık "kayıt yok" mesajı ekler
function emptyRow(tbody, columnCount, text) {
    const row = document.createElement("tr");
    const td = cell(text, "muted");
    td.colSpan = columnCount;
    row.appendChild(td);
    tbody.appendChild(row);
}

// ---------------------------------------------------------------------
// PERSONEL KARŞILAŞTIRMA TABLOSU
// ---------------------------------------------------------------------
async function loadStaffList() {
    const list = await api.getStaffSummaries(rangeFromInput.value, rangeToInput.value);

    staffBody.replaceChildren();

    if (list.length === 0) {
        emptyRow(staffBody, 6, "Henüz personel yok.");
        staffMessage.textContent = "";
        return;
    }

    //* En yüksek ciroya göre çubuk genişliği hesaplanır (en çok satan %100).
    const maxRevenue = Math.max(...list.map(item => item.totalRevenue), 0);

    for (const item of list) {
        const row = document.createElement("tr");

        if (item.id === selectedStaffId) {
            row.className = "selected-row";
        }

        //* Ad + rol etiketi
        const nameCell = document.createElement("td");
        const name = document.createElement("strong");
        name.textContent = item.fullName;
        const role = document.createElement("span");
        role.className = "role-badge";
        role.textContent = item.role === "Admin" ? "Süper Admin" : "Personel";
        nameCell.append(name, " ", role);

        //* Toplam ciro + küçük oran çubuğu
        const totalCell = document.createElement("td");
        const total = document.createElement("strong");
        total.textContent = formatPrice(item.totalRevenue);
        const bar = document.createElement("span");
        bar.className = "staff-revenue-bar";
        bar.style.width = maxRevenue > 0 ? `${(item.totalRevenue / maxRevenue) * 100}%` : "0%";
        totalCell.append(total, bar);

        const actionCell = document.createElement("td");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "small-button";
        button.textContent = "İncele";
        button.addEventListener("click", () => showDetail(item.id));
        actionCell.appendChild(button);

        row.append(
            nameCell,
            cell(`${item.ticketCount} adet · ${formatPrice(item.ticketRevenue)}`),
            cell(`${item.productQuantity} adet · ${formatPrice(item.productRevenue)}`),
            totalCell,
            cell(String(item.cancelCount), item.cancelCount > 0 ? "cancel-count" : ""),
            actionCell
        );

        staffBody.appendChild(row);
    }

    const grandTotal = list.reduce((sum, item) => sum + item.totalRevenue, 0);
    staffMessage.textContent = `${list.length} personel · dönem toplam cirosu ${formatPrice(grandTotal)}`;
}

// ---------------------------------------------------------------------
// SEÇİLEN PERSONELİN DETAYI
// ---------------------------------------------------------------------
async function showDetail(staffId) {
    selectedStaffId = staffId;

    const detail = await api.getStaffDetail(staffId, rangeFromInput.value, rangeToInput.value);
    const summary = detail.summary;

    document.getElementById("detail-heading").textContent = `${summary.fullName} — detay`;
    document.getElementById("detail-subtitle").textContent =
        `Kullanıcı adı: ${summary.username} · ` +
        (summary.lastActivityAt ? `Son işlem: ${formatDateTime(summary.lastActivityAt)}` : "Bu dönemde işlem yok");

    document.getElementById("detail-ticket-revenue").textContent = formatPrice(summary.ticketRevenue);
    document.getElementById("detail-ticket-note").textContent = `${summary.ticketCount} bilet`;
    document.getElementById("detail-product-revenue").textContent = formatPrice(summary.productRevenue);
    document.getElementById("detail-product-note").textContent = `${summary.productQuantity} ürün`;
    document.getElementById("detail-total").textContent = formatPrice(summary.totalRevenue);
    document.getElementById("detail-cancel-note").textContent = `${summary.cancelCount} iptal`;

    renderTickets(detail.tickets);
    renderProducts(detail.productSales);
    renderActivities(detail.activities);

    detailSection.hidden = false;

    //* Tablodaki seçili satırı vurgula
    await loadStaffList();
    detailSection.scrollIntoView({ behavior: "smooth", block: "start" });
}

function renderTickets(tickets) {
    const body = document.getElementById("detail-tickets");
    body.replaceChildren();

    if (tickets.length === 0) {
        emptyRow(body, 6, "Bu dönemde bilet satışı yok.");
        return;
    }

    for (const ticket of tickets) {
        const row = document.createElement("tr");
        row.append(
            cell(formatDateTime(ticket.soldAt)),
            cell(ticket.movieTitle),
            cell(`${ticket.hallName} · ${formatDateTime(ticket.sessionStartTime)}`),
            cell(ticket.seat),
            cell(ticket.customerName),
            cell(formatPrice(ticket.salePrice))
        );
        body.appendChild(row);
    }
}

function renderProducts(sales) {
    const body = document.getElementById("detail-products");
    body.replaceChildren();

    if (sales.length === 0) {
        emptyRow(body, 4, "Bu dönemde ürün satışı yok.");
        return;
    }

    for (const sale of sales) {
        const row = document.createElement("tr");
        row.append(
            cell(formatDateTime(sale.soldAt)),
            cell(sale.productName),
            cell(String(sale.quantity)),
            cell(formatPrice(sale.totalPrice))
        );
        body.appendChild(row);
    }
}

function renderActivities(activities) {
    const body = document.getElementById("detail-activities");
    body.replaceChildren();

    if (activities.length === 0) {
        emptyRow(body, 4, "Bu dönemde kayıtlı işlem yok.");
        return;
    }

    for (const activity of activities) {
        const row = document.createElement("tr");

        //* İptaller kırmızı etiketle gösterilir; Süper Admin hemen fark etsin.
        const actionCell = document.createElement("td");
        const badge = document.createElement("span");
        const isCancel = activity.action.endsWith("Cancel");
        badge.className = isCancel ? "stock-badge stock-low" : "stock-badge stock-ok";
        badge.textContent = activity.actionLabel;
        actionCell.appendChild(badge);

        row.append(
            cell(formatDateTime(activity.createdAt)),
            actionCell,
            cell(activity.description),
            cell(formatPrice(activity.amount))
        );
        body.appendChild(row);
    }
}

//* Sekme butonları: tıklanan sekmenin tablosu görünür, diğerleri gizlenir.
document.querySelectorAll(".tab-button").forEach(button => {
    button.addEventListener("click", () => {
        document.querySelectorAll(".tab-button").forEach(other => {
            other.setAttribute("aria-selected", String(other === button));
        });

        document.querySelectorAll(".tab-panel").forEach(panel => {
            panel.hidden = panel.id !== `tab-${button.dataset.tab}`;
        });
    });
});

// ---------------------------------------------------------------------
// TARİH ARALIĞI
// ---------------------------------------------------------------------
async function showRange() {
    rangeButton.disabled = true;
    rangeMessage.textContent = "Yükleniyor...";

    try {
        await loadStaffList();

        if (selectedStaffId !== null) {
            await showDetail(selectedStaffId);
        }

        rangeMessage.textContent = "";
    } catch (error) {
        rangeMessage.textContent = error.message;
    } finally {
        rangeButton.disabled = false;
    }
}

rangeForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await showRange();
});

document.querySelectorAll("[data-range]").forEach(button => {
    button.addEventListener("click", async () => {
        setRange(quickRange(button.dataset.range));
        await showRange();
    });
});

// ---------------------------------------------------------------------
// YENİ PERSONEL
// ---------------------------------------------------------------------
staffForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    saveStaffButton.disabled = true;
    staffFormMessage.textContent = "";

    try {
        const created = await api.createStaff({
            fullName: document.getElementById("staff-fullname").value.trim(),
            username: document.getElementById("staff-username").value.trim(),
            password: document.getElementById("staff-password").value
        });

        staffForm.reset();
        staffFormMessage.textContent = `${created.fullName} personel olarak eklendi. Kullanıcı adı: ${created.username}`;
        await loadStaffList();
    } catch (error) {
        staffFormMessage.textContent = error.message;
    } finally {
        saveStaffButton.disabled = false;
    }
});

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeStaffPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        staffContent.hidden = false;

        setRange(quickRange("this-month"));
        await showRange();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeStaffPage();
