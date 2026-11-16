//* refunds.js — İadeler (yönetici ve görevli)
//* İptal edilen online biletler için açılan iade kayıtlarını listeler.
//* "İade yapıldı" butonu POST /api/refunds/{id}/complete ile kaydı "Tamamlandı" yapar.

const welcomeMessage = document.getElementById("welcome-message");
const refundsContent = document.getElementById("refunds-content");
const pageMessage = document.getElementById("page-message");
const refundsMessage = document.getElementById("refunds-message");
const refundRows = document.getElementById("refund-rows");

//* Seçili filtre: "Bekliyor", "Tamamlandı" veya "" (hepsi). Sayfa bekleyenlerle açılır.
let currentStatus = "Bekliyor";

async function loadRefunds() {
    refundsMessage.textContent = "İadeler yükleniyor...";

    //* Özet kutuları her zaman BEKLEYEN iadeleri gösterir; liste ise seçili filtreye göre gelir.
    const [refunds, pending] = await Promise.all([
        api.getRefunds(currentStatus),
        api.getRefunds("Bekliyor")
    ]);

    document.getElementById("pending-count").textContent = pending.length;
    document.getElementById("pending-amount").textContent =
        formatPrice(pending.reduce((sum, refund) => sum + refund.amount, 0));

    refundRows.replaceChildren(...refunds.map(createRefundRow));

    refundsMessage.textContent = refunds.length === 0
        ? "Bu filtrede iade kaydı yok."
        : `${refunds.length} iade kaydı listelendi.`;

    //* Seçili filtre butonunu işaretle
    document.querySelectorAll("[data-status]").forEach(button => {
        button.setAttribute("aria-pressed", String(button.dataset.status === currentStatus));
    });
}

//* Tablo satırı. Kart bilgisinde sadece banka, son 4 hane ve kart sahibi vardır.
function createRefundRow(refund) {
    const row = document.createElement("tr");

    const addCell = (text, className) => {
        const cell = document.createElement("td");
        cell.textContent = text;

        if (className) {
            cell.className = className;
        }

        row.appendChild(cell);
        return cell;
    };

    addCell(`${formatDateTime(refund.cancelledAt)} · ${refund.cancelledBy}`);
    addCell(`${refund.movieTitle} · ${formatDateTime(refund.sessionStartTime)}`);
    addCell(`${refund.seats}\n${refund.ticketCodes}`, "refund-seats");
    addCell(`${refund.customerName}\n${refund.customerEmail ?? ""}`, "refund-customer");
    //* Bakiyeye yapılan iade anında tamamlanır; karta iadede kart özeti gösterilir.
    addCell(refund.refundMethod === "Wallet"
        ? "Sinema bakiyesi"
        : (refund.cardLast4
            ? `${refund.bankName}\n**** ${refund.cardLast4} · ${refund.cardHolderName}`
            : "-"), "refund-card");
    addCell(formatPrice(refund.amount), "refund-amount");

    const statusCell = addCell("");

    if (refund.status === "Tamamlandı") {
        const badge = document.createElement("span");
        badge.className = "stock-badge stock-ok";
        badge.textContent = "Tamamlandı";

        const by = document.createElement("small");
        by.className = "muted";
        by.textContent = ` ${refund.completedBy ?? ""}`;

        statusCell.append(badge, by);
    } else {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "small-button";
        button.textContent = "İade yapıldı";
        button.addEventListener("click", () => completeRefund(refund, button));
        statusCell.appendChild(button);
    }

    return row;
}

//* Görevli iadeyi bankadan yaptıktan sonra kaydı kapatır.
async function completeRefund(refund, button) {
    const confirmed = window.confirm(
        `${formatPrice(refund.amount)} tutarındaki iadenin ${refund.bankName ?? ""} **** ${refund.cardLast4 ?? ""} ` +
        "kartına yapıldığını onaylıyor musunuz?");

    if (!confirmed) {
        return;
    }

    button.disabled = true;

    try {
        await api.completeRefund(refund.id);
        await loadRefunds();
        refundsMessage.textContent = `${refund.customerName} için iade tamamlandı olarak işaretlendi.`;
    } catch (error) {
        refundsMessage.textContent = error.message;
        button.disabled = false;
    }
}

document.querySelectorAll("[data-status]").forEach(button => {
    button.addEventListener("click", async () => {
        currentStatus = button.dataset.status;

        try {
            await loadRefunds();
        } catch (error) {
            refundsMessage.textContent = error.message;
        }
    });
});

async function initializeRefundsPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        refundsContent.hidden = false;

        await loadRefunds();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeRefundsPage();
