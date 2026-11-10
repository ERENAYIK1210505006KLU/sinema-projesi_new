//* =====================================================================
//* account.js — Müşteri "Hesabım" sayfası
//* Oturumdaki kullanıcıyı sorar:
//*   - giriş yoksa (401) → api.js giriş sayfasına yönlendirir
//*   - görevli/yönetici ise → yönetim ana sayfasına gönderir (bu sayfa müşteri içindir)
//*   - müşteri ise → adını ve e-postasını gösterir
//* =====================================================================

const accountGreeting = document.getElementById("account-greeting");
const accountEmail = document.getElementById("account-email");
const accountMessage = document.getElementById("account-message");
const accountLogout = document.getElementById("account-logout");

async function initializeAccountPage() {
    try {
        const user = await api.getCurrentUser();

        if (user.role !== "Customer") {
            window.location.replace("/index.html");
            return;
        }

        accountGreeting.textContent = `Merhaba, ${user.fullName}`;
        accountEmail.textContent = user.username;
    } catch (error) {
        if (error.status !== 401) {
            accountMessage.textContent = error.message;
        }
    }
}

accountLogout.addEventListener("click", async () => {
    accountLogout.disabled = true;

    try {
        await api.logout();
    } catch {
        //* Oturum zaten düşmüşse de giriş sayfasına gitmek yeterli.
    }

    window.location.replace("/login.html");
});

initializeAccountPage();
