const welcomeMessage = document.getElementById("welcome-message");
const dashboardContent = document.getElementById("dashboard-content");
const dashboardMessage = document.getElementById("dashboard-message");
const logoutButton = document.getElementById("logout-button");

async function initializeDashboard() {
    try {
        const user = await requireSession();

        if (!user) {
            return;
        }

        welcomeMessage.textContent = `Hoş geldiniz, ${user.fullName}.`;
        dashboardContent.hidden = false;
    } catch (error) {
        welcomeMessage.textContent = "Oturum kontrolü tamamlanamadı.";
        dashboardMessage.textContent = error.message;
    }
}

logoutButton.addEventListener("click", async () => {
    logoutButton.disabled = true;
    dashboardMessage.textContent = "";

    try {
        await logout();
    } catch (error) {
        dashboardMessage.textContent = error.message;
        logoutButton.disabled = false;
    }
});

initializeDashboard();