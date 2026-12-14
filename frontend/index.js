//* Ana sayfa: GET /api/sessions?date=BUGÜN ile bugünün seanslarını getirir.
//* Her seans için tabloya bir satır ve "Bilet Al" bağlantısı ekler.
//* Başlamış seanslarda bilet satılamayacağı için buton yerine "Başladı" yazar
//* (backend de iş kuralı 3 ile bunu ayrıca engeller).

const welcomeMessage = document.getElementById("welcome-message");
const homeContent = document.getElementById("home-content");
const todayMessage = document.getElementById("today-message");
const todaySessions = document.getElementById("today-sessions");
const pageMessage = document.getElementById("page-message");

async function loadTodaySessions() {
    todayMessage.textContent = "Seanslar yükleniyor...";
    todaySessions.replaceChildren();

    const sessions = await api.getSessions(todayAsDateString());
    const now = new Date();

    for (const session of sessions) {
        const row = document.createElement("tr");

        //* textContent kullanıyoruz; film adında HTML olsa bile çalıştırılmaz.
        for (const text of [
            session.movieTitle,
            session.hallName,
            formatTime(session.startTime),
            formatPrice(session.price)
        ]) {
            const cell = document.createElement("td");
            cell.textContent = text;
            row.appendChild(cell);
        }

        const actionCell = document.createElement("td");

        if (new Date(session.startTime) > now) {
            const buyLink = document.createElement("a");
            buyLink.className = "button-link";
            buyLink.href = `ticket.html?sessionId=${session.id}`;
            buyLink.textContent = "Bilet Al";
            actionCell.appendChild(buyLink);
        } else {
            actionCell.textContent = "Başladı";
            actionCell.className = "muted";
        }

        row.appendChild(actionCell);
        todaySessions.appendChild(row);
    }

    //* Özet kutuları: bugünün tarihi, seans sayısı, satışa açık seans ve sıradaki seans
    const openSessions = sessions.filter(session => new Date(session.startTime) > now);

    document.getElementById("home-date").textContent =
        now.toLocaleDateString("tr-TR", { day: "numeric", month: "long", weekday: "long" });
    document.getElementById("home-session-count").textContent = sessions.length;
    document.getElementById("home-open-count").textContent = openSessions.length;
    document.getElementById("home-next").textContent = openSessions.length > 0
        ? `Sıradaki: ${openSessions[0].movieTitle} · ${formatTime(openSessions[0].startTime)}`
        : "Bugün satışa açık seans kalmadı";

    todayMessage.textContent = sessions.length === 0
        ? "Bugün için seans bulunmuyor. Seanslar sayfasından seans ekleyebilirsiniz."
        : `Bugün ${sessions.length} seans var.`;
}

async function initializeHomePage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        homeContent.hidden = false;

        await loadTodaySessions();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeHomePage();
