//* =====================================================================
//* accounting.js — Muhasebe sayfası
//* 1) Tarih aralığı seçilir (açılışta "bu ay").
//* 2) GET /api/accounting/summary → gelir, gider, net kâr, kategori dağılımı, günlük özet
//* 3) GET /api/expenses           → aralıktaki gider listesi
//* 4) Formdan gider eklenir / düzenlenir; listeden silinir. Her değişiklikten sonra
//*    hem liste hem özet yenilenir, böylece kutulardaki rakamlar hep güncel kalır.
//* =====================================================================

const welcomeMessage = document.getElementById("welcome-message");
const accountingContent = document.getElementById("accounting-content");
const pageMessage = document.getElementById("page-message");

const rangeForm = document.getElementById("range-form");
const rangeFromInput = document.getElementById("range-from");
const rangeToInput = document.getElementById("range-to");
const rangeButton = document.getElementById("range-button");
const rangeMessage = document.getElementById("range-message");

const expenseForm = document.getElementById("expense-form");
const expenseFormHeading = document.getElementById("expense-form-heading");
const expenseTitleInput = document.getElementById("expense-title");
const expenseCategorySelect = document.getElementById("expense-category");
const expenseAmountInput = document.getElementById("expense-amount");
const expenseDateInput = document.getElementById("expense-date");
const expenseNoteInput = document.getElementById("expense-note");
const saveExpenseButton = document.getElementById("save-expense-button");
const expenseFormMessage = document.getElementById("expense-form-message");

const categoryBars = document.getElementById("category-bars");
const categoryMessage = document.getElementById("category-message");
const expensesBody = document.getElementById("expenses-body");
const expensesMessage = document.getElementById("expenses-message");
const dailyBody = document.getElementById("daily-body");

// ---------------------------------------------------------------------
// TARİH YARDIMCILARI
// ---------------------------------------------------------------------

//* "2026-11-05T00:00:00" → "05.11.2026"
function formatDate(value) {
    return new Date(value).toLocaleDateString("tr-TR");
}

//* Hızlı seçim butonları için aralık hesaplar. Dönen değerler "YYYY-AA-GG".
function quickRange(name) {
    const today = new Date();

    if (name === "today") {
        return [todayAsDateString(), todayAsDateString()];
    }

    //* new Date(yıl, ay, 0) bir önceki ayın son gününü verir (JavaScript'in bilinen bir kolaylığı).
    const monthOffset = name === "last-month" ? -1 : 0;
    const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const last = new Date(today.getFullYear(), today.getMonth() + monthOffset + 1, 0);

    return [toDateKey(first), toDateKey(last)];
}

function setRange([from, to]) {
    rangeFromInput.value = from;
    rangeToInput.value = to;
}

// ---------------------------------------------------------------------
// ÖZET (kutular, kategori çubukları, günlük tablo)
// ---------------------------------------------------------------------
async function loadSummary() {
    const summary = await api.getAccountingSummary(rangeFromInput.value, rangeToInput.value);

    document.getElementById("total-income").textContent = formatPrice(summary.totalIncome);
    document.getElementById("income-note").textContent =
        `Bilet ${formatPrice(summary.ticketRevenue)} · Ürün ${formatPrice(summary.productRevenue)}`;

    document.getElementById("total-expense").textContent = formatPrice(summary.totalExpense);
    document.getElementById("expense-count-note").textContent = `${summary.expenseCount} gider kaydı`;

    //* Net eksiyse kutu "Net zarar" olur ve kırmızılaşır.
    const isLoss = summary.netProfit < 0;
    document.getElementById("net-box").classList.toggle("is-loss", isLoss);
    document.getElementById("net-label").textContent = isLoss ? "Net zarar" : "Net kâr";
    document.getElementById("net-profit").textContent = formatPrice(summary.netProfit);
    document.getElementById("net-note").textContent = summary.profitMargin === null
        ? "Bu aralıkta gelir yok"
        : `Kâr marjı ${summary.profitMargin < 0 ? "-" : ""}%${Math.abs(summary.profitMargin).toLocaleString("tr-TR")}`;

    renderCategoryBars(summary);
    renderDailyTable(summary.days);

    //* Muhasebe paneli bölümleri
    renderComparison(summary);
    renderIncomeSplit(summary);
    renderDailyChart(summary.days);
    renderBreakdowns(summary);

    //* Yazdırma başlığındaki dönem bilgisi
    document.getElementById("print-range").textContent =
        `Dönem: ${formatDate(summary.from)} – ${formatDate(summary.to)}`;

    rangeMessage.textContent =
        `${formatDate(summary.from)} – ${formatDate(summary.to)} arası gösteriliyor.`;
}

//* Her kategori için bir satır: ad, tutar ve toplam gidere göre genişleyen çubuk.
function renderCategoryBars(summary) {
    categoryBars.replaceChildren();

    if (summary.expensesByCategory.length === 0) {
        categoryMessage.textContent = "Bu aralıkta gider kaydı yok.";
        return;
    }

    categoryMessage.textContent = "";

    for (const item of summary.expensesByCategory) {
        const share = Math.round(item.amount / summary.totalExpense * 100);

        const row = document.createElement("li");

        const label = document.createElement("span");
        label.className = "category-name";
        label.textContent = `${item.category} (${item.count})`;

        const amount = document.createElement("strong");
        amount.textContent = `${formatPrice(item.amount)} · %${share}`;

        const track = document.createElement("span");
        track.className = "category-track";
        track.setAttribute("aria-hidden", "true");

        const fill = document.createElement("span");
        fill.style.width = `${share}%`;
        track.appendChild(fill);

        row.append(label, amount, track);
        categoryBars.appendChild(row);
    }
}

// ---------------------------------------------------------------------
// MUHASEBE PANELİ
// ---------------------------------------------------------------------

//* Önceki dönemle karşılaştırma: net kâr ne kadar değişti?
//* Örn. bu ay net 12.000 TL, geçen ay 10.000 TL → "+%20"
function renderComparison(summary) {
    const compareValue = document.getElementById("compare-value");
    const difference = summary.netProfit - summary.previousNet;

    compareValue.classList.remove("amount-positive", "amount-negative");
    compareValue.classList.add(difference < 0 ? "amount-negative" : "amount-positive");

    if (summary.previousNet !== 0) {
        //* Önceki net eksi olabilir; yüzdeyi onun mutlak değerine göre hesaplıyoruz.
        const percent = Math.round(difference / Math.abs(summary.previousNet) * 100);
        compareValue.textContent = `${percent >= 0 ? "+" : ""}%${percent.toLocaleString("tr-TR")}`;
    } else {
        compareValue.textContent = `${difference >= 0 ? "+" : ""}${formatPrice(difference)}`;
    }

    document.getElementById("compare-note").textContent =
        `${formatDate(summary.previousFrom)} – ${formatDate(summary.previousTo)} net: ${formatPrice(summary.previousNet)}`;
}

//* Gelirin kaynağı: gişe bileti / online bilet / ürün satışı (yatay yığılmış çubuk)
function renderIncomeSplit(summary) {
    const parts = [
        ["boxoffice", summary.boxOfficeRevenue, `${summary.boxOfficeCount} bilet`],
        ["online", summary.onlineRevenue, `${summary.onlineCount} bilet`],
        ["product", summary.productRevenue, `${summary.productQuantity} ürün`]
    ];

    for (const [name, amount, countText] of parts) {
        const share = summary.totalIncome > 0 ? amount / summary.totalIncome * 100 : 0;

        document.getElementById(`split-${name}`).style.width = `${share}%`;
        document.getElementById(`legend-${name}`).textContent =
            `${formatPrice(amount)} · %${Math.round(share)} · ${countText}`;
    }

    document.getElementById("campaign-discount").textContent = formatPrice(summary.campaignDiscount);
    document.getElementById("campaign-note").textContent =
        `${summary.campaignTicketCount} kampanyalı bilet`;

    document.getElementById("student-discount").textContent = formatPrice(summary.studentDiscount);
    document.getElementById("student-note").textContent = `${summary.studentTicketCount} öğrenci bileti`;

    document.getElementById("refund-total").textContent = formatPrice(summary.refundTotal);
    document.getElementById("refund-note").textContent = summary.pendingRefundCount > 0
        ? `${summary.refundCount} iade · ${summary.pendingRefundCount} tanesi bekliyor (${formatPrice(summary.pendingRefundTotal)})`
        : `${summary.refundCount} iade · bekleyen yok`;
}

//* Günlük gelir–gider grafiği (SVG ile, dış kütüphane kullanmadan)
//* Her gün için iki sütun: solda gelir (alt kısmı bilet, üst kısmı ürün), sağda gider.
function renderDailyChart(days) {
    const chart = document.getElementById("daily-chart");
    chart.replaceChildren();

    if (days.length === 0) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "Bu aralıkta grafik çizilecek hareket yok.";
        chart.appendChild(empty);
        return;
    }

    const SVG = "http://www.w3.org/2000/svg";
    const height = 220;
    const padding = { top: 12, bottom: 28, left: 8 };
    //* Grafik kutunun genişliğini kullanır; gün sayısına göre her güne düşen pay hesaplanır.
    //* Çok gün varsa (ör. 1 yıl) gün başına en az 14 px kalır, kutu yana kaydırılabilir olur.
    const width = Math.max(chart.clientWidth || 600, padding.left * 2 + days.length * 14);
    const groupWidth = (width - padding.left * 2) / days.length;
    const barWidth = Math.min(16, Math.max(4, groupWidth * 0.35));
    const plotHeight = height - padding.top - padding.bottom;

    //* En yüksek değer grafiğin tavanı olur
    const maxValue = Math.max(...days.map(day => Math.max(day.income, day.expense)), 1);
    const scale = value => value / maxValue * plotHeight;

    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.setAttribute("width", width);
    svg.setAttribute("height", height);
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Günlük gelir ve gider grafiği");

    //* Küçük yardımcı: SVG içine dikdörtgen ekler
    function addRect(x, y, w, h, className, title) {
        const rect = document.createElementNS(SVG, "rect");
        rect.setAttribute("x", x);
        rect.setAttribute("y", y);
        rect.setAttribute("width", w);
        rect.setAttribute("height", Math.max(h, 0));
        rect.setAttribute("class", className);

        //* Fare üstüne gelince tutar görünsün
        const tooltip = document.createElementNS(SVG, "title");
        tooltip.textContent = title;
        rect.appendChild(tooltip);

        svg.appendChild(rect);
    }

    const baseline = padding.top + plotHeight;

    days.forEach((day, index) => {
        const x = padding.left + index * groupWidth;
        const dateText = new Date(day.date).toLocaleDateString("tr-TR", { day: "numeric", month: "short" });

        const ticketHeight = scale(day.ticketIncome);
        const productHeight = scale(day.productIncome);
        const expenseHeight = scale(day.expense);

        //* Gelir sütunu günün ortasının solunda, gider sütunu sağında durur
        const center = x + groupWidth / 2;
        const incomeX = center - barWidth - 1;
        const expenseX = center + 1;

        addRect(incomeX, baseline - ticketHeight, barWidth, ticketHeight, "chart-ticket",
            `${dateText} · Bilet: ${formatPrice(day.ticketIncome)}`);
        addRect(incomeX, baseline - ticketHeight - productHeight, barWidth, productHeight, "chart-product",
            `${dateText} · Ürün: ${formatPrice(day.productIncome)}`);
        addRect(expenseX, baseline - expenseHeight, barWidth, expenseHeight, "chart-expense",
            `${dateText} · Gider: ${formatPrice(day.expense)}`);

        //* Gün etiketi: etiketler arasında en az 56 px kalacak şekilde bazı günler atlanır
        const labelStep = Math.max(1, Math.ceil(56 / groupWidth));

        if (index % labelStep === 0) {
            const label = document.createElementNS(SVG, "text");
            label.setAttribute("x", center);
            label.setAttribute("y", height - 8);
            label.setAttribute("text-anchor", "middle");
            label.setAttribute("class", "chart-label");
            label.textContent = dateText;
            svg.appendChild(label);
        }
    });

    //* Alt çizgi
    const axis = document.createElementNS(SVG, "line");
    axis.setAttribute("x1", 0);
    axis.setAttribute("x2", width);
    axis.setAttribute("y1", baseline);
    axis.setAttribute("y2", baseline);
    axis.setAttribute("class", "chart-axis");
    svg.appendChild(axis);

    chart.appendChild(svg);
}

//* Üç küçük tabloyu doldurur: film, ürün kategorisi, personel. Satır yoksa mesaj yazar.
function fillBreakdownTable(tbodyId, rows, emptyText) {
    const tbody = document.getElementById(tbodyId);
    tbody.replaceChildren();

    if (rows.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 3;
        cell.className = "muted empty-cell";
        cell.textContent = emptyText;
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    for (const values of rows) {
        const row = document.createElement("tr");

        for (const text of values) {
            const cell = document.createElement("td");
            cell.textContent = text;
            row.appendChild(cell);
        }

        tbody.appendChild(row);
    }
}

function renderBreakdowns(summary) {
    fillBreakdownTable("movies-body",
        summary.movies.map(item => [item.movieTitle, String(item.ticketCount), formatPrice(item.revenue)]),
        "Bu aralıkta bilet satışı yok.");

    fillBreakdownTable("product-categories-body",
        summary.productCategories.map(item => [item.category, String(item.quantity), formatPrice(item.revenue)]),
        "Bu aralıkta ürün satışı yok.");

    fillBreakdownTable("staff-revenue-body",
        summary.staffRevenue.map(item => [item.name, String(item.count), formatPrice(item.amount)]),
        "Bu aralıkta gişe satışı yok.");

    //* En çok satan ürünler: sıra numarası, ürün adı, adet ve ciro ayrı sütunlarda
    const topProducts = document.getElementById("top-products");
    topProducts.replaceChildren();

    summary.topProducts.forEach((item, index) => {
        const row = document.createElement("tr");

        const rankCell = document.createElement("td");
        const rank = document.createElement("span");
        rank.className = "rank-badge";
        rank.textContent = index + 1;
        rankCell.appendChild(rank);

        //* Ürün adı üstte, satılan adet altında küçük yazıyla
        const nameCell = document.createElement("td");
        const name = document.createElement("span");
        name.className = "top-product-name";
        name.textContent = item.name;
        const count = document.createElement("span");
        count.className = "top-product-count";
        count.textContent = `${item.count} adet`;
        nameCell.append(name, count);

        const amountCell = document.createElement("td");
        amountCell.textContent = formatPrice(item.amount);

        row.append(rankCell, nameCell, amountCell);
        topProducts.appendChild(row);
    });

    if (summary.topProducts.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 3;
        cell.className = "muted empty-cell";
        cell.textContent = "Bu aralıkta ürün satışı yok.";
        row.appendChild(cell);
        topProducts.appendChild(row);
    }
}

// ---------------------------------------------------------------------
// YAZDIRMA
// ---------------------------------------------------------------------
//* Tarayıcının yazdırma penceresini açar (oradan PDF olarak da kaydedilebilir).
//* Ekrandaki form, buton ve menü gibi parçalar CSS'teki @media print kuralıyla gizlenir.
//* "Gider dökümü" modunda body'ye print-expenses sınıfı eklenir ve sadece gider listesi basılır.
let currentUserName = "";

function printPage(mode) {
    const isExpenses = mode === "expenses";

    document.body.classList.toggle("print-expenses", isExpenses);
    document.getElementById("print-title").textContent = isExpenses ? "Gider dökümü" : "Muhasebe raporu";
    document.getElementById("print-meta").textContent =
        `Yazdıran: ${currentUserName} · ${formatDateTime(new Date())}`;

    window.print();
}

//* Yazdırma penceresi kapanınca sayfayı normal hâline döndür
window.addEventListener("afterprint", () => {
    document.body.classList.remove("print-expenses");
});

document.getElementById("print-report-button").addEventListener("click", () => printPage("report"));
document.getElementById("print-expenses-button").addEventListener("click", () => printPage("expenses"));

function renderDailyTable(days) {
    dailyBody.replaceChildren();

    if (days.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 4;
        cell.className = "muted empty-cell";
        cell.textContent = "Bu aralıkta gelir veya gider hareketi yok.";
        row.appendChild(cell);
        dailyBody.appendChild(row);
        return;
    }

    for (const day of days) {
        const row = document.createElement("tr");

        const dayCell = document.createElement("td");
        dayCell.textContent = new Date(day.date).toLocaleDateString("tr-TR", {
            day: "numeric", month: "long", weekday: "long"
        });

        const incomeCell = document.createElement("td");
        incomeCell.textContent = formatPrice(day.income);

        const expenseCell = document.createElement("td");
        expenseCell.textContent = formatPrice(day.expense);

        const netCell = document.createElement("td");
        netCell.textContent = formatPrice(day.net);
        netCell.className = day.net < 0 ? "amount-negative" : "amount-positive";

        row.append(dayCell, incomeCell, expenseCell, netCell);
        dailyBody.appendChild(row);
    }
}

// ---------------------------------------------------------------------
// GİDER LİSTESİ
// ---------------------------------------------------------------------
async function loadExpenses() {
    const expenses = await api.getExpenses(rangeFromInput.value, rangeToInput.value);

    expensesBody.replaceChildren();

    for (const expense of expenses) {
        expensesBody.appendChild(createExpenseRow(expense));
    }

    //* Tablonun altındaki toplam satırı (gider dökümü çıktısında da görünür)
    const expenseTotal = expenses.reduce((sum, expense) => sum + expense.amount, 0);
    document.getElementById("expenses-total").textContent = formatPrice(expenseTotal);

    expensesMessage.textContent = expenses.length === 0
        ? "Bu aralıkta gider kaydı yok. Soldaki formdan ekleyebilirsiniz."
        : `${expenses.length} gider listelendi.`;
}

//* Tablo satırı:  Tarih | Açıklama + kategori + not | Tutar | Düzenle Sil
function createExpenseRow(expense) {
    const row = document.createElement("tr");

    const dateCell = document.createElement("td");
    dateCell.textContent = formatDate(expense.expenseDate);

    const infoCell = document.createElement("td");
    const title = document.createElement("span");
    title.className = "expense-title";
    title.textContent = expense.title;

    const category = document.createElement("span");
    category.className = "category-badge";
    category.textContent = expense.category;

    const details = document.createElement("span");
    details.className = "expense-details";
    details.textContent = expense.note
        ? `${expense.note} · Kaydeden: ${expense.recordedBy}`
        : `Kaydeden: ${expense.recordedBy}`;

    infoCell.append(title, category, details);

    const amountCell = document.createElement("td");
    amountCell.className = "expense-amount";
    amountCell.textContent = formatPrice(expense.amount);

    const actionsCell = document.createElement("td");
    //* no-print: Düzenle / Sil butonları kâğıda basılmaz
    actionsCell.className = "expense-actions no-print";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "small-button secondary";
    editButton.textContent = "Düzenle";
    editButton.addEventListener("click", () => startEditing(expense));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "small-button danger";
    deleteButton.textContent = "Sil";
    deleteButton.addEventListener("click", () => deleteExpense(expense, deleteButton));

    actionsCell.append(editButton, deleteButton);
    row.append(dateCell, infoCell, amountCell, actionsCell);
    return row;
}

async function deleteExpense(expense, deleteButton) {
    const confirmed = window.confirm(
        `"${expense.title}" (${formatPrice(expense.amount)}) giderini silmek istiyor musunuz?`);

    if (!confirmed) {
        return;
    }

    deleteButton.disabled = true;

    try {
        await api.deleteExpense(expense.id);

        //* Silinen gider formda düzenleniyorsa formu da temizle.
        if (expenseForm.dataset.expenseId === String(expense.id)) {
            resetExpenseForm();
        }

        await refreshAll();
        expensesMessage.textContent = `"${expense.title}" silindi.`;
    } catch (error) {
        expensesMessage.textContent = error.message;
        deleteButton.disabled = false;
    }
}

//* Liste ve özet birlikte yenilenir (birbirinden bağımsız oldukları için aynı anda).
async function refreshAll() {
    await Promise.all([loadSummary(), loadExpenses()]);
}

// ---------------------------------------------------------------------
// FORM: EKLE / DÜZENLE
// ---------------------------------------------------------------------
async function loadCategories() {
    const categories = await api.getExpenseCategories();

    for (const name of categories) {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        expenseCategorySelect.appendChild(option);
    }
}

function startEditing(expense) {
    expenseForm.dataset.expenseId = expense.id;

    expenseTitleInput.value = expense.title;
    expenseCategorySelect.value = expense.category;
    expenseAmountInput.value = expense.amount;
    expenseDateInput.value = toDateKey(expense.expenseDate);
    expenseNoteInput.value = expense.note ?? "";

    expenseFormHeading.textContent = "Gideri düzenle";
    saveExpenseButton.textContent = "Değişiklikleri kaydet";
    expenseFormMessage.textContent = `"${expense.title}" düzenleniyor.`;

    expenseForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetExpenseForm() {
    expenseForm.reset();
    delete expenseForm.dataset.expenseId;

    //* Tarih alanı her zaman bugünle başlar; gelecek bir tarih seçilemez.
    expenseDateInput.value = todayAsDateString();

    expenseFormHeading.textContent = "Gider ekle";
    saveExpenseButton.textContent = "Gideri kaydet";
}

expenseForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const expenseId = expenseForm.dataset.expenseId;
    const isEditing = Boolean(expenseId);

    const expense = {
        title: expenseTitleInput.value.trim(),
        category: expenseCategorySelect.value,
        amount: Number(expenseAmountInput.value),
        expenseDate: expenseDateInput.value,
        note: expenseNoteInput.value.trim() || null
    };

    if (!expense.title || !expense.category || !expense.expenseDate) {
        expenseFormMessage.textContent = "Açıklama, kategori ve tarih zorunludur.";
        return;
    }

    if (!Number.isFinite(expense.amount) || expense.amount <= 0) {
        expenseFormMessage.textContent = "Tutar 0'dan büyük olmalıdır.";
        return;
    }

    saveExpenseButton.disabled = true;
    expenseFormMessage.textContent = "Kaydediliyor...";

    try {
        const saved = isEditing
            ? await api.updateExpense(expenseId, expense)
            : await api.createExpense(expense);

        resetExpenseForm();
        expenseFormMessage.textContent = isEditing
            ? `"${saved.title}" güncellendi.`
            : `"${saved.title}" kaydedildi.`;

        await refreshAll();
    } catch (error) {
        expenseFormMessage.textContent = error.message;
    } finally {
        saveExpenseButton.disabled = false;
    }
});

document.getElementById("reset-expense-button").addEventListener("click", () => {
    resetExpenseForm();
    expenseFormMessage.textContent = "";
});

// ---------------------------------------------------------------------
// TARİH ARALIĞI
// ---------------------------------------------------------------------
async function showRange() {
    if (!rangeFromInput.value || !rangeToInput.value) {
        rangeMessage.textContent = "Başlangıç ve bitiş tarihini seçiniz.";
        return;
    }

    rangeButton.disabled = true;
    rangeMessage.textContent = "Hesaplanıyor...";

    try {
        await refreshAll();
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

for (const button of document.querySelectorAll("[data-range]")) {
    button.addEventListener("click", async () => {
        setRange(quickRange(button.dataset.range));
        await showRange();
    });
}

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeAccountingPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        currentUserName = user.fullName;
        accountingContent.hidden = false;

        //* Gelecek tarihli gider girilemez; tarayıcının takvimi de bugünden sonrasını kapatır.
        expenseDateInput.max = todayAsDateString();
        resetExpenseForm();

        await loadCategories();

        setRange(quickRange("this-month"));
        await showRange();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeAccountingPage();
