//* =====================================================================
//* api.js — Backend ile konuşan TÜM istekler bu dosyada toplanır.
//* Sayfalar fetch'i doğrudan çağırmaz; aşağıdaki "api" nesnesini kullanır.
//* Böylece bir adres değişirse sadece bu dosyayı düzeltmek yeterli olur.
//* =====================================================================

//* Backend'e istek göndermek için ortak bir fonksiyondur.
//* url, isteğin gönderileceği adresi belirtir.
//* options, GET/POST/PUT/DELETE gibi işlem bilgilerini taşır.
//* Hata durumunda backend'in gönderdiği "message" alanını Error olarak fırlatır.
async function apiRequest(url, options = {}) {
    const headers = new Headers(options.headers);

    //* Dosya yüklerken (FormData) Content-Type'ı tarayıcı kendisi ayarlar,
    //* bu yüzden JSON başlığını sadece normal isteklerde ekliyoruz.
    if (options.body !== undefined && !(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(url, {
        ...options,
        headers: headers,
        credentials: "same-origin",
        cache: "no-store"
    });

    //* Oturum düşmüşse (401) kullanıcıyı giriş sayfasına yollar.
    //* Login isteğinin kendisi ve zaten giriş sayfasındaysak yönlendirme yapılmaz,
    //* yoksa sayfa sonsuz döngüde yenilenirdi.
    //* Giriş yapmadan da açılabilen sayfalarda (giriş, kayıt, online bilet, ziyaretçi ekranı)
    //* 401 normaldir: kullanıcı misafirdir. Bu sayfalarda giriş sayfasına yönlendirmiyoruz.
    const PUBLIC_PAGES = ["login.html", "register.html", "shop.html", "visitor.html", "cancel.html"];
    const isLoginRequest = url === "/api/auth/login";
    const currentPage = window.location.pathname.split("/").pop();
    const isOnLoginPage = PUBLIC_PAGES.includes(currentPage);

    if (response.status === 401 && !isLoginRequest && !isOnLoginPage) {
        window.location.replace("/login.html");
    }

    const responseText = await response.text();

    let data = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            if (response.ok) {
                throw new Error("Sunucudan beklenen yanıt alınamadı.");
            }
        }
    }

    if (!response.ok) {
        //* ASP.NET doğrulama hataları "errors" nesnesi içinde gelir.
        const validationMessages = data?.errors
            ? Object.values(data.errors).flat().join(" ")
            : "";

        //* 403: Giriş yapılmış ama bu işlem için yetki yok (ör. müşteri yönetim adresine girdi).
        const forbiddenMessage = response.status === 403
            ? "Bu işlem için yetkiniz yok."
            : "";

        const error = new Error(
            data?.message ||
            validationMessages ||
            forbiddenMessage ||
            `İşlem tamamlanamadı. Hata kodu: ${response.status}`
        );

        error.status = response.status;

        throw error;
    }

    return data;
}

//* JavaScript nesnesini JSON gövdeli bir istek ayarına dönüştürür.
function jsonBody(method, value) {
    return {
        method: method,
        body: JSON.stringify(value)
    };
}

//* Dokümandaki API uç noktalarının her biri için bir fonksiyon.
const api = {
    // ---- Giriş / Çıkış ----
    login: (username, password) =>
        apiRequest("/api/auth/login", jsonBody("POST", { username, password })),
    //* Müşteri kaydı: { fullName, email, password } → kayıttan sonra oturum da açılır.
    register: (account) => apiRequest("/api/auth/register", jsonBody("POST", account)),
    logout: () => apiRequest("/api/auth/logout", { method: "POST" }),
    getCurrentUser: () => apiRequest("/api/auth/me"),

    // ---- Film türleri ----
    getGenres: () => apiRequest("/api/genres"),
    //* Aynı isimde tür varsa backend mevcut türü döndürür.
    createGenre: (name) => apiRequest("/api/genres", jsonBody("POST", { name })),

    // ---- Filmler ----
    getMovies: () => apiRequest("/api/movies"),
    getMovie: (id) => apiRequest(`/api/movies/${id}`),
    createMovie: (movie) => apiRequest("/api/movies", jsonBody("POST", movie)),
    updateMovie: (id, movie) => apiRequest(`/api/movies/${id}`, jsonBody("PUT", movie)),
    deleteMovie: (id) => apiRequest(`/api/movies/${id}`, { method: "DELETE" }),
    //* Afiş dosyasını form-data olarak gönderir (alan adı backend'deki "file").
    uploadPoster: (id, file) => {
        const formData = new FormData();
        formData.append("file", file);
        return apiRequest(`/api/movies/${id}/poster`, { method: "POST", body: formData });
    },

    // ---- Salonlar ----
    getHalls: () => apiRequest("/api/halls"),
    createHall: (hall) => apiRequest("/api/halls", jsonBody("POST", hall)),

    // ---- Seanslar ----
    //* date verilirse (ör. "2026-11-01") sadece o günün seanslarını getirir.
    getSessions: (date) => apiRequest(
        date ? `/api/sessions?date=${encodeURIComponent(date)}` : "/api/sessions"
    ),
    getSession: (id) => apiRequest(`/api/sessions/${id}`),
    createSession: (session) => apiRequest("/api/sessions", jsonBody("POST", session)),
    deleteSession: (id) => apiRequest(`/api/sessions/${id}`, { method: "DELETE" }),
    getSeats: (sessionId) => apiRequest(`/api/sessions/${sessionId}/seats`),

    // ---- Biletler ----
    sellTicket: (ticket) => apiRequest("/api/tickets", jsonBody("POST", ticket)),
    getTickets: () => apiRequest("/api/tickets"),
    getTicket: (id) => apiRequest(`/api/tickets/${id}`),
    cancelTicket: (id) => apiRequest(`/api/tickets/${id}`, { method: "DELETE" }),

    // ---- Ürünler ----
    getProducts: () => apiRequest("/api/products"),
    createProduct: (product) => apiRequest("/api/products", jsonBody("POST", product)),
    updateProduct: (id, product) => apiRequest(`/api/products/${id}`, jsonBody("PUT", product)),
    deleteProduct: (id) => apiRequest(`/api/products/${id}`, { method: "DELETE" }),

    // ---- Ürün satışları ----
    sellProduct: (sale) => apiRequest("/api/product-sales", jsonBody("POST", sale)),
    //* date verilirse (ör. "2026-11-03") sadece o günün satışlarını getirir.
    getProductSales: (date) => apiRequest(
        date ? `/api/product-sales?date=${encodeURIComponent(date)}` : "/api/product-sales"
    ),
    cancelProductSale: (id) => apiRequest(`/api/product-sales/${id}`, { method: "DELETE" }),

    // ---- Rapor ----
    getDailyReport: (date) =>
        apiRequest(`/api/reports/daily?date=${encodeURIComponent(date)}`),

    //* Muhasebe: giderler ve gelir–gider özeti (from/to: "YYYY-AA-GG")
    getExpenses: (from, to) => apiRequest(
        `/api/expenses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),
    getExpenseCategories: () => apiRequest("/api/expenses/categories"),
    createExpense: (expense) => apiRequest("/api/expenses", jsonBody("POST", expense)),
    updateExpense: (id, expense) => apiRequest(`/api/expenses/${id}`, jsonBody("PUT", expense)),
    deleteExpense: (id) => apiRequest(`/api/expenses/${id}`, { method: "DELETE" }),
    getAccountingSummary: (from, to) => apiRequest(
        `/api/accounting/summary?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),

    //* Personel denetimi (sadece Süper Admin): ciro karşılaştırması, tek personel detayı, yeni personel
    getStaffSummaries: (from, to) => apiRequest(
        `/api/staff?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),
    getStaffDetail: (id, from, to) => apiRequest(
        `/api/staff/${id}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    ),
    createStaff: (staff) => apiRequest("/api/staff", jsonBody("POST", staff)),

    //* Kampanyalar (sadece yönetici): indirimli bilet ve hediye bilet kampanyaları
    getCampaigns: () => apiRequest("/api/campaigns"),
    createCampaign: (campaign) => apiRequest("/api/campaigns", jsonBody("POST", campaign)),
    updateCampaign: (id, campaign) => apiRequest(`/api/campaigns/${id}`, jsonBody("PUT", campaign)),
    deleteCampaign: (id) => apiRequest(`/api/campaigns/${id}`, { method: "DELETE" }),

    //* Müşterinin kendi biletleri (sadece müşteri hesabı): yaklaşan ve geçmiş
    getMyTickets: () => apiRequest("/api/me/tickets"),

    //* Online bilet (giriş gerektirmez; müşteri girişliyse bilet hesaba bağlanır)
    getShopSession: (id) => apiRequest(`/api/shop/sessions/${id}`),
    buyTickets: (order) => apiRequest("/api/shop/tickets", jsonBody("POST", order)),
    getBanks: () => apiRequest("/api/shop/banks"),

    //* Bilet numarası + e-posta ile bilet bulma ve iptal (misafir; giriş gerektirmez)
    lookupTicket: (code, email) =>
        apiRequest("/api/shop/tickets/lookup", jsonBody("POST", { code, email })),
    cancelTicketByCode: (code, email) =>
        apiRequest("/api/shop/tickets/cancel", jsonBody("POST", { code, email })),

    //* Müşterinin kendi biletini iptal etmesi (Biletlerim)
    //* refundMethod: "Card" (karta iade) veya "Wallet" (sinema bakiyesine iade)
    cancelMyTicket: (ticketId, refundMethod) =>
        apiRequest(`/api/me/tickets/${ticketId}/cancel`, jsonBody("POST", { refundMethod })),
    //* Sinema bakiyesi: { balance, discount }
    getWallet: () => apiRequest("/api/me/wallet"),
    //* Öğrenci tarifesi (sadece müşteri): bilgi ve bir kerelik tanımlama
    getStudent: () => apiRequest("/api/me/student"),
    registerStudent: (student) => apiRequest("/api/me/student", jsonBody("POST", student)),

    //* İadeler (yönetici/görevli). status: "Bekliyor", "Tamamlandı" veya boş (hepsi)
    getRefunds: (status) => apiRequest(
        status ? `/api/refunds?status=${encodeURIComponent(status)}` : "/api/refunds"
    ),
    completeRefund: (id) => apiRequest(`/api/refunds/${id}/complete`, { method: "POST" }),

    //* Müşteri kampanyaları (sadece müşteri hesabı): geçerli kampanyalar ve kupon kodu kontrolü
    //* check: { code, sessionId, seatCount } → { subtotal, discount, total, campaignName, code }
    getActiveCampaigns: () => apiRequest("/api/shop/campaigns"),
    checkCampaignCode: (check) => apiRequest("/api/shop/campaigns/check", jsonBody("POST", check)),

    //* Ziyaretçi ekranı (giriş gerektirmez). Tarih verilmezse bugünün kalan seansları gelir.
    getVisitorProgram: (date) => apiRequest(
        date ? `/api/visitor/program?date=${encodeURIComponent(date)}` : "/api/visitor/program"
    )
};
