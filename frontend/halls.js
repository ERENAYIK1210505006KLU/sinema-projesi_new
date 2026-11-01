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
const hallPreview = document.getElementById("hall-preview");

//* Önizlemede çizilecek en büyük salon (çok büyük sayılarda sayfa yavaşlamasın).
const MAX_PREVIEW_SEATS = 60;

//* Formdaki sıra ve koltuk sayısına göre salon planını önizler.
//* Geçerli sayı girilmemişse önizleme alanı boş kalır.
function updateHallPreview() {
    const rowCount = Number(rowCountInput.value);
    const seatsPerRow = Number(seatsPerRowInput.value);

    const isValid =
        Number.isInteger(rowCount) && rowCount >= 1 && rowCount <= 26 &&
        Number.isInteger(seatsPerRow) && seatsPerRow >= 1 &&
        seatsPerRow <= MAX_PREVIEW_SEATS;

    if (!isValid) {
        hallPreview.replaceChildren();
        return;
    }

    const lastRow = String.fromCharCode(64 + rowCount);
    const summary = document.createElement("p");
    summary.textContent =
        `A–${lastRow} sıraları, toplam ${rowCount * seatsPerRow} koltuk`;

    hallPreview.replaceChildren(createHallMap(rowCount, seatsPerRow), summary);
}

rowCountInput.addEventListener("input", updateHallPreview);
seatsPerRowInput.addEventListener("input", updateHallPreview);


//* GET /api/halls isteğiyle mevcut salonları getirip listeler.
//* Salon kapasitesini sıra sayısı ile sıradaki koltuk sayısını çarparak hesaplar.
//* Form gönderildiğinde bilgileri POST /api/halls adresine gönderir.
//* Salon kaydedilirse formu temizler ve salon listesini yeniler.
async function loadHalls() {
    hallsMessage.textContent = "Salonlar yükleniyor...";

    const halls = await api.getHalls();

    hallsList.replaceChildren();

    //* Her salon için bir kart: solda küçük koltuk planı, sağda adı ve kapasitesi.
    for (const hall of halls) {
        const item = document.createElement("li");
        item.className = "hall-card";

        const capacity = hall.rowCount * hall.seatsPerRow;

        const info = document.createElement("div");
        info.className = "hall-card-info";

        const name = document.createElement("h3");
        name.textContent = hall.name;

        const layout = document.createElement("p");
        layout.textContent =
            `${hall.rowCount} sıra, her sırada ${hall.seatsPerRow} koltuk`;

        const capacityText = document.createElement("strong");
        capacityText.className = "hall-capacity";
        capacityText.textContent = `${capacity} koltuk`;

        info.append(name, layout, capacityText);
        item.append(createHallMap(hall.rowCount, hall.seatsPerRow), info);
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
        await api.createHall({
            name,
            rowCount,
            seatsPerRow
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
    updateHallPreview();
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

initializeHallsPage();