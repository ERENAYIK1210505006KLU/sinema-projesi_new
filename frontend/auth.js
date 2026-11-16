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
    { file: "products.html", title: "Ürünler" },
    { file: "tickets.html", title: "Satılan biletler" },
    { file: "refunds.html", title: "İadeler" },
    { file: "report.html", title: "Rapor" },
    { file: "accounting.html", title: "Muhasebe" },
    //* adminOnly: sadece yönetici (Admin) görür; görevliye (Staff) gösterilmez.
    { file: "campaigns.html", title: "Kampanyalar", adminOnly: true },
    //* newTab: Ziyaretçi ekranı lobideki ekranda açık duracağı için yeni sekmede açılır.
    { file: "visitor.html", title: "Ziyaretçi ekranı ↗", newTab: true }
];

//* Sayfanın soluna yan menüyü (<aside class="sidebar">) ekler:
//*   üstte uygulama adı, ortada sayfa bağlantıları, altta kullanıcı alanı.
//* Açık olan sayfanın bağlantısını aria-current ile işaretler (CSS vurgular).
function buildNavigation() {
    if (document.querySelector(".sidebar")) {
        return;
    }

    const sidebar = document.createElement("aside");
    sidebar.className = "sidebar";

    const brand = document.createElement("a");
    brand.className = "sidebar-brand";
    brand.href = "index.html";
    brand.textContent = "Sinema Gişesi";

    const navigation = document.createElement("nav");
    navigation.className = "sidebar-nav";
    navigation.setAttribute("aria-label", "Ana menü");

    //* Adres "/" ise ana sayfadayız demektir.
    const currentPage = window.location.pathname.split("/").pop() || "index.html";

    for (const page of menuPages) {
        const link = document.createElement("a");

        link.href = page.file;
        link.textContent = page.title;

        if (page.newTab) {
            link.target = "_blank";
            //* noopener: yeni sekme bu sekmeye erişemesin (güvenlik alışkanlığı)
            link.rel = "noopener";
        }

        if (page.adminOnly) {
            link.dataset.adminOnly = "true";
        }

        if (page.file === currentPage) {
            link.setAttribute("aria-current", "page");
        }

        navigation.appendChild(link);
    }

    //* Kullanıcı adı ve Çıkış butonu oturum doğrulanınca buraya eklenir.
    const userArea = document.createElement("div");
    userArea.className = "sidebar-user";

    sidebar.append(brand, navigation, userArea);
    document.body.prepend(sidebar);
}

//* Giriş yapan kullanıcının adını ve "Çıkış" butonunu yan menünün altına ekler.
//* (Dokümandaki "Menüde kullanıcının adı ve Çıkış butonu görünsün" maddesi.)
function showUserInMenu(user) {
    const userArea = document.querySelector(".sidebar-user");

    if (!userArea || userArea.childElementCount > 0) {
        return;
    }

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

    userArea.append(userName, logoutButton);

    //* Yönetici olmayan kullanıcıdan sadece yöneticiye ait menü bağlantılarını kaldır.
    if (user.role !== "Admin") {
        document.querySelectorAll("[data-admin-only]").forEach(link => link.remove());
    }
}

//* requireSession, backend'e mevcut kullanıcıyı sorar (GET /api/auth/me).
//* Oturum geçerliyse menüye kullanıcı adını ekler ve kullanıcıyı döndürür.
//* Oturum yoksa (401) giriş sayfasına yönlendirir ve null döndürür.
//* Müşteri hesabıyla yönetim sayfasına gelinirse müşteri sayfasına (account.html) gönderir;
//* yönetim ekranları sadece yönetici (Admin) ve görevli (Staff) içindir.
async function requireSession() {
    try {
        const user = await api.getCurrentUser();

        if (user.role === "Customer") {
            window.location.replace("/account.html");
            return null;
        }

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
