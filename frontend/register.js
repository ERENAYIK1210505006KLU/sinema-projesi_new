//* =====================================================================
//* register.js — Müşteri kayıt formu
//* Şifrelerin aynı olduğunu tarayıcıda kontrol eder, sonra POST /api/auth/register gönderir.
//* Asıl kurallar (e-posta biçimi, şifre uzunluğu, aynı e-posta) backend'de de kontrol edilir.
//* =====================================================================

const registerForm = document.getElementById("register-form");
const registerButton = document.getElementById("register-button");
const registerMessage = document.getElementById("register-message");

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const fullName = document.getElementById("register-name").value.trim();
    const email = document.getElementById("register-email").value.trim();
    const password = document.getElementById("register-password").value;
    const passwordAgain = document.getElementById("register-password-again").value;

    registerMessage.className = "is-error";

    if (password !== passwordAgain) {
        registerMessage.textContent = "Şifreler birbiriyle aynı değil.";
        return;
    }

    registerButton.disabled = true;
    registerMessage.className = "";
    registerMessage.textContent = "Hesap oluşturuluyor...";

    try {
        await api.register({ fullName, email, password });

        //* Kayıtla birlikte oturum da açıldı; doğrudan müşteri sayfasına geçiyoruz.
        window.location.replace("/account.html");
    } catch (error) {
        registerMessage.className = "is-error";
        registerMessage.textContent = error.status
            ? error.message
            : "Sunucuya ulaşılamadı. Bağlantıyı kontrol edip tekrar deneyin.";
    } finally {
        registerButton.disabled = false;
    }
});
