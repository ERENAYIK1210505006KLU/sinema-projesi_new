//* api.getTickets() ile backend'den satılan biletleri alır.
//* Her bilet için film, müşteri, salon, seans ve koltuk bilgilerini gösterir.
async function loadTickets() {
    const list = document.getElementById("tickets-list");
    const message = document.getElementById("tickets-message");
    const button = document.getElementById("load-tickets-button");

    button.disabled = true;
    list.replaceChildren();
    message.textContent = "Biletler yükleniyor...";

    try {
        const tickets = await api.getTickets();

        for (const ticket of tickets) {
            const card = document.createElement("li");
            card.className = "ticket-card";

            const header = document.createElement("div");
            header.className = "ticket-header";

            const label = document.createElement("span");
            label.textContent = "Sinema bileti";

            const number = document.createElement("span");
            number.textContent = `Bilet no ${ticket.id}`;

            header.append(label, number);

            const body = document.createElement("div");
            body.className = "ticket-body";

            const title = document.createElement("h4");
            title.className = "ticket-movie";
            title.textContent = ticket.movieTitle;

            const customer = document.createElement("p");
            customer.className = "ticket-customer";
            //* Online alınan biletlerde kanal ve bilet kodu da görünsün.
            customer.textContent = ticket.salesChannel === "Online"
                ? `${ticket.customerName} · Online (${ticket.code})`
                : ticket.customerName;

            //* Öğrenci tarifesiyle satılan biletlerde "Öğrenci" etiketi
            if (ticket.isStudent) {
                const student = document.createElement("span");
                student.className = "student-badge";
                student.textContent = "Öğrenci";
                customer.append(" ", student);
            }

            //* Kampanyalı biletlerde kampanya adı; hediye bilette "Hediye bilet" etiketi
            if (ticket.campaignName) {
                const isGift = ticket.campaignType === "GiftTicket" && ticket.salePrice === 0;

                const campaign = document.createElement("span");
                campaign.className = "campaign-tag";
                campaign.textContent = isGift
                    ? `Hediye bilet · ${ticket.campaignName}`
                    : `Kampanya · ${ticket.campaignName}`;

                customer.append(" ", campaign);
            }

            const details = document.createElement("div");
            details.className = "ticket-details";

            const startTime = formatDateTime(ticket.startTime);

            for (const [detailLabel, detailValue] of [
                ["Salon", ticket.hallName],
                ["Seans", startTime],
                ["Fiyat", formatPrice(ticket.salePrice)]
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
                    await api.cancelTicket(ticket.id);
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

            const seatTitle = document.createElement("span");
            seatTitle.className = "ticket-label";
            seatTitle.textContent = "Koltuk";

            const seat = document.createElement("strong");
            seat.className = "ticket-seat";
            seat.textContent =
                seatLabel(ticket.seatRow, ticket.seatNumber);

            stub.append(seatTitle, seat);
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
//* (Çıkış butonu artık üst menüde; auth.js yönetir.)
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

initializeTicketsPage();

//* Biletleri yenile butonuna basıldığında güncel listeyi getirir.
document.getElementById("load-tickets-button")
    .addEventListener("click", loadTickets);