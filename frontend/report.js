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
        //* { date, ticketCount: 4, totalRevenue: 720, movies: [{ movieTitle, ticketCount, revenue }] }
        const report = await api.getDailyReport(date);

        document.getElementById("report-ticket-count").textContent =
            report.ticketCount;
        document.getElementById("report-revenue").textContent =
            formatPrice(report.totalRevenue);

        reportMovies.replaceChildren();

        for (const movie of report.movies) {
            const row = document.createElement("tr");

            for (const text of [
                movie.movieTitle,
                movie.ticketCount,
                formatPrice(movie.revenue)
            ]) {
                const cell = document.createElement("td");
                cell.textContent = text;
                row.appendChild(cell);
            }

            reportMovies.appendChild(row);
        }

        const dateText = new Date(`${date}T00:00:00`)
            .toLocaleDateString("tr-TR", { dateStyle: "long" });

        reportMessage.textContent = report.ticketCount === 0
            ? `${dateText} tarihinde satılmış bilet yok.`
            : `${dateText} tarihli rapor.`;

        reportResult.hidden = false;
    } catch (error) {
        reportMessage.textContent = error.message;
    } finally {
        reportButton.disabled = false;
    }
}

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
        reportContent.hidden = false;

        reportDateInput.value = todayAsDateString();
        await loadReport();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeReportPage();
