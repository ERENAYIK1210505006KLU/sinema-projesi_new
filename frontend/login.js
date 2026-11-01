//* Giriş formunu yönetir (eski adı app.js idi).
//* Kullanıcı adı ve şifreyi api.login ile POST /api/auth/login adresine gönderir.
//* Başarılı girişte backend oturum çerezini oluşturur, biz de ana sayfaya geçeriz.
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const loginButton = loginForm.querySelector('button[type="submit"]');

loginForm.addEventListener("submit", async function (event) {
    // preventDefault, formun sayfayı yenileyerek gönderilmesini engeller.
    event.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    loginButton.disabled = true;
    loginMessage.textContent = "Giriş yapılıyor...";
    loginMessage.style.color = "#b8c4d6";

    try {
        const user = await api.login(username, password);

        loginMessage.textContent =
            `Hoş geldiniz, ${user.fullName}. Giriş başarılı.`;
        loginMessage.style.color = "#86efac";

        document.getElementById("password").value = "";

        // başarılı girişten sonra ana sayfaya (bugünün seansları) yönlendirdik.
        window.location.replace("/index.html");
    } catch (error) {
        // İş kuralı 8: mesaj, kullanıcı adının mı şifrenin mi yanlış olduğunu söylemez.
        if (error.status === 401) {
            loginMessage.textContent = "Kullanıcı adı veya şifre hatalı.";
        } else if (error.status) {
            loginMessage.textContent =
                "Giriş işlemi tamamlanamadı. Lütfen tekrar deneyin.";
        } else {
            // status yoksa istek sunucuya hiç ulaşamamıştır (backend kapalı olabilir).
            loginMessage.textContent =
                "Sunucuya ulaşılamadı. Bağlantıyı kontrol edip tekrar deneyin.";
        }

        loginMessage.style.color = "#fca5a5";
    }
    // finally, işlem başarılı veya başarısız olsa da butonu yeniden etkinleştirir.
    finally {
        loginButton.disabled = false;
    }
});
