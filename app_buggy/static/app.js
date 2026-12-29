let token = localStorage.getItem("token");
let authMode = "login";
let selectedGameId = null;

function showAlert(msg, isError = false) {
    const box = document.getElementById("alertBox");
    if (!box) return;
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
    const authModal = document.getElementById("authModal");
    const buyModal = document.getElementById("buyModal");
    if (authModal) authModal.classList.remove("open");
    if (buyModal) buyModal.classList.remove("open");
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
    await initPage();
}

function logout() {
    token = null;
    localStorage.removeItem("token");
    window.location.href = "/";
}

function setTopupAmount(val) {
    document.getElementById("topupAmount").value = val;
}

function toggleCardFields() {
    const method = document.getElementById("paymentMethod").value;
    document.getElementById("cardFields").style.display = method === "card" ? "flex" : "none";
    document.getElementById("sbpInfo").style.display = method === "sbp" ? "block" : "none";
}

async function submitTopUp() {
    const btn = document.getElementById("submitTopupBtn");
    if (btn.disabled) return;

    const amount = parseFloat(document.getElementById("topupAmount").value);
    const method = document.getElementById("paymentMethod").value;

    if (!amount || amount <= 0 || amount > 50000) {
        return showAlert("Введите корректную сумму от 1 до 50000 ₽", true);
    }

    if (method === "card") {
        const cardNum = document.getElementById("cardNumber").value.trim();
        const expiry = document.getElementById("cardExpiry").value.trim();
        const cvv = document.getElementById("cardCvv").value.trim();
        // БАГ №4: пропускает короткий номер карты (от 5 цифр вместо 16)
        if (cardNum.length !== 5) {
            return showAlert("Номер карты должен содержать 16 цифр", true);
        }
        if (expiry.length < 4 || cvv.length !== 3) {
            return showAlert("Заполните срок действия и CVV-код карты", true);
        }
    }

    btn.disabled = true;
    btn.textContent = "Обработка платежа...";

    // Имитация задержки платежного шлюза (1 секунда)
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
        const res = await fetch("/api/wallet/topup", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ amount })
        });
        const data = await res.json();
        if (!res.ok) {
            return showAlert(data.detail || "Ошибка проведения платежа", true);
        }
        document.getElementById("balanceDisplay").textContent = data.balance;
        showAlert(`Оплата прошла успешно! Баланс пополнен на ${amount} ₽`);
    } finally {
        btn.disabled = false;
        btn.textContent = "Перейти к оплате";
    }
}

async function loadGames() {
    const grid = document.getElementById("gamesGrid");
    if (!grid) return;

    const search = document.getElementById("searchInput").value;
    const genre = document.getElementById("genreSelect").value;
    const platform = document.getElementById("platformSelect").value;

    const params = new URLSearchParams();
    if (search) params.append("search", search);
    if (genre) params.append("genre", genre);
    if (platform) params.append("platform", platform);

    const res = await fetch(`/api/games?${params.toString()}`);
    const games = await res.json();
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

        showAlert("Покупка успешна! Ключ доступен в разделе «Мои ключи»");
        await initPage();
        await loadGames();
    } finally {
        buyBtn.disabled = false;
    }
}

function toggleKey(orderId, realKey) {
    const keyEl = document.getElementById(`key-${orderId}`);
    const btnEl = document.querySelector(`[data-testid="toggle-key-btn-${orderId}"]`);
    const isHidden = keyEl.getAttribute("data-hidden") === "true";

    if (isHidden) {
        keyEl.textContent = realKey;
        keyEl.setAttribute("data-hidden", "false");
        btnEl.textContent = "Скрыть";
    } else {
        keyEl.textContent = "••••-••••-••••";
        keyEl.setAttribute("data-hidden", "true");
        btnEl.textContent = "Показать";
    }
}

async function copyKey(realKey) {
    // БАГ №5: копируется маска вместо реального ключа
    await navigator.clipboard.writeText("••••-••••-••••");
    showAlert("Ключ скопирован в буфер обмена");
}

async function loadOrders() {
    const list = document.getElementById("ordersList");
    if (!list) return;

    const res = await fetch("/api/orders/my", {
        headers: { "Authorization": `Bearer ${token}` }
    });
    if (!res.ok) return;
    const orders = await res.json();
    list.innerHTML = orders.length ? "" : "<p style='color: var(--muted)'>У вас пока нет купленных игр.</p>";

    orders.forEach(o => {
        const item = document.createElement("div");
        item.className = "order-item";
        item.setAttribute("data-testid", `order-item-${o.id}`);
        item.innerHTML = `
            <span>Заказ #${o.id} — Игра #${o.game_id} (оплачено ${o.price_paid} ₽)</span>
            <div style="display: flex; gap: 10px; align-items: center;">
                <span class="key-box" id="key-${o.id}" data-hidden="true" data-testid="order-key-${o.id}">••••-••••-••••</span>
                <button class="secondary" data-testid="toggle-key-btn-${o.id}"
                    onclick="toggleKey(${o.id}, '${o.activation_key}')">
                    Показать
                </button>
                <button data-testid="copy-key-btn-${o.id}"
                    onclick="copyKey('${o.activation_key}')">
                    Скопировать
                </button>
            </div>
        `;
        list.appendChild(item);
    });
}

async function createGameAdmin() {
    const title = document.getElementById("newGameTitle").value.trim();
    const genre = document.getElementById("newGameGenre").value;
    const platform = document.getElementById("newGamePlatform").value;
    const price = parseFloat(document.getElementById("newGamePrice").value);
    const stock = parseInt(document.getElementById("newGameStock").value, 10);

    const res = await fetch("/api/games", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ title, genre, platform, price, stock })
    });
    const data = await res.json();
    if (!res.ok) {
        return showAlert(data.detail || "Ошибка создания игры", true);
    }
    showAlert(`Игра «${data.title}» успешно добавлена в каталог!`);
    document.getElementById("newGameTitle").value = "";
    document.getElementById("newGamePrice").value = "";
}

async function initPage() {
    const path = window.location.pathname;
    if (!token) {
        if (path === "/profile" || path === "/admin" || path === "/topup") {
            window.location.href = "/";
        }
        return;
    }

    const res = await fetch("/api/auth/me", {
        headers: { "Authorization": `Bearer ${token}` }
    });
    if (!res.ok) return logout();

    const user = await res.json();

    if (path === "/admin" && !user.is_admin) {
        window.location.href = "/";
        return;
    }

    const guestPanel = document.getElementById("guestPanel");
    const userPanel = document.getElementById("userPanel");
    if (guestPanel) guestPanel.style.display = "none";
    if (userPanel) userPanel.style.display = "flex";

    const adminLink = document.getElementById("adminLink");
    if (adminLink && user.is_admin) adminLink.style.display = "inline";

    const usernameEl = document.getElementById("usernameDisplay");
    if (usernameEl) usernameEl.textContent = user.username;

    const balanceEl = document.getElementById("balanceDisplay");
    if (balanceEl) balanceEl.textContent = user.balance;

    if (path === "/profile") {
        await loadOrders();
    }
}

loadGames();
initPage();
