//* =====================================================================
//* auth.js — Oturum kontrolü ve üst menü.
//* Giriş sayfası hariç her sayfa bu dosyayı yükler.
//* =====================================================================

//* Menüde görünecek sayfalar. Yeni sayfa eklemek için bu listeye eklemek yeterli.
const menuPages = [
    { file: "index.html", title: "Ana sayfa" },
    { file: "movies.html", title: "Filmler" },
    { file: "halls.html", title: "Salonlar" },
    { file: "sessions.html", title: "Seanslar" },
    { file: "ticket.html", title: "Bilet satışı" },
    { file: "tickets.html", title: "Satılan biletler" },
    { file: "report.html", title: "Rapor" }
];

//* Sayfadaki <nav class="page-navigation"> içine menü bağlantılarını ekler.
//* Açık olan sayfanın bağlantısını aria-current ile işaretler (CSS mavi gösterir).
function buildNavigation() {
    const navigation = document.querySelector(".page-navigation");

    if (!navigation) {
        return;
    }

    //* Adres "/" ise ana sayfadayız demektir.
    const currentPage = window.location.pathname.split("/").pop() || "index.html";

    navigation.replaceChildren();

    for (const page of menuPages) {
        const link = document.createElement("a");

        link.href = page.file;
        link.textContent = page.title;

        if (page.file === currentPage) {
            link.setAttribute("aria-current", "page");
        }

        navigation.appendChild(link);
    }
}

//* Giriş yapan kullanıcının adını ve "Çıkış" butonunu menünün sağına ekler.
//* (Dokümandaki "Menüde kullanıcının adı ve Çıkış butonu görünsün" maddesi.)
function showUserInMenu(user) {
    const navigation = document.querySelector(".page-navigation");

    if (!navigation || navigation.querySelector(".user-menu")) {
        return;
    }

    const userMenu = document.createElement("div");
    userMenu.className = "user-menu";

    const userName = document.createElement("span");
    userName.className = "user-name";
    userName.textContent = user.fullName;

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "logout-button";
    logoutButton.textContent = "Çıkış";

    logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;
        await logout();
    });

    userMenu.append(userName, logoutButton);
    navigation.appendChild(userMenu);
}

//* requireSession, backend'e mevcut kullanıcıyı sorar (GET /api/auth/me).
//* Oturum geçerliyse menüye kullanıcı adını ekler ve kullanıcıyı döndürür.
//* Oturum yoksa (401) giriş sayfasına yönlendirir ve null döndürür.
async function requireSession() {
    try {
        const user = await api.getCurrentUser();
        showUserInMenu(user);
        return user;
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return null;
        }

        throw error;
    }
}

//* Backend'deki oturum çerezini siler ve giriş sayfasına döner.
//* Oturum zaten düşmüşse (401) yine giriş sayfasına gider.
async function logout() {
    try {
        await api.logout();
    } catch (error) {
        if (error.status !== 401) {
            window.alert("Çıkış yapılamadı. Lütfen tekrar deneyiniz.");
            return;
        }
    }

    window.location.replace("/login.html");
}

//* Menü, oturum kontrolünü beklemeden hemen çizilir.
buildNavigation();
