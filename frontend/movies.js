//* =====================================================================
//* movies.js — Film ekleme, düzenleme, silme ve listeleme
//* =====================================================================

const movieForm = document.getElementById("movie-form");
const genreSelect = document.getElementById("movie-genre");
const newGenreGroup = document.getElementById("new-genre-group");
const newGenreInput = document.getElementById("movie-new-genre");
const posterUrlInput = document.getElementById("movie-poster-url");
const posterFileInput = document.getElementById("movie-poster-file");
const posterPreview = document.getElementById("poster-preview");
const removePosterButton = document.getElementById("remove-poster-button");
const movieFormMessage = document.getElementById("movie-form-message");

//* Tür listesinin en altındaki "Diğer" seçeneğinin değeri.
//* Gerçek tür numaraları sayı olduğu için bununla karışmaz.
const OTHER_GENRE_VALUE = "other";

//* Seçilen afiş dosyasının önizleme adresi (URL.createObjectURL ile oluşur).
//* Yeni dosya seçilince eskisi revokeObjectURL ile bellekten silinir.
let posterPreviewUrl = null;

// ---------------------------------------------------------------------
// FİLM TÜRLERİ
// ---------------------------------------------------------------------

//* Backend'den film türlerini alıp açılır listeye ekler.
//* Listenin sonuna "Diğer" seçeneği eklenir; seçilince yeni tür yazılabilir.
async function loadGenres() {
    genreSelect.disabled = true;

    try {
        const genres = await api.getGenres();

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

        const otherOption = document.createElement("option");
        otherOption.value = OTHER_GENRE_VALUE;
        otherOption.textContent = "Diğer (yeni tür yaz)";
        genreSelect.appendChild(otherOption);

        //* "Diğer" sayesinde tür listesi boş olsa bile film eklenebilir.
        genreSelect.disabled = false;
        document.getElementById("save-movie-button").disabled = false;
    } catch (error) {
        movieFormMessage.textContent =
            "Film türleri yüklenemedi. Lütfen sayfayı yenileyiniz.";
    }
}

//* "Diğer" seçiliyse yeni tür kutusunu gösterir ve zorunlu yapar.
function updateNewGenreInput() {
    const isOther = genreSelect.value === OTHER_GENRE_VALUE;

    newGenreGroup.hidden = !isOther;
    newGenreInput.required = isOther;

    if (isOther) {
        newGenreInput.focus();
    }
}

genreSelect.addEventListener("change", updateNewGenreInput);

//* Formdaki türün numarasını döndürür.
//* "Diğer" seçildiyse önce yazılan türü backend'e kaydeder (POST /api/genres).
//* Aynı isimde tür zaten varsa backend yenisini açmaz, mevcut olanı verir.
async function resolveGenreId() {
    if (genreSelect.value !== OTHER_GENRE_VALUE) {
        return { genreId: Number(genreSelect.value), isNew: false };
    }

    const name = newGenreInput.value.trim();

    if (!name) {
        throw new Error("Yeni tür adını yazınız.");
    }

    const genre = await api.createGenre(name);
    return { genreId: genre.id, isNew: true };
}

// ---------------------------------------------------------------------
// AFİŞ ÖNİZLEME
// ---------------------------------------------------------------------

//* Formdaki adres veya seçilen dosyaya göre önizlemeyi günceller.
//* Dosya seçildiyse o, seçilmediyse yazılan adres gösterilir.
function updatePosterPreview() {
    if (posterPreviewUrl) {
        URL.revokeObjectURL(posterPreviewUrl);
        posterPreviewUrl = null;
    }

    const file = posterFileInput.files[0];
    let posterUrl = posterUrlInput.value.trim() || null;

    if (file) {
        posterPreviewUrl = URL.createObjectURL(file);
        posterUrl = posterPreviewUrl;
    }

    const title = document.getElementById("movie-title").value.trim() || "Film adı";

    posterPreview.replaceChildren(createPosterElement({ title, posterUrl }));
    removePosterButton.hidden = !posterUrl;
}

posterUrlInput.addEventListener("input", updatePosterPreview);
posterFileInput.addEventListener("change", updatePosterPreview);
document.getElementById("movie-title").addEventListener("input", updatePosterPreview);

//* Afişi kaldırır: kaydedince film afişsiz olur (yedek afiş görünür).
removePosterButton.addEventListener("click", () => {
    posterUrlInput.value = "";
    posterFileInput.value = "";
    updatePosterPreview();
});

// ---------------------------------------------------------------------
// FİLM LİSTESİ
// ---------------------------------------------------------------------

//* Backend'den film listesini alır.
//* Her film için afiş, başlık, tür ve süre içeren bir kart oluşturur.
async function loadMovies() {
    const moviesList = document.getElementById("movies-list");
    const moviesMessage = document.getElementById("movies-message");

    moviesList.replaceChildren();
    moviesMessage.textContent = "Filmler yükleniyor...";

    try {
        const movies = await api.getMovies();

        for (const movie of movies) {
            const card = document.createElement("li");
            card.className = "movie-card";

            const body = document.createElement("div");
            body.className = "movie-card-body";

            const title = document.createElement("h3");
            title.textContent = movie.title;

            const details = document.createElement("p");
            details.textContent =
                `${movie.genre} — ${movie.durationMinutes} dakika`;

            //* Her film kartına silme butonu ekler.
            //* Kullanıcı onay verirse filmin ID numarasıyla DELETE isteği gönderir.
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.textContent = "Sil";
            deleteButton.className = "small-button danger";

            deleteButton.addEventListener("click", async function () {
                const confirmed = window.confirm(
                    `"${movie.title}" filmini silmek istiyor musunuz?`
                );

                if (!confirmed) {
                    return;
                }

                deleteButton.disabled = true;

                try {
                    await api.deleteMovie(movie.id);
                } catch (error) {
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
            editButton.className = "small-button secondary";

            editButton.addEventListener("click", function () {
                movieForm.dataset.movieId = movie.id;

                document.getElementById("movie-title").value = movie.title;
                genreSelect.value = movie.genreId;
                document.getElementById("movie-duration").value =
                    movie.durationMinutes;
                document.getElementById("movie-description").value =
                    movie.description ?? "";
                document.getElementById("movie-producer").value =
                    movie.yapimci ?? "";
                posterUrlInput.value = movie.posterUrl ?? "";
                posterFileInput.value = "";

                updateNewGenreInput();
                updatePosterPreview();

                document.getElementById("add-movie-heading").textContent =
                    "Film düzenle";

                document.getElementById("save-movie-button").textContent =
                    "Değişiklikleri kaydet";

                movieFormMessage.textContent = `"${movie.title}" düzenleniyor.`;

                movieForm.scrollIntoView({
                    behavior: "smooth",
                    block: "start"
                });
            });

            const actions = document.createElement("div");
            actions.className = "movie-card-actions";
            actions.append(editButton, deleteButton);

            body.append(title, details, actions);
            card.append(createPosterElement(movie), body);
            moviesList.appendChild(card);
        }

        moviesMessage.textContent = movies.length === 0
            ? "Henüz film eklenmemiş."
            : `${movies.length} film listelendi.`;
    } catch (error) {
        moviesMessage.textContent =
            "Filmler yüklenemedi. Lütfen sayfayı yenileyiniz.";
    }
}

// ---------------------------------------------------------------------
// FORM
// ---------------------------------------------------------------------

//* Formu boşaltır ve "Yeni film ekle" moduna döndürür.
//* Veritabanındaki filmi değiştirmez.
function resetMovieForm() {
    movieForm.reset();
    delete movieForm.dataset.movieId;

    document.getElementById("add-movie-heading").textContent = "Yeni film ekle";
    document.getElementById("save-movie-button").textContent = "Filmi kaydet";

    updateNewGenreInput();
    updatePosterPreview();
}

//* Formda film ID'si varsa PUT isteğiyle mevcut filmi günceller.
//* Film ID'si yoksa POST isteğiyle yeni film oluşturur.
//* Sırası: (1) "Diğer" seçildiyse yeni türü kaydet, (2) filmi kaydet,
//*         (3) afiş dosyası seçildiyse onu yükle.
//* İşlem sırasında kontrolleri kapatarak tekrar gönderimi engeller.
movieForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (movieForm.dataset.saving === "true") {
        return;
    }

    const movieId = movieForm.dataset.movieId;
    const isEditing = Boolean(movieId);
    const posterFile = posterFileInput.files[0];

    movieForm.dataset.saving = "true";

    const controls = Array.from(
        document.querySelectorAll(
            "#movies-content input, #movies-content select, " +
            "#movies-content textarea, #movies-content button"
        )
    );

    const previousStates = controls.map(control => control.disabled);
    controls.forEach(control => control.disabled = true);

    movieFormMessage.textContent = isEditing
        ? "Değişiklikler kaydediliyor..."
        : "Film kaydediliyor...";

    let createdGenreId = null;
    let saveSucceeded = false;

    try {
        const { genreId, isNew } = await resolveGenreId();

        if (isNew) {
            createdGenreId = genreId;
        }

        const movie = {
            title: document.getElementById("movie-title").value.trim(),
            genreId: genreId,
            durationMinutes: Number(
                document.getElementById("movie-duration").value
            ),
            description:
                document.getElementById("movie-description").value.trim()
                || null,
            yapimci:
                document.getElementById("movie-producer").value.trim()
                || null,
            posterUrl: posterUrlInput.value.trim() || null
        };

        const savedMovie = isEditing
            ? await api.updateMovie(movieId, movie)
            : await api.createMovie(movie);

        let message = isEditing
            ? `"${savedMovie.title}" güncellendi.`
            : `"${savedMovie.title}" kaydedildi.`;

        //* Film kaydedildikten sonra afiş dosyası yüklenir;
        //* çünkü dosyanın hangi filme ait olduğunu film numarası belirler.
        if (posterFile) {
            try {
                await api.uploadPoster(savedMovie.id, posterFile);
            } catch (error) {
                message += ` Afiş yüklenemedi: ${error.message}`;
            }
        }

        saveSucceeded = true;
        resetMovieForm();
        movieFormMessage.textContent = message;

        await loadMovies();
    } catch (error) {
        movieFormMessage.textContent = error.message;
    } finally {
        delete movieForm.dataset.saving;

        controls.forEach((control, index) => {
            control.disabled = previousStates[index];
        });
    }

    //* Yeni tür eklendiyse açılır listeyi yenileriz ki listede görünsün.
    //* Film kaydı başarısız olduysa yeni tür seçili kalır; kullanıcı tekrar yazmaz.
    if (createdGenreId !== null) {
        await loadGenres();

        if (!saveSucceeded) {
            genreSelect.value = createdGenreId;
            updateNewGenreInput();
        }
    }
});

//* Düzenleme modundan çıkar ve formu yeni film eklemeye hazırlar.
document.getElementById("cancel-movie-edit-button")
    .addEventListener("click", function () {
        resetMovieForm();
        movieFormMessage.textContent = "";
    });

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------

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

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;

        document.getElementById("movies-content").hidden = false;
        updatePosterPreview();

        //* Oturum doğrulandıktan sonra film listesini ve türleri yükler.
        await loadMovies();
        await loadGenres();
    } catch {
        welcomeMessage.textContent = "Oturum doğrulanamadı.";

        pageMessage.textContent =
            "Sunucu bağlantısını kontrol edip sayfayı yenileyiniz.";
    }
}

initializeMoviesPage();
