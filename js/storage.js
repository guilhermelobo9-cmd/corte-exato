(function () {
  window.CorteExato = window.CorteExato || {};

  const STORAGE_KEY = 'corte_exato_v1';

  const DEFAULT_DATA = {
    bestScore: 0,
    bestError: null,
    totalGames: 0,
    totalSlices: 0,
    totalPerfects: 0,
    sound: true,
    vibrate: true,
    darkMode: null, // null = segue prefers-color-scheme do Android na primeira vez
    colorblind: 'off', // 'off' | 'deutan' | 'tritan' | 'contrast'
    reduceFlash: false,
    theme: 'fruit',
    unlockedThemes: ['fruit', 'studio'],
    playerName: '',
    dailyStreak: 0,
    lastDailyDate: null,
    dailyResults: {}, // { 'YYYY-MM-DD': { score, avgErr, rank, emojis } }
    localHistory: [], // [{ mode, score, avgErr, bestErr, perfects, date, dailyNumber }]
    seenIntroHint: false,
  };

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getYesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getDailyNumber(dateKey) {
    const base = new Date(2026, 0, 1).getTime();
    const [y, m, d] = (dateKey || getTodayKey()).split('-').map(Number);
    const cur = new Date(y, m - 1, d).getTime();
    return Math.max(1, Math.floor((cur - base) / 86400000) + 1);
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone ? structuredClone(DEFAULT_DATA) : JSON.parse(JSON.stringify(DEFAULT_DATA));
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_DATA, parsed, {
        unlockedThemes: Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length
          ? Array.from(new Set(['fruit', 'studio', ...parsed.unlockedThemes]))
          : ['fruit', 'studio'],
        dailyResults: parsed.dailyResults || {},
        localHistory: Array.isArray(parsed.localHistory) ? parsed.localHistory : [],
      });
    } catch {
      return JSON.parse(JSON.stringify(DEFAULT_DATA));
    }
  }

  function save(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignora erro de quota
    }
  }

  const THEMES = [
    {
      id: 'fruit',
      name: 'Mix Viral',
      desc: 'Frutas, pizza, sushi, queijo, ouro, sabonete e cristal',
      swatch: 'linear-gradient(135deg, #22c55e 0%, #ff3b5c 35%, #facc15 68%, #8b5cf6 100%)',
      reqText: 'Padrão',
      bg: '#fff7ed',
      grid: 'rgba(120, 98, 85, 0.09)',
      ink: '#271f1a',
      blade: '#271f1a',
      bladeGlow: 'rgba(255, 59, 92, 0.45)',
      themeColor: '#FFF7ED',
      checkUnlock: () => true,
    },
    {
      id: 'studio',
      name: 'Estúdio',
      desc: 'Papel creme e peças estilo argila',
      swatch: 'linear-gradient(135deg, #f6f2e9 0%, #ff5a5f 52%, #00b894 100%)',
      reqText: 'Liberado',
      bg: '#f6f2e9',
      grid: 'rgba(23, 25, 35, 0.08)',
      ink: '#171923',
      blade: '#171923',
      bladeGlow: 'rgba(255, 77, 79, 0.45)',
      themeColor: '#F6F2E9',
      checkUnlock: () => true,
    },
    {
      id: 'neon',
      name: 'Neon Cyber',
      desc: 'Brilho laser noturno e alto contraste',
      swatch: 'linear-gradient(135deg, #0b0e18 0%, #ff2e88 50%, #00f5d4 100%)',
      reqText: '3 cortes perfeitos',
      bg: '#0b0e18',
      grid: 'rgba(0, 245, 212, 0.10)',
      ink: '#f3f6ff',
      blade: '#00f5d4',
      bladeGlow: 'rgba(255, 46, 136, 0.7)',
      themeColor: '#0B0E18',
      checkUnlock: (d) => d.totalPerfects >= 3,
    },
    {
      id: 'bakery',
      name: 'Padaria & Café',
      desc: 'Donuts, pizza, sushi e bolo de camadas',
      swatch: 'linear-gradient(135deg, #f1e6d8 0%, #e0533c 55%, #f59e0b 100%)',
      reqText: '1 Diário',
      bg: '#f1e6d8',
      grid: 'rgba(122, 92, 76, 0.10)',
      ink: '#2d1e17',
      blade: '#2d1e17',
      bladeGlow: 'rgba(224, 83, 60, 0.45)',
      themeColor: '#F1E6D8',
      checkUnlock: (d) => Object.keys(d.dailyResults || {}).length >= 1,
    },
    {
      id: 'gold',
      name: 'Ouro & Mármore',
      desc: 'Luxo esmeralda com peças metalizadas',
      swatch: 'linear-gradient(135deg, #0c211c 0%, #e5b84b 55%, #2dd4bf 100%)',
      reqText: 'Faça 900 pts',
      bg: '#0c211c',
      grid: 'rgba(229, 184, 75, 0.11)',
      ink: '#fbf6e9',
      blade: '#ffd166',
      bladeGlow: 'rgba(229, 184, 75, 0.65)',
      themeColor: '#0C211C',
      checkUnlock: (d) => d.bestScore >= 900,
    },
  ];

  function checkAndUnlockThemes(data) {
    const newlyUnlocked = [];
    for (const t of THEMES) {
      if (!data.unlockedThemes.includes(t.id) && t.checkUnlock(data)) {
        data.unlockedThemes.push(t.id);
        newlyUnlocked.push(t);
      }
    }
    return newlyUnlocked;
  }

  function getTheme(id) {
    return THEMES.find((t) => t.id === id) || THEMES[0];
  }

  window.CorteExato.storage = {
    load,
    save,
    getTodayKey,
    getYesterdayKey,
    getDailyNumber,
    THEMES,
    getTheme,
    checkAndUnlockThemes,
  };
})();
