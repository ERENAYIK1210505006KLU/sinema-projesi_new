//* Backend'den film türlerini alıp açılır listeye ekler.
//* Örneğin Aksiyon seçildiğinde backend'e gönderilecek değer 5 olur.
async function loadGenres() {
    const genreSelect = document.getElementById("movie-genre");
    const formMessage = document.getElementById("movie-form-message");

    genreSelect.disabled = true;

    try {
        const genres = await apiRequest("/api/genres");

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Film türü seçiniz";

        genreSelect.replaceChildren(placeholder);

        for (const genre of genres) {
            const option = document.createElement("option");

            option.value = genre.id;
            option.textContent = genre.name;

            genreSelect.appendChild(option);
        }

        genreSelect.disabled = genres.length === 0;

        //* Film türleri yüklendiğinde kayıt butonunu açar.
        //* Tür listesi boşsa kayıt yapılmasını engeller.
        document.getElementById("save-movie-button").disabled =
            genres.length === 0;

        if (genres.length === 0) {
            formMessage.textContent = "Kayıtlı film türü bulunamadı.";
        }
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        formMessage.textContent =
            "Film türleri yüklenemedi. Lütfen sayfayı yenileyiniz.";
    }
}

//* Backend'den film listesini alır.
//* Her film için başlık, tür ve süre içeren bir kart oluşturur.
async function loadMovies() {
    const moviesList = document.getElementById("movies-list");
    const moviesMessage = document.getElementById("movies-message");

    moviesList.replaceChildren();
    moviesMessage.textContent = "Filmler yükleniyor...";

    try {
        const movies = await apiRequest("/api/movies");

        for (const movie of movies) {
            const card = document.createElement("li");

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const details = document.createElement("p");
            details.textContent =
                `${movie.genre} — ${movie.durationMinutes} dakika`;


            //* Her film kartına silme butonu ekler.
            //* Kullanıcı onay verirse filmin ID numarasıyla DELETE isteği gönderir.
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Filmi sil";
            deleteButton.style.backgroundColor = "#b91c1c";

            deleteButton.addEventListener("click", async function () {
                const confirmed = window.confirm(
                    `"${movie.title}" filmini silmek istiyor musunuz?`
                );

                if (!confirmed) {
                    return;
                }

                deleteButton.disabled = true;

                try {
                    await apiRequest(`/api/movies/${movie.id}`, {
                        method: "DELETE"
                    });
                } catch (error) {
                    if (error.status === 401) {
                        window.location.replace("/login.html");
                        return;
                    }

                    moviesMessage.textContent = error.message;
                    deleteButton.disabled = false;
                    return;
                }

                await loadMovies();

                moviesMessage.textContent += ` "${movie.title}" silindi.`;
            });

            //* Düzenle butonuna basıldığında seçilen filmin bilgilerini forma doldurur.
            //* Düzenlenen filmin ID numarasını formun dataset alanında saklar.
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.textContent = "Düzenle";

            editButton.addEventListener("click", function () {
                const form = document.getElementById("movie-form");

                form.dataset.movieId = movie.id;

                document.getElementById("movie-title").value = movie.title;
                document.getElementById("movie-genre").value = movie.genreId;
                document.getElementById("movie-duration").value =
                    movie.durationMinutes;
                document.getElementById("movie-description").value =
                    movie.description ?? "";
                document.getElementById("movie-producer").value =
                    movie.yapimci ?? "";

                document.getElementById("add-movie-heading").textContent =
                    "Film düzenle";

                document.getElementById("save-movie-button").textContent =
                    "Değişiklikleri kaydet";

                document.getElementById("movie-form-message").textContent =
                    `"${movie.title}" düzenleniyor.`;

                form.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            });

            card.append(title, details, editButton, deleteButton);
            moviesList.appendChild(card);
        }

        moviesMessage.textContent = movies.length === 0
            ? "Henüz film eklenmemiş."
            : `${movies.length} film listelendi.`;
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return;
        }

        moviesMessage.textContent =
            "Filmler yüklenemedi. Lütfen sayfayı yenileyiniz.";
    }
}


//* Sayfa açıldığında ortak oturum kontrolünü çalıştırır.
//* Giriş yapılmışsa kullanıcı adını gösterir ve içeriği açar.
async function initializeMoviesPage() {
    const welcomeMessage = document.getElementById("welcome-message");
    const pageMessage = document.getElementById("page-message");

    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent =
            `Hoş geldiniz, ${user.fullName}.`;

        document.getElementById("movies-content").hidden = false;
        //* Oturum doğrulandıktan sonra film listesini yükler.
        await loadMovies();

        //* Oturum doğrulandıktan sonra film türlerini yükler.
        await loadGenres();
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

initializeMoviesPage();


//* Formda film ID'si varsa PUT isteğiyle mevcut filmi günceller.
//* Film ID'si yoksa POST isteğiyle yeni film oluşturur.
//* İşlem sırasında kontrolleri kapatarak tekrar gönderimi engeller.
document.getElementById("movie-form").addEventListener(
    "submit",
    async function (event) {
        event.preventDefault();

        const form = event.currentTarget;
        const saveButton = document.getElementById("save-movie-button");
        const formMessage = document.getElementById("movie-form-message");

        if (form.dataset.saving === "true") {
            return;
        }

        const movieId = form.dataset.movieId;
        const isEditing = Boolean(movieId);

        const movie = {
            title: document.getElementById("movie-title").value.trim(),
            genreId: Number(
                document.getElementById("movie-genre").value
            ),
            durationMinutes: Number(
                document.getElementById("movie-duration").value
            ),
            description:
                document.getElementById("movie-description").value.trim()
                || null,
            yapimci:
                document.getElementById("movie-producer").value.trim()
                || null
        };

        const url = isEditing
            ? `/api/movies/${movieId}`
            : "/api/movies";

        form.dataset.saving = "true";

        const controls = Array.from(
            document.querySelectorAll(
                "#movies-content input, #movies-content select, " +
                "#movies-content textarea, #movies-content button"
            )
        );

        const previousStates = controls.map(control => control.disabled);
        controls.forEach(control => control.disabled = true);

        formMessage.textContent = isEditing
            ? "Değişiklikler kaydediliyor..."
            : "Film kaydediliyor...";

        try {
            const savedMovie = await apiRequest(url, {
                method: isEditing ? "PUT" : "POST",
                body: JSON.stringify(movie)
            });

            form.reset();
            delete form.dataset.movieId;

            document.getElementById("add-movie-heading").textContent =
                "Yeni film ekle";

            saveButton.textContent = "Filmi kaydet";

            formMessage.textContent = isEditing
                ? `"${savedMovie.title}" güncellendi.`
                : `"${savedMovie.title}" kaydedildi. Film numarası: ${savedMovie.id}`;

            await loadMovies();
        } catch (error) {
            if (error.status === 401) {
                window.location.replace("/login.html");
                return;
            }

            formMessage.textContent = error.message;
        } finally {
            delete form.dataset.saving;

            controls.forEach((control, index) => {
                control.disabled = previousStates[index];
            });
        }
    }
);

//* Düzenleme modundan çıkar ve formu yeni film eklemeye hazırlar.
//* Veritabanındaki filmi değiştirmez; sadece formu temizler.
document.getElementById("cancel-movie-edit-button")
    .addEventListener("click", function () {
        const form = document.getElementById("movie-form");

        form.reset();
        delete form.dataset.movieId;

        document.getElementById("add-movie-heading").textContent =
            "Yeni film ekle";

        document.getElementById("save-movie-button").textContent =
            "Filmi kaydet";

        document.getElementById("movie-form-message").textContent = "";
    });