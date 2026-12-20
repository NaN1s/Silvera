// Новогодние эффекты отключены. Функция оставлена, чтобы основной модуль
// приложения мог запускаться без ошибок и без дополнительных зависимостей.
export function initEffects() {
  document.body.classList.remove("ny");
  document.body.classList.add("fx-off");
}
