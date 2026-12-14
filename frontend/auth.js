//* =====================================================================
//* auth.js — Oturum kontrolü ve üst menü.
//* Giriş sayfası hariç her sayfa bu dosyayı yükler.
//* =====================================================================

//* Menüde görünecek sayfalar. Yeni sayfa eklemek için bu listeye eklemek yeterli.
//* group: menüde hangi açılır bölümün altında duracağı (Gişe / Tanımlar / Yönetim).
//*        group yazılmayan sayfalar (Ana sayfa, Ziyaretçi ekranı) bölümsüz, doğrudan bağlantıdır.
const menuPages = [
    { file: "index.html", title: "Ana sayfa" },

    { file: "ticket.html", title: "Bilet satışı", group: "Gişe" },
    { file: "products.html", title: "Ürünler", group: "Gişe" },
    { file: "tickets.html", title: "Satılan biletler", group: "Gişe" },

    { file: "movies.html", title: "Filmler", group: "Tanımlar" },
    { file: "halls.html", title: "Salonlar", group: "Tanımlar" },
    { file: "sessions.html", title: "Seanslar", group: "Tanımlar" },

    //* adminOnly: sadece Süper Admin (rol değeri "Admin") görür; personele (Staff) gösterilmez.
    //* Backend'de de aynı sayfaların adresleri [Authorize(Roles = Admin)] ile kapalıdır.
    { file: "refunds.html", title: "İadeler", group: "Yönetim", adminOnly: true },
    { file: "campaigns.html", title: "Kampanyalar", group: "Yönetim", adminOnly: true },
    { file: "report.html", title: "Rapor", group: "Yönetim", adminOnly: true },
    { file: "accounting.html", title: "Muhasebe", group: "Yönetim", adminOnly: true },
    { file: "staff.html", title: "Personeller", group: "Yönetim", adminOnly: true },

    //* newTab: Ziyaretçi ekranı lobideki ekranda açık duracağı için yeni sekmede açılır.
    { file: "visitor.html", title: "Ziyaretçi ekranı ↗", newTab: true }
];

//* Menüdeki tek bir sayfa bağlantısını oluşturur.
function createMenuLink(page, currentPage) {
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

    return link;
}

//* Açılır kapanır menü bölümü: başlık butonu ("Gişe") + altında bağlantı listesi.
//* Başlığa basınca bölüm açılır; aynı anda tek bölüm açık kalır (akordeon),
//* böylece menü uzayıp ekrandan taşmaz. Sayfa açılınca o sayfanın bölümü açık gelir.
function createMenuSection(groupName) {
    const section = document.createElement("div");
    section.className = "sidebar-section";
    section.dataset.group = groupName;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "sidebar-section-button";
    button.textContent = groupName;

    const list = document.createElement("div");
    list.className = "sidebar-section-links";

    button.addEventListener("click", () => {
        const willOpen = !section.classList.contains("is-open");

        //* Diğer açık bölümleri kapat
        document.querySelectorAll(".sidebar-section.is-open").forEach(other => {
            other.classList.remove("is-open");
            other.querySelector(".sidebar-section-button").setAttribute("aria-expanded", "false");
        });

        section.classList.toggle("is-open", willOpen);
        button.setAttribute("aria-expanded", String(willOpen));
    });

    section.append(button, list);
    return { section, button, list };
}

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

    //* Gruplar: { "Gişe": { section, list }, ... } — aynı gruptaki sayfalar aynı bölüme eklenir
    const sections = new Map();

    for (const page of menuPages) {
        const link = createMenuLink(page, currentPage);

        //* Bölümsüz sayfa (Ana sayfa, Ziyaretçi ekranı): doğrudan menüye eklenir
        if (!page.group) {
            navigation.appendChild(link);
            continue;
        }

        if (!sections.has(page.group)) {
            sections.set(page.group, createMenuSection(page.group));
            navigation.appendChild(sections.get(page.group).section);
        }

        sections.get(page.group).list.appendChild(link);
    }

    //* Açık olan sayfanın bölümü her zaman açık gelsin (kullanıcı nerede olduğunu görsün)
    const currentLink = navigation.querySelector('[aria-current="page"]');
    currentLink?.closest(".sidebar-section")?.classList.add("is-open");

    for (const { section, button } of sections.values()) {
        button.setAttribute("aria-expanded", String(section.classList.contains("is-open")));

        //* Bölümün bütün sayfaları sadece yöneticiye aitse bölüm de yöneticiye aittir;
        //* personel girişinde "Yönetim" bölümü tamamen kaldırılır.
        const links = [...section.querySelectorAll("a")];

        if (links.every(link => link.dataset.adminOnly === "true")) {
            section.dataset.adminOnly = "true";
        }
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

    //* Adın altında kullanıcının rolü yazar: "Süper Admin" veya "Personel".
    const userRole = document.createElement("span");
    userRole.className = "user-role";
    userRole.textContent = user.role === "Admin" ? "Süper Admin" : "Personel";

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.className = "logout-button";
    logoutButton.textContent = "Çıkış";

    logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;
        await logout();
    });

    userArea.append(userName, userRole, logoutButton);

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

        //* Personel, Süper Admin'e ait bir sayfanın adresini elle yazarsa ana sayfaya döner.
        //* (Asıl koruma backend'de; burası sadece boş/hatalı sayfa görünmesin diye.)
        const currentPage = window.location.pathname.split("/").pop() || "index.html";
        const isAdminPage = menuPages.some(page => page.file === currentPage && page.adminOnly);

        if (isAdminPage && user.role !== "Admin") {
            window.location.replace("/index.html");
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
