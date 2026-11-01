const welcomeMessage = document.getElementById("welcome-message");
const dashboardContent = document.getElementById("dashboard-content");
const dashboardMessage = document.getElementById("dashboard-message");

async function checkSession() {
    try {
        const response = await fetch("/api/auth/me", {
            credentials: "same-origin",
            cache: "no-store"
        });

        if (response.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        if (!response.ok) {
            throw new Error("Oturum kontrolü tamamlanamadı.");
        }

        const user = await response.json();

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        dashboardContent.hidden = false;

        await loadMovies();
    } catch (error) {
        welcomeMessage.textContent = "Oturum doğrulanamadı.";
        dashboardMessage.textContent =
            "Sunucu bağlantısını kontrol edip sayfayı yenileyin.";
    }
}

// Çıkış butonu basılırsa backende post isteği atacak
// başarıllı çıkışta giriş sayfasını açaçcak
const logoutButton = document.getElementById("logout-button");

logoutButton.addEventListener("click", async function () {
    logoutButton.disabled = true;
    dashboardMessage.textContent = "Çıkış yapılıyor...";

    try {
        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        if (response.ok || response.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        dashboardMessage.textContent =
            "Çıkış yapılamadı. Lütfen tekrar deneyin.";
    } catch (error) {
        dashboardMessage.textContent =
            "Sunucuya ulaşılamadı. Lütfen tekrar deneyin.";
    } finally {
        logoutButton.disabled = false;
    }
});
checkSession();

async function loadMovies() {
    const moviesList = document.getElementById("movies-list");
    const moviesMessage = document.getElementById("movies-message");

    moviesList.replaceChildren();
    moviesMessage.textContent = "Filmler yükleniyor...";

    try {
        // GET /api/movies isteğiyle backendden film listesini alır.
        const response = await fetch("/api/movies", {
            credentials: "same-origin",
            cache: "no-store"
        });

        if (response.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        if (!response.ok) {
            throw new Error("Filmler alınamadı.");
        }

        const movies = await response.json();

        if (movies.length === 0) {
            moviesMessage.textContent = "Henüz film eklenmemiş.";
            return;
        }
        // Her film için başlık, tür ve süre bilgisi ile bir buton oluşturur.
        // Butona basıldığında o filme ait id ve title bilgilerini kullanır.
        for (const movie of movies) {
            const item = document.createElement("li");

            const title = document.createElement("h4");
            title.textContent = movie.title;

            const details = document.createElement("p");
            details.textContent =
                `${movie.genre} — ${movie.durationMinutes} dakika`;

            const sessionsButton = document.createElement("button");
            sessionsButton.type = "button";
            sessionsButton.textContent = "Seansları göster";

            // Butonun ait olduğu filmi loadSessions fonksiyonuna gönderir.
            sessionsButton.addEventListener("click", function () {
                loadSessions(movie);
            });

            item.append(title, details, sessionsButton);
            moviesList.appendChild(item);
        }


        moviesMessage.textContent = `${movies.length} film listelendi.`;
    } catch (error) {
        moviesMessage.textContent =
            "Filmler yüklenemedi. Lütfen sayfayı yenileyin.";
    }
}
let sessionsRequestNumber = 0;

async function loadSessions(movie) {
    const requestNumber = ++sessionsRequestNumber;
    //* Başka film seçildiğinde önceki seansın koltuklarını gizler ve temizler.
    seatsRequestNumber++;
    selectedSeat = null;
    document.getElementById("ticket-form").hidden = true;
    document.getElementById("ticket-form").reset();
    document.getElementById("ticket-message").textContent = "";

    document.getElementById("seats-section").hidden = true;
    document.getElementById("seats-container").replaceChildren();
    document.getElementById("selected-seat-message").textContent = "";

    const sessionsSection = document.getElementById("sessions-section");
    const sessionsHeading = document.getElementById("sessions-heading");
    const sessionsMessage = document.getElementById("sessions-message");
    const sessionsList = document.getElementById("sessions-list");

    sessionsSection.hidden = false;
    sessionsHeading.textContent = `${movie.title} — Seanslar`;
    sessionsMessage.textContent = "Seanslar yükleniyor...";
    sessionsList.replaceChildren();

    try {
        //* GET /api/sessions ile kayıtlı seansları backendden alır.
        const response = await fetch("/api/sessions", {
            credentials: "same-origin",
            cache: "no-store"
        });

        if (requestNumber !== sessionsRequestNumber) {
            return;
        }

        if (response.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        if (!response.ok) {
            throw new Error("Seanslar alınamadı.");
        }

        const sessions = await response.json();

        if (requestNumber !== sessionsRequestNumber) {
            return;
        }

        // Şu anki tarih ve saati alır.
        // Yalnızca seçilen filme ait ve başlangıç zamanı gelecekte olan seansları seçer.
        // Geçmiş veya başlamış seanslar satış listesinde gösterilmez.
        const now = new Date();

        const movieSessions = sessions.filter(function (session) {
            return session.movieId === movie.id &&
                new Date(session.startTime) > now;
        });

        if (movieSessions.length === 0) {
            sessionsMessage.textContent =
                "Bu filme ait henüz başlamamış seans bulunamadı.";
            return;
        }

        movieSessions.sort(function (first, second) {
            return new Date(first.startTime) - new Date(second.startTime);
        });

        for (const session of movieSessions) {
            const item = document.createElement("li");

            const startTime = new Date(session.startTime)
                .toLocaleString("tr-TR", {
                    dateStyle: "short",
                    timeStyle: "short"
                });

            const price = new Intl.NumberFormat("tr-TR", {
                style: "currency",
                currency: "TRY"
            }).format(session.price);

            // Seansın salon, tarih, saat ve fiyat bilgisini bir paragrafta gösterir.
            // Her seansa ayrı bir Koltukları göster butonu ekler.
            // Butona basıldığında ilgili seansın numarasını ekranda gösterir.
            const details = document.createElement("p");
            details.textContent =
                `${session.hallName} — ${startTime} — ${price}`;

            const seatsButton = document.createElement("button");
            seatsButton.type = "button";
            seatsButton.textContent = "Koltukları göster";


            seatsButton.addEventListener("click", function () {
                loadSeats(session, movie);
            });

            item.append(details, seatsButton);
            sessionsList.appendChild(item);
        }

        sessionsMessage.textContent =
            `${movieSessions.length} seans listelendi.`;
    } catch (error) {
        if (requestNumber !== sessionsRequestNumber) {
            return;
        }

        sessionsMessage.textContent =
            "Seanslar yüklenemedi. Lütfen tekrar film seçin.";
    }
}
let seatsRequestNumber = 0;

//* Seçilen seansın ve koltuğun bilgisini saklar
//* Film veya seans değiştipğinde önceki koltuk seçim formunu gizliyoruz.
let selectedSeat = null;
document.getElementById("ticket-form").hidden = true;
document.getElementById("ticket-form").reset();
document.getElementById("ticket-message").textContent = "";

async function loadSeats(session, movie) {
    const requestNumber = ++seatsRequestNumber;
    selectedSeat = null;

    const seatsSection = document.getElementById("seats-section");
    const seatsHeading = document.getElementById("seats-heading");
    const seatsMessage = document.getElementById("seats-message");
    const seatsContainer = document.getElementById("seats-container");
    const selectedSeatMessage =
        document.getElementById("selected-seat-message");

    seatsSection.hidden = false;
    seatsHeading.textContent =
        `${movie.title} — ${session.hallName} — Koltuklar`;

    seatsMessage.textContent = "Koltuklar yükleniyor...";
    seatsContainer.replaceChildren();
    selectedSeatMessage.textContent = "";

    try {
        // Seans numarasıyla koltuk sorgulama adresine istek gönderir.
        const response = await fetch(
            `/api/sessions/${session.id}/seats`,
            {
                credentials: "same-origin",
                cache: "no-store"
            }
        );

        if (requestNumber !== seatsRequestNumber) {
            return;
        }

        if (response.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        if (response.status === 404) {
            seatsMessage.textContent = "Seans bulunamadı.";
            return;
        }

        if (!response.ok) {
            throw new Error("Koltuklar alınamadı.");
        }

        const seats = await response.json();

        if (requestNumber !== seatsRequestNumber) {
            return;
        }

        if (seats.length === 0) {
            seatsMessage.textContent = "Bu seansa ait koltuk bulunamadı.";
            return;
        }

        //* Her koltuk için A1, A2 gibi etiketli bir buton oluşturur.
        //* Koltukları önce sıra harfine, sonra koltuk numarasına göre sıralar.
        //* Salondaki bir sırada kaç koltuk olduğunu bulur.
        //* Görünümdeki sütun sayısını salonun koltuk sayısına göre ayarlar.
        //* Örneğin her sırada 8 koltuk varsa 8 sütun oluşturur.
        seats.sort(function (firstSeat, secondSeat) {
            const rowComparison =
                firstSeat.seatRow.localeCompare(secondSeat.seatRow);

            if (rowComparison !== 0) {
                return rowComparison;
            }

            return firstSeat.seatNumber - secondSeat.seatNumber;
        });

        const seatsPerRow = Math.max(
            ...seats.map(seat => seat.seatNumber)
        );

        seatsContainer.style.gridTemplateColumns =
            `repeat(${seatsPerRow}, 56px)`;
        for (const seat of seats) {
            const seatButton = document.createElement("button");

            seatButton.type = "button";
            seatButton.className = "seat-button";
            seatButton.textContent =
                `${seat.seatRow}${seat.seatNumber}`;

            seatButton.disabled = seat.isSold;
            seatButton.setAttribute(
                "aria-label",
                `${seat.seatRow}${seat.seatNumber} — ${seat.isSold ? "Dolu" : "Boş"
                }`
            );

            //* Satılmış koltukları devre dışı bırakır ve sold sınıfını ekler.
            if (seat.isSold) {
                seatButton.classList.add("sold");
            }


            seatButton.setAttribute("aria-pressed", "false");

            //* Yalnızca boş koltuklara seçim işlemi ekler.
            //* Yeni seçilen butona selected sınıfını ekler.
            //* Seans numarası, sıra harfi ve koltuk numarasını selectedSeat içinde saklar.
            if (!seat.isSold) {
                seatButton.addEventListener("click", function () {
                    const previousButton =
                        seatsContainer.querySelector(".seat-button.selected");

                    if (previousButton) {
                        previousButton.classList.remove("selected");
                        previousButton.setAttribute("aria-pressed", "false");
                    }

                    seatButton.classList.add("selected");
                    seatButton.setAttribute("aria-pressed", "true");

                    selectedSeat = {
                        sessionId: session.id,
                        seatRow: seat.seatRow,
                        seatNumber: seat.seatNumber
                    };

                    selectedSeatMessage.textContent =
                        `Seçilen koltuk: ${seat.seatRow}${seat.seatNumber}`;
                    //* Koltuk seçilince müşteri adı ve satış butonunu gösterir.
                    //* Önceki satış mesajını temizler.
                    document.getElementById("ticket-form").hidden = false;
                    document.getElementById("ticket-message").textContent = "";
                });
            }
            seatsContainer.appendChild(seatButton);
        }

        const soldCount = seats.filter(seat => seat.isSold).length;

        // Boş ve dolu koltuk sayılarını ekranda gösterir.
        seatsMessage.textContent =
            `${seats.length - soldCount} boş, ${soldCount} dolu koltuk.`;
    } catch (error) {
        if (requestNumber !== seatsRequestNumber) {
            return;
        }

        seatsMessage.textContent =
            "Koltuklar yüklenemedi. Lütfen tekrar seans seçin.";
    }
}


const ticketForm = document.getElementById("ticket-form");
const ticketMessage = document.getElementById("ticket-message");
const sellTicketButton = document.getElementById("sell-ticket-button");

ticketForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (sellTicketButton.disabled) {
        return;
    }

    if (!selectedSeat) {
        ticketMessage.textContent = "Önce boş bir koltuk seçiniz.";
        return;
    }

    const customerName =
        document.getElementById("customer-name").value.trim();

    if (!customerName) {
        ticketMessage.textContent = "Müşteri adını giriniz.";
        return;
    }

    const seatToSell = { ...selectedSeat };
    const currentSeatsRequest = seatsRequestNumber;

    sellTicketButton.disabled = true;
    ticketMessage.textContent = "Bilet satılıyor...";

    try {
        //* Bilgileri POST isteğiyle backend'deki bilet satış adresine gönderir.
        const response = await fetch("/api/tickets", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                sessionId: seatToSell.sessionId,
                seatRow: seatToSell.seatRow,
                seatNumber: seatToSell.seatNumber,
                customerName: customerName
            })
        });

        if (response.status === 401) {
            window.location.replace("/index.html");
            return;
        }

        const result = await response.json();

        if (!response.ok) {
            if (currentSeatsRequest !== seatsRequestNumber) {
                return;
            }

            ticketMessage.textContent =
                result.message || "Bilet satışı yapılamadı.";

            return;
        }

        window.location.assign(
            `/success.html?ticketId=${encodeURIComponent(result.id)}`
        );
    } catch {
        if (currentSeatsRequest === seatsRequestNumber) {
            ticketMessage.textContent =
                "Satış sonucu alınamadı. Tekrar denemeden önce “Koltukları göster” butonuyla koltuk durumunu kontrol ediniz.";
        }
    } finally {
        sellTicketButton.disabled = false;
    }
});

