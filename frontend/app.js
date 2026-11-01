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
        // backende HTTP isteği gönderir. fetch ile
        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        if (response.status === 401) {
            loginMessage.textContent = "Kullanıcı adı veya şifre hatalı.";
            loginMessage.style.color = "#fca5a5";
            return;
        }

        if (!response.ok) {
            loginMessage.textContent =
                "Giriş işlemi tamamlanamadı. Lütfen tekrar deneyin.";
            loginMessage.style.color = "#fca5a5";
            return;
        }

        const user = await response.json();

        loginMessage.textContent =
            `Hoş geldiniz, ${user.fullName}. Giriş başarılı.`;
        loginMessage.style.color = "#86efac";

        document.getElementById("password").value = "";
        // başarılı girişten sonra ana ekrana yönlendirdik.
        window.location.replace("/dashboard.html");
    } catch (error) {
        loginMessage.textContent =
            "Sunucuya ulaşılamadı. Bağlantıyı kontrol edip tekrar deneyin.";
        loginMessage.style.color = "#fca5a5";
    } 
    // finally, işlem başarılı veya başarısız olsa da butonu yeniden etkinleştirir.
    finally {
        loginButton.disabled = false;
    }
});