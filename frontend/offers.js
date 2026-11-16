//* =====================================================================
//* offers.js — Müşteri kampanyaları
//* 1) GET /api/auth/me ile oturumu kontrol eder:
//*      - giriş yoksa (401) → api.js giriş sayfasına yönlendirir
//*      - görevli/yönetici ise → yönetim ana sayfasına gönderir (bu sayfa müşteri içindir)
//* 2) GET /api/shop/campaigns ile bugün geçerli kampanyaları alır ve kart olarak çizer.
//* =====================================================================

const offersList = document.getElementById("offers-list");
const offersMessage = document.getElementById("offers-message");

//* Kampanyanın ne kazandırdığını kısa bir yazıyla anlatır (campaigns.js'tekiyle aynı mantık).
function describeOffer(campaign) {
    if (campaign.type === "Percent") {
        return `Biletlerde %${campaign.value} indirim`;
    }

    if (campaign.type === "Amount") {
        return `Toplamdan ${formatPrice(campaign.value)} indirim`;
    }

    return `Her ${campaign.value} bilete 1 bilet hediye`;
}

//* Kodu panoya kopyalar. Tarayıcı izin vermezse kodu seçili hale getirir, müşteri elle kopyalar.
async function copyCode(code, button, codeElement) {
    try {
        await navigator.clipboard.writeText(code);
        button.textContent = "Kopyalandı ✓";
    } catch {
        window.getSelection().selectAllChildren(codeElement);
        button.textContent = "Kodu seçip kopyalayın";
    }

    //* 2 saniye sonra buton eski yazısına döner.
    setTimeout(() => {
        button.textContent = "Kodu kopyala";
    }, 2000);
}

//* Kampanya kartı:
//*   KASIM ÖĞRENCİ İNDİRİMİ
//*   Biletlerde %20 indirim
//*   Açıklama...
//*   [ KASIM20 ] [Kodu kopyala]
//*   Son gün: 30.11.2026
function createOfferCard(campaign) {
    const item = document.createElement("li");
    item.className = "offer-card";

    const title = document.createElement("h2");
    title.textContent = campaign.name;

    const benefit = document.createElement("p");
    benefit.className = "offer-benefit";
    benefit.textContent = describeOffer(campaign);

    item.append(title, benefit);

    if (campaign.description) {
        const description = document.createElement("p");
        description.className = "muted";
        description.textContent = campaign.description;
        item.appendChild(description);
    }

    const codeRow = document.createElement("div");
    codeRow.className = "offer-code-row";

    const code = document.createElement("strong");
    code.className = "offer-code";
    code.textContent = campaign.code;

    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "secondary small-button";
    copyButton.textContent = "Kodu kopyala";
    copyButton.addEventListener("click", () => copyCode(campaign.code, copyButton, code));

    codeRow.append(code, copyButton);

    const endDate = document.createElement("p");
    endDate.className = "offer-end";
    endDate.textContent = `Son gün: ${new Date(campaign.endDate).toLocaleDateString("tr-TR")}`;

    //* Kullanım limiti olan kampanyada kalan hak: "Son 3 kullanım hakkı"
    if (campaign.remainingUses !== null && campaign.remainingUses !== undefined) {
        endDate.textContent += ` · Son ${campaign.remainingUses} kullanım hakkı`;
    }

    item.append(codeRow, endDate);
    return item;
}

async function initializeOffersPage() {
    try {
        const user = await api.getCurrentUser();

        if (user.role !== "Customer") {
            window.location.replace("/index.html");
            return;
        }

        const campaigns = await api.getActiveCampaigns();

        offersList.replaceChildren(...campaigns.map(createOfferCard));
        offersMessage.textContent = campaigns.length === 0
            ? "Şu anda geçerli bir kampanya yok. Daha sonra tekrar bakın."
            : "";
    } catch (error) {
        if (error.status !== 401) {
            offersMessage.textContent = error.message;
        }
    }
}

document.getElementById("offers-logout").addEventListener("click", async (event) => {
    event.preventDefault();

    try {
        await api.logout();
    } catch {
        //* Oturum zaten düşmüşse de giriş sayfasına gitmek yeterli.
    }

    window.location.replace("/login.html");
});

initializeOffersPage();
