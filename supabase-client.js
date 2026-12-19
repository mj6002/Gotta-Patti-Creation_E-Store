(function () {
  const config = window.GPC_SUPABASE_CONFIG || {};
  const isConfigured = typeof config.url === "string"
    && /^https:\/\/[^/]+\.supabase\.co$/i.test(config.url)
    && typeof config.anonKey === "string"
    && config.anonKey.length > 20
    && !config.anonKey.startsWith("YOUR_");

  window.GPC_SUPABASE_CONFIGURED = isConfigured;
  window.GPC_SUPABASE_CLIENT = isConfigured && window.supabase && typeof window.supabase.createClient === "function"
    ? window.supabase.createClient(config.url, config.anonKey)
    : null;
})();