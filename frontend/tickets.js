//* Ortak apiRequest fonksiyonuyla backend'den satılan biletleri alır.
//* Her bilet için film, müşteri, salon, seans ve koltuk bilgilerini gösterir.
async function loadTickets() {
    const list = document.getElementById("tickets-list");
    const message = document.getElementById("tickets-message");
    const button = document.getElementById("load-tickets-button");

    button.disabled = true;
    list.replaceChildren();
    message.textContent = "Biletler yükleniyor...";

    try {
        const tickets = await apiRequest("/api/tickets");

        for (const ticket of tickets) {
            const card = document.createElement("li");
            card.className = "ticket-card";

            const header = document.createElement("div");
            header.className = "ticket-header";

            const label = document.createElement("span");
            label.textContent = "SİNEMA BİLETİ";

            const number = document.createElement("span");
            number.textContent = `No: ${ticket.id}`;

            header.append(label, number);

            const body = document.createElement("div");
            body.className = "ticket-body";

            const title = document.createElement("h4");
            title.className = "ticket-movie";
            title.textContent = ticket.movieTitle;

            const customer = document.createElement("p");
            customer.className = "ticket-customer";
            customer.textContent = ticket.customerName;

            const details = document.createElement("div");
            details.className = "ticket-details";

            const startTime = new Date(ticket.startTime)
                .toLocaleString("tr-TR", {
                    dateStyle: "short",
                    timeStyle: "short"
                });

            for (const [detailLabel, detailValue] of [
                ["SALON", ticket.hallName],
                ["SEANS", startTime]
            ]) {
                const detail = document.createElement("div");

                const name = document.createElement("span");
                name.className = "ticket-label";
                name.textContent = detailLabel;

                const value = document.createElement("strong");
                value.textContent = detailValue;

                detail.append(name, value);
                details.appendChild(detail);
            }

            body.append(title, customer, details);

            //* Her bilet kartına iptal butonu ekler.
            //* Kullanıcı onay verirse bilet numarasıyla DELETE isteği gönderir.
            const cancelButton = document.createElement("button");
            cancelButton.type = "button";
            cancelButton.textContent = "Bileti iptal et";
            cancelButton.className = "cancel-ticket-button";

            cancelButton.addEventListener("click", async function () {
                const confirmed = window.confirm(
                    `${ticket.id} numaralı, ` +
                    `${ticket.seatRow}${ticket.seatNumber} koltuğuna ait ` +
                    "bileti iptal etmek istiyor musunuz?"
                );

                if (!confirmed) {
                    return;
                }

                cancelButton.disabled = true;
                cancelButton.textContent = "İptal ediliyor...";

                try {
                    await apiRequest(`/api/tickets/${ticket.id}`, {
                        method: "DELETE"
                    });
                } catch (error) {
                    if (error.status === 401) {
                        window.location.replace("/login.html");
                        return;
                    }

                    message.textContent = error.status === 404
                        ? "Bu bilet artık bulunamıyor. Biletleri yenileyiniz."
                        : error.message;

                    cancelButton.disabled = false;
                    cancelButton.textContent = "Bileti iptal et";
                    return;
                }

                await loadTickets();

                message.textContent +=
                    ` ${ticket.id} numaralı bilet iptal edildi.`;
            });

            body.appendChild(cancelButton);

            const stub = document.createElement("div");
            stub.className = "ticket-stub";

            const seatLabel = document.createElement("span");
            seatLabel.className = "ticket-label";
            seatLabel.textContent = "KOLTUK";

            const seat = document.createElement("strong");
            seat.className = "ticket-seat";
            seat.textContent =
                `${ticket.seatRow}${ticket.seatNumber}`;

            stub.append(seatLabel, seat);
            card.append(header, body, stub);
            list.appendChild(card);
        }

        message.textContent = tickets.length === 0
            ? "Kayıtlı bilet bulunamadı."
            : `${tickets.length} bilet listelendi.`;
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        message.textContent =
            "Biletler yüklenemedi. Biletleri yenile butonuyla tekrar deneyiniz.";
    } finally {
        button.disabled = false;
    }
}
//* Sayfa açıldığında kullanıcının oturumunu kontrol eder.
//* Giriş yapılmışsa kullanıcı adını ve sayfanın içeriğini gösterir.
//* Çıkış butonuna basıldığında ortak logout fonksiyonunu çalıştırır.
async function initializeTicketsPage() {
    const welcomeMessage = document.getElementById("welcome-message");
    const pageMessage = document.getElementById("page-message");

    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent =
            `Hoş geldiniz, ${user.fullName}.`;

        document.getElementById("tickets-content").hidden = false;

        //* Oturum doğrulandıktan sonra biletleri otomatik olarak yükler.
        await loadTickets();
    } catch {
        welcomeMessage.textContent = "Oturum doğrulanamadı.";

        pageMessage.textContent =
            "Sunucu bağlantısını kontrol edip sayfayı yenileyiniz.";
    }
}

document.getElementById("logout-button")
    .addEventListener("click", async function () {
        const button = document.getElementById("logout-button");
        const pageMessage = document.getElementById("page-message");

        button.disabled = true;

        try {
            await logout();
        } catch {
            pageMessage.textContent =
                "Çıkış yapılamadı. Lütfen tekrar deneyiniz.";
        } finally {
            button.disabled = false;
        }
    });

initializeTicketsPage();

//* Biletleri yenile butonuna basıldığında güncel listeyi getirir.
document.getElementById("load-tickets-button")
    .addEventListener("click", loadTickets);