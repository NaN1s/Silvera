import { CONFIG } from "./config.js";
import { CATEGORIES } from "./categories.js";
import { getClient } from "./db.js";

const app = document.getElementById("app");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s) => document.querySelector(s);

const sb = await getClient();

const loginToEmail = (login) => `${login.trim().toLowerCase()}@${CONFIG.ADMIN_EMAIL_DOMAIN}`;
const ADMIN_EMAIL = `3535@${CONFIG.ADMIN_EMAIL_DOMAIN}`;
const isAdmin = (user) => !!user && user.email === ADMIN_EMAIL;

function showNotice(msg, err = false) {
  const el = $("#notice");
  if (!el) return;
  el.textContent = msg;
  el.className = "notice" + (err ? " err" : "");
  el.style.display = msg ? "block" : "none";
}

/* ---------- Экран входа ---------- */

function renderLogin() {
  app.innerHTML = `
  <div class="admin-card login-box">
    <img class="login-logo" src="assets/logo.png" alt="Silvera KG">
    <h2>Вход в админ-панель</h2>
    <div id="notice" class="notice" style="display:none"></div>
    <form id="loginForm">
      <div class="field"><label>Логин</label><input name="login" autocomplete="username" required></div>
      <div class="field"><label>Пароль</label><input name="password" type="password" autocomplete="current-password" required></div>
      <button class="btn" style="width:100%">Войти</button>
    </form>
  </div>`;
  $("#loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const { error } = await sb.auth.signInWithPassword({
      email: loginToEmail(f.get("login")),
      password: f.get("password"),
    });
    if (error) return showNotice("Неверный логин или пароль", true);
    const {
      data: { user },
    } = await sb.auth.getUser();
    if (!isAdmin(user)) {
      await sb.auth.signOut();
      return showNotice("У этого аккаунта нет доступа к админ-панели", true);
    }
    renderPanel();
  });
}

/* ---------- Панель ---------- */

async function renderPanel() {
  app.innerHTML = `
  <div class="admin-wrap">
    <div class="admin-top">
      <a href="index.html" class="brand"><img class="brand-img" src="assets/logo.png" alt=""><span class="brand-text">SILVERA · админ</span></a>
      <div><a href="index.html" class="muted" style="margin-right:16px">← На сайт</a><button id="logout" class="btn small">Выйти</button></div>
    </div>

    <div class="admin-card">
      <h2>Новый товар</h2>
      <div id="notice" class="notice" style="display:none"></div>
      <form id="addForm">
        <div class="field"><label>Категория</label>
          <select name="category" required>
            ${CATEGORIES.map((c) => `<option value="${c.slug}">${esc(c.ru)}</option>`).join("")}
          </select></div>
        <div class="row2">
          <div class="field"><label>Название (RU)</label><input name="name_ru" required></div>
          <div class="field"><label>Название (ENG)</label><input name="name_en" placeholder="необязательно"></div>
        </div>
        <div class="row2">
          <div class="field"><label>Описание (RU)</label><textarea name="desc_ru" rows="4"></textarea></div>
          <div class="field"><label>Описание (ENG)</label><textarea name="desc_en" rows="4" placeholder="необязательно"></textarea></div>
        </div>
        <div class="field"><label>Цена (${esc(CONFIG.CURRENCY_RU)}) — необязательно</label><input name="price" type="number" min="0" step="1"></div>
        <div class="field"><label>Фотографии (можно несколько)</label>
          <input id="files" type="file" accept="image/*" multiple required>
          <div id="previews" class="previews"></div></div>
        <button id="saveBtn" class="btn">Опубликовать</button>
      </form>
    </div>

    <div class="admin-card">
      <h2>Товары</h2>
      <div id="list">Загрузка…</div>
    </div>
  </div>`;

  $("#logout").addEventListener("click", async () => {
    await sb.auth.signOut();
    renderLogin();
  });

  $("#files").addEventListener("change", (e) => {
    const box = $("#previews");
    box.innerHTML = "";
    [...e.target.files].forEach((f) => {
      const img = document.createElement("img");
      img.src = URL.createObjectURL(f);
      box.appendChild(img);
    });
  });

  $("#addForm").addEventListener("submit", onAdd);
  loadList();
}

// Уменьшаем фото до 1600px, чтобы сайт грузился быстро
async function resize(file, max = 1600) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, "image/jpeg", 0.86));
}

async function onAdd(e) {
  e.preventDefault();
  const form = e.target;
  const btn = $("#saveBtn");
  const files = [...$("#files").files];
  if (!files.length) return showNotice("Добавьте хотя бы одну фотографию", true);

  btn.disabled = true;
  btn.textContent = "Загрузка…";
  showNotice("");
  try {
    const urls = [];
    for (const file of files) {
      const blob = await resize(file);
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await sb.storage.from(CONFIG.BUCKET).upload(path, blob, { contentType: "image/jpeg" });
      if (error) throw error;
      urls.push(sb.storage.from(CONFIG.BUCKET).getPublicUrl(path).data.publicUrl);
    }
    const f = new FormData(form);
    const price = f.get("price");
    const { error } = await sb.from("products").insert({
      category: f.get("category"),
      name_ru: f.get("name_ru").trim(),
      name_en: f.get("name_en").trim() || null,
      desc_ru: f.get("desc_ru").trim() || null,
      desc_en: f.get("desc_en").trim() || null,
      price: price === "" ? null : Number(price),
      images: urls,
      published: true,
    });
    if (error) throw error;
    form.reset();
    $("#previews").innerHTML = "";
    showNotice("Товар опубликован ✓");
    loadList();
  } catch (err) {
    console.error(err);
    showNotice("Ошибка: " + (err.message || err), true);
  } finally {
    btn.disabled = false;
    btn.textContent = "Опубликовать";
  }
}

async function loadList() {
  const { data, error } = await sb.from("products").select("*").order("created_at", { ascending: false });
  const box = $("#list");
  if (error) return (box.textContent = "Ошибка загрузки: " + error.message);
  if (!data.length) return (box.innerHTML = '<p class="muted">Пока нет товаров.</p>');

  box.innerHTML = `<table class="list"><thead><tr><th></th><th>Название</th><th>Категория</th><th>Цена</th><th></th></tr></thead><tbody>
    ${data
      .map((p) => {
        const cat = CATEGORIES.find((c) => c.slug === p.category);
        return `<tr>
        <td><img src="${esc((p.images || [])[0] || "")}" alt=""></td>
        <td>${esc(p.name_ru)} ${p.published ? "" : '<span class="tag off">скрыт</span>'}</td>
        <td>${esc(cat ? cat.ru : p.category)}</td>
        <td>${p.price ?? "—"}</td>
        <td><div class="row-actions">
          <button data-act="toggle" data-id="${esc(p.id)}" data-pub="${p.published}">${p.published ? "Скрыть" : "Показать"}</button>
          <button class="danger" data-act="del" data-id="${esc(p.id)}">Удалить</button>
        </div></td></tr>`;
      })
      .join("")}
    </tbody></table>`;

  box.querySelectorAll("button[data-act]").forEach((b) =>
    b.addEventListener("click", async () => {
      const id = b.dataset.id;
      if (b.dataset.act === "toggle") {
        const { error } = await sb.from("products").update({ published: b.dataset.pub !== "true" }).eq("id", id);
        if (error) return showNotice("Ошибка: " + error.message, true);
      } else {
        if (!confirm("Удалить товар?")) return;
        const item = data.find((x) => String(x.id) === id);
        const { error } = await sb.from("products").delete().eq("id", id);
        if (error) return showNotice("Ошибка: " + error.message, true);
        // Чистим файлы из хранилища (если не получится — не страшно)
        const paths = ((item && item.images) || [])
          .map((u) => u.split(`/${CONFIG.BUCKET}/`)[1])
          .filter(Boolean);
        if (paths.length) await sb.storage.from(CONFIG.BUCKET).remove(paths);
      }
      loadList();
    })
  );
}

/* ---------- Старт ---------- */

if (!sb) {
  app.innerHTML = `<div class="admin-card login-box"><img class="login-logo" src="assets/logo.png" alt="Silvera KG"><h2>Админ-панель</h2>
    <div class="notice err">Supabase не настроен. Впишите SUPABASE_URL и SUPABASE_ANON_KEY в js/config.js (см. README.md).</div>
    <a href="index.html" class="muted">← На сайт</a></div>`;
} else {
  const {
    data: { session },
  } = await sb.auth.getSession();
  if (session && isAdmin(session.user)) renderPanel();
  else {
    renderLogin();
    if (session) showNotice("Вы вошли как покупатель. Для админ-панели войдите под логином администратора.", true);
  }
}
