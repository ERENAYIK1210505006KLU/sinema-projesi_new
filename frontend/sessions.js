//* Filmleri ve salonları backendden alarak seçim kutularını doldurur.
//* Mevcut seansları tarih, salon ve fiyat bilgileriyle listeler.
//* Form gönderildiğinde seçilen bilgileri POST /api/sessions adresine yollar.
//* Geçmiş tarih ve geçersiz fiyat girişlerini kontrol eder.
//* Seans çakışması gibi backend hatalarını ekranda gösterir.
// *Başarılı kayıttan sonra formu temizler ve seans listesini yeniler.

const welcomeMessage = document.getElementById("welcome-message");
const sessionsContent = document.getElementById("sessions-content");
const pageMessage = document.getElementById("page-message");

const sessionForm = document.getElementById("session-form");
const movieSelect = document.getElementById("session-movie");
const hallSelect = document.getElementById("session-hall");
const startTimeInput = document.getElementById("session-start-time");
const priceInput = document.getElementById("session-price");
const saveButton = document.getElementById("save-session-button");
const formMessage = document.getElementById("session-form-message");

const sessionsList = document.getElementById("sessions-list");
const sessionsMessage = document.getElementById("sessions-message");
const logoutButton = document.getElementById("logout-button");

function fillSelect(select, items, placeholder, getLabel) {
    select.replaceChildren();

    const placeholderOption = document.createElement("option");
    placeholderOption.value = "";
    placeholderOption.textContent = placeholder;
    select.appendChild(placeholderOption);

    for (const item of items) {
        const option = document.createElement("option");

        option.value = item.id;
        option.textContent = getLabel(item);

        select.appendChild(option);
    }

    select.disabled = items.length === 0;
}

async function loadFormOptions() {
    const [movies, halls] = await Promise.all([
        apiRequest("/api/movies"),
        apiRequest("/api/halls")
    ]);

    fillSelect(
        movieSelect,
        movies,
        "Film seçiniz",
        movie => `${movie.title} — ${movie.durationMinutes} dakika`
    );

    fillSelect(
        hallSelect,
        halls,
        "Salon seçiniz",
        hall =>
            `${hall.name} — ${hall.rowCount * hall.seatsPerRow} koltuk`
    );

    saveButton.disabled = movies.length === 0 || halls.length === 0;

    if (saveButton.disabled) {
        formMessage.textContent =
            "Seans oluşturmak için önce film ve salon eklemelisiniz.";
    }
}

async function loadSessions() {
    sessionsMessage.textContent = "Seanslar yükleniyor...";

    //* Tarih seçilmişse backende date parametresi gönderir.
    //* Tarih alanı boşsa bütün seansları getirir.
    //* Örnek istek: /api/sessions?date=2026-11-02
    const selectedDate =
        document.getElementById("session-filter-date").value;

    const url = selectedDate
        ? `/api/sessions?date=${encodeURIComponent(selectedDate)}`
        : "/api/sessions";

    const sessions = await apiRequest(url);
    sessionsList.replaceChildren();

    const currencyFormatter = new Intl.NumberFormat("tr-TR", {
        style: "currency",
        currency: "TRY"
    });

    for (const session of sessions) {
        const item = document.createElement("li");

        const startTime = new Date(session.startTime).toLocaleString(
            "tr-TR",
            {
                dateStyle: "short",
                timeStyle: "short"
            }
        );

        item.textContent =
            `${session.movieTitle} — ${session.hallName} — ` +
            `${startTime} — ${currencyFormatter.format(session.price)}`;


        //* Her seansın yanına silme butonu ekler.
        //* Kullanıcı onaylarsa seçilen seansın ID'siyle DELETE isteği gönderir.
        //* Başarılı silme sonrasında listeyi yeniler.
        //* Seansa bilet satılmışsa backend silmeyi reddeder;
        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Seansı sil";
        deleteButton.style.backgroundColor = "#b91c1c";
        deleteButton.style.marginLeft = "12px";

        deleteButton.addEventListener("click", async () => {
            const confirmed = window.confirm(
                `${session.movieTitle} — ${startTime} seansını silmek istiyor musunuz?`
            );

            if (!confirmed) {
                return;
            }

            deleteButton.disabled = true;

            try {
                await apiRequest(`/api/sessions/${session.id}`, {
                    method: "DELETE"
                });
            } catch (error) {
                if (error.status === 401) {
                    window.location.replace("/login.html");
                    return;
                }

                sessionsMessage.textContent = error.message;
                deleteButton.disabled = false;
                return;
            }

            try {
                await loadSessions();
                sessionsMessage.textContent += " Seans silindi.";
            } catch (error) {
                if (error.status === 401) {
                    window.location.replace("/login.html");
                    return;
                }

                sessionsMessage.textContent =
                    "Seans silindi ancak liste yenilenemedi. Sayfayı yenileyiniz.";
            }
        });

        item.appendChild(deleteButton);
        sessionsList.appendChild(item);
    }

    sessionsMessage.textContent = sessions.length === 0
        ? "Henüz seans oluşturulmadı."
        : `${sessions.length} seans listelendi.`;
}

async function initializeSessionsPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        sessionsContent.hidden = false;

        await loadFormOptions();
        await loadSessions();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        pageMessage.textContent = error.message;
    }
}

sessionForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (saveButton.disabled) {
        return;
    }

    const movieId = Number(movieSelect.value);
    const hallId = Number(hallSelect.value);
    const startTime = startTimeInput.value;
    const price = Number(priceInput.value);

    if (
        !Number.isInteger(movieId) ||
        movieId < 1 ||
        !Number.isInteger(hallId) ||
        hallId < 1
    ) {
        formMessage.textContent = "Film ve salon seçiniz.";
        return;
    }

    const startDate = new Date(startTime);

    if (
        !startTime ||
        Number.isNaN(startDate.getTime()) ||
        startDate <= new Date()
    ) {
        formMessage.textContent =
            "Gelecekte bir başlangıç tarihi ve saati seçiniz.";
        return;
    }

    if (!Number.isFinite(price) || price <= 0) {
        formMessage.textContent = "Bilet fiyatı 0'dan büyük olmalıdır.";
        return;
    }

    saveButton.disabled = true;
    formMessage.textContent = "Seans kaydediliyor...";

    try {
        await apiRequest("/api/sessions", {
            method: "POST",
            body: JSON.stringify({
                movieId,
                hallId,
                startTime,
                price
            })
        });
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        formMessage.textContent = error.message;
        return;
    } finally {
        saveButton.disabled = false;
    }

    sessionForm.reset();
    formMessage.textContent = "Seans başarıyla kaydedildi.";

    try {
        await loadSessions();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        sessionsMessage.textContent =
            "Seans kaydedildi ancak liste yenilenemedi. Sayfayı yenileyiniz.";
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

initializeSessionsPage();

//* Seçilen tarihe göre seans listesini yeniler.
//* Tüm seansları göster butonuna basıldığında tarihi temizler
async function refreshFilteredSessions() {
    try {
        await loadSessions();
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        sessionsMessage.textContent = error.message;
    }
}

document.getElementById("session-filter-form")
    .addEventListener("submit", async (event) => {
        event.preventDefault();

        await refreshFilteredSessions();
    });

document.getElementById("clear-session-filter")
    .addEventListener("click", async () => {
        document.getElementById("session-filter-date").value = "";

        await refreshFilteredSessions();
    });