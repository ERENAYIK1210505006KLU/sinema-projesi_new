//* Backend'e istek göndermek için ortak bir fonksiyondur.
//* url, isteğin gönderileceği adresi belirtir.
//* options, GET/POST/PUT/DELETE gibi işlem bilgilerini taşır.
async function apiRequest(url, options = {}) {
    const headers = new Headers(options.headers);

    if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(url, {
        ...options,
        headers: headers,
        credentials: "same-origin",
        cache: "no-store"
    });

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
        const validationMessages = data?.errors
            ? Object.values(data.errors).flat().join(" ")
            : "";

        const error = new Error(
            data?.message ||
            validationMessages ||
            `İşlem tamamlanamadı. Hata kodu: ${response.status}`
        );

        error.status = response.status;

        throw error;
    }

    return data;
}