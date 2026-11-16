//* campaigns.js — Kampanya yönetimi (sadece yönetici)
//* Solda kampanya ekleme/düzenleme formu, sağda kampanyaların listesi.
//* Her kampanyanın durumu (Aktif, Başlamadı, Sona erdi, Durduruldu) backend'den gelir.

const welcomeMessage = document.getElementById("welcome-message");
const campaignsContent = document.getElementById("campaigns-content");
const pageMessage = document.getElementById("page-message");

const campaignForm = document.getElementById("campaign-form");
const campaignFormHeading = document.getElementById("campaign-form-heading");
const campaignFormMessage = document.getElementById("campaign-form-message");
const saveCampaignButton = document.getElementById("save-campaign-button");

const typeSelect = document.getElementById("campaign-type");
const valueInput = document.getElementById("campaign-value");
const valueLabel = document.getElementById("campaign-value-label");
const valueHint = document.getElementById("campaign-value-hint");

const campaignList = document.getElementById("campaign-list");
const campaignsMessage = document.getElementById("campaigns-message");

//* Türlere göre formdaki "değer" alanının etiketi, sınırları ve açıklaması.
//* Sınırlar backend'deki kurallarla aynı (CampaignsController → ValidateAsync).
const CAMPAIGN_TYPES = {
    Percent: {
        name: "Yüzde indirim",
        label: "İndirim oranı (%)",
        min: 1, max: 90, step: 1,
        hint: "Örn. 20 yazılırsa bilet fiyatlarına %20 indirim uygulanır."
    },
    Amount: {
        name: "Tutar indirimi",
        label: "İndirim tutarı (TL)",
        min: 1, max: 1000, step: 0.01,
        hint: "Örn. 50 yazılırsa alışveriş toplamından 50 TL düşülür."
    },
    GiftTicket: {
        name: "Hediye bilet",
        label: "Bilet sayısı",
        min: 2, max: 6, step: 1,
        hint: "Örn. 2 yazılırsa her 2 bilete 1 bilet hediye: 2 bilete 1, 4 bilete 2 hediye."
    }
};

//* Durum yazısına göre rozet rengi (ürünlerdeki stok rozeti sınıfları kullanılıyor).
const STATUS_CLASSES = {
    "Aktif": "stock-ok",
    "Başlamadı": "stock-low",
    "Sona erdi": "status-ended",
    "Tükendi": "status-ended",
    "Durduruldu": "stock-out"
};

//* Kampanyanın ne kazandırdığını kısa bir yazıyla anlatır: "%20 indirim", "50,00 ₺ indirim", "4 bilete 1 hediye"
function describeCampaign(campaign) {
    if (campaign.type === "Percent") {
        return `%${campaign.value} indirim`;
    }

    if (campaign.type === "Amount") {
        return `${formatPrice(campaign.value)} indirim`;
    }

    return `Her ${campaign.value} bilete 1 bilet hediye`;
}

//* "2026-11-13T00:00:00" → "13.11.2026"
function formatDate(value) {
    return new Date(value).toLocaleDateString("tr-TR");
}

//* Formdaki tarih kutusu "YYYY-AA-GG" ister.
function toInputDate(value) {
    return toDateKey(value);
}

// ---------------------------------------------------------------------
// FORM: türe göre değer alanını ayarla
// ---------------------------------------------------------------------
function updateValueField() {
    const type = CAMPAIGN_TYPES[typeSelect.value];

    valueLabel.textContent = type.label;
    valueInput.min = type.min;
    valueInput.max = type.max;
    valueInput.step = type.step;
    valueHint.textContent = type.hint;
}

typeSelect.addEventListener("change", updateValueField);

// ---------------------------------------------------------------------
// LİSTE
// ---------------------------------------------------------------------
async function loadCampaigns() {
    campaignsMessage.textContent = "Kampanyalar yükleniyor...";

    const campaigns = await api.getCampaigns();

    campaignList.replaceChildren();

    for (const campaign of campaigns) {
        campaignList.appendChild(createCampaignCard(campaign));
    }

    const activeCount = campaigns.filter(campaign => campaign.status === "Aktif").length;

    campaignsMessage.textContent = campaigns.length === 0
        ? "Henüz kampanya eklenmedi. Soldaki formdan ilk kampanyayı ekleyebilirsiniz."
        : `${campaigns.length} kampanya listelendi, ${activeCount} tanesi şu an aktif.`;
}

//* Tek bir kampanya kartı:
//*   [Kampanya adı]                 [Durum rozeti]
//*   %20 indirim · Kod: KASIM20
//*   13.11.2026 – 30.11.2026
//*   Açıklama
//*   Düzenle  Durdur/Başlat  Sil
function createCampaignCard(campaign) {
    const card = document.createElement("li");
    card.className = "campaign-card";

    const header = document.createElement("div");
    header.className = "campaign-card-header";

    const name = document.createElement("h3");
    name.textContent = campaign.name;

    const badge = document.createElement("span");
    badge.className = `stock-badge ${STATUS_CLASSES[campaign.status] ?? ""}`;
    badge.textContent = campaign.status;

    header.append(name, badge);

    const benefit = document.createElement("p");
    benefit.className = "campaign-benefit";

    const benefitText = document.createElement("strong");
    benefitText.textContent = describeCampaign(campaign);

    const code = document.createElement("span");
    code.className = "campaign-code";
    code.textContent = campaign.code;

    benefit.append(benefitText, " · Kod: ", code);

    const dates = document.createElement("p");
    dates.className = "muted";
    dates.textContent =
        `${CAMPAIGN_TYPES[campaign.type]?.name ?? campaign.type} · ` +
        `${formatDate(campaign.startDate)} – ${formatDate(campaign.endDate)}`;

    //* Kullanım: "3 / 10 kullanıldı" veya "3 kez kullanıldı (sınırsız)"
    const usage = document.createElement("p");
    usage.className = "muted";
    usage.textContent = campaign.usageLimit
        ? `Kullanım: ${campaign.usedCount} / ${campaign.usageLimit}`
        : `Kullanım: ${campaign.usedCount} (sınırsız)`;

    card.append(header, benefit, dates, usage);

    if (campaign.description) {
        const description = document.createElement("p");
        description.className = "campaign-description";
        description.textContent = campaign.description;
        card.appendChild(description);
    }

    // --- Düzenle, Durdur/Başlat, Sil
    const actions = document.createElement("div");
    actions.className = "product-card-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "small-button secondary";
    editButton.textContent = "Düzenle";
    editButton.addEventListener("click", () => startEditing(campaign));

    //* Durdur/Başlat: kampanyanın sadece IsActive alanını değiştirip PUT ile kaydeder.
    const toggleButton = document.createElement("button");
    toggleButton.type = "button";
    toggleButton.className = "small-button secondary";
    toggleButton.textContent = campaign.isActive ? "Durdur" : "Başlat";
    toggleButton.addEventListener("click", () => toggleCampaign(campaign, toggleButton));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "small-button danger";
    deleteButton.textContent = "Sil";
    deleteButton.addEventListener("click", () => deleteCampaign(campaign, deleteButton));

    actions.append(editButton, toggleButton, deleteButton);
    card.appendChild(actions);

    return card;
}

//* Backend'e gönderilecek nesneyi kampanyadan oluşturur (Durdur/Başlat için).
function toRequest(campaign) {
    return {
        name: campaign.name,
        description: campaign.description,
        code: campaign.code,
        type: campaign.type,
        value: campaign.value,
        startDate: toInputDate(campaign.startDate),
        endDate: toInputDate(campaign.endDate),
        isActive: campaign.isActive,
        usageLimit: campaign.usageLimit
    };
}

async function toggleCampaign(campaign, toggleButton) {
    toggleButton.disabled = true;

    try {
        const request = toRequest(campaign);
        request.isActive = !campaign.isActive;

        await api.updateCampaign(campaign.id, request);
        await loadCampaigns();

        campaignsMessage.textContent = request.isActive
            ? `"${campaign.name}" yeniden başlatıldı.`
            : `"${campaign.name}" durduruldu.`;
    } catch (error) {
        campaignsMessage.textContent = error.message;
        toggleButton.disabled = false;
    }
}

async function deleteCampaign(campaign, deleteButton) {
    const confirmed = window.confirm(`"${campaign.name}" kampanyasını silmek istiyor musunuz?`);

    if (!confirmed) {
        return;
    }

    deleteButton.disabled = true;

    try {
        await api.deleteCampaign(campaign.id);
        await loadCampaigns();
        campaignsMessage.textContent = `"${campaign.name}" silindi.`;
    } catch (error) {
        campaignsMessage.textContent = error.message;
        deleteButton.disabled = false;
    }
}

// ---------------------------------------------------------------------
// FORM: EKLE / DÜZENLE
// ---------------------------------------------------------------------
function startEditing(campaign) {
    campaignForm.dataset.campaignId = campaign.id;

    document.getElementById("campaign-name").value = campaign.name;
    typeSelect.value = campaign.type;
    updateValueField();
    valueInput.value = campaign.value;
    document.getElementById("campaign-code").value = campaign.code;
    document.getElementById("campaign-start").value = toInputDate(campaign.startDate);
    document.getElementById("campaign-end").value = toInputDate(campaign.endDate);
    document.getElementById("campaign-description").value = campaign.description ?? "";
    document.getElementById("campaign-active").checked = campaign.isActive;
    document.getElementById("campaign-limit").value = campaign.usageLimit ?? "";

    campaignFormHeading.textContent = "Kampanyayı düzenle";
    saveCampaignButton.textContent = "Değişiklikleri kaydet";
    campaignFormMessage.textContent = `"${campaign.name}" düzenleniyor.`;

    campaignForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

//* Formu boşaltır; başlangıç bugün, bitiş 30 gün sonrası olarak gelir.
function resetCampaignForm() {
    campaignForm.reset();
    delete campaignForm.dataset.campaignId;

    const today = todayAsDateString();
    const end = new Date();
    end.setDate(end.getDate() + 30);

    document.getElementById("campaign-start").value = today;
    document.getElementById("campaign-end").value = toDateKey(end);

    updateValueField();

    campaignFormHeading.textContent = "Yeni kampanya";
    saveCampaignButton.textContent = "Kampanyayı kaydet";
}

campaignForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const campaignId = campaignForm.dataset.campaignId;
    const isEditing = Boolean(campaignId);

    const campaign = {
        name: document.getElementById("campaign-name").value.trim(),
        type: typeSelect.value,
        value: Number(valueInput.value),
        code: document.getElementById("campaign-code").value.trim().toUpperCase(),
        startDate: document.getElementById("campaign-start").value,
        endDate: document.getElementById("campaign-end").value,
        description: document.getElementById("campaign-description").value.trim() || null,
        isActive: document.getElementById("campaign-active").checked,
        //* boş bırakılırsa null gönderilir → sınırsız
        usageLimit: document.getElementById("campaign-limit").value
            ? Number(document.getElementById("campaign-limit").value)
            : null
    };

    if (campaign.endDate < campaign.startDate) {
        campaignFormMessage.textContent = "Bitiş tarihi başlangıç tarihinden önce olamaz.";
        return;
    }

    saveCampaignButton.disabled = true;
    campaignFormMessage.textContent = "Kaydediliyor...";

    try {
        const saved = isEditing
            ? await api.updateCampaign(campaignId, campaign)
            : await api.createCampaign(campaign);

        resetCampaignForm();
        campaignFormMessage.textContent = isEditing
            ? `"${saved.name}" güncellendi.`
            : `"${saved.name}" eklendi.`;

        await loadCampaigns();
    } catch (error) {
        campaignFormMessage.textContent = error.message;
    } finally {
        saveCampaignButton.disabled = false;
    }
});

document.getElementById("cancel-campaign-edit-button").addEventListener("click", () => {
    resetCampaignForm();
    campaignFormMessage.textContent = "";
});

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeCampaignsPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        //* Görevli (Staff) bu sayfayı adres çubuğundan açarsa form gösterilmez.
        //* (Backend de zaten 403 döndürür; bu sadece kullanıcıya açıklama içindir.)
        if (user.role !== "Admin") {
            welcomeMessage.textContent = "Kampanyaları sadece yönetici hesabı yönetebilir.";
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        campaignsContent.hidden = false;

        resetCampaignForm();
        await loadCampaigns();
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeCampaignsPage();
