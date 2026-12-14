//* =====================================================================
//* shop.js — Online bilet satın alma (müşteri tarafı)
//* 1) Gün seçilir, o günün seansları film film listelenir (GET /api/visitor/program)
//* 2) Seans seçilir, koltuk haritası açılır (GET /api/shop/sessions/{id}); 1–6 koltuk seçilir
//* 3) Satın al → POST /api/shop/tickets → bilet kodları gösterilir
//* Müşteri hesabıyla giriş yapılmışsa ad/e-posta istenmez, biletler hesaba bağlanır.
//* Müşteri sepette kampanya kodu uygulayabilir (POST /api/shop/campaigns/check).
//* Ekrandaki indirim sadece bilgi içindir; asıl hesabı satın almada backend yeniden yapar.
//* =====================================================================

const MAX_SEATS = 6;      //* bir seferde alınabilecek en fazla koltuk (backend ile aynı)
const DAY_COUNT = 7;      //* bugünden itibaren kaç gün gösterilecek

const stepSessions = document.getElementById("step-sessions");
const stepSeats = document.getElementById("step-seats");
const stepDone = document.getElementById("step-done");

const shopNav = document.getElementById("shop-nav");
const shopDays = document.getElementById("shop-days");
const shopMovies = document.getElementById("shop-movies");
const sessionsMessage = document.getElementById("sessions-message");

const sessionHead = document.getElementById("session-head");
const seatsContainer = document.getElementById("seats-container");
const seatsMessage = document.getElementById("seats-message");
const summarySeats = document.getElementById("summary-seats");
const summaryTotal = document.getElementById("summary-total");
const summaryTotalLabel = document.getElementById("summary-total-label");

//* Kampanya / kupon kodu alanları
const campaignBox = document.getElementById("campaign-box");
const campaignGuest = document.getElementById("campaign-guest");
const campaignCodeInput = document.getElementById("campaign-code");
const applyCampaignButton = document.getElementById("apply-campaign");
const campaignMessage = document.getElementById("campaign-message");
const priceLines = document.getElementById("price-lines");

const buyForm = document.getElementById("buy-form");
const buyerAccount = document.getElementById("buyer-account");
const guestFields = document.getElementById("guest-fields");
const guestName = document.getElementById("guest-name");
const guestEmail = document.getElementById("guest-email");
const buyerPhone = document.getElementById("buyer-phone");
const buyButton = document.getElementById("buy-button");
const buyMessage = document.getElementById("buy-message");

//* Kart alanları (sadece görsel ödeme; değerler backend'e gönderilmez)
const cardName = document.getElementById("card-name");
const cardNumber = document.getElementById("card-number");
const cardExpiry = document.getElementById("card-expiry");
const cardCvv = document.getElementById("card-cvv");
const cardBank = document.getElementById("card-bank");

//* Ödeme yöntemi (müşteri): kart veya sinema bakiyesi
const paymentMethods = document.getElementById("payment-methods");
const cardFields = document.getElementById("card-fields");
const walletBalanceText = document.getElementById("wallet-balance-text");
let walletBalance = 0;          //* müşterinin sinema bakiyesi (GET /api/me/wallet)
let walletDiscount = 100;       //* bakiyeyle ödemedeki indirim (backend'den gelir)

//* Seçili ödeme yöntemi: "Card" veya "Wallet" (misafirde her zaman kart)
function selectedPaymentMethod() {
    if (!isCustomer()) {
        return "Card";
    }

    return document.querySelector('input[name="payment-method"]:checked').value;
}

//* Sayfanın durumu
let currentUser = null;        //* giriş yapan kullanıcı (yoksa null = misafir)
let currentSession = null;     //* seçilen seans
let selectedSeats = [];        //* seçilen koltuklar: [{ seatRow: "C", seatNumber: 5 }, ...]
let selectedDay = todayAsDateString();

//* Kampanya durumu
let campaignCode = null;       //* müşterinin "Uygula" dediği kod (koltuk sayısı değişince yeniden kontrol edilir)
let isStudent = false;         //* müşteri hesabı öğrenci olarak tanımlıysa true (GET /api/me/student)
let campaignResult = null;     //* kod geçerliyse backend'in hesapladığı ara toplam / indirim / ödenecek
let campaignCheckNumber = 0;   //* üst üste istek gönderilirse sadece SONUNCUNUN cevabını kullanmak için sayaç

const isCustomer = () => currentUser?.role === "Customer";

// ---------------------------------------------------------------------
// ÜST MENÜ: misafire "Giriş / Kayıt", müşteriye "Hesabım / Çıkış"
// ---------------------------------------------------------------------
function renderNav() {
    shopNav.replaceChildren();

    const addLink = (text, href) => {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = text;
        shopNav.appendChild(link);
    };

    if (isCustomer()) {
        addLink("Kampanyalar", "offers.html");
        addLink(`Hesabım (${currentUser.fullName})`, "account.html");
    } else if (currentUser) {
        //* Görevli/yönetici bu sayfayı açarsa yönetim paneline dönüş bağlantısı
        addLink("Yönetim paneli", "index.html");
    } else {
        //* Misafir bileti, bilet numarası ve e-postasıyla bu sayfadan iptal eder.
        addLink("Bilet iptal", "cancel.html");
        addLink("Giriş yap", "login.html");
        addLink("Kayıt ol", "register.html");
    }
}

// ---------------------------------------------------------------------
// 1) GÜNLER VE SEANSLAR
// ---------------------------------------------------------------------
function renderDays() {
    shopDays.replaceChildren();

    for (let offset = 0; offset < DAY_COUNT; offset++) {
        const date = new Date();
        date.setDate(date.getDate() + offset);
        const key = toDateKey(date);

        const button = document.createElement("button");
        button.type = "button";
        button.className = key === selectedDay ? "shop-day is-active" : "shop-day";
        button.setAttribute("aria-pressed", String(key === selectedDay));

        const name = document.createElement("strong");
        name.textContent = offset === 0 ? "Bugün" : offset === 1
            ? "Yarın"
            : date.toLocaleDateString("tr-TR", { weekday: "short" });

        const day = document.createElement("span");
        day.textContent = date.toLocaleDateString("tr-TR", { day: "numeric", month: "short" });

        button.append(name, day);
        button.addEventListener("click", () => {
            selectedDay = key;
            renderDays();
            loadPrograms();
        });

        shopDays.appendChild(button);
    }
}

async function loadPrograms() {
    shopMovies.replaceChildren();
    sessionsMessage.textContent = "Seanslar yükleniyor...";

    try {
        const program = await api.getVisitorProgram(selectedDay);

        if (program.movies.length === 0) {
            sessionsMessage.textContent = "Bu gün için satışta seans yok. Başka bir gün seçin.";
            return;
        }

        sessionsMessage.textContent = "";

        for (const movie of program.movies) {
            shopMovies.appendChild(createMovieCard(movie));
        }
    } catch (error) {
        sessionsMessage.textContent = error.message;
    }
}

function createMovieCard(movie) {
    const item = document.createElement("li");
    item.className = "shop-movie";

    const body = document.createElement("div");
    body.className = "shop-movie-body";

    const title = document.createElement("h2");
    title.textContent = movie.title;

    const meta = document.createElement("p");
    meta.className = "muted";
    meta.textContent = `${movie.genre} · ${movie.durationMinutes} dakika`;

    const times = document.createElement("div");
    times.className = "shop-times";

    for (const session of movie.sessions) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "shop-time";
        button.disabled = session.availableSeats === 0;

        const time = document.createElement("strong");
        time.textContent = formatTime(session.startTime);

        const info = document.createElement("span");
        info.textContent = session.availableSeats === 0
            ? `${session.hallName} · Dolu`
            : `${session.hallName} · ${formatPrice(session.price)}`;

        button.append(time, info);
        button.addEventListener("click", () => openSession(session.sessionId));
        times.appendChild(button);
    }

    body.append(title, meta, times);
    item.append(createPosterElement(movie, "shop-poster"), body);
    return item;
}

// ---------------------------------------------------------------------
// 2) KOLTUK SEÇİMİ
// ---------------------------------------------------------------------
function showStep(step) {
    stepSessions.hidden = step !== "sessions";
    stepSeats.hidden = step !== "seats";
    stepDone.hidden = step !== "done";
    window.scrollTo({ top: 0, behavior: "smooth" });
}

async function openSession(sessionId) {
    selectedSeats = [];
    buyMessage.textContent = "";
    showStep("seats");
    sessionHead.replaceChildren();
    seatsContainer.replaceChildren();
    seatsMessage.classList.remove("is-error");
    seatsMessage.textContent = "Koltuklar yükleniyor...";
    updateSummary();
    checkCampaign();   //* seans değişti, koltuk yok: eski indirim silinir (yazılan kod kalır)

    try {
        currentSession = await api.getShopSession(sessionId);
        renderSessionHead();
        renderSeatMap();
        seatsMessage.textContent = currentSession.isOnSale
            ? `En fazla ${MAX_SEATS} koltuk seçebilirsiniz.`
            : "Bu seans başladı, satış kapandı.";
    } catch (error) {
        seatsMessage.textContent = error.message;
    }
}

function renderSessionHead() {
    const info = document.createElement("div");

    const title = document.createElement("h1");
    title.textContent = currentSession.movieTitle;

    const details = document.createElement("p");
    details.className = "muted";
    details.textContent =
        `${currentSession.hallName} · ${formatDayHeading(toDateKey(currentSession.startTime))}, ` +
        `${formatTime(currentSession.startTime)} · Bilet ${formatPrice(currentSession.price)}`;

    info.append(title, details);
    sessionHead.replaceChildren(
        createPosterElement({ title: currentSession.movieTitle, posterUrl: currentSession.posterUrl }, "shop-poster-small"),
        info);
}

//* Koltukları sinema düzeninde çizer (ticket.js'teki gişe ekranıyla aynı yöntem):
//* ilk sütun sıra harfleri, üstte koltuk numaraları, en altta perde.
function renderSeatMap() {
    const seats = currentSession.seats;

    //* Kural notu: VIP cümlesi sadece bu salonda VIP koltuk varsa görünür
    //* (3 sıra veya daha az sıralı küçük salonlarda VIP sıra yoktur).
    const hasVip = seats.some(seat => seat.isVip);
    document.getElementById("seat-rules").textContent =
        (hasVip ? "En arkadaki 2 sıra (A ve B) VIP’tir; VIP koltuklar sadece gişeden yüz yüze satılır. " : "") +
        "Birden fazla bilet alırken koltuklar aynı sırada ve yan yana olmalıdır.";
    const rowLetters = [...new Set(seats.map(seat => seat.seatRow))].sort();
    const seatsPerRow = Math.max(...seats.map(seat => seat.seatNumber));

    seatsContainer.replaceChildren();
    seatsContainer.style.gridTemplateColumns =
        `var(--row-label-width) repeat(${seatsPerRow}, var(--seat-size))`;

    seatsContainer.appendChild(document.createElement("span"));

    for (let number = 1; number <= seatsPerRow; number++) {
        const label = document.createElement("span");
        label.className = "seat-col-label";
        label.textContent = number;
        seatsContainer.appendChild(label);
    }

    for (const rowLetter of rowLetters) {
        const rowLabel = document.createElement("span");
        rowLabel.className = "seat-row-label";
        rowLabel.textContent = rowLetter;
        seatsContainer.appendChild(rowLabel);

        seats
            .filter(seat => seat.seatRow === rowLetter)
            .sort((first, second) => first.seatNumber - second.seatNumber)
            .forEach(seat => seatsContainer.appendChild(createSeatButton(seat)));
    }

    const screen = document.createElement("div");
    screen.className = "screen";
    screen.textContent = "PERDE";
    screen.style.gridColumn = "1 / -1";
    seatsContainer.appendChild(screen);
}

function createSeatButton(seat) {
    const label = seatLabel(seat.seatRow, seat.seatNumber);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "seat-button";
    button.textContent = seat.seatNumber;
    button.title = label;
    button.setAttribute("aria-label", `${label} — ${seat.isSold ? "Dolu" : "Boş"}`);

    if (seat.isSold || !currentSession.isOnSale) {
        button.classList.toggle("sold", seat.isSold);
        button.disabled = true;
        return button;
    }

    //* VIP koltuk (en arka 2 sıra): online satılmaz. Buton tıklanabilir kalıyor ki
    //* müşteri tıklayınca neden alamadığını görsün.
    if (seat.isVip) {
        button.classList.add("vip");
        button.setAttribute("aria-label", `${label} — VIP, sadece gişeden satılır`);
        button.addEventListener("click", () => {
            showSeatWarning("Bu koltuklar VIP’tir. VIP koltuklar için sadece gişeden yüz yüze bilet satışı yapılmaktadır.");
        });
        return button;
    }

    button.setAttribute("aria-pressed", "false");

    //* Tıklanınca seç / seçimi kaldır. 6'dan fazla seçilemez, koltuklar yan yana olmalı.
    button.addEventListener("click", () => {
        const index = selectedSeats.findIndex(selected =>
            selected.seatRow === seat.seatRow && selected.seatNumber === seat.seatNumber);

        if (index >= 0) {
            //* Ortadaki koltuk kaldırılırsa seçim ikiye bölünür (C4 _ C6); sadece kenardakiler kaldırılabilir.
            if (!isAtEdgeOfSelection(seat)) {
                showSeatWarning("Ortadaki koltuğu kaldıramazsınız. Önce kenardaki koltukları kaldırın.");
                return;
            }

            selectedSeats.splice(index, 1);
        } else if (selectedSeats.length >= MAX_SEATS) {
            showSeatWarning(`Bir seferde en fazla ${MAX_SEATS} koltuk seçebilirsiniz.`);
            return;
        } else if (!isNextToSelection(seat)) {
            showSeatWarning(
                "Birden fazla bilet alırken koltuklar aynı sırada ve yan yana olmalıdır. " +
                "Seçtiğiniz koltukların hemen yanındaki koltuğu seçebilir ya da seçimi kaldırıp baştan seçebilirsiniz.");
            return;
        } else {
            selectedSeats.push({ seatRow: seat.seatRow, seatNumber: seat.seatNumber });
        }

        const isSelected = index < 0;
        button.classList.toggle("selected", isSelected);
        button.setAttribute("aria-pressed", String(isSelected));
        seatsMessage.classList.remove("is-error");
        seatsMessage.textContent = `En fazla ${MAX_SEATS} koltuk seçebilirsiniz.`;
        updateSummary();
        //* Koltuk sayısı değişti: indirim de değişir (ör. hediye bilet için bilet sayısı yetmeyebilir)
        checkCampaign();
    });

    return button;
}

// ---------------------------------------------------------------------
// KOLTUK KURALLARI (backend de aynı kuralları kontrol eder: SeatRules)
// ---------------------------------------------------------------------

//* Seçili koltukların numaraları (küçükten büyüğe)
function selectedNumbers() {
    return selectedSeats.map(selected => selected.seatNumber).sort((a, b) => a - b);
}

//* Yeni koltuk seçime eklenebilir mi? Seçim boşsa her koltuk olur; değilse
//* aynı sırada ve seçili bloğun hemen solunda ya da sağında olmalı.
//* Örn. C4-C5 seçiliyse sadece C3 veya C6 eklenebilir.
function isNextToSelection(seat) {
    if (selectedSeats.length === 0) {
        return true;
    }

    if (selectedSeats[0].seatRow !== seat.seatRow) {
        return false;
    }

    const numbers = selectedNumbers();
    return seat.seatNumber === numbers[0] - 1 || seat.seatNumber === numbers[numbers.length - 1] + 1;
}

//* Seçili koltuk bloğun en solunda veya en sağında mı? (sadece kenardakiler kaldırılabilir)
function isAtEdgeOfSelection(seat) {
    const numbers = selectedNumbers();
    return seat.seatNumber === numbers[0] || seat.seatNumber === numbers[numbers.length - 1];
}

//* Koltuk haritasının altındaki uyarıyı kırmızı gösterir.
function showSeatWarning(text) {
    seatsMessage.textContent = text;
    seatsMessage.classList.add("is-error");
}

//* Sepet: seçilen koltuklar, adet × fiyat ve toplam
function updateSummary() {
    const count = selectedSeats.length;
    const price = currentSession?.price ?? 0;
    //* Öğrenci hesabında her bilet %15 indirimli öğrenci fiyatındandır (backend hesaplayıp gönderir)
    const studentPrice = currentSession?.studentPrice ?? price;
    const unitPrice = isStudent ? studentPrice : price;

    summarySeats.textContent = count === 0
        ? `Koltuk seçmediniz. (En fazla ${MAX_SEATS})`
        : `${selectedSeats.map(seat => seatLabel(seat.seatRow, seat.seatNumber)).join(", ")} · ` +
          `${count} × ${formatPrice(unitPrice)}${isStudent ? " (öğrenci)" : ""}`;

    //* Tutarlar: ara toplam → (öğrenci indirimi) → (kampanya indirimi) → (bakiye indirimi) → ödenecek
    //* Bu hesap sadece GÖSTERMEK içindir; asıl tutarı satın almada backend yeniden hesaplar.
    const subtotal = campaignResult ? campaignResult.subtotal : count * price;
    const studentAmount = campaignResult ? campaignResult.studentDiscount : count * (price - unitPrice);
    const afterCampaign = campaignResult ? campaignResult.total : count * unitPrice;
    const useWallet = selectedPaymentMethod() === "Wallet" && count > 0;
    const walletAmount = useWallet ? Math.min(walletDiscount, afterCampaign) : 0;
    const toPay = afterCampaign - walletAmount;

    document.getElementById("summary-subtotal").textContent = formatPrice(subtotal);

    //* Öğrenci indirimi satırı
    document.getElementById("student-line").hidden = !(studentAmount > 0);
    document.getElementById("summary-student").textContent = `−${formatPrice(studentAmount)}`;

    //* Kampanya satırı
    document.getElementById("campaign-line").hidden = !campaignResult;

    if (campaignResult) {
        document.getElementById("summary-discount-label").textContent = `İndirim (${campaignResult.code})`;
        document.getElementById("summary-discount").textContent = `−${formatPrice(campaignResult.discount)}`;
    }

    //* Bakiye satırı
    document.getElementById("wallet-line").hidden = !useWallet;
    document.getElementById("summary-wallet").textContent = `−${formatPrice(walletAmount)}`;

    const hasDiscount = Boolean(campaignResult) || useWallet || studentAmount > 0;
    priceLines.hidden = !hasDiscount;
    summaryTotalLabel.textContent = hasDiscount ? "Ödenecek" : "Toplam";
    summaryTotal.textContent = formatPrice(toPay);

    //* Bakiye yetiyor mu?
    const walletShort = useWallet && toPay > walletBalance;

    if (isCustomer()) {
        walletBalanceText.textContent = walletShort
            ? `Bakiyeniz: ${formatPrice(walletBalance)} — bu alışveriş için yetersiz`
            : `Bakiyeniz: ${formatPrice(walletBalance)}`;
        walletBalanceText.classList.toggle("is-error", walletShort);
    }

    //* Kod kontrol edilirken satın almayı beklet: ekrandaki tutar henüz güncel olmayabilir.
    buyButton.disabled = count === 0 || applyCampaignButton.disabled || walletShort;
}

// ---------------------------------------------------------------------
// KAMPANYA / KUPON KODU (sadece müşteri)
// ---------------------------------------------------------------------

//* Kodu backend'e kontrol ettirir. Koltuk sayısı her değiştiğinde de çağrılır.
async function checkCampaign() {
    if (!campaignCode) {
        return;
    }

    if (selectedSeats.length === 0) {
        campaignCheckNumber++;          //* yolda olan eski kontrolün cevabı artık kullanılmasın
        campaignResult = null;
        applyCampaignButton.disabled = false;
        campaignMessage.textContent = "Kodu uygulamak için koltuk seçiniz.";
        campaignMessage.className = "campaign-message";
        updateSummary();
        return;
    }

    const checkNumber = ++campaignCheckNumber;
    applyCampaignButton.disabled = true;
    updateSummary();

    try {
        const result = await api.checkCampaignCode({
            code: campaignCode,
            sessionId: currentSession.id,
            seatCount: selectedSeats.length
        });

        //* Bu arada yeni bir kontrol başladıysa eski cevabı yok say.
        if (checkNumber !== campaignCheckNumber) {
            return;
        }

        campaignResult = result;
        campaignMessage.textContent = `✓ ${result.campaignName} uygulandı.`;
        campaignMessage.className = "campaign-message is-success";
    } catch (error) {
        if (checkNumber !== campaignCheckNumber) {
            return;
        }

        campaignResult = null;
        campaignMessage.textContent = error.message;
        campaignMessage.className = "campaign-message is-error";
    } finally {
        if (checkNumber === campaignCheckNumber) {
            applyCampaignButton.disabled = false;
            updateSummary();
        }
    }
}

//* Kodu ve indirimi sıfırlar (kutu boşken "Uygula" denince ve satın alma bitince).
function clearCampaign() {
    campaignCheckNumber++;
    campaignCode = null;
    campaignResult = null;
    campaignCodeInput.value = "";
    campaignMessage.textContent = "";
    applyCampaignButton.disabled = false;
    updateSummary();
}

function applyCampaign() {
    const code = campaignCodeInput.value.trim().toUpperCase();

    if (!code) {
        clearCampaign();
        return;
    }

    campaignCodeInput.value = code;
    campaignCode = code;
    checkCampaign();
}

applyCampaignButton.addEventListener("click", applyCampaign);

//* Kod kutusunda Enter'a basılınca da uygula
campaignCodeInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
        event.preventDefault();
        applyCampaign();
    }
});

//* Müşteri girişliyse ad/e-posta alanlarını gizler, bilgiyi hesaptan gösterir.
function renderBuyerFields() {
    buyerAccount.hidden = !isCustomer();
    guestFields.hidden = isCustomer();
    guestName.required = !isCustomer();
    guestEmail.required = !isCustomer();

    //* Kampanya kodu alanı sadece müşteriye; misafire "giriş yapın" yazısı.
    //* (Görevli/yönetici bu sayfayı açarsa ikisi de gizli kalır.)
    campaignBox.hidden = !isCustomer();
    campaignGuest.hidden = currentUser !== null;

    //* Ödeme yöntemi seçimi sadece müşteriye (bakiye hesaba bağlı)
    paymentMethods.hidden = !isCustomer();

    if (isCustomer()) {
        buyerAccount.textContent =
            `Biletler ${currentUser.fullName} (${currentUser.username}) hesabına kaydedilecek.`;
    }
}

// ---------------------------------------------------------------------
// 3) SATIN ALMA
// ---------------------------------------------------------------------

//* KART ALANLARI: yazarken biçimlendirme
//* Kart numarası: sadece rakam, 4'erli gruplar → "1234 5678 9012 3456"
cardNumber.addEventListener("input", () => {
    const digits = cardNumber.value.replace(/\D/g, "").slice(0, 16);
    cardNumber.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
});

//* Son kullanma: 2 rakamdan sonra "/" eklenir → "08/28"
cardExpiry.addEventListener("input", () => {
    const digits = cardExpiry.value.replace(/\D/g, "").slice(0, 4);
    cardExpiry.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
});

cardCvv.addEventListener("input", () => {
    cardCvv.value = cardCvv.value.replace(/\D/g, "").slice(0, 3);
});

//* KART ÖNİZLEMESİ: alanlara yazılanları kartın üstüne yansıtır.
const cardPreview = document.getElementById("card-preview");

//* Kart numarasının ilk hanesine göre kart markası (sadece yazı olarak gösterilir).
function getCardBrand(digits) {
    if (digits.startsWith("4")) {
        return "VISA";
    }

    if (digits.startsWith("5")) {
        return "Mastercard";
    }

    if (digits.startsWith("9")) {
        return "TROY";
    }

    return "";
}

function updateCardPreview() {
    const digits = cardNumber.value.replace(/\D/g, "");

    //* Yazılmayan haneler • olarak görünür: "4111 11•• •••• ••••"
    const masked = digits.padEnd(16, "•").replace(/(.{4})(?=.)/g, "$1 ");

    document.getElementById("preview-number").textContent = masked;
    document.getElementById("preview-brand").textContent = getCardBrand(digits);
    document.getElementById("preview-name").textContent =
        cardName.value.trim().toLocaleUpperCase("tr-TR") || "AD SOYAD";
    document.getElementById("preview-expiry").textContent = cardExpiry.value || "AA/YY";
    document.getElementById("preview-cvv").textContent = cardCvv.value.padEnd(3, "•");
}

for (const input of [cardName, cardNumber, cardExpiry, cardCvv]) {
    input.addEventListener("input", updateCardPreview);
}

//* CVV yazılırken kart arka yüzüne döner, çıkınca ön yüze geri döner.
cardCvv.addEventListener("focus", () => cardPreview.classList.add("is-flipped"));
cardCvv.addEventListener("blur", () => cardPreview.classList.remove("is-flipped"));

//* Kart bilgilerinin BİÇİMİNİ kontrol eder (gerçek bir banka doğrulaması yoktur).
//* Sorun yoksa null, varsa hata mesajı döner.
function checkCardFields() {
    if (!cardName.value.trim()) {
        return "Kart üzerindeki ismi giriniz.";
    }

    if (!cardBank.value) {
        return "Kartınızın bankasını seçiniz.";
    }

    if (cardNumber.value.replace(/\D/g, "").length !== 16) {
        return "Kart numarası 16 haneli olmalıdır.";
    }

    const match = cardExpiry.value.match(/^(\d{2})\/(\d{2})$/);
    const month = match ? Number(match[1]) : 0;

    if (!match || month < 1 || month > 12) {
        return "Son kullanma tarihini AA/YY biçiminde giriniz (örn. 08/28).";
    }

    //* Kart, son kullanma ayının sonuna kadar geçerlidir.
    //* new Date(yıl, ay, 1): JavaScript'te ay 0'dan başladığı için bu, bir sonraki ayın ilk günüdür.
    const expiryEnd = new Date(2000 + Number(match[2]), month, 1);

    if (expiryEnd <= new Date()) {
        return "Kartın son kullanma tarihi geçmiş.";
    }

    if (cardCvv.value.length !== 3) {
        return "CVV 3 haneli olmalıdır.";
    }

    return null;
}

//* Ödeme alınıyormuş gibi kısa bir bekleme (sadece görsel).
function waitForPayment() {
    return new Promise(resolve => setTimeout(resolve, 800));
}
buyForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (selectedSeats.length === 0) {
        return;
    }

    const paymentMethod = selectedPaymentMethod();

    //* Kart alanları sadece kartla ödemede kontrol edilir
    const cardError = paymentMethod === "Card" ? checkCardFields() : null;

    if (cardError) {
        buyMessage.textContent = cardError;
        return;
    }

    buyButton.disabled = true;
    buyMessage.textContent = "";
    buyButton.textContent = "Ödeme onaylanıyor...";

    try {
        await waitForPayment();

        const order = await api.buyTickets({
            sessionId: currentSession.id,
            seats: selectedSeats,
            customerName: isCustomer() ? null : guestName.value.trim(),
            customerEmail: isCustomer() ? null : guestEmail.value.trim(),
            customerPhone: buyerPhone.value.trim() || null,
            //* Sadece geçerli olduğu görülen kod gönderilir; indirimi backend yeniden hesaplar.
            campaignCode: campaignResult ? campaignResult.code : null,
            paymentMethod: paymentMethod,
            //* Kartın TAMAMI gönderilmez: sadece son 4 hane, kart sahibi ve banka (iade için)
            cardLast4: paymentMethod === "Card" ? cardNumber.value.replace(/\D/g, "").slice(-4) : null,
            cardHolderName: paymentMethod === "Card" ? cardName.value.trim() : null,
            bankName: paymentMethod === "Card" ? cardBank.value : null
        });

        showDone(order);
    } catch (error) {
        buyMessage.textContent = error.message;

        //* Koltuklardan biri bu arada satıldıysa haritayı yenileyip seçimi sıfırla.
        if (error.message.includes("dolu") || error.message.includes("satıldı")) {
            await openSession(currentSession.id);
            buyMessage.textContent = error.message;
        }
    } finally {
        buyButton.textContent = "Ödemeyi yap ve bileti al";
        updateSummary();
    }
});

function showDone(order) {
    document.getElementById("done-details").textContent =
        `${order.movieTitle} · ${order.hallName} · ` +
        `${formatDayHeading(toDateKey(order.startTime))}, ${formatTime(order.startTime)} · ` +
        `Toplam ${formatPrice(order.totalPrice)}`;

    //* Öğrenci tarifesi uygulandıysa öğrenci indirimini göster.
    const doneStudent = document.getElementById("done-student");
    doneStudent.hidden = !order.isStudent;

    if (order.isStudent) {
        doneStudent.textContent =
            `Öğrenci tarifesi uygulandı: %15 öğrenci indirimi −${formatPrice(order.studentDiscount)}`;
    }

    //* Kampanya kullanıldıysa ne kadar indirim kazanıldığını göster.
    const doneDiscount = document.getElementById("done-discount");
    doneDiscount.hidden = !order.campaignName;

    if (order.campaignName) {
        doneDiscount.textContent =
            `${order.campaignName} (${order.campaignCode}) uygulandı: ` +
            `Ara toplam ${formatPrice(order.subtotal)} · İndirim −${formatPrice(order.discount)} · ` +
            `Ödenen ${formatPrice(order.totalPrice)}`;
    }

    //* Bakiyeyle ödendiyse kazanılan indirim ve kalan bakiye
    const doneWallet = document.getElementById("done-wallet");
    doneWallet.hidden = order.paymentMethod !== "Wallet";

    if (order.paymentMethod === "Wallet") {
        walletBalance = order.newWalletBalance;
        doneWallet.textContent =
            `Sinema bakiyesiyle ödendi: ${formatPrice(order.walletDiscount)} bakiye indirimi kazandınız. ` +
            `Kalan bakiyeniz: ${formatPrice(order.newWalletBalance)}`;
    }

    const list = document.getElementById("done-tickets");
    list.replaceChildren();

    for (const ticket of order.tickets) {
        const item = document.createElement("li");

        const seat = document.createElement("span");
        seat.textContent = `Koltuk ${seatLabel(ticket.seatRow, ticket.seatNumber)}`;

        const code = document.createElement("strong");
        code.textContent = ticket.code;

        item.append(seat, code);

        if (ticket.isGift) {
            const gift = document.createElement("span");
            gift.className = "campaign-tag";
            gift.textContent = "Hediye";
            seat.append(" ", gift);
        }

        list.appendChild(item);
    }

    document.getElementById("done-account-link").hidden = order.isGuest;
    document.getElementById("done-guest-note").hidden = !order.isGuest;
    document.getElementById("done-customer-note").hidden = order.isGuest;
    buyForm.reset();
    cardFields.hidden = false;   //* reset ödeme yöntemini "Kart"a döndürür
    clearCampaign();
    updateCardPreview();
    showStep("done");
}

document.getElementById("back-to-sessions").addEventListener("click", () => {
    showStep("sessions");
    loadPrograms();
});

document.getElementById("buy-again").addEventListener("click", () => {
    showStep("sessions");
    loadPrograms();
});

//* Ödeme yöntemi değişince kart alanlarını göster/gizle ve tutarları yeniden hesapla.
document.querySelectorAll('input[name="payment-method"]').forEach(radio => {
    radio.addEventListener("change", () => {
        cardFields.hidden = selectedPaymentMethod() === "Wallet";
        buyMessage.textContent = "";
        updateSummary();
    });
});

//* Müşterinin sinema bakiyesini alır (GET /api/me/wallet)
async function loadWallet() {
    if (!isCustomer()) {
        return;
    }

    try {
        const wallet = await api.getWallet();
        walletBalance = wallet.balance;
        walletDiscount = wallet.discount;
        updateSummary();
    } catch (error) {
        buyMessage.textContent = error.message;
    }
}

//* Müşteri öğrenci olarak tanımlı mı? (GET /api/me/student)
//* Öğrenciyse bütün biletler öğrenci fiyatından gösterilir; değilse Hesabım'a yönlendiren not çıkar.
async function loadStudent() {
    const studentInfo = document.getElementById("student-info");

    if (!isCustomer()) {
        return;
    }

    try {
        const student = await api.getStudent();
        isStudent = student.isStudent;

        studentInfo.hidden = false;
        studentInfo.textContent = isStudent
            ? `Öğrenci tarifesi uygulanıyor (%${student.discountPercent}) · ${student.schoolName}`
            : `Öğrenci misiniz? Hesabım sayfasından okul bilgilerinizi bir kez girin, bütün biletlerde %${student.discountPercent} indirim kazanın.`;

        updateSummary();
    } catch (error) {
        buyMessage.textContent = error.message;
    }
}

//* Banka seçim kutusunu GET /api/shop/banks listesiyle doldurur.
async function loadBanks() {
    try {
        const banks = await api.getBanks();

        for (const bank of banks) {
            const option = document.createElement("option");
            option.value = bank;
            option.textContent = bank;
            cardBank.appendChild(option);
        }
    } catch (error) {
        buyMessage.textContent = error.message;
    }
}

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeShop() {
    try {
        currentUser = await api.getCurrentUser();
    } catch {
        currentUser = null;   //* 401 → misafir
    }

    renderNav();
    renderBuyerFields();
    renderDays();
    loadBanks();
    loadWallet();
    loadStudent();
    await loadPrograms();
}

initializeShop();
