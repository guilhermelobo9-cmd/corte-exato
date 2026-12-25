(function () {
  window.CorteExato = window.CorteExato || {};

  // IDs OFICIAIS de teste do Google AdMob para Android (seguros durante desenvolvimento!)
  const GOOGLE_TEST_REWARDED_ANDROID = 'ca-app-pub-3940256099942544/5224354917';
  const GOOGLE_TEST_INTERSTITIAL_ANDROID = 'ca-app-pub-3940256099942544/1033173712';

  let initialized = false;
  let lastInterstitialAt = 0;
  let gamesSinceInterstitial = 0;

  function getCfg() {
    const c = window.CORTE_EXATO_CONFIG || {};
    return {
      enabled: c.ADMOB_ENABLED !== false,
      isTesting: c.ADMOB_IS_TESTING !== false,
      rewardedId: (c.ADMOB_REWARDED_ID || GOOGLE_TEST_REWARDED_ANDROID).trim(),
      interstitialId: (c.ADMOB_INTERSTITIAL_ID || GOOGLE_TEST_INTERSTITIAL_ANDROID).trim(),
      enableInterstitial: Boolean(c.ADMOB_ENABLE_INTERSTITIAL),
      interstitialEveryGames: Number(c.ADMOB_INTERSTITIAL_EVERY || 3),
      interstitialCooldownMs: 90000,
      simulateInBrowser: c.SIMULATE_ADS_IN_BROWSER !== false,
    };
  }

  function getPlugin() {
    const cap = window.Capacitor;
    if (!cap || !cap.Plugins || !cap.Plugins.AdMob) return null;
    return cap.Plugins.AdMob;
  }

  function isAvailable() {
    const cfg = getCfg();
    if (!cfg.enabled) return false;
    return Boolean(getPlugin() || cfg.simulateInBrowser);
  }

  async function init() {
    const cfg = getCfg();
    const adMob = getPlugin();
    if (!cfg.enabled || !adMob || initialized) return;
    try {
      await adMob.initialize({
        requestTrackingAuthorization: false,
        initializeForTesting: cfg.isTesting,
      });
      initialized = true;
      preloadRewarded();
    } catch {
      // ignora em ambiente sem SDK nativo
    }
  }

  async function preloadRewarded() {
    const cfg = getCfg();
    const adMob = getPlugin();
    if (!cfg.enabled || !adMob) return;
    try {
      await adMob.prepareRewardVideoAd({
        adId: cfg.rewardedId,
        isTesting: cfg.isTesting,
      });
    } catch {
      // ignora
    }
  }

  // Modal de simulação clara para testar o fluxo completo no navegador antes de gerar o APK
  function showSimulatedAd(label) {
    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.className = 'ad-sim-backdrop';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.innerHTML = `
        <div class="ad-sim-card">
          <div class="ad-sim-tag">PRÉVIA DE ANÚNCIO DE TESTE</div>
          <div class="ad-sim-icon">🎬</div>
          <div class="ad-sim-title">${label}</div>
          <div class="ad-sim-sub">No app Android real, o Google AdMob exibe um vídeo curto aqui.</div>
          <div class="ad-sim-bar"><div class="ad-sim-fill" id="adSimFill"></div></div>
          <div class="ad-sim-timer" id="adSimTimer">Liberando recompensa em 3s...</div>
          <button type="button" class="ad-sim-cancel" id="adSimCancel">Fechar sem prêmio</button>
        </div>
      `;
      document.body.appendChild(overlay);

      const fill = overlay.querySelector('#adSimFill');
      const timerEl = overlay.querySelector('#adSimTimer');
      const cancelBtn = overlay.querySelector('#adSimCancel');

      let done = false;
      const durationMs = 2600;
      const start = performance.now();

      function finish(rewarded) {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        overlay.remove();
        resolve({ ok: true, rewarded, simulated: true });
      }

      cancelBtn.addEventListener('click', () => finish(false));

      let raf = 0;
      function tick(now) {
        if (done) return;
        const p = Math.min(1, (now - start) / durationMs);
        fill.style.width = `${Math.round(p * 100)}%`;
        const left = Math.max(0, Math.ceil((durationMs - (now - start)) / 1000));
        timerEl.textContent = left > 0 ? `Liberando recompensa em ${left}s...` : 'Recompensa liberada! ✓';
        if (p >= 1) {
          setTimeout(() => finish(true), 220);
          return;
        }
        raf = requestAnimationFrame(tick);
      }
      raf = requestAnimationFrame(tick);
    });
  }

  async function showRewarded(label = 'Assistir vídeo para ganhar recompensa') {
    const cfg = getCfg();
    if (!cfg.enabled) return { ok: false, rewarded: false, reason: 'disabled' };

    const adMob = getPlugin();
    if (!adMob) {
      if (cfg.simulateInBrowser) return showSimulatedAd(label);
      return { ok: false, rewarded: false, reason: 'unavailable' };
    }

    await init();
    let gotReward = false;
    let rewardListener = null;
    let dismissListener = null;

    try {
      if (typeof adMob.addListener === 'function') {
        rewardListener = await adMob.addListener('onRewardedVideoAdReward', () => {
          gotReward = true;
        });
      }

      const result = await adMob.showRewardVideoAd();
      if (result && (result.type || result.amount !== undefined)) {
        gotReward = true;
      }
      preloadRewarded();
      return { ok: true, rewarded: gotReward, simulated: false };
    } catch {
      preloadRewarded();
      return { ok: false, rewarded: false, reason: 'ad_error' };
    } finally {
      if (rewardListener && typeof rewardListener.remove === 'function') {
        try { await rewardListener.remove(); } catch {}
      }
      if (dismissListener && typeof dismissListener.remove === 'function') {
        try { await dismissListener.remove(); } catch {}
      }
    }
  }

  async function maybeShowInterstitial() {
    const cfg = getCfg();
    if (!cfg.enabled || !cfg.enableInterstitial) return;
    gamesSinceInterstitial++;
    const now = Date.now();
    if (gamesSinceInterstitial < cfg.interstitialEveryGames) return;
    if (now - lastInterstitialAt < cfg.interstitialCooldownMs) return;

    const adMob = getPlugin();
    if (!adMob) return;
    try {
      await init();
      await adMob.prepareInterstitial({ adId: cfg.interstitialId, isTesting: cfg.isTesting });
      await adMob.showInterstitial();
      gamesSinceInterstitial = 0;
      lastInterstitialAt = Date.now();
    } catch {
      // nunca bloqueia o jogador por erro de anúncio
    }
  }

  window.CorteExato.ads = {
    init,
    isAvailable,
    isNative: () => Boolean(getPlugin()),
    showRewarded,
    maybeShowInterstitial,
  };
})();
