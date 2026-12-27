// Balloons N Beyond — site config
// Fill Supabase values to sync orders to database (free tier). Leave blank = localStorage only.
window.BB_CONFIG = {
  whatsapp: "919510077365",
  brand: "Balloons N Beyond",
  tagline: "Celebration ka sab kuch, ek jagah",
  cities: ["Rajkot", "Ahmedabad", "Junagadh"],
  supabaseUrl: "",      // e.g. https://xxxx.supabase.co
  supabaseAnonKey: "",  // anon public key (safe for browser with RLS insert-only policy)
  supabaseTable: "bb_orders"
};
