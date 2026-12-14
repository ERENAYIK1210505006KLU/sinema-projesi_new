//* Günlük rapor sayfası
//* Tarih alanı açılışta bugüne ayarlanır ve bugünün raporu hemen gösterilir.
//* Kullanıcı başka tarih seçip "Raporu göster"e basınca rapor yenilenir.

const welcomeMessage = document.getElementById("welcome-message");
const reportContent = document.getElementById("report-content");
const pageMessage = document.getElementById("page-message");

const reportForm = document.getElementById("report-form");
const reportDateInput = document.getElementById("report-date");
const reportButton = document.getElementById("report-button");
const reportMessage = document.getElementById("report-message");
const reportResult = document.getElementById("report-result");
const reportMovies = document.getElementById("report-movies");
const reportProducts = document.getElementById("report-products");

//* Bir tablonun gövdesini (tbody) satırlarla doldurur.
//* rows: [["Ezel", 3, "₺450,00"], ...]  emptyText: satır yoksa gösterilecek yazı
function fillTable(tbody, rows, emptyText) {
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

//* Cironun bilet ve ürün paylarını çubuk olarak gösterir.
//* Örn. 1000 TL'nin 750'si biletse çubuğun %75'i bilet rengindedir.
function showRevenueSplit(report) {
    const split = document.getElementById("revenue-split");

    if (report.totalRevenue === 0) {
        split.hidden = true;
        return;
    }

    const ticketShare = Math.round(report.ticketRevenue / report.totalRevenue * 100);
    const productShare = 100 - ticketShare;

    document.getElementById("revenue-bar-tickets").style.width = `${ticketShare}%`;
    document.getElementById("revenue-bar-products").style.width = `${productShare}%`;
    //* Renk açıklaması: ■ Bilet %70   ■ Ürün %30
    const legend = document.getElementById("revenue-split-text");
    legend.replaceChildren();

    for (const [label, share, className] of [
        ["Bilet", ticketShare, "revenue-bar-tickets"],
        ["Ürün", productShare, "revenue-bar-products"]
    ]) {
        const item = document.createElement("span");
        item.className = "legend-item";

        const dot = document.createElement("span");
        dot.className = `legend-dot ${className}`;

        item.append(dot, `${label} %${share}`);
        legend.appendChild(item);
    }

    split.hidden = false;
}

async function loadReport() {
    const date = reportDateInput.value;

    if (!date) {
        reportMessage.textContent = "Lütfen bir tarih seçiniz.";
        return;
    }

    reportButton.disabled = true;
    reportMessage.textContent = "Rapor hazırlanıyor...";

    try {
        //* Cevap örneği:
        //* { totalRevenue: 950, ticketCount: 4, ticketRevenue: 720, movies: [...],
        //*   productQuantity: 5, productRevenue: 230, products: [...] }
        const report = await api.getDailyReport(date);

        document.getElementById("report-total-revenue").textContent =
            formatPrice(report.totalRevenue);
        document.getElementById("report-ticket-revenue").textContent =
            formatPrice(report.ticketRevenue);
        document.getElementById("report-ticket-count").textContent =
            `${report.ticketCount} bilet`;
        document.getElementById("report-product-revenue").textContent =
            formatPrice(report.productRevenue);
        document.getElementById("report-product-quantity").textContent =
            `${report.productQuantity} adet ürün`;

        showRevenueSplit(report);

        fillTable(
            reportMovies,
            report.movies.map(movie =>
                [movie.movieTitle, movie.ticketCount, formatPrice(movie.revenue)]),
            "Bu tarihte bilet satışı yok.");

        fillTable(
            reportProducts,
            report.products.map(product =>
                [product.productName, product.quantity, formatPrice(product.revenue)]),
            "Bu tarihte ürün satışı yok.");

        const dateText = new Date(`${date}T00:00:00`)
            .toLocaleDateString("tr-TR", { dateStyle: "long" });

        //* Yazdırma başlığına raporun tarihi yazılır
        document.getElementById("print-range").textContent = `Tarih: ${dateText}`;

        reportMessage.textContent =
            report.ticketCount === 0 && report.productQuantity === 0
                ? `${dateText} tarihinde satış yapılmamış.`
                : `${dateText} tarihli rapor.`;

        reportResult.hidden = false;
    } catch (error) {
        reportMessage.textContent = error.message;
    } finally {
        reportButton.disabled = false;
    }
}

//* Raporu yazdır: tarayıcının yazdırma penceresi açılır (oradan PDF olarak da kaydedilebilir).
//* Menü, tarih formu ve butonlar CSS'teki @media print kuralıyla kâğıda basılmaz.
let currentUserName = "";

document.getElementById("print-report-button").addEventListener("click", () => {
    if (reportResult.hidden) {
        reportMessage.textContent = "Önce raporu gösteriniz.";
        return;
    }

    document.getElementById("print-meta").textContent =
        `Yazdıran: ${currentUserName} · ${formatDateTime(new Date())}`;

    window.print();
});

reportForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await loadReport();
});

async function initializeReportPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        currentUserName = user.fullName;
        reportContent.hidden = false;

        reportDateInput.value = todayAsDateString();
        await loadReport();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeReportPage();
