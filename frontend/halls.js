const welcomeMessage = document.getElementById("welcome-message");
const hallsContent = document.getElementById("halls-content");
const pageMessage = document.getElementById("page-message");

const hallForm = document.getElementById("hall-form");
const hallNameInput = document.getElementById("hall-name");
const rowCountInput = document.getElementById("hall-row-count");
const seatsPerRowInput = document.getElementById("hall-seats-per-row");
const saveHallButton = document.getElementById("save-hall-button");
const hallFormMessage = document.getElementById("hall-form-message");

const hallsList = document.getElementById("halls-list");
const hallsMessage = document.getElementById("halls-message");
const logoutButton = document.getElementById("logout-button");


//* GET /api/halls isteğiyle mevcut salonları getirip listeler.
//* Salon kapasitesini sıra sayısı ile sıradaki koltuk sayısını çarparak hesaplar.
//* Form gönderildiğinde bilgileri POST /api/halls adresine gönderir.
//* Salon kaydedilirse formu temizler ve salon listesini yeniler.
async function loadHalls() {
    hallsMessage.textContent = "Salonlar yükleniyor...";

    const halls = await apiRequest("/api/halls");

    hallsList.replaceChildren();

    for (const hall of halls) {
        const item = document.createElement("li");

        const capacity = hall.rowCount * hall.seatsPerRow;

        item.textContent =
            `${hall.name} — ${hall.rowCount} sıra — ` +
            `Her sırada ${hall.seatsPerRow} koltuk — ` +
            `Toplam ${capacity} koltuk`;

        hallsList.appendChild(item);
    }

    hallsMessage.textContent = halls.length === 0
        ? "Henüz salon eklenmedi."
        : `${halls.length} salon listelendi.`;
}

async function initializeHallsPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        hallsContent.hidden = false;

        await loadHalls();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        pageMessage.textContent = error.message;
    }
}

hallForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (saveHallButton.disabled) {
        return;
    }

    const name = hallNameInput.value.trim();
    const rowCount = Number(rowCountInput.value);
    const seatsPerRow = Number(seatsPerRowInput.value);

    if (!name) {
        hallFormMessage.textContent = "Salon adı giriniz.";
        return;
    }

    if (
        !Number.isInteger(rowCount) ||
        rowCount < 1 ||
        rowCount > 26 ||
        !Number.isInteger(seatsPerRow) ||
        seatsPerRow < 1
    ) {
        hallFormMessage.textContent =
            "Sıra sayısı 1–26 arasında, her sıradaki koltuk sayısı " +
            "ise en az 1 olan tam sayı olmalıdır.";
        return;
    }

    saveHallButton.disabled = true;
    hallFormMessage.textContent = "Salon kaydediliyor...";

    try {
        await apiRequest("/api/halls", {
            method: "POST",
            body: JSON.stringify({
                name,
                rowCount,
                seatsPerRow
            })
        });
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        hallFormMessage.textContent = error.message;
        return;
    } finally {
        saveHallButton.disabled = false;
    }

    hallForm.reset();
    hallFormMessage.textContent = `"${name}" salonu kaydedildi.`;

    try {
        await loadHalls();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        hallsMessage.textContent =
            "Salon kaydedildi ancak liste yenilenemedi. Sayfayı yenileyiniz.";
    }
});

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    pageMessage.textContent = "";

    try {
        await logout();
    } catch (error) {
        pageMessage.textContent = error.message;
        logoutButton.disabled = false;
    }
});

initializeHallsPage();