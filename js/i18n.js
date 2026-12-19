const DICT = {
  ru: {
    menu: "Меню",
    home: "Главная",
    all: "Все товары",
    categories: "Категории",
    cart: "Корзина",
    close: "Закрыть",
    heroKicker: "Silvera KG · украшения и аксессуары",
    heroTitle: "Украшай себя каждый день",
    heroSub: "Этно-наборы, браслеты, серьги, кулоны, кольца и многое другое в серебряных тонах.",
    heroBtn: "Смотреть каталог",
    shopByCat: "Категории",
    newItems: "Новинки",
    noProducts: "В этой категории пока нет товаров. Загляните позже!",
    add: "В корзину",
    added: "Добавлено в корзину",
    cartEmpty: "Корзина пуста",
    total: "Итого",
    order: "Заказать в WhatsApp",
    remove: "Удалить",
    priceOnRequest: "Цена по запросу",
    waGreeting: "Здравствуйте! Хочу заказать в Silvera:",
    waName: "Имя",
    waPhone: "Телефон",
    footer: "Свяжитесь с менеджером в WhatsApp",
    rights: "Все права защищены.",
    loading: "Загрузка…",
    login: "Войти",
    register: "Регистрация",
    logout: "Выйти",
    account: "Мой аккаунт",
    adminPanel: "Админ-панель",
    loginId: "Email или логин",
    email: "Email",
    password: "Пароль",
    passwordHint: "Минимум 6 символов",
    yourName: "Ваше имя",
    phone: "Телефон (необязательно)",
    createAccount: "Создать аккаунт",
    badCreds: "Неверный логин или пароль",
    authOff: "Вход и регистрация заработают после подключения Supabase (см. README).",
    checkMail: "Аккаунт создан! Мы отправили письмо — подтвердите почту и войдите.",
    welcome: "Добро пожаловать",
    signedIn: "Вы вошли в аккаунт",
    signedOut: "Вы вышли из аккаунта",
    wait: "Подождите…",
  },
  en: {
    menu: "Menu",
    home: "Home",
    all: "All products",
    categories: "Categories",
    cart: "Cart",
    close: "Close",
    heroKicker: "Silvera KG · jewelry & accessories",
    heroTitle: "Adorn yourself every day",
    heroSub: "Ethno sets, bracelets, earrings, pendants, rings and much more in silver tones.",
    heroBtn: "Browse catalog",
    shopByCat: "Categories",
    newItems: "New arrivals",
    noProducts: "No products in this category yet. Please check back soon!",
    add: "Add to cart",
    added: "Added to cart",
    cartEmpty: "Your cart is empty",
    total: "Total",
    order: "Order via WhatsApp",
    remove: "Remove",
    priceOnRequest: "Price on request",
    waGreeting: "Hello! I would like to order from Silvera:",
    waName: "Name",
    waPhone: "Phone",
    footer: "Contact our manager on WhatsApp",
    rights: "All rights reserved.",
    loading: "Loading…",
    login: "Log in",
    register: "Sign up",
    logout: "Log out",
    account: "My account",
    adminPanel: "Admin panel",
    loginId: "Email or login",
    email: "Email",
    password: "Password",
    passwordHint: "At least 6 characters",
    yourName: "Your name",
    phone: "Phone (optional)",
    createAccount: "Create account",
    badCreds: "Wrong login or password",
    authOff: "Login and sign-up will work once Supabase is connected (see README).",
    checkMail: "Account created! We sent you an email — confirm it, then log in.",
    welcome: "Welcome",
    signedIn: "You are logged in",
    signedOut: "You are logged out",
    wait: "Please wait…",
  },
};

let lang = "ru";
try {
  const saved = localStorage.getItem("silvera_lang");
  if (saved === "ru" || saved === "en") lang = saved;
} catch {}

export const getLang = () => lang;
export const t = (key) => DICT[lang][key] ?? key;

export function setLang(l) {
  lang = l === "en" ? "en" : "ru";
  try {
    localStorage.setItem("silvera_lang", lang);
  } catch {}
}

// Берёт name_en / desc_en, если язык английский и поле заполнено, иначе русское
export function pick(obj, field) {
  const en = obj[field + "_en"];
  return lang === "en" && en ? en : obj[field + "_ru"] || "";
}

export function applyI18n() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nAria));
  });
  document.querySelectorAll("[data-lang]").forEach((b) => {
    b.classList.toggle("active", b.dataset.lang === lang);
  });
}
