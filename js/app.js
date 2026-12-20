import { CONFIG } from "./config.js";
import { CATEGORIES } from "./categories.js";
import { t, getLang, setLang, applyI18n, pick } from "./i18n.js";
import { fetchProducts, getClient, thumbUrl, installImgFallback } from "./db.js";

import { initEffects, nyYear } from "./effects.js";

installImgFallback();

const BEADS = `<svg class="beads" viewBox="0 0 200 200" aria-hidden="true"><circle class="bd1" cx="100" cy="100" r="97"/><circle class="bd2" cx="100" cy="100" r="90"/></svg>`;

// Ёлочные шары, висящие на нитях (показываются только в новогодний период)
function baublesHTML() {
  const list = [
    ["3%", 64, 40, "0s", "#e6e1f7", "#6d5fa0"],
    ["10%", 112, 30, "-1.2s", "#f6dce9", "#9a6b97"],
    ["90%", 96, 34, "-0.6s", "#d8e6f7", "#5f79a8"],
    ["96%", 58, 42, "-2s", "#e6e1f7", "#4d4180"],
  ];
  return `<div class="baubles ny-only" aria-hidden="true">${list
    .map(
      ([x, len, sz, d, c1, c2]) =>
        `<span class="bauble" style="--x:${x};--len:${len}px;--sz:${sz}px;--d:${d};--c1:${c1};--c2:${c2}"><i></i></span>`
    )
    .join("")}</div>`;
}

// Бегущая строка с девизом и категориями
function marqueeHTML() {
  const words = [t("heroTitle"), ...CATEGORIES.map((c) => catLabel(c))];
  const one = words.map((w) => `<span>${esc(w)}</span>`).join("");
  return `<div class="marquee" aria-hidden="true"><div class="marquee-track">${one}${one}</div></div>`;
}

const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let products = [];
let cart = loadCart(); // { productId: qty }
let sb = null; // клиент Supabase (или null в демо-режиме)
let user = null; // текущий вошедший пользователь

const ADMIN_EMAIL = `3535@${CONFIG.ADMIN_EMAIL_DOMAIN}`;
const isAdmin = () => !!user && user.email === ADMIN_EMAIL;

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("silvera_cart") || "{}");
  } catch {
    return {};
  }
}
function saveCart() {
  try {
    localStorage.setItem("silvera_cart", JSON.stringify(cart));
  } catch {}
}

const catLabel = (c) => (getLang() === "en" ? c.en : c.ru);
const catBySlug = (slug) => CATEGORIES.find((c) => c.slug === slug);
const hasPrice = (p) => p.price !== null && p.price !== undefined && p.price !== "";
const fmt = (n) =>
  `${Number(n).toLocaleString(getLang() === "en" ? "en-US" : "ru-RU")} ${
    getLang() === "en" ? CONFIG.CURRENCY_EN : CONFIG.CURRENCY_RU
  }`;
const firstImg = (p) => (p.images && p.images[0]) || "";
const delay = (i) => `style="--d:${Math.min(i, 8) * 70}ms"`;

/* ---------- Отрисовка ---------- */

function cardHTML(p, i = 0) {
  const img = firstImg(p);
  const cat = catBySlug(p.category);
  return `
  <article class="card reveal" ${delay(i)}>
    <button class="card-img" data-action="open" data-id="${esc(p.id)}" aria-label="${esc(pick(p, "name"))}">
      ${img ? `<img src="${esc(thumbUrl(img))}" data-full="${esc(img)}" alt="${esc(pick(p, "name"))}" loading="lazy" decoding="async">` : ""}
    </button>
    <div class="card-body">
      ${cat ? `<p class="card-cat">${esc(catLabel(cat))}</p>` : ""}
      <h3 class="card-title" data-action="open" data-id="${esc(p.id)}">${esc(pick(p, "name"))}</h3>
      <div class="card-foot">
        <span class="price">${hasPrice(p) ? fmt(p.price) : ""}</span>
        <button class="btn small" data-action="add" data-id="${esc(p.id)}">${t("add")}</button>
      </div>
    </div>
  </article>`;
}

function sparkles(n = 26) {
  return Array.from({ length: n }, () => {
    const x = (Math.random() * 100).toFixed(1);
    const y = (Math.random() * 100).toFixed(1);
    const s = (2 + Math.random() * 4).toFixed(1);
    const d = (Math.random() * 6).toFixed(1);
    const dur = (3 + Math.random() * 4).toFixed(1);
    return `<i style="left:${x}%;top:${y}%;--s:${s}px;--dl:${d}s;--t:${dur}s"></i>`;
  }).join("");
}

function viewHome() {
  const chips = CATEGORIES.map(
    (c, i) => `<a class="chip" style="--i:${i}" href="#/c/${c.slug}">${esc(catLabel(c))}</a>`
  ).join("");

  const tiles = CATEGORIES.map((c, i) => {
    const p = products.find((x) => x.category === c.slug && firstImg(x));
    return `
    <a class="tile reveal" ${delay(i)} href="#/c/${c.slug}">
      ${p ? `<img class="tile-img" src="${esc(thumbUrl(firstImg(p)))}" data-full="${esc(firstImg(p))}" alt="" loading="lazy" decoding="async">` : ""}
      <i class="sheen"></i>
      <span class="tile-label">${esc(catLabel(c))}</span>
    </a>`;
  }).join("");

  const latest = products.slice(0, 8).map((p, i) => cardHTML(p, i)).join("");

  return `
  <section class="hero">
    <div class="hero-bg"><span class="orb o1"></span><span class="orb o2"></span><span class="orb o3"></span>${sparkles()}</div>
    ${baublesHTML()}
    <div class="hero-inner">
      <div class="logo-wrap" style="--k:0">${BEADS}<img class="hero-logo" src="assets/logo.png" alt="Silvera KG"></div>
      <p class="ny-ribbon" style="--k:1">❄ ${esc(t("nyGreet").replace("{y}", nyYear()))} ❄</p>
      <p class="kicker" style="--k:2">${t("heroKicker")}</p>
      <h1 style="--k:3">${t("heroTitle")}</h1>
      <p class="hero-sub" style="--k:4">${t("heroSub")}</p>
      <div class="chips" style="--k:5">${chips}</div>
      <a class="btn light" style="--k:7" href="#/all">${t("heroBtn")}</a>
    </div>
    <div class="orn-band hero-orn"></div>
  </section>
  ${marqueeHTML()}
  <section class="section">
    <h2 class="section-title reveal">${t("shopByCat")}</h2>
    <div class="tiles">${tiles}</div>
  </section>
  ${
    latest
      ? `<section class="section alt"><h2 class="section-title reveal">${t("newItems")}</h2><div class="grid">${latest}</div></section>`
      : ""
  }`;
}

function viewList(title, list) {
  return `
  <section class="section">
    <div class="crumbs reveal"><a href="#/">${t("home")}</a> <span>/</span> <span>${esc(title)}</span></div>
    <h2 class="section-title reveal">${esc(title)}</h2>
    ${
      list.length
        ? `<div class="grid">${list.map((p, i) => cardHTML(p, i)).join("")}</div>`
        : `<p class="empty">${t("noProducts")}</p>`
    }
  </section>`;
}

let io;
function observeReveal() {
  const els = document.querySelectorAll(".reveal:not(.in)");
  if (!("IntersectionObserver" in window)) {
    els.forEach((e) => e.classList.add("in"));
    return;
  }
  if (!io) {
    io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add("in");
            io.unobserve(en.target);
          }
        }),
      { threshold: 0.1 }
    );
  }
  els.forEach((e) => io.observe(e));
}

function render() {
  const hash = location.hash || "#/";
  const view = $("#view");
  let m;
  if ((m = hash.match(/^#\/c\/([\w-]+)/))) {
    const c = catBySlug(m[1]);
    view.innerHTML = c
      ? viewList(catLabel(c), products.filter((p) => p.category === c.slug))
      : viewHome();
  } else if (hash.startsWith("#/all")) {
    view.innerHTML = viewList(t("all"), products);
  } else {
    view.innerHTML = viewHome();
  }
  window.scrollTo(0, 0);
  closeDrawer();
  observeReveal();
}

function renderMenu() {
  const items = [
    `<a href="#/">${t("home")}</a>`,
    `<a href="#/all">${t("all")}</a>`,
    null, // разделитель
    ...CATEGORIES.map((c) => `<a href="#/c/${c.slug}">${esc(catLabel(c))}</a>`),
  ];
  $("#menuList").innerHTML = items
    .map((html, i) =>
      html
        ? `<li style="--i:${i}">${html}</li>`
        : `<li class="menu-sep" style="--i:${i}">${t("categories")}</li>`
    )
    .join("");
}

/* ---------- Меню ---------- */

const anyOpen = () =>
  $("#drawer").classList.contains("open") ||
  $("#cart").classList.contains("open") ||
  $("#modal").classList.contains("open");

function openDrawer() {
  $("#drawer").classList.add("open");
  $("#overlay").classList.add("show");
}
function closeDrawer() {
  $("#drawer").classList.remove("open");
  if (!anyOpen()) $("#overlay").classList.remove("show");
}

/* ---------- Аккаунт клиента ---------- */

const userName = () =>
  (user && user.user_metadata && user.user_metadata.full_name) ||
  (isAdmin() ? "Admin" : ((user && user.email) || "").split("@")[0]);

function renderAuthUI() {
  const txt = $("#authText");
  if (user) {
    txt.removeAttribute("data-i18n");
    txt.textContent = userName().split(" ")[0];
  } else {
    txt.dataset.i18n = "login";
    txt.textContent = t("login");
  }
  $("#drawerAuth").innerHTML = user
    ? `<div class="drawer-user"><span class="avatar">${esc(userName().charAt(0).toUpperCase())}</span>
         <div><strong>${esc(userName())}</strong></div></div>
       <button class="btn small light" data-action="logout">${t("logout")}</button>`
    : `<button class="btn small light" data-action="auth-login">${t("login")}</button>
       <button class="btn small outline" data-action="auth-register">${t("register")}</button>`;
}

function openAuth(tab = "login") {
  const box = $("#modalBox");
  box.className = "modal-box narrow";
  if (user) {
    box.innerHTML = `
      <button class="modal-close" data-action="closeModal" aria-label="${t("close")}">×</button>
      <div class="auth">
        <img class="auth-logo" src="assets/logo.png" alt="">
        <h2>${t("account")}</h2>
        <p class="auth-who"><strong>${esc(userName())}</strong>${
          isAdmin() ? "" : `<br><span class="muted">${esc(user.email)}</span>`
        }</p>
        ${isAdmin() ? `<a class="btn light" href="admin.html">${t("adminPanel")}</a>` : ""}
        <button class="btn" data-action="logout">${t("logout")}</button>
      </div>`;
  } else {
    const reg = tab === "register";
    box.innerHTML = `
      <button class="modal-close" data-action="closeModal" aria-label="${t("close")}">×</button>
      <div class="auth">
        <img class="auth-logo" src="assets/logo.png" alt="">
        <div class="tabs">
          <button class="${reg ? "" : "on"}" data-action="auth-login">${t("login")}</button>
          <button class="${reg ? "on" : ""}" data-action="auth-register">${t("register")}</button>
        </div>
        <div id="authMsg" class="auth-msg"></div>
        <form id="authForm" data-mode="${reg ? "register" : "login"}">
          ${
            reg
              ? `<div class="field"><label>${t("yourName")}</label><input name="name" autocomplete="name" required></div>
                 <div class="field"><label>${t("phone")}</label><input name="phone" type="tel" autocomplete="tel"></div>
                 <div class="field"><label>${t("email")}</label><input name="id" type="email" autocomplete="email" required></div>`
              : `<div class="field"><label>${t("loginId")}</label><input name="id" autocomplete="username" required></div>`
          }
          <div class="field"><label>${t("password")}</label>
            <input name="password" type="password" minlength="${reg ? 6 : 1}" autocomplete="${reg ? "new-password" : "current-password"}" required>
            ${reg ? `<small class="muted">${t("passwordHint")}</small>` : ""}
          </div>
          <button class="btn" type="submit">${reg ? t("createAccount") : t("login")}</button>
        </form>
      </div>`;
  }
  $("#modal").classList.add("open");
  $("#overlay").classList.add("show");
  closeDrawer();
}

document.addEventListener("submit", async (e) => {
  if (e.target.id !== "authForm") return;
  e.preventDefault();
  const form = e.target;
  const mode = form.dataset.mode;
  const f = new FormData(form);
  const msg = $("#authMsg");
  const btn = form.querySelector("button[type=submit]");
  const label = btn.textContent;
  const setMsg = (text, err = false) => {
    msg.textContent = text;
    msg.className = "auth-msg show" + (err ? " err" : "");
  };

  if (!sb) return setMsg(t("authOff"), true);
  btn.disabled = true;
  btn.textContent = t("wait");
  try {
    const id = String(f.get("id")).trim();
    const password = String(f.get("password"));
    if (mode === "login") {
      // Без @ — это логин администратора (например 3535)
      const email = id.includes("@") ? id : `${id.toLowerCase()}@${CONFIG.ADMIN_EMAIL_DOMAIN}`;
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(t("badCreds"));
      closeModal();
      toast(t("signedIn"));
    } else {
      const { data, error } = await sb.auth.signUp({
        email: id,
        password,
        options: { data: { full_name: String(f.get("name")).trim(), phone: String(f.get("phone") || "").trim() } },
      });
      if (error) throw error;
      if (data.session) {
        closeModal();
        toast(t("welcome"));
      } else {
        setMsg(t("checkMail"));
        btn.disabled = false;
        btn.textContent = label;
      }
    }
  } catch (err) {
    setMsg(err.message || String(err), true);
    btn.disabled = false;
    btn.textContent = label;
  }
});

async function logout() {
  if (sb) await sb.auth.signOut();
  user = null;
  renderAuthUI();
  closeModal();
  toast(t("signedOut"));
}

/* ---------- Корзина ---------- */

function cartItems() {
  return Object.entries(cart)
    .map(([id, qty]) => ({ p: products.find((x) => String(x.id) === id), qty }))
    .filter((it) => it.p && it.qty > 0);
}

function renderCart() {
  const items = cartItems();
  const count = items.reduce((s, it) => s + it.qty, 0);
  $("#cartCount").textContent = count;
  $("#cartCount").classList.toggle("show", count > 0);

  const total = items.reduce((s, it) => s + (hasPrice(it.p) ? Number(it.p.price) * it.qty : 0), 0);
  $("#cartItems").innerHTML = items.length
    ? items
        .map(
          ({ p, qty }) => `
      <div class="cart-row">
        <img src="${esc(thumbUrl(firstImg(p)))}" data-full="${esc(firstImg(p))}" alt="">
        <div class="cart-info">
          <strong>${esc(pick(p, "name"))}</strong>
          <span class="muted">${hasPrice(p) ? fmt(p.price) : t("priceOnRequest")}</span>
          <div class="qty">
            <button data-action="dec" data-id="${esc(p.id)}" aria-label="−">−</button>
            <span>${qty}</span>
            <button data-action="inc" data-id="${esc(p.id)}" aria-label="+">+</button>
            <button class="link" data-action="rm" data-id="${esc(p.id)}">${t("remove")}</button>
          </div>
        </div>
      </div>`
        )
        .join("")
    : `<p class="empty">${t("cartEmpty")}</p>`;

  $("#cartTotal").textContent = total ? fmt(total) : "";
  $("#cartTotalRow").style.display = total ? "flex" : "none";
  $("#checkout").disabled = !items.length;
}

function addToCart(id) {
  cart[id] = (cart[id] || 0) + 1;
  saveCart();
  renderCart();
  const b = $("#cartCount");
  b.classList.remove("pop");
  void b.offsetWidth; // перезапуск анимации
  b.classList.add("pop");
  toast(t("added"));
}
function changeQty(id, d) {
  cart[id] = Math.max(0, (cart[id] || 0) + d);
  if (!cart[id]) delete cart[id];
  saveCart();
  renderCart();
}
function removeFromCart(id) {
  delete cart[id];
  saveCart();
  renderCart();
}

function openCart() {
  $("#cart").classList.add("open");
  $("#overlay").classList.add("show");
}
function closeCart() {
  $("#cart").classList.remove("open");
  if (!anyOpen()) $("#overlay").classList.remove("show");
}

function checkout() {
  const items = cartItems();
  if (!items.length) return;
  const lines = items.map(
    ({ p, qty }, i) =>
      `${i + 1}. ${pick(p, "name")} × ${qty}${hasPrice(p) ? " — " + fmt(Number(p.price) * qty) : ""}`
  );
  const total = items.reduce((s, it) => s + (hasPrice(it.p) ? Number(it.p.price) * it.qty : 0), 0);
  let text = `${t("waGreeting")}\n\n${lines.join("\n")}`;
  if (total) text += `\n\n${t("total")}: ${fmt(total)}`;
  if (user && !isAdmin()) {
    text += `\n\n${t("waName")}: ${userName()}`;
    const phone = user.user_metadata && user.user_metadata.phone;
    if (phone) text += `\n${t("waPhone")}: ${phone}`;
  }
  window.open(`https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}

/* ---------- Карточка товара ---------- */

function openProduct(id) {
  const p = products.find((x) => String(x.id) === String(id));
  if (!p) return;
  const imgs = p.images || [];
  const cat = catBySlug(p.category);
  const box = $("#modalBox");
  box.className = "modal-box";
  box.innerHTML = `
    <button class="modal-close" data-action="closeModal" aria-label="${t("close")}">×</button>
    <div class="modal-gallery">
      <img id="mainImg" src="${esc(imgs[0] || "")}" alt="${esc(pick(p, "name"))}">
      ${
        imgs.length > 1
          ? `<div class="thumbs">${imgs
              .map((u) => `<img src="${esc(thumbUrl(u))}" data-full="${esc(u)}" alt="" data-action="thumb" data-src="${esc(u)}">`)
              .join("")}</div>`
          : ""
      }
    </div>
    <div class="modal-info">
      ${cat ? `<p class="card-cat">${esc(catLabel(cat))}</p>` : ""}
      <h2>${esc(pick(p, "name"))}</h2>
      <p class="modal-price">${hasPrice(p) ? fmt(p.price) : t("priceOnRequest")}</p>
      <p class="modal-desc">${esc(pick(p, "desc"))}</p>
      <button class="btn" data-action="add" data-id="${esc(p.id)}">${t("add")}</button>
    </div>`;
  $("#modal").classList.add("open");
  $("#overlay").classList.add("show");
}
function closeModal() {
  $("#modal").classList.remove("open");
  if (!anyOpen()) $("#overlay").classList.remove("show");
}

/* ---------- Тост ---------- */

let toastTimer;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2000);
}

/* ---------- События ---------- */

document.addEventListener("click", (e) => {
  if (e.target.id === "modal") return closeModal(); // клик по затемнённому фону

  const lang = e.target.closest("[data-lang]");
  if (lang) {
    setLang(lang.dataset.lang);
    applyI18n();
    renderMenu();
    renderAuthUI();
    render();
    renderCart();
    if ($("#modal").classList.contains("open")) closeModal();
    return;
  }
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const id = el.dataset.id;
  switch (el.dataset.action) {
    case "add":
      addToCart(id);
      break;
    case "open":
      openProduct(id);
      break;
    case "inc":
      changeQty(id, 1);
      break;
    case "dec":
      changeQty(id, -1);
      break;
    case "rm":
      removeFromCart(id);
      break;
    case "thumb":
      $("#mainImg").src = el.dataset.src;
      break;
    case "closeModal":
      closeModal();
      break;
    case "auth-login":
      openAuth("login");
      break;
    case "auth-register":
      openAuth("register");
      break;
    case "logout":
      logout();
      break;
  }
});

$("#menuBtn").addEventListener("click", openDrawer);
$("#closeMenu").addEventListener("click", closeDrawer);
$("#cartBtn").addEventListener("click", openCart);
$("#closeCart").addEventListener("click", closeCart);
$("#authBtn").addEventListener("click", () => openAuth("login"));
$("#checkout").addEventListener("click", checkout);
$("#overlay").addEventListener("click", () => {
  $("#drawer").classList.remove("open");
  $("#cart").classList.remove("open");
  $("#modal").classList.remove("open");
  $("#overlay").classList.remove("show");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") $("#overlay").click();
});
window.addEventListener("hashchange", render);

/* ---------- Старт ---------- */

(async function init() {
  applyI18n();
  initEffects();
  renderMenu();
  renderAuthUI();
  $("#view").innerHTML = `<p class="empty">${t("loading")}</p>`;

  sb = await getClient();
  if (sb) {
    const {
      data: { session },
    } = await sb.auth.getSession();
    user = session ? session.user : null;
    sb.auth.onAuthStateChange((_ev, s) => {
      user = s ? s.user : null;
      renderAuthUI();
    });
    renderAuthUI();
  }

  products = await fetchProducts();
  render();
  renderCart();
  const wa = $("#waLink");
  if (wa) wa.href = `https://wa.me/${CONFIG.WHATSAPP}`;
})();
