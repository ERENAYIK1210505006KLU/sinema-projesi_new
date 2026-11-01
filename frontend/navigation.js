//* Bütün sayfalardaki üst menüyü aynı listeden oluşturur.
//* Açık olan sayfanın bağlantısını aria-current ile işaretler.
//* Böylece mevcut CSS, bulunduğumuz sayfanın düğmesini mavi gösterir.
//* Yeni bir menü bağlantısı eklemek için pages listesini değiştirmek yeterlidir.
const navigation = document.querySelector(".page-navigation");

if (navigation) {
    const pages = [
        { file: "dashboard.html", title: "Ana ekran" },
        { file: "movies.html", title: "Filmler" },
        { file: "halls.html", title: "Salonlar" },
        { file: "sessions.html", title: "Seanslar" },
        { file: "ticket.html", title: "Bilet satışı" },
        { file: "tickets.html", title: "Satılan biletler" }
    ];

    const currentPage = window.location.pathname.split("/").pop();

    navigation.replaceChildren();

    for (const page of pages) {
        const link = document.createElement("a");

        link.href = page.file;
        link.textContent = page.title;

        if (page.file === currentPage) {
            link.setAttribute("aria-current", "page");
        }

        navigation.appendChild(link);
    }
}