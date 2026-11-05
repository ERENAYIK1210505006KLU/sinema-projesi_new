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
    actionsCell.className = "expense-actions";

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
