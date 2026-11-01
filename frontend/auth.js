//* requireSession, backend'e mevcut kullanıcıyı sorar.
//* Oturum geçerliyse kullanıcı bilgilerini döndürür.

async function requireSession() {
    try {
        const user = await apiRequest("/api/auth/me");
        return user;
    } catch (error) {
        if (error.status === 401) {
            window.location.replace("/login.html");
            return null;
        }

        throw error;
    }
}

async function logout() {
    try {
        await apiRequest("/api/auth/logout", {
            method: "POST"
        });
    } catch (error) {
        if (error.status !== 401) {
            throw error;
        }
    }

    window.location.replace("/login.html");
}