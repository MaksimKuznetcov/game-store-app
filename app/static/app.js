let token = localStorage.getItem("token");
let authMode = "login";
let selectedGameId = null;

function showAlert(msg, isError = false) {
    const box = document.getElementById("alertBox");
    box.textContent = msg;
    box.className = "alert " + (isError ? "error" : "ok");
    setTimeout(() => { box.className = "alert"; }, 5000);
}

function openAuthModal(mode) {
    authMode = mode;
    document.getElementById("authModalTitle").textContent = mode === "login" ? "Вход в аккаунт" : "Регистрация";
    document.getElementById("authModal").classList.add("open");
}

function openBuyModal(id, title, price) {
    if (!token) {
        showAlert("Сначала войдите в аккаунт для покупки игры", true);
        return;
    }
    selectedGameId = id;
    document.getElementById("buyGameTitle").textContent = title;
    document.getElementById("buyGamePrice").textContent = price;
    document.getElementById("promoInput").value = "";
    document.getElementById("buyModal").classList.add("open");
}

function closeModals() {
    document.getElementById("authModal").classList.remove("open");
    document.getElementById("buyModal").classList.remove("open");
}

async function submitAuth() {
    const username = document.getElementById("authUsername").value.trim();
    const password = document.getElementById("authPassword").value.trim();

    if (authMode === "register") {
        const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (!res.ok) return showAlert(data.detail || "Ошибка регистрации", true);
        showAlert("Регистрация успешна! Выполняем вход...");
    }

    const formData = new URLSearchParams();
    formData.append("username", username);
    formData.append("password", password);

    const loginRes = await fetch("/api/auth/login", { method: "POST", body: formData });
    const loginData = await loginRes.json();
    if (!loginRes.ok) return showAlert(loginData.detail || "Ошибка входа", true);

    token = loginData.access_token;
    localStorage.setItem("token", token);
    closeModals();
    await loadUserProfile();
}

function logout() {
    token = null;
    localStorage.removeItem("token");
    document.getElementById("guestPanel").style.display = "flex";
    document.getElementById("userPanel").style.display = "none";
    document.getElementById("ordersSection").style.display = "none";
}

async function loadUserProfile() {
    if (!token) return;
    const res = await fetch("/api/auth/me", {
        headers: { "Authorization": `Bearer ${token}` }
    });
    if (!res.ok) return logout();

    const user = await res.json();
    document.getElementById("guestPanel").style.display = "none";
    document.getElementById("userPanel").style.display = "flex";
    document.getElementById("usernameDisplay").textContent = user.username;
    document.getElementById("balanceDisplay").textContent = user.balance;
    document.getElementById("ordersSection").style.display = "block";
    await loadOrders();
}

async function topUpWallet() {
    const res = await fetch("/api/wallet/topup", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ amount: 1000 })
    });
    if (res.ok) {
        const user = await res.json();
        document.getElementById("balanceDisplay").textContent = user.balance;
        showAlert("Баланс пополнен на 1000 ₽");
    }
}

async function loadGames() {
    const search = document.getElementById("searchInput").value;
    const genre = document.getElementById("genreSelect").value;
    const platform = document.getElementById("platformSelect").value;

    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (genre) params.append("genre", genre);
    if (platform) params.append("platform", platform);

    const res = await fetch(`/api/games?${params.toString()}`);
    const games = await res.json();
    const grid = document.getElementById("gamesGrid");
    grid.innerHTML = "";

    games.forEach(game => {
        const card = document.createElement("div");
        card.className = "card";
        card.setAttribute("data-testid", `game-card-${game.id}`);
        card.innerHTML = `
            <div>
                <h3 data-testid="game-title">${game.title}</h3>
                <div style="margin-top: 8px;">
                    <span class="badge">${game.genre}</span>
                    <span class="badge">${game.platform}</span>
                    <span class="badge" data-testid="game-stock">В наличии: ${game.stock}</span>
                </div>
            </div>
            <div>
                <div class="price" data-testid="game-price">${game.price} ₽</div>
                <button ${game.stock === 0 ? "disabled" : ""}
                    data-testid="buy-btn-${game.id}"
                    onclick="openBuyModal(${game.id}, '${game.title.replace(/'/g, "\\'")}', ${game.price})">
                    ${game.stock === 0 ? "Нет в наличии" : "Купить ключ"}
                </button>
            </div>
        `;
        grid.appendChild(card);
    });
}

async function confirmBuy() {
    const buyBtn = document.querySelector('[data-testid="confirm-buy-btn"]');
    if (buyBtn.disabled) return;
    buyBtn.disabled = true;

    try {
        const promo = document.getElementById("promoInput").value.trim();
        const res = await fetch("/api/orders/buy", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ game_id: selectedGameId, promo_code: promo || null })
        });
        const data = await res.json();
        closeModals();

        if (!res.ok) {
            return showAlert(data.detail || "Ошибка при покупке", true);
        }

        showAlert(`Покупка успешна! Ваш ключ: ${data.activation_key}`);
        await loadUserProfile();
        await loadGames();
    } finally {
        buyBtn.disabled = false;
    }
}

async function loadOrders() {
    const res = await fetch("/api/orders/my", {
        headers: { "Authorization": `Bearer ${token}` }
    });
    if (!res.ok) return;
    const orders = await res.json();
    const list = document.getElementById("ordersList");
    list.innerHTML = orders.length ? "" : "<p style='color: var(--muted)'>У вас пока нет купленных игр.</p>";

    orders.forEach(o => {
        const item = document.createElement("div");
        item.className = "order-item";
        item.setAttribute("data-testid", `order-item-${o.id}`);
        item.innerHTML = `
            <span>Игра #${o.game_id} (оплачено ${o.price_paid} ₽)</span>
            <span class="key-box" data-testid="order-key">${o.activation_key}</span>
        `;
        list.appendChild(item);
    });
}

loadGames();
loadUserProfile();
