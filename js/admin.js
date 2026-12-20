import { CONFIG } from "./config.js";
import { CATEGORIES } from "./categories.js";
import { getClient, thumbUrl, installImgFallback } from "./db.js";

installImgFallback();

const app = document.getElementById("app");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s) => document.querySelector(s);

const sb = await getClient();

const loginToEmail = (login) => `${login.trim().toLowerCase()}@${CONFIG.ADMIN_EMAIL_DOMAIN}`;
const ADMIN_EMAIL = `3535@${CONFIG.ADMIN_EMAIL_DOMAIN}`;
const isAdmin = (user) => !!user && user.email === ADMIN_EMAIL;

// Режим редактирования: какой товар правим и какие его фото оставляем
let editing = null;
let keepImages = [];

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

    <div id="formCard" class="admin-card">
      <h2 id="formTitle">Новый товар</h2>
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
        <div id="existingBox" class="field" style="display:none"><label>Текущие фото (× — убрать, первое — главное)</label>
          <div id="existing" class="previews"></div></div>
        <div class="field"><label id="filesLabel">Фотографии (можно несколько)</label>
          <input id="files" type="file" accept="image/*" multiple required>
          <div id="previews" class="previews"></div></div>
        <div class="form-actions">
          <button id="saveBtn" class="btn">Опубликовать</button>
          <button id="cancelEdit" type="button" class="btn ghost" style="display:none">Отмена</button>
        </div>
      </form>
    </div>

    <div class="admin-card">
      <h2>Товары</h2>
      <div id="list">Загрузка…</div>
    </div>
  </div>`;

  editing = null;
  keepImages = [];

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

  $("#existing").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rm]");
    if (!b) return;
    keepImages.splice(Number(b.dataset.rm), 1);
    renderExisting();
  });

  $("#addForm").addEventListener("submit", onSave);
  $("#cancelEdit").addEventListener("click", () => {
    resetForm();
    showNotice("");
  });
  loadList();
}

/* ---------- Редактирование ---------- */

function renderExisting() {
  $("#existing").innerHTML = keepImages
    .map(
      (u, i) =>
        `<div class="thumb-edit"><img src="${esc(thumbUrl(u))}" data-full="${esc(u)}" alt=""><button type="button" data-rm="${i}" aria-label="Убрать фото">×</button></div>`
    )
    .join("");
}

function startEdit(p) {
  editing = p;
  keepImages = [...(p.images || [])];
  const form = $("#addForm");
  form.reset();
  $("#previews").innerHTML = "";
  form.elements.category.value = p.category;
  form.elements.name_ru.value = p.name_ru || "";
  form.elements.name_en.value = p.name_en || "";
  form.elements.desc_ru.value = p.desc_ru || "";
  form.elements.desc_en.value = p.desc_en || "";
  form.elements.price.value = p.price ?? "";

  $("#formTitle").textContent = "Редактирование: " + (p.name_ru || "");
  $("#saveBtn").textContent = "Сохранить изменения";
  $("#cancelEdit").style.display = "";
  $("#existingBox").style.display = "";
  $("#filesLabel").textContent = "Добавить ещё фото (необязательно)";
  $("#files").required = false;
  $("#formCard").classList.add("editing");
  renderExisting();
  showNotice("");
  $("#formCard").scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetForm() {
  editing = null;
  keepImages = [];
  $("#addForm").reset();
  $("#previews").innerHTML = "";
  $("#existing").innerHTML = "";
  $("#existingBox").style.display = "none";
  $("#cancelEdit").style.display = "none";
  $("#formTitle").textContent = "Новый товар";
  $("#saveBtn").textContent = "Опубликовать";
  $("#filesLabel").textContent = "Фотографии (можно несколько)";
  $("#files").required = true;
  $("#formCard").classList.remove("editing");
}

// Оптимизация фото: уменьшаем и сжимаем в WebP (если браузер не умеет — JPEG).
// Для каждого фото делаем две версии: полную (1200 px) и миниатюру (480 px) для каталога.
async function toCanvas(file, max) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

function encode(canvas, q) {
  return new Promise((res) =>
    canvas.toBlob(
      (b) => {
        if (b && b.type === "image/webp") return res({ blob: b, ext: "webp" });
        // Safari и некоторые браузеры не умеют кодировать WebP — берём JPEG
        canvas.toBlob((j) => res({ blob: j, ext: "jpg" }), "image/jpeg", Math.min(q + 0.07, 0.9));
      },
      "image/webp",
      q
    )
  );
}

async function optimize(file) {
  const full = await encode(await toCanvas(file, 1200), 0.8);
  const thumb = await encode(await toCanvas(file, 480), 0.78);
  return { full, thumb };
}

const storagePath = (url) => (url.split(`/${CONFIG.BUCKET}/`)[1] || "").split("?")[0];

// Пути файла и его миниатюры (для удаления из хранилища)
const withThumbs = (urls) =>
  urls
    .map(storagePath)
    .filter(Boolean)
    .flatMap((p) => (/-o\.(webp|jpg)$/.test(p) ? [p, p.replace(/-o\.(webp|jpg)$/, "-o_t.$1")] : [p]));

// Файлы лежат под уникальными именами, поэтому браузер может кэшировать их на год
const UPLOAD_OPTS = (contentType) => ({ contentType, cacheControl: "31536000" });

async function onSave(e) {
  e.preventDefault();
  const form = e.target;
  const btn = $("#saveBtn");
  const files = [...$("#files").files];
  if (keepImages.length + files.length === 0) return showNotice("Добавьте хотя бы одну фотографию", true);

  btn.disabled = true;
  btn.textContent = "Сохранение…";
  showNotice("");
  try {
    const urls = [...keepImages];
    for (const file of files) {
      const { full, thumb } = await optimize(file);
      const base = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-o`;
      const fullPath = `${base}.${full.ext}`;
      const thumbPath = `${base}_t.${thumb.ext}`;
      const st = sb.storage.from(CONFIG.BUCKET);
      let r = await st.upload(fullPath, full.blob, UPLOAD_OPTS(full.blob.type));
      if (r.error) throw r.error;
      r = await st.upload(thumbPath, thumb.blob, UPLOAD_OPTS(thumb.blob.type));
      if (r.error) throw r.error;
      urls.push(st.getPublicUrl(fullPath).data.publicUrl);
    }
    const f = new FormData(form);
    const price = f.get("price");
    const row = {
      category: f.get("category"),
      name_ru: f.get("name_ru").trim(),
      name_en: f.get("name_en").trim() || null,
      desc_ru: f.get("desc_ru").trim() || null,
      desc_en: f.get("desc_en").trim() || null,
      price: price === "" ? null : Number(price),
      images: urls,
    };

    if (editing) {
      const { error } = await sb.from("products").update(row).eq("id", editing.id);
      if (error) throw error;
      // Удалённые из товара фото убираем и из хранилища (если не получится — не страшно)
      const removed = withThumbs((editing.images || []).filter((u) => !urls.includes(u)));
      if (removed.length) await sb.storage.from(CONFIG.BUCKET).remove(removed);
      resetForm();
      showNotice("Изменения сохранены ✓");
    } else {
      const { error } = await sb.from("products").insert({ ...row, published: true });
      if (error) throw error;
      resetForm();
      showNotice("Товар опубликован ✓");
    }
    loadList();
  } catch (err) {
    console.error(err);
    showNotice("Ошибка: " + (err.message || err), true);
  } finally {
    btn.disabled = false;
    btn.textContent = editing ? "Сохранить изменения" : "Опубликовать";
  }
}

/* ---------- Список товаров ---------- */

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
        <td><img src="${esc(thumbUrl((p.images || [])[0] || ""))}" data-full="${esc((p.images || [])[0] || "")}" alt=""></td>
        <td>${esc(p.name_ru)} ${p.published ? "" : '<span class="tag off">скрыт</span>'}</td>
        <td>${esc(cat ? cat.ru : p.category)}</td>
        <td>${p.price ?? "—"}</td>
        <td><div class="row-actions">
          <button class="primary" data-act="edit" data-id="${esc(p.id)}">Изменить</button>
          <button data-act="toggle" data-id="${esc(p.id)}" data-pub="${p.published}">${p.published ? "Скрыть" : "Показать"}</button>
          <button class="danger" data-act="del" data-id="${esc(p.id)}">Удалить</button>
        </div></td></tr>`;
      })
      .join("")}
    </tbody></table>`;

  box.querySelectorAll("button[data-act]").forEach((b) =>
    b.addEventListener("click", async () => {
      const id = b.dataset.id;
      const item = data.find((x) => String(x.id) === id);
      if (b.dataset.act === "edit") {
        if (item) startEdit(item);
        return;
      }
      if (b.dataset.act === "toggle") {
        const { error } = await sb.from("products").update({ published: b.dataset.pub !== "true" }).eq("id", id);
        if (error) return showNotice("Ошибка: " + error.message, true);
      } else {
        if (!confirm("Удалить товар?")) return;
        const { error } = await sb.from("products").delete().eq("id", id);
        if (error) return showNotice("Ошибка: " + error.message, true);
        if (editing && String(editing.id) === id) resetForm();
        // Чистим файлы из хранилища (если не получится — не страшно)
        const paths = withThumbs((item && item.images) || []);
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
