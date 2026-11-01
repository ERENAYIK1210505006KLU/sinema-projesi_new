const welcomeMessage = document.getElementById("welcome-message");
const successContent = document.getElementById("success-content");
const successMessage = document.getElementById("success-message");
const ticketDetails = document.getElementById("ticket-details");

/*
* Sayfanın adresindeki ticketId değerini okur.
* Bu numarayla backendden biletin bilgilerini ister.
* Gelen film, müşteri, salon, seans ve koltuk bilgilerini ekrana yazar.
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

        const ticket = await apiRequest(`/api/tickets/${ticketId}`);

        document.getElementById("ticket-number").textContent = ticket.id;
        document.getElementById("ticket-movie-title").textContent = ticket.movieTitle;
        document.getElementById("ticket-customer").textContent = ticket.customerName;
        document.getElementById("ticket-hall").textContent = ticket.hallName;

        document.getElementById("ticket-start-time").textContent =
            new Date(ticket.startTime).toLocaleString("tr-TR", {
                dateStyle: "short",
                timeStyle: "short"
            });

        document.getElementById("ticket-seat").textContent =
            `${ticket.seatRow}${ticket.seatNumber}`;

        ticketDetails.hidden = false;
        successMessage.textContent = "Bilet bilgileriniz aşağıda gösterilmektedir.";
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        successMessage.textContent =
            error.message || "Bilet bilgileri yüklenemedi.";
    }
}

document.getElementById("logout-button").addEventListener("click", async function () {
    try {
        await logout();
    } catch (error) {
        successMessage.textContent = "Çıkış yapılamadı. Tekrar deneyiniz.";
    }
});

initializeSuccessPage();