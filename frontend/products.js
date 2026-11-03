//* =====================================================================
//* products.js — Ürün yönetimi ve ürün satışı
//* Ürünler kategoriye göre gruplanır; her kartta stok durumu, adet seçimi
//* ve Sat butonu bulunur. Altta bugünkü satışlar ve toplam tutar listelenir.
//* =====================================================================

const welcomeMessage = document.getElementById("welcome-message");
const productsContent = document.getElementById("products-content");
const pageMessage = document.getElementById("page-message");

const productForm = document.getElementById("product-form");
const productFormHeading = document.getElementById("product-form-heading");
const productFormMessage = document.getElementById("product-form-message");
const saveProductButton = document.getElementById("save-product-button");

const productGroups = document.getElementById("product-groups");
const productsMessage = document.getElementById("products-message");

const salesList = document.getElementById("sales-list");
const salesMessage = document.getElementById("sales-message");
const salesTotal = document.getElementById("sales-total");

//* Stok bu sayıya eşit veya altındaysa "Az kaldı" uyarısı gösterilir.
const LOW_STOCK_LIMIT = 5;

//* Tek seferde satılabilecek en fazla adet (backend'deki kuralla aynı: 1–50).
const MAX_SALE_QUANTITY = 50;

// ---------------------------------------------------------------------
// ÜRÜN LİSTESİ
// ---------------------------------------------------------------------

//* GET /api/products ile ürünleri alır ve kategoriye göre gruplayarak çizer.
//* Backend ürünleri zaten kategori ve ada göre sıralı gönderiyor.
async function loadProducts() {
    productsMessage.textContent = "Ürünler yükleniyor...";

    const products = await api.getProducts();

    //* { "İçecek": [ürün, ürün], "Yiyecek": [ürün] } şeklinde gruplar.
    const productsByCategory = new Map();

    for (const product of products) {
        if (!productsByCategory.has(product.category)) {
            productsByCategory.set(product.category, []);
        }

        productsByCategory.get(product.category).push(product);
    }

    productGroups.replaceChildren();

    for (const [category, categoryProducts] of productsByCategory) {
        const group = document.createElement("section");
        group.className = "product-group";

        const heading = document.createElement("h3");
        heading.textContent = category;

        const list = document.createElement("ul");
        list.className = "product-cards";

        for (const product of categoryProducts) {
            list.appendChild(createProductCard(product));
        }

        group.append(heading, list);
        productGroups.appendChild(group);
    }

    productsMessage.textContent = products.length === 0
        ? "Henüz ürün eklenmedi. Soldaki formdan ilk ürünü ekleyebilirsiniz."
        : `${products.length} ürün listelendi.`;
}

//* Stok durumuna göre rozet yazısını ve rengini (CSS sınıfını) belirler.
function getStockStatus(stock) {
    if (stock === 0) {
        return { text: "Tükendi", className: "stock-out" };
    }

    if (stock <= LOW_STOCK_LIMIT) {
        return { text: `Az kaldı: ${stock}`, className: "stock-low" };
    }

    return { text: `Stok: ${stock}`, className: "stock-ok" };
}

//* Tek bir ürün kartı:
//*   [Ürün adı]                [Stok rozeti]
//*   120,00 ₺
//*   [adet] [Sat]
//*   Düzenle  Sil
function createProductCard(product) {
    const card = document.createElement("li");
    card.className = "product-card";

    // --- Üst kısım: ad ve stok rozeti
    const header = document.createElement("div");
    header.className = "product-card-header";

    const name = document.createElement("h4");
    name.textContent = product.name;

    const status = getStockStatus(product.stock);
    const badge = document.createElement("span");
    badge.className = `stock-badge ${status.className}`;
    badge.textContent = status.text;

    header.append(name, badge);

    // --- Fiyat
    const price = document.createElement("strong");
    price.className = "product-price";
    price.textContent = formatPrice(product.price);

    // --- Satış: adet + Sat butonu
    const saleRow = document.createElement("div");
    saleRow.className = "product-sale-row";

    const quantityInput = document.createElement("input");
    quantityInput.type = "number";
    quantityInput.min = "1";
    quantityInput.max = String(Math.min(product.stock, MAX_SALE_QUANTITY) || 1);
    quantityInput.value = "1";
    quantityInput.setAttribute("aria-label", `${product.name} adedi`);

    const sellButton = document.createElement("button");
    sellButton.type = "button";
    sellButton.textContent = "Sat";

    //* Stok yoksa satış alanı kapalıdır.
    if (product.stock === 0) {
        quantityInput.disabled = true;
        sellButton.disabled = true;
    }

    sellButton.addEventListener("click", () =>
        sellProduct(product, Number(quantityInput.value), sellButton));

    saleRow.append(quantityInput, sellButton);

    // --- Alt kısım: Düzenle ve Sil
    const actions = document.createElement("div");
    actions.className = "product-card-actions";

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "small-button secondary";
    editButton.textContent = "Düzenle";
    editButton.addEventListener("click", () => startEditing(product));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "small-button danger";
    deleteButton.textContent = "Sil";
    deleteButton.addEventListener("click", () => deleteProduct(product, deleteButton));

    actions.append(editButton, deleteButton);

    card.append(header, price, saleRow, actions);
    return card;
}

// ---------------------------------------------------------------------
// SATIŞ
// ---------------------------------------------------------------------

//* POST /api/product-sales ile satış yapar.
//* Stok kontrolünü backend de yapar; yetersizse açıklayıcı mesaj döner.
async function sellProduct(product, quantity, sellButton) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_SALE_QUANTITY) {
        productsMessage.textContent = `Adet 1 ile ${MAX_SALE_QUANTITY} arasında olmalıdır.`;
        return;
    }

    sellButton.disabled = true;

    try {
        const sale = await api.sellProduct({ productId: product.id, quantity });

        await Promise.all([loadProducts(), loadSales()]);

        productsMessage.textContent =
            `${sale.quantity} × ${sale.productName} satıldı (${formatPrice(sale.totalPrice)}).`;
    } catch (error) {
        productsMessage.textContent = error.message;
        sellButton.disabled = false;
    }
}

//* GET /api/product-sales?date=BUGÜN ile bugünün satışlarını listeler ve toplar.
async function loadSales() {
    salesMessage.textContent = "Satışlar yükleniyor...";

    const sales = await api.getProductSales(todayAsDateString());

    salesList.replaceChildren();

    let total = 0;

    for (const sale of sales) {
        total += sale.totalPrice;
        salesList.appendChild(createSaleRow(sale));
    }

    salesTotal.textContent = sales.length === 0 ? "" : `Toplam ${formatPrice(total)}`;

    salesMessage.textContent = sales.length === 0
        ? "Bugün henüz ürün satışı yapılmadı."
        : `${sales.length} satış yapıldı.`;
}

//* Satış satırı:  14:32   2 × Çikolata   70,00 ₺   [İptal]
function createSaleRow(sale) {
    const row = document.createElement("li");

    const time = document.createElement("span");
    time.className = "sale-time";
    time.textContent = formatTime(sale.soldAt);

    const name = document.createElement("span");
    name.className = "sale-name";
    name.textContent = `${sale.quantity} × ${sale.productName}`;

    const amount = document.createElement("strong");
    amount.textContent = formatPrice(sale.totalPrice);

    //* İptal: satışı siler, backend satılan adetleri stoğa geri ekler.
    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "small-button danger";
    cancelButton.textContent = "İptal";

    cancelButton.addEventListener("click", async () => {
        const confirmed = window.confirm(
            `${sale.quantity} × ${sale.productName} satışını iptal etmek istiyor musunuz?`);

        if (!confirmed) {
            return;
        }

        cancelButton.disabled = true;

        try {
            await api.cancelProductSale(sale.id);
            await Promise.all([loadProducts(), loadSales()]);
            salesMessage.textContent += " Satış iptal edildi, stok geri eklendi.";
        } catch (error) {
            salesMessage.textContent = error.message;
            cancelButton.disabled = false;
        }
    });

    row.append(time, name, amount, cancelButton);
    return row;
}

// ---------------------------------------------------------------------
// FORM: EKLE / DÜZENLE
// ---------------------------------------------------------------------

//* Düzenle'ye basılınca ürünün bilgilerini forma doldurur.
//* Düzenlenen ürünün numarası formun dataset alanında saklanır (filmlerdeki gibi).
function startEditing(product) {
    productForm.dataset.productId = product.id;

    document.getElementById("product-name").value = product.name;
    document.getElementById("product-category").value = product.category;
    document.getElementById("product-price").value = product.price;
    document.getElementById("product-stock").value = product.stock;

    productFormHeading.textContent = "Ürünü düzenle";
    saveProductButton.textContent = "Değişiklikleri kaydet";
    productFormMessage.textContent = `"${product.name}" düzenleniyor. Stok eklemek için stok sayısını artırın.`;

    productForm.scrollIntoView({ behavior: "smooth", block: "start" });
}

//* Formu boşaltır ve "Yeni ürün ekle" moduna döner.
function resetProductForm() {
    productForm.reset();
    delete productForm.dataset.productId;

    productFormHeading.textContent = "Yeni ürün ekle";
    saveProductButton.textContent = "Ürünü kaydet";
}

//* Formda ürün numarası varsa PUT ile günceller, yoksa POST ile yeni ürün ekler.
productForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const productId = productForm.dataset.productId;
    const isEditing = Boolean(productId);

    const product = {
        name: document.getElementById("product-name").value.trim(),
        category: document.getElementById("product-category").value.trim(),
        price: Number(document.getElementById("product-price").value),
        stock: Number(document.getElementById("product-stock").value)
    };

    if (!product.name || !product.category) {
        productFormMessage.textContent = "Ürün adı ve kategori zorunludur.";
        return;
    }

    saveProductButton.disabled = true;
    productFormMessage.textContent = "Kaydediliyor...";

    try {
        const saved = isEditing
            ? await api.updateProduct(productId, product)
            : await api.createProduct(product);

        resetProductForm();
        productFormMessage.textContent = isEditing
            ? `"${saved.name}" güncellendi.`
            : `"${saved.name}" eklendi.`;

        await loadProducts();
    } catch (error) {
        productFormMessage.textContent = error.message;
    } finally {
        saveProductButton.disabled = false;
    }
});

document.getElementById("cancel-product-edit-button").addEventListener("click", () => {
    resetProductForm();
    productFormMessage.textContent = "";
});

//* Silme: onay ister; satışı olan ürünü backend reddeder ve sebebini yazarız.
async function deleteProduct(product, deleteButton) {
    const confirmed = window.confirm(`"${product.name}" ürününü silmek istiyor musunuz?`);

    if (!confirmed) {
        return;
    }

    deleteButton.disabled = true;

    try {
        await api.deleteProduct(product.id);
        await loadProducts();
        productsMessage.textContent = `"${product.name}" silindi.`;
    } catch (error) {
        productsMessage.textContent = error.message;
        deleteButton.disabled = false;
    }
}

// ---------------------------------------------------------------------
// SAYFA AÇILIŞI
// ---------------------------------------------------------------------
async function initializeProductsPage() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        productsContent.hidden = false;

        await Promise.all([loadProducts(), loadSales()]);
    } catch (error) {
        pageMessage.textContent = error.message;
    }
}

initializeProductsPage();
