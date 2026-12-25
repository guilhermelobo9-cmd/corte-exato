(function () {
  window.CorteExato = window.CorteExato || {};

  const PLAYER_ID_KEY = 'corte_exato_player_id';

  function getConfig() {
    const cfg = window.CORTE_EXATO_CONFIG || {};
    const url = (cfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
    const key = (cfg.SUPABASE_ANON_KEY || '').trim();
    const table = (cfg.SCORES_TABLE || 'daily_scores').trim();
    return { url, key, table, configured: Boolean(url && key) };
  }

  function getPlayerId() {
    try {
      let id = localStorage.getItem(PLAYER_ID_KEY);
      if (!id) {
        id = 'ce_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
        localStorage.setItem(PLAYER_ID_KEY, id);
      }
      return id;
    } catch {
      return 'ce_guest_' + Math.random().toString(36).slice(2, 8);
    }
  }

  function sanitizeName(name) {
    const clean = String(name || '')
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, 18);
    return clean.length >= 2 ? clean : '';
  }

  function headers(cfg, extra = {}) {
    return Object.assign(
      {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        'Content-Type': 'application/json',
      },
      extra
    );
  }

  async function submitDailyScore({ dateKey, dailyNumber, playerName, score, avgErr, bestErr, perfects, emojis, rank }) {
    const cfg = getConfig();
    if (!cfg.configured) {
      return { ok: false, reason: 'not_configured' };
    }
    const cleanName = sanitizeName(playerName);
    if (!cleanName) {
      return { ok: false, reason: 'invalid_name' };
    }

    const payload = {
      date_key: dateKey,
      daily_number: dailyNumber,
      player_id: getPlayerId(),
      player_name: cleanName,
      score: Math.round(score),
      avg_err: avgErr !== null ? Number(avgErr) : 0,
      best_err: bestErr !== null ? Number(bestErr) : 0,
      perfects: Number(perfects || 0),
      emojis: String(emojis || '').slice(0, 32),
      rank_letter: ['S+', 'S', 'A', 'B', 'C'].includes(rank) ? rank : 'C',
      updated_at: new Date().toISOString(),
    };

    try {
      const url = `${cfg.url}/rest/v1/${cfg.table}?on_conflict=date_key,player_id`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: headers(cfg, { Prefer: 'resolution=merge-duplicates,return=minimal' }),
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        return { ok: false, reason: 'http_error', status: resp.status };
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  async function fetchDailyLeaderboard(dateKey, limit = 25) {
    const cfg = getConfig();
    if (!cfg.configured) {
      return { ok: false, configured: false, rows: [] };
    }
    try {
      const query =
        `date_key=eq.${encodeURIComponent(dateKey)}` +
        `&select=player_id,player_name,score,avg_err,best_err,perfects,emojis,rank_letter` +
        `&order=score.desc,avg_err.asc` +
        `&limit=${limit}`;
      const resp = await fetch(`${cfg.url}/rest/v1/${cfg.table}?${query}`, {
        method: 'GET',
        headers: headers(cfg),
      });
      if (!resp.ok) {
        return { ok: false, configured: true, rows: [], status: resp.status };
      }
      const rows = await resp.json();
      const myId = getPlayerId();
      return {
        ok: true,
        configured: true,
        myId,
        rows: Array.isArray(rows) ? rows : [],
      };
    } catch {
      return { ok: false, configured: true, rows: [], reason: 'network_error' };
    }
  }

  window.CorteExato.leaderboard = {
    getConfig,
    getPlayerId,
    sanitizeName,
    submitDailyScore,
    fetchDailyLeaderboard,
  };
})();
