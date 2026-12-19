// Настройки магазина Silvera
export const CONFIG = {
  // Supabase: Project Settings → API. Anon key публичный — это нормально,
  // защита обеспечивается правилами RLS из supabase/schema.sql
  SUPABASE_URL: "https://kgnakkxeatsxjsvgmoew.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_P0krnlevSc1euyc7D9-MaA_V7IcBAoq",

  // WhatsApp менеджера в международном формате, без "+" и пробелов
  // 0502 691105 → код Кыргызстана 996 + 502691105
  WHATSAPP: "996502691105",

  // Валюта (показывается рядом с ценой; цена в товаре необязательна)
  CURRENCY_RU: "сом",
  CURRENCY_EN: "KGS",

  // Имя bucket в Supabase Storage
  BUCKET: "products",

  // Логин админки превращается в email: 3535 → 3535@silvera.admin
  ADMIN_EMAIL_DOMAIN: "silvera.admin",
};
