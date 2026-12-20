import { CONFIG } from "./config.js";

// Для фото, загруженных через админку (имя заканчивается на -o.webp / -o.jpg),
// рядом лежит лёгкая миниатюра -o_t.webp / -o_t.jpg. Для старых фото возвращаем как есть.
export function thumbUrl(u) {
  return typeof u === "string" && /-o\.(webp|jpg)(\?.*)?$/.test(u) ? u.replace(/-o\.(webp|jpg)/, "-o_t.$1") : u;
}

// Если миниатюры вдруг нет — подставляем полное фото
export function installImgFallback() {
  document.addEventListener(
    "error",
    (e) => {
      const el = e.target;
      if (el && el.tagName === "IMG" && el.dataset.full && el.src !== el.dataset.full) {
        const full = el.dataset.full;
        delete el.dataset.full;
        el.src = full;
      }
    },
    true
  );
}

export const isConfigured =() => !!(CONFIG.SUPABASE_URL && CONFIG.SUPABASE_ANON_KEY);

let client = null;
export async function getClient() {
  if (!isConfigured()) return null;
  if (!client) {
    const { createClient } = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    client = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);
  }
  return client;
}

// Серая «серебряная» заглушка для демо-режима
function placeholder(label, a = "#d9dce0", b = "#9aa0a8") {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/><circle cx="300" cy="280" r="90" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="6"/><text x="300" y="470" font-family="Georgia,serif" font-size="34" fill="#fff" text-anchor="middle" letter-spacing="4">${label}</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

const DEMO = [
  ["ethno-sets", "Этно-набор «Нур»", "Ethno set “Nur”", 4500],
  ["bracelets", "Браслет «Лунный свет»", "Bracelet “Moonlight”", 1800],
  ["bracelet-rings", "Браслет с кольцом «Айгуль»", "Bracelet with ring “Aigul”", 2300],
  ["earrings", "Серьги «Капля»", "Earrings “Drop”", 1500],
  ["pendants", "Кулон «Звезда»", "Pendant “Star”", 1700],
  ["rings", "Кольцо «Арча»", "Ring “Archa”", 1200],
  ["chekelik", "Чекелик «Кыз»", "Chekelik “Kyz”", 3200],
  ["ethno-belts", "Этно-пояс «Алтын»", "Ethno belt “Altyn”", 5200],
  ["shoppers", "Шопер «Silvera»", "Tote bag “Silvera”", 900],
  ["plaster-stands", "Гипсовая подставка", "Plaster display stand", 700],
].map(([category, name_ru, name_en, price], i) => ({
  id: "demo-" + (i + 1),
  category,
  name_ru,
  name_en,
  desc_ru: "Демонстрационный товар. Настройте Supabase и добавьте свои товары через админ-панель.",
  desc_en: "Demo item. Connect Supabase and add your own products in the admin panel.",
  price,
  images: [placeholder("SILVERA")],
  published: true,
}));

export async function fetchProducts() {
  const sb = await getClient();
  if (!sb) return DEMO;
  const { data, error } = await sb
    .from("products")
    .select("*")
    .eq("published", true)
    .order("created_at", { ascending: false });
  if (error) {
    console.error(error);
    return [];
  }
  return data || [];
}
