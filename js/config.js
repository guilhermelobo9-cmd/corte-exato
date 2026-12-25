// Configuração opcional de Ranking Global (Supabase) e Anúncios (Google AdMob).
window.CORTE_EXATO_CONFIG = {
  // Supabase (opcional — vazio = modo local)
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  SCORES_TABLE: 'daily_scores',

  // Google AdMob (@capacitor-community/admob no Android)
  // Os IDs abaixo são os IDs OFICIAIS de teste do Google.
  // Troque pelos seus IDs reais antes de publicar na Play Store!
  ADMOB_ENABLED: true,
  ADMOB_IS_TESTING: true,
  ADMOB_REWARDED_ID: 'ca-app-pub-3940256099942544/5224354917',
  ADMOB_INTERSTITIAL_ID: 'ca-app-pub-3940256099942544/1033173712',
  ADMOB_ENABLE_INTERSTITIAL: false,
  ADMOB_INTERSTITIAL_EVERY: 3,

  // Simula o vídeo de recompensa no navegador/PC para você testar Reviver / 2x / Testar Tema!
  // No app Android real com @capacitor-community/admob, usa o AdMob nativo automaticamente.
  SIMULATE_ADS_IN_BROWSER: true,
};
