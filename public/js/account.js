(() => {
  const $ = (selector) => document.querySelector(selector);
  const toast = (message) => {
    const node = $(".toast");
    if (!node) return;
    node.textContent = message;
    node.classList.add("is-visible");
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(() => node.classList.remove("is-visible"), 2800);
  };

  async function api(url, options = {}) {
    const response = await fetch(url, {
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Не удалось выполнить запрос");
    return data;
  }

  const formData = (form) => Object.fromEntries(new FormData(form));
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  async function loadAccount() {
    const status = $("#profile-status");
    try {
      // This call is intentionally executed on page load. The previous version
      // declared the async function but never invoked it.
      const user = await api("/api/profile");
      $("#welcome").textContent = `С возвращением, ${user.name || "друг"}!`;
      $("#account-avatar").textContent = (user.name || "N").trim().charAt(0).toLocaleUpperCase("ru");
      const profileForm = $("#profile-form");
      ["name", "email", "phone"].forEach((key) => {
        profileForm.elements[key].value = user[key] || "";
      });
      if (user.role === "admin") $("#admin-link").hidden = false;
      status.textContent = "Профиль загружен из твоего аккаунта NOVA";
      status.classList.add("is-success");

      const [feedback, actions, savedCart] = await Promise.all([
        api("/api/feedback").catch(() => []),
        api("/api/actions").catch(() => []),
        api("/api/cart").catch(() => [])
      ]);

      $("#feedback-list").innerHTML = feedback.length
        ? feedback.map((item) => `<article class="account-list__item"><strong>${escapeHTML(item.subject)}</strong><span>${escapeHTML(item.status)}</span><p>${escapeHTML(item.message)}</p></article>`).join("")
        : '<p class="account-list__empty">Пока нет обращений. Если понадобится помощь, мы рядом.</p>';

      $("#actions-list").innerHTML = actions.length
        ? actions.slice(0, 8).map((item) => `<p class="account-list__action">${escapeHTML(item.action)}<time>${new Date(item.created_at).toLocaleString("ru-RU")}</time></p>`).join("")
        : '<p class="account-list__empty">История действий пока пуста.</p>';

      const localCart = JSON.parse(localStorage.getItem("nova-cart-v1") || "[]");
      if (localCart.length && !savedCart.length) {
        await api("/api/cart", { method: "PUT", body: JSON.stringify({ items: localCart }) });
      } else if (savedCart.length && !localCart.length) {
        localStorage.setItem("nova-cart-v1", JSON.stringify(savedCart.map((item) => ({
          id: item.product_key, name: item.name, price: item.price, quantity: item.quantity
        }))));
      }
    } catch (error) {
      status.textContent = error.message.includes("авторизац") || error.message.includes("Авторизац")
        ? "Войди в аккаунт, чтобы открыть личный кабинет."
        : `Не удалось загрузить профиль: ${error.message}`;
      status.classList.remove("is-success");
      $("#welcome").textContent = "Не удалось открыть личный кабинет";
      if (error.message.includes("авторизац") || error.message.includes("Авторизац")) {
        window.setTimeout(() => { window.location.href = "index.html"; }, 1800);
      }
    }
  }

  $("#profile-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    try {
      const updated = await api("/api/profile", { method: "PUT", body: JSON.stringify(formData(form)) });
      $("#welcome").textContent = `С возвращением, ${updated.name || "друг"}!`;
      $("#account-avatar").textContent = (updated.name || "N").trim().charAt(0).toLocaleUpperCase("ru");
      $("#profile-status").textContent = "Изменения сохранены";
      $("#profile-status").classList.add("is-success");
      toast("Профиль успешно сохранён");
    } catch (error) { toast(error.message); }
  });

  $("#password-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    try {
      await api("/api/password", { method: "PUT", body: JSON.stringify(formData(form)) });
      form.reset();
      toast("Пароль успешно изменён");
    } catch (error) { toast(error.message); }
  });

  $("#feedback-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    try {
      await api("/api/feedback", { method: "POST", body: JSON.stringify(formData(form)) });
      form.reset();
      toast("Сообщение отправлено");
      const feedback = await api("/api/feedback");
      $("#feedback-list").innerHTML = feedback.length
        ? feedback.map((item) => `<article class="account-list__item"><strong>${escapeHTML(item.subject)}</strong><span>${escapeHTML(item.status)}</span><p>${escapeHTML(item.message)}</p></article>`).join("")
        : '<p class="account-list__empty">Пока нет обращений.</p>';
    } catch (error) { toast(error.message); }
  });

  $("#logout").addEventListener("click", async () => {
    try {
      await api("/api/logout", { method: "POST" });
      window.location.href = "index.html";
    } catch (error) { toast(error.message); }
  });

  loadAccount();
})(); 
