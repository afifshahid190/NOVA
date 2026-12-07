(() => {
  const CART_KEY = "nova-cart-v1";
  const readCart = () => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; }
    catch { return []; }
  };
  const saveCart = (cart) => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    updateCartCount();
    fetch("/api/profile",{credentials:"include"}).then(r=>r.ok?fetch("/api/cart",{credentials:"include",method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart})}):null).catch(()=>{});
  };
  const money = (value) => new Intl.NumberFormat("ru-RU").format(value) + " ₽";
  const productImages = {
    coat: "images/coat.jpg", shirt: "images/shirt.jpg", dress: "images/dress.jpg",
    hoodie: "images/hoodie.jpg", jacket: "images/jacket.jpg", pants: "images/pants.jpg",
    bag: "images/bag.jpg", cap: "images/cap.jpg", scarf: "images/scarf.jpg"
  };
  const updateCartCount = () => {
    const count = readCart().reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll(".cart-count").forEach((el) => el.textContent = count);
  };
  const showToast = (message) => {
    const toast = document.querySelector(".toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("is-visible");
    window.clearTimeout(showToast.timer);
    showToast.timer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
  };

  // Delegated handlers also work for product cards loaded dynamically from MongoDB.
  document.addEventListener("click", (event) => {
    const addButton = event.target.closest(".add-to-cart");
    if (addButton) {
      const cart = readCart();
      const id = addButton.dataset.id;
      const existing = cart.find((item) => item.id === id);
      if (existing) { existing.quantity += 1; existing.price = Number(addButton.dataset.price); existing.name = addButton.dataset.name; }
      else cart.push({ id, name: addButton.dataset.name, price: Number(addButton.dataset.price), quantity: 1 });
      saveCart(cart);
      showToast("Товар добавлен в корзину");
      return;
    }
    const productImage = event.target.closest(".product-card__image");
    if (productImage) {
      const button = productImage.closest(".product-card")?.querySelector(".add-to-cart");
      fetch("/api/session/viewed", {method:"POST", credentials:"include", headers:{"Content-Type":"application/json"}, body:JSON.stringify({product_id:button?.dataset.id || "product"})}).catch(()=>{});
    }
  });

  async function refreshCartPrices() {
    if (!document.querySelector("#cart-items")) return;
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      if (!response.ok) return;
      const products = await response.json();
      const byAlias = new Map(products.map(product => [product.alias, product]));
      const cart = readCart().map(item => {
        const current = byAlias.get(item.id);
        return current ? {...item, name: current.name, price: Number(current.price) || 0} : item;
      });
      saveCart(cart);
    } catch (error) { console.warn("Could not refresh cart prices", error); }
  }
  const renderCart = () => {
    const host = document.querySelector("#cart-items");
    if (!host) return;
    const empty = document.querySelector("#cart-empty");
    const cart = readCart();
    host.innerHTML = "";
    empty.hidden = cart.length > 0;
    cart.forEach((item) => {
      const row = document.createElement("article");
      row.className = "cart-item";
      row.innerHTML = `
        <div class="cart-item__thumb"><img src="${productImages[item.id] || productImages.coat}" alt="${escapeHTML(item.name)}" loading="lazy"></div>
        <div><h3>${escapeHTML(item.name)}</h3><p>${money(item.price)} / шт.</p>
          <div class="quantity" aria-label="Количество товара">
            <button type="button" data-action="minus" data-id="${escapeHTML(item.id)}" aria-label="Уменьшить количество">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-action="plus" data-id="${escapeHTML(item.id)}" aria-label="Увеличить количество">+</button>
          </div>
        </div>
        <div class="cart-item__right"><strong>${money(item.price * item.quantity)}</strong><button class="remove-item" type="button" data-action="remove" data-id="${escapeHTML(item.id)}">Удалить</button></div>`;
      host.appendChild(row);
    });
    const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const subtotalEl = document.querySelector("#subtotal");
    const totalEl = document.querySelector("#total");
    const deliveryEl = document.querySelector("#delivery");
    if (subtotalEl) subtotalEl.textContent = money(subtotal);
    if (totalEl) totalEl.textContent = money(subtotal);
    if (deliveryEl) deliveryEl.textContent = subtotal >= 5000 ? "Бесплатно" : "От 350 ₽";
  };
  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);

  // The product catalogue is loaded from MongoDB, not hard-coded HTML.
  async function loadProductsFromDatabase() {
    const grids = {
      women: document.querySelector("#women .catalog-grid"),
      men: document.querySelector("#men .catalog-grid"),
      accessories: document.querySelector("#accessories .catalog-grid")
    };
    if (!grids.women) return;
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      if (!response.ok) throw new Error("Не удалось загрузить каталог из базы данных");
      const products = await response.json();
      Object.values(grids).forEach(grid => { if (grid) grid.replaceChildren(); });
      products.filter(product => product.available !== false).forEach(product => {
        const grid = grids[product.category] || grids.women;
        if (!grid) return;
        const card = document.createElement("article");
        card.className = "product-card";
        card.dataset.category = product.category || "women";
        card.dataset.price = String(product.price ?? 0);
        const image = product.image || "images/coat.jpg";
        const alias = String(product.alias || product._id);
        const shortDescription = product.short_description || product.description || "";
        card.innerHTML = `
          <a class="product-card__image" href="#size-guide">
            <img src="${escapeHTML(image)}" alt="${escapeHTML(product.name)}" loading="lazy">
          </a>
          <div class="product-card__info"><div><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(shortDescription)}</p></div><strong>${money(Number(product.price) || 0)}</strong></div>
          <button class="button button--outline add-to-cart" data-id="${escapeHTML(alias)}" data-name="${escapeHTML(product.name)}" data-price="${Number(product.price) || 0}">В корзину</button>`;
        grid.appendChild(card);
      });
      catalogCards = [...document.querySelectorAll(".catalog-grid .product-card")];
      applyCatalog();
      if (!products.length) showToast("В базе данных пока нет товаров");
    } catch (error) {
      console.error("NOVA catalogue:", error);
      if (searchStatus) searchStatus.textContent = "Не удалось обновить каталог. Проверьте подключение к серверу.";
    }
  }
  loadProductsFromDatabase();

  document.querySelector("#cart-items")?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const cart = readCart();
    const item = cart.find((entry) => entry.id === button.dataset.id);
    if (!item) return;
    if (button.dataset.action === "plus") item.quantity += 1;
    if (button.dataset.action === "minus") item.quantity -= 1;
    const next = button.dataset.action === "remove" || item.quantity <= 0
      ? cart.filter((entry) => entry.id !== item.id) : cart;
    saveCart(next);
    renderCart();
  });

  // Каталог: совместная работа поиска, фильтров и сортировки.
  let activeFilter = "all";
  let searchMatches = null;
  let catalogCards = [...document.querySelectorAll(".catalog-grid .product-card")];
  const catalogSections = [...document.querySelectorAll(".catalog-section")];
  const searchInput = document.querySelector("#catalog-search");
  const searchClear = document.querySelector("#search-clear");
  const searchStatus = document.querySelector("#search-results");
  const applyCatalog = () => {
    catalogCards.forEach((card) => {
      const categoryMatch = activeFilter === "all" || card.dataset.category === activeFilter;
      const searchMatch = searchMatches === null || searchMatches.has(card.querySelector(".add-to-cart")?.dataset.id);
      card.hidden = !(categoryMatch && searchMatch);
    });
    catalogSections.forEach((section) => {
      section.hidden = !section.querySelector(".product-card:not([hidden])");
    });
    const sort = document.querySelector("#sort-products")?.value || "default";
    catalogSections.forEach((section) => {
      const visible = [...section.querySelectorAll(".product-card:not([hidden])")];
      visible.sort((a, b) => {
        const diff = Number(a.dataset.price) - Number(b.dataset.price);
        return sort === "asc" ? diff : sort === "desc" ? -diff : 0;
      });
      visible.forEach((card) => section.querySelector(".catalog-grid").appendChild(card));
    });
  };
  document.querySelectorAll(".filter-tab").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".filter-tab").forEach((tab) => tab.classList.remove("is-active"));
      button.classList.add("is-active");
      activeFilter = button.dataset.filter;
      applyCatalog();
    });
  });
  document.querySelector("#sort-products")?.addEventListener("change", applyCatalog);
  let searchTimer;
  searchInput?.addEventListener("input", () => {
    clearTimeout(searchTimer);
    const q = searchInput.value.trim();
    if (searchClear) searchClear.hidden = !q;
    if (q.length < 2) {
      searchMatches = null;
      if (searchStatus) searchStatus.textContent = q ? "Введите ещё один символ" : "";
      applyCatalog();
      return;
    }
    if (searchStatus) searchStatus.textContent = "Ищем…";
    searchTimer = setTimeout(async () => {
      try {
        const response = await fetch("/api/search?q=" + encodeURIComponent(q));
        if (!response.ok) throw Error("Search API unavailable");
        const found = await response.json();
        searchMatches = new Set(found.map((p) => p.alias));
        if (searchStatus) searchStatus.textContent = `Найдено: ${catalogCards.filter(c => searchMatches.has(c.querySelector(".add-to-cart")?.dataset.id)).length}`;
      } catch {
        const needle = q.toLocaleLowerCase("ru");
        searchMatches = new Set(catalogCards.filter((card) => card.textContent.toLocaleLowerCase("ru").includes(needle)).map(card => card.querySelector(".add-to-cart")?.dataset.id));
        if (searchStatus) searchStatus.textContent = `Найдено: ${searchMatches.size}`;
      }
      applyCatalog();
    }, 180);
  });
  searchClear?.addEventListener("click", () => {
    searchInput.value = "";
    searchInput.dispatchEvent(new Event("input"));
    searchInput.focus();
  });

  // Мобильная навигация с поддержкой Escape и ARIA.
  const burger = document.querySelector(".burger");
  const nav = document.querySelector(".nav");
  const closeMenu = () => {
    burger?.setAttribute("aria-expanded", "false");
    nav?.classList.remove("is-open");
  };
  burger?.addEventListener("click", () => {
    const open = burger.getAttribute("aria-expanded") !== "true";
    burger.setAttribute("aria-expanded", String(open));
    nav?.classList.toggle("is-open", open);
  });
  nav?.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
      document.querySelectorAll(".modal.is-open").forEach(closeModal);
    }
  });
  document.addEventListener("click", (event) => {
    if (nav?.classList.contains("is-open") && !nav.contains(event.target) && !burger?.contains(event.target)) closeMenu();
  });

  // Модальное окно авторизации.
  const closeModal = (modal) => {
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  };
  document.querySelectorAll("[data-open-modal]").forEach((button) => {
    button.addEventListener("click", () => {
      const modal = document.getElementById(button.dataset.openModal);
      if (!modal) return;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      modal.querySelector("input")?.focus();
    });
  });
  document.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", () => closeModal(button.closest(".modal")));
  });

  // Переключение вкладок «Войти / Регистрация» в модальном окне на главной.
  const authTabs = document.querySelectorAll("[data-auth-tab]");
  const authPanes = document.querySelectorAll(".auth-pane");
  authTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.authTab;
      authTabs.forEach((item) => {
        const active = item === tab;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-selected", String(active));
      });
      authPanes.forEach((pane) => {
        const active = pane.id === (target === "login" ? "auth-login" : "auth-register");
        pane.classList.toggle("is-active", active);
        pane.hidden = !active;
      });
      const activePane = document.querySelector(target === "login" ? "#auth-login" : "#auth-register");
      activePane?.querySelector("input")?.focus();
    });
  });

  // Server API integration: registration, login and feedback.
  const api = async (url, options={}) => {
    const response = await fetch(url, { credentials:"include", headers:{"Content-Type":"application/json",...(options.headers||{})}, ...options });
    const data = await response.json().catch(()=>({}));
    if (!response.ok) throw new Error(data.error || "Не удалось выполнить запрос");
    return data;
  };
  const reportError = (error) => showToast(error.message || "Ошибка сервера");
  const loginForm = document.querySelector("#auth-login form");
  loginForm?.addEventListener("submit", async (event) => {
    event.preventDefault(); if (!loginForm.reportValidity()) return;
    try { await api("/api/login",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(loginForm)))});
      showToast("Вы вошли в аккаунт"); closeModal(loginForm.closest(".modal")); setTimeout(()=>location.href="account.html",350);
    } catch(error){reportError(error);}
  });
  const authRegisterForm = document.querySelector("[data-auth-register-form]");
  authRegisterForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const pw=authRegisterForm.elements.password, cp=authRegisterForm.elements.password_confirm;
    cp.setCustomValidity(pw.value===cp.value?"":"Пароли не совпадают");
    if(!authRegisterForm.reportValidity()) return;
    try { await api("/api/register",{method:"POST",body:JSON.stringify({name:authRegisterForm.elements.username.value,email:authRegisterForm.elements.email.value,phone:authRegisterForm.elements.phone.value,password:pw.value,confirm_password:cp.value})});
      showToast("Аккаунт создан. Выполнен вход."); closeModal(authRegisterForm.closest(".modal")); setTimeout(()=>location.href="account.html",350);
    } catch(error){reportError(error);}
  });
  authRegisterForm?.elements.password_confirm?.addEventListener("input",e=>e.currentTarget.setCustomValidity(""));
  document.querySelectorAll("form[data-login-form]").forEach(form=>{
    form.addEventListener("submit",async event=>{
      event.preventDefault(); if(!form.reportValidity())return;
      try{await api("/api/login",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form)))});
        showToast("Вы вошли в аккаунт");setTimeout(()=>location.href="account.html",350);
      }catch(error){reportError(error);}
    });
  });
  document.querySelectorAll("form[data-demo-form]").forEach(form=>{
    form.addEventListener("submit",async event=>{
      event.preventDefault(); if(!form.reportValidity()) return;
      try { await api("/api/feedback",{method:"POST",body:JSON.stringify(Object.fromEntries(new FormData(form)))});
        showToast("Сообщение отправлено"); form.reset();
      } catch(error){reportError(error);}
    });
  });
  // Three-slide homepage carousel.
  const slides=[...document.querySelectorAll(".nova-slide")], dots=[...document.querySelectorAll(".nova-slider__dots button")];
  let slideIndex=0;
  const showSlide=(n)=>{if(!slides.length)return;slideIndex=(n+slides.length)%slides.length;slides.forEach((el,i)=>el.classList.toggle("is-active",i===slideIndex));dots.forEach((el,i)=>el.classList.toggle("is-active",i===slideIndex));};
  document.querySelector(".nova-slider__prev")?.addEventListener("click",()=>showSlide(slideIndex-1));
  document.querySelector(".nova-slider__next")?.addEventListener("click",()=>showSlide(slideIndex+1));
  dots.forEach((dot,i)=>dot.addEventListener("click",()=>showSlide(i)));
  if(slides.length){showSlide(0);setInterval(()=>showSlide(slideIndex+1),6000);}
  api("/api/profile").then(user=>document.querySelectorAll("[data-open-modal]").forEach(b=>{b.textContent=user.name||"Кабинет";b.onclick=()=>location.href="account.html";})).catch(()=>{});
  updateCartCount();
  refreshCartPrices().then(renderCart);
})();