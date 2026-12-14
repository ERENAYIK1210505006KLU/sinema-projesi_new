const welcomeMessage = document.getElementById("welcome-message");
const successContent = document.getElementById("success-content");
const successMessage = document.getElementById("success-message");
const ticketDetails = document.getElementById("ticket-details");

/*
* Sayfanın adresindeki ticketId değerini okur (success.html?ticketId=12).
* Bu numarayla GET /api/tickets/{id} isteği gönderip biletin bilgilerini alır.
* Gelen film, salon, seans, koltuk, müşteri ve fiyat bilgilerini ekrana yazar.
*/
async function initializeSuccessPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        successContent.hidden = false;

        const parameters = new URLSearchParams(window.location.search);
        const ticketId = Number(parameters.get("ticketId"));

        if (!Number.isInteger(ticketId) || ticketId <= 0) {
            successMessage.textContent = "Geçerli bir bilet numarası bulunamadı.";
            return;
        }

        const ticket = await api.getTicket(ticketId);

        document.getElementById("ticket-movie-title").textContent = ticket.movieTitle;
        document.getElementById("ticket-number").textContent = ticket.id;
        document.getElementById("ticket-hall").textContent = ticket.hallName;
        document.getElementById("ticket-start-time").textContent =
            formatDateTime(ticket.startTime);
        document.getElementById("ticket-seat").textContent =
            seatLabel(ticket.seatRow, ticket.seatNumber);
        document.getElementById("ticket-customer").textContent = ticket.customerName;
        //* Öğrenci biletinde fiyatın yanında "(öğrenci)" yazar
        document.getElementById("ticket-price").textContent =
            formatPrice(ticket.salePrice) + (ticket.isStudent ? " (öğrenci)" : "");

        //* "Yeni Bilet Sat" aynı seansın koltuk ekranını açar;
        //* aynı seansa art arda bilet satmak hızlı olsun diye.
        document.getElementById("new-ticket-link").href =
            `ticket.html?sessionId=${ticket.sessionId}`;

        ticketDetails.hidden = false;
        successMessage.textContent = "Bilet başarıyla satıldı.";
    } catch (error) {
        successMessage.textContent =
            error.message || "Bilet bilgileri yüklenemedi.";
    }
}

//* Bonus görev: tarayıcının yazdırma penceresini açar.
//* style.css'teki @media print kuralları menüyü ve butonları kâğıtta gizler.
document.getElementById("print-button").addEventListener("click", () => {
    window.print();
});

initializeSuccessPage();
