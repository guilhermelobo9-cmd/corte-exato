(function () {
  const ST = window.CorteExato.storage;
  const A = window.CorteExato.audio;
  const SH = window.CorteExato.share;
  const LB = window.CorteExato.leaderboard;
  const NAT = window.CorteExato.native;
  const ADS = window.CorteExato.ads;

  const $ = (id) => document.getElementById(id);

  let data = ST.load();
  let lastSummary = null;
  let activeMode = 'classic';
  let toastTimer = null;
  let revivedThisRun = false;
  let doubledThisRun = false;
  let trialThemeActive = null; // tema emprestado por 1 partida via anúncio

  const canvas = $('gameCanvas');
  const impactFlash = $('impactFlash');
  const hud = $('hud');
  const hudBottom = $('hudBottom');
  const screenHome = $('screenHome');
  const screenResult = $('screenResult');
  const modalPause = $('modalPause');
  const modalA11y = $('modalA11y');
  const modalRanking = $('modalRanking');
  const modalThemes = $('modalThemes');
  const modalStats = $('modalStats');
  const modalHowTo = $('modalHowTo');
  const recordBanner = $('recordBanner');
  const btnRecHud = $('btnRecHud');
  const recLabel = $('recLabel');
  const btnDownloadReplay = $('btnDownloadReplay');
  const btnHudSaveReplay = $('btnHudSaveReplay');

  // Inicializa o motor do jogo antes do gravador para usar o recCanvas composto (sem sobrepor o HUD!)
  const game = window.CorteExato.createGame(canvas, {
    onHudUpdate,
    onFlash: flash,
    onNewRecord: showNewRecordBanner,
    onGameOver: (summary) => openResult(summary, true),
  });

  // Gravador de replay em vídeo direto do canvas dedicado (com placar e marca d'água apenas no vídeo!)
  const recorder = window.CorteExato.createRecorder(game.getRecordCanvas(), {
    onStateChange: ({ recording, elapsed, hasClip }) => {
      btnRecHud.classList.toggle('recording', recording);
      recLabel.textContent = recording ? elapsed : 'REC';
      game.setRecording(recording);
      btnDownloadReplay.classList.toggle('hidden', !hasClip);
      btnHudSaveReplay.classList.toggle('hidden', !hasClip || game.getPhase() === 'over' || game.getPhase() === 'menu');
    },
    onClipReady: () => {
      btnDownloadReplay.classList.remove('hidden');
      const isActive = game.getPhase() !== 'over' && game.getPhase() !== 'menu';
      btnHudSaveReplay.classList.toggle('hidden', !isActive);
      showToast(isActive ? 'Replay pronto! Toque em Salvar Replay 🎬' : 'Replay pronto para postar! 🎬');
    },
  });
  if (!recorder.isSupported) {
    btnRecHud.classList.add('hidden');
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
  }

  function applyTheme(themeId) {
    const t = ST.getTheme(themeId);
    document.body.setAttribute('data-theme', t.id);
    const meta = $('metaThemeColor');
    const darkOn = getEffectiveDark();
    if (meta) meta.setAttribute('content', darkOn ? '#121417' : t.themeColor);
    const tn = $('homeThemeName');
    if (tn) tn.textContent = t.name;
    if (NAT) NAT.syncStatusBar(darkOn ? 'neon' : t.id, darkOn ? '#121417' : t.themeColor);
    if (game) game.setTheme(t.id);
  }

  function getEffectiveDark() {
    if (data.darkMode === true || data.darkMode === false) return data.darkMode;
    try { return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); } catch { return false; }
  }

  function applyAccessibility() {
    const darkOn = getEffectiveDark();
    const cb = data.colorblind || 'off';
    const reduce = Boolean(data.reduceFlash);
    document.body.setAttribute('data-dark', darkOn ? 'true' : 'false');
    document.body.setAttribute('data-cb', cb);
    document.body.setAttribute('data-reduce-flash', reduce ? 'true' : 'false');

    const tDark = $('toggleDarkMode');
    if (tDark) {
      const p = tDark.querySelector('.toggle-pill');
      p.dataset.state = darkOn ? 'on' : 'off';
      p.textContent = darkOn ? 'ON' : 'OFF';
    }
    const tRed = $('toggleReduceFlash');
    if (tRed) {
      const p = tRed.querySelector('.toggle-pill');
      p.dataset.state = reduce ? 'on' : 'off';
      p.textContent = reduce ? 'ON' : 'OFF';
    }
    document.querySelectorAll('#colorblindOptions .cb-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.cb === cb);
    });
    if (game && game.setAccessibility) {
      game.setAccessibility({ darkMode: darkOn, colorblind: cb, reduceFlash: reduce });
    }
    const meta = $('metaThemeColor');
    const t = ST.getTheme(data.theme);
    if (meta) meta.setAttribute('content', darkOn ? '#121417' : t.themeColor);
    if (NAT) NAT.syncStatusBar(darkOn ? 'neon' : t.id, darkOn ? '#121417' : t.themeColor);
  }

  function syncSoundIcons() {
    A.setConfig(data.sound, data.vibrate);
    document.querySelectorAll('.icon-sound-on').forEach((el) => el.classList.toggle('hidden', !data.sound));
    document.querySelectorAll('.icon-sound-off').forEach((el) => el.classList.toggle('hidden', data.sound));

    const ts = $('toggleSound');
    if (ts) {
      const p = ts.querySelector('.toggle-pill');
      p.dataset.state = data.sound ? 'on' : 'off';
      p.textContent = data.sound ? 'ON' : 'OFF';
    }
    const tv = $('toggleVibrate');
    if (tv) {
      const p = tv.querySelector('.toggle-pill');
      p.dataset.state = data.vibrate ? 'on' : 'off';
      p.textContent = data.vibrate ? 'ON' : 'OFF';
    }
  }

  function refreshHome() {
    $('homeBestScore').textContent = data.bestScore;
    $('homeBestErr').textContent = data.bestError !== null ? `Δ ${data.bestError}%` : '—';
    $('homePerfects').textContent = data.totalPerfects;

    const today = ST.getTodayKey();
    const num = ST.getDailyNumber(today);
    $('dailyNumber').textContent = `#${num}`;
    const done = data.dailyResults && data.dailyResults[today];
    const badge = $('dailyBadge');
    const sub = $('dailyStatusText');
    if (done) {
      badge.textContent = `${done.score} pts`;
      badge.classList.add('done');
      sub.textContent = `Feito hoje · Rank ${done.rank} · toque p/ ver`;
    } else {
      badge.textContent = 'NOVO';
      badge.classList.remove('done');
      sub.textContent = '7 formas fixas · compete com amigos';
    }
  }

  function renderLives(lives, maxLives, gained) {
    const box = $('livesBox');
    if (activeMode !== 'classic') {
      box.innerHTML = '';
      return;
    }
    let html = '';
    for (let i = 0; i < maxLives; i++) {
      const lost = i >= lives;
      const cls = lost ? 'heart lost' : (gained && i === lives - 1 ? 'heart gain' : 'heart');
      html += `<span class="${cls}">❤️</span>`;
    }
    box.innerHTML = html;
  }

  function renderDailyProgress(currentRound, totalRounds, emojis) {
    const box = $('dailyProgress');
    if (activeMode !== 'daily') {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    let html = '';
    for (let i = 0; i < totalRounds; i++) {
      let cls = 'dp-dot';
      if (i < emojis.length) {
        const e = emojis[i];
        if (e === '💎') cls += ' perfect';
        else if (e === '🟩') cls += ' great';
        else if (e === '🟨') cls += ' good';
        else cls += ' miss';
      } else if (i === currentRound - 1) {
        cls += ' current';
      }
      html += `<span class="${cls}"></span>`;
    }
    box.innerHTML = html;
  }

  function onHudUpdate(info) {
    const scoreEl = $('hudScore');
    scoreEl.textContent = info.score;
    if (info.scoreBump) {
      scoreEl.classList.remove('bump');
      void scoreEl.offsetWidth;
      scoreEl.classList.add('bump');
      setTimeout(() => scoreEl.classList.remove('bump'), 150);
    }

    $('hudFever').classList.toggle('hidden', !info.fever);
    $('hudSub').textContent =
      info.mode === 'daily'
        ? `DIÁRIO ${info.round}/${info.dailyRounds}`
        : info.mode === 'zen'
          ? `MODO ZEN · #${info.round}`
          : `RODADA ${info.round}`;

    // Bolinhas azuis mostrando progresso de cura (+1 ❤️ a cada 3 perfeitos seguidos)
    const healBox = $('healDots');
    if (healBox) {
      if (info.mode === 'classic' && info.lives < info.maxLives) {
        healBox.classList.remove('hidden');
        const filled = (info.perfectStreak || 0) % 3;
        healBox.querySelectorAll('.hd').forEach((dot, idx) => {
          dot.classList.toggle('on', idx < filled);
        });
      } else {
        healBox.classList.add('hidden');
      }
    }

    const streakPill = $('streakPill');
    if (info.streak >= 2) {
      streakPill.classList.remove('hidden');
      $('streakNum').textContent = info.streak;
    } else {
      streakPill.classList.add('hidden');
    }

    renderLives(info.lives, info.maxLives, info.gainedLife);
    renderDailyProgress(info.round, info.dailyRounds, info.emojis || []);

    $('targetNumbers').textContent = `${info.targetA}% / ${info.targetB}%`;
    $('targetTol').textContent = info.mode === 'zen' ? 'LIVRE' : `±${info.tolerance}%`;
    $('targetBarA').style.width = `${info.targetA}%`;
    $('targetBarB').style.width = `${info.targetB}%`;
    $('targetWarning').classList.toggle('hidden', !info.hasHazard);

    const card = $('targetCard');
    card.classList.remove('pulse');
    void card.offsetWidth;
    card.classList.add('pulse');

    $('zenActions').classList.toggle('hidden', info.mode !== 'zen');
    $('hintText').textContent = info.hasHazard
      ? 'Arraste desviando do núcleo vermelho!'
      : info.targetA !== 50
        ? `Separe ${info.targetA}% de um lado e ${info.targetB}% do outro`
        : 'Arraste para fatiar a forma no meio';
  }

  function flash(kind) {
    impactFlash.classList.remove('show', 'error');
    void impactFlash.offsetWidth;
    if (kind === 'error') impactFlash.classList.add('error');
    impactFlash.classList.add('show');
    setTimeout(() => impactFlash.classList.remove('show'), 220);
  }

  function showNewRecordBanner() {
    recordBanner.classList.add('hidden');
    void recordBanner.offsetWidth;
    recordBanner.classList.remove('hidden');
    setTimeout(() => recordBanner.classList.add('hidden'), 1950);
  }

  function startGame(mode) {
    activeMode = mode;
    revivedThisRun = false;
    doubledThisRun = false;
    A.unlock();
    A.click();
    if (recorder.isRecording()) recorder.stop();
    recorder.clearClip();
    btnDownloadReplay.classList.add('hidden');
    btnHudSaveReplay.classList.add('hidden');
    screenHome.classList.add('hidden');
    screenResult.classList.add('hidden');
    modalPause.classList.add('hidden');
    hud.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    game.start(mode, data.bestScore);
  }

  function showHome() {
    A.click();
    if (recorder.isRecording()) recorder.stop();
    if (trialThemeActive) {
      trialThemeActive = null;
      applyTheme(data.theme);
    }
    btnHudSaveReplay.classList.add('hidden');
    modalPause.classList.add('hidden');
    screenResult.classList.add('hidden');
    hud.classList.add('hidden');
    hudBottom.classList.add('hidden');
    screenHome.classList.remove('hidden');
    game.goMenu();
    refreshHome();
  }

  function openResult(summary, saveProgress = true) {
    lastSummary = summary;
    if (recorder.isRecording()) {
      recorder.stop();
    }
    btnDownloadReplay.classList.toggle('hidden', !recorder.hasClip());
    btnHudSaveReplay.classList.add('hidden');
    hud.classList.add('hidden');
    hudBottom.classList.add('hidden');
    screenHome.classList.add('hidden');
    screenResult.classList.remove('hidden');

    let unlockedNames = [];
    if (saveProgress) {
      data.totalGames++;
      data.totalSlices += summary.rounds;
      data.totalPerfects += summary.perfects;
      if (summary.bestErr !== null && (data.bestError === null || summary.bestErr < data.bestError)) {
        data.bestError = summary.bestErr;
      }
      if (summary.mode === 'classic' && summary.score > data.bestScore) {
        data.bestScore = summary.score;
        summary.isNewRecord = true;
      }
      if (summary.mode === 'daily') {
        const today = ST.getTodayKey();
        const yesterday = ST.getYesterdayKey();
        if (data.lastDailyDate === yesterday) {
          data.dailyStreak = (data.dailyStreak || 0) + 1;
        } else if (data.lastDailyDate !== today) {
          data.dailyStreak = 1;
        }
        data.lastDailyDate = today;
        data.dailyResults[today] = {
          score: summary.score,
          avgErr: summary.avgErr,
          bestErr: summary.bestErr,
          perfects: summary.perfects,
          rounds: summary.rounds,
          emojis: summary.emojis,
          precisionPct: summary.precisionPct,
          rank: summary.rank,
          dailyNumber: summary.dailyNumber,
          mode: 'daily',
        };
      }
      // Mantém histórico local das melhores partidas para o Ranking Local
      if (summary.score > 0 && summary.mode !== 'zen') {
        data.localHistory = Array.isArray(data.localHistory) ? data.localHistory : [];
        data.localHistory.push({
          mode: summary.mode,
          score: summary.score,
          avgErr: summary.avgErr,
          bestErr: summary.bestErr,
          perfects: summary.perfects,
          emojis: summary.emojis || '',
          date: ST.getTodayKey(),
          dailyNumber: summary.dailyNumber || null,
        });
        data.localHistory.sort((a, b) => b.score - a.score);
        data.localHistory = data.localHistory.slice(0, 20);
      }
      const unlocked = ST.checkAndUnlockThemes(data);
      unlockedNames = unlocked.map((t) => t.name);
      ST.save(data);
    }

    // Caixa de envio rápido para o Ranking Diário
    const submitBox = $('dailySubmitBox');
    const nameInput = $('inputPlayerName');
    const submitBtn = $('btnSubmitDaily');
    if (summary.mode === 'daily') {
      submitBox.classList.remove('hidden');
      nameInput.value = data.playerName || '';
      submitBtn.disabled = false;
      submitBtn.textContent = LB.getConfig().configured ? 'Enviar' : 'Salvar';
    } else {
      submitBox.classList.add('hidden');
    }

    $('resultBadge').textContent = summary.mode === 'daily'
      ? `DESAFIO DIÁRIO #${summary.dailyNumber}`
      : 'FIM DE JOGO';
    $('resultScoreLabel').textContent = summary.mode === 'daily'
      ? `PRECISÃO ${summary.precisionPct}%`
      : 'PONTUAÇÃO';
    $('resultScore').textContent = summary.score;
    $('resultBestTag').classList.toggle('hidden', !summary.isNewRecord);

    const rankEl = $('resultRankCircle');
    if (summary.mode === 'daily') {
      rankEl.textContent = summary.rank;
      rankEl.classList.remove('hidden');
    } else {
      rankEl.classList.add('hidden');
    }

    const emojiGrid = $('resultEmojiGrid');
    if (summary.emojis && summary.emojis.length) {
      emojiGrid.textContent = summary.emojis;
      emojiGrid.classList.remove('hidden');
    } else {
      emojiGrid.classList.add('hidden');
    }

    $('resRound').textContent = summary.rounds;
    $('resAvgErr').textContent = summary.avgErr !== null ? `${summary.avgErr}%` : '—';
    $('resBestErr').textContent = summary.bestErr !== null ? `Δ ${summary.bestErr}%` : '—';
    $('resPerfects').textContent = summary.perfects;

    const unlockToast = $('resultUnlockToast');
    if (unlockedNames.length) {
      unlockToast.textContent = `🎉 Novo tema desbloqueado: ${unlockedNames.join(', ')}!`;
      unlockToast.classList.remove('hidden');
    } else {
      unlockToast.classList.add('hidden');
    }

    // Recompensas opcionais via anúncio (somente Modo Infinito — nunca no Desafio Diário!)
    const adBox = $('adRewardsBox');
    const reviveBtn = $('btnReviveAd');
    const doubleBtn = $('btnDoubleAd');
    const showAds = Boolean(ADS && ADS.isAvailable() && summary.mode === 'classic' && saveProgress);
    const canRevive = showAds && !revivedThisRun;
    const canDouble = showAds && !doubledThisRun && summary.score > 0;
    reviveBtn.classList.toggle('hidden', !canRevive);
    doubleBtn.classList.toggle('hidden', !canDouble);
    adBox.classList.toggle('hidden', !canRevive && !canDouble);

    // Intersticial opcional com cooldown (desligado por padrão em js/config.js)
    if (ADS && summary.mode === 'classic' && saveProgress) {
      ADS.maybeShowInterstitial();
    }

    $('btnPlayAgain').textContent = summary.mode === 'daily' ? '▶ Infinito' : '↻ Jogar';
  }

  function renderThemesModal() {
    ST.checkAndUnlockThemes(data);
    const list = $('themesList');
    list.innerHTML = '';
    for (const t of ST.THEMES) {
      const unlocked = data.unlockedThemes.includes(t.id);
      const isTrial = trialThemeActive === t.id;
      const active = (trialThemeActive || data.theme) === t.id;
      const canTrial = !unlocked && ADS && ADS.isAvailable();
      const btn = document.createElement('button');
      btn.className = `theme-item${active ? ' active' : ''}${unlocked ? '' : (canTrial ? ' trialable' : ' locked')}`;
      btn.innerHTML = `
        <div class="theme-swatch" style="background:${t.swatch}"></div>
        <div class="theme-meta">
          <span class="theme-name">${t.name}</span>
          <span class="theme-sub">${t.desc}${!unlocked && canTrial ? ' · Ou teste grátis 1 partida!' : ''}</span>
        </div>
        <span class="theme-status">${active ? (isTrial ? 'TESTE' : 'ATIVO') : (unlocked ? 'USAR' : (canTrial ? '🎬 Testar' : `🔒 ${t.reqText}`))}</span>
      `;
      if (unlocked) {
        btn.addEventListener('click', () => {
          A.click();
          trialThemeActive = null;
          data.theme = t.id;
          ST.save(data);
          applyTheme(t.id);
          renderThemesModal();
          showToast(`Tema "${t.name}" ativado!`);
        });
      } else if (canTrial) {
        btn.addEventListener('click', async () => {
          A.click();
          const res = await ADS.showRewarded(`Testar "${t.name}" por 1 partida`);
          if (res.rewarded) {
            trialThemeActive = t.id;
            applyTheme(t.id);
            renderThemesModal();
            showToast(`"${t.name}" liberado por 1 partida! 🎨`);
          } else {
            showToast('Anúncio fechado antes do fim');
          }
        });
      }
      list.appendChild(btn);
    }
  }

  function renderStatsModal() {
    $('stBest').textContent = data.bestScore;
    $('stGames').textContent = data.totalGames;
    $('stSlices').textContent = data.totalSlices;
    $('stPerfects').textContent = data.totalPerfects;
    $('stBestErr').textContent = data.bestError !== null ? `Δ ${data.bestError}%` : '—';
    $('stDailyStreak').textContent = data.dailyStreak || 0;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[ch]));
  }

  function collectLocalRankingRows() {
    const rows = Array.isArray(data.localHistory) ? data.localHistory.slice() : [];
    const seenDailyDates = new Set(
      rows.filter((it) => it && it.mode === 'daily' && it.date).map((it) => it.date)
    );
    const dailyResults = data.dailyResults && typeof data.dailyResults === 'object' ? data.dailyResults : {};
    for (const [date, result] of Object.entries(dailyResults)) {
      if (!result || seenDailyDates.has(date)) continue;
      rows.push({
        mode: 'daily',
        score: result.score,
        avgErr: result.avgErr,
        bestErr: result.bestErr,
        perfects: result.perfects,
        emojis: result.emojis || '',
        date,
        dailyNumber: result.dailyNumber || ST.getDailyNumber(date),
      });
    }
    rows.sort((a, b) => (b.score || 0) - (a.score || 0));
    return rows.slice(0, 12);
  }

  function renderLocalRanking(note, list, dailyNumber, noteText) {
    note.textContent = noteText || 'Ranking local (neste aparelho)';
    const localItems = collectLocalRankingRows();
    if (!localItems.length) {
      list.innerHTML = '<div class="rank-empty">Jogue uma partida ou o Desafio Diário para registrar seu primeiro placar aqui!</div>';
      return;
    }
    list.innerHTML = localItems.map((it, i) => {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`;
      const label = it.mode === 'daily' ? `Diário #${it.dailyNumber || dailyNumber}` : 'Infinito';
      const name = escapeHtml(data.playerName || 'Você');
      return `
        <div class="rank-row me${i < 3 ? ' top' : ''}">
          <div class="rank-pos">${medal}</div>
          <div class="rank-info">
            <div class="rank-name">${name} · ${label}</div>
            <div class="rank-sub">${it.emojis ? escapeHtml(it.emojis) + ' · ' : ''}Erro médio ${it.avgErr ?? '—'}%</div>
          </div>
          <div class="rank-score">${it.score}</div>
        </div>
      `;
    }).join('');
  }

  async function openRankingModal() {
    A.click();
    const today = ST.getTodayKey();
    const num = ST.getDailyNumber(today);
    const note = $('rankingStatusNote');
    const list = $('rankingList');
    modalRanking.classList.remove('hidden');

    const cfg = LB.getConfig();
    if (!cfg.configured) {
      $('rankingTitle').textContent = 'Ranking';
      renderLocalRanking(note, list, num);
      return;
    }

    $('rankingTitle').textContent = `Ranking Diário #${num}`;
    note.textContent = 'Carregando placar mundial de hoje...';
    list.innerHTML = '<div class="rank-empty">⏳ Buscando ranking online...</div>';
    const res = await LB.fetchDailyLeaderboard(today, 25);
    if (!res.ok) {
      renderLocalRanking(
        note,
        list,
        num,
        'Não foi possível atualizar o ranking online. Mostrando seus placares neste aparelho.'
      );
      return;
    }
    note.textContent = `🌍 Ranking Global Online · Desafio #${num} · Top ${res.rows.length || 0}`;
    if (!res.rows.length) {
      list.innerHTML = '<div class="rank-empty">Ninguém enviou o placar de hoje ainda. Seja o #1!</div>';
      return;
    }
    list.innerHTML = res.rows.map((r, i) => {
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}`;
      const isMe = r.player_id === res.myId;
      return `
        <div class="rank-row${isMe ? ' me' : ''}${i < 3 ? ' top' : ''}">
          <div class="rank-pos">${medal}</div>
          <div class="rank-info">
            <div class="rank-name">${escapeHtml(r.player_name)}${isMe ? ' (você)' : ''}</div>
            <div class="rank-sub">${escapeHtml(r.emojis || '')} · Rank ${escapeHtml(r.rank_letter || 'C')} · Δ ${r.avg_err ?? 0}%</div>
          </div>
          <div class="rank-score">${r.score}</div>
        </div>
      `;
    }).join('');
  }

  // Eventos do gravador e compartilhamento de replay
  async function handleReplayDownload() {
    A.click();
    const res = await recorder.shareOrDownload();
    if (res.ok && res.method === 'download') {
      showToast('Replay salvo! Poste no TikTok/Reels 🎬');
    } else if (res.ok && res.method === 'share') {
      showToast('Replay compartilhado! 🚀');
    }
  }
  btnDownloadReplay.addEventListener('click', handleReplayDownload);
  btnHudSaveReplay.addEventListener('click', handleReplayDownload);

  // Liga botões
  $('btnPlayClassic').addEventListener('click', () => startGame('classic'));
  $('btnPlayDaily').addEventListener('click', () => {
    const today = ST.getTodayKey();
    const existing = data.dailyResults && data.dailyResults[today];
    if (existing) {
      openResult(existing, false);
    } else {
      startGame('daily');
    }
  });
  $('btnPlayZen').addEventListener('click', () => startGame('zen'));
  $('btnHowTo').addEventListener('click', () => {
    A.click();
    modalHowTo.classList.remove('hidden');
  });

  $('btnOpenThemes').addEventListener('click', () => {
    A.click();
    renderThemesModal();
    modalThemes.classList.remove('hidden');
  });
  $('btnOpenStats').addEventListener('click', () => {
    A.click();
    renderStatsModal();
    modalStats.classList.remove('hidden');
  });
  $('btnOpenA11y').addEventListener('click', () => {
    A.click();
    applyAccessibility();
    modalA11y.classList.remove('hidden');
  });
  $('btnOpenA11yPause').addEventListener('click', () => {
    A.click();
    applyAccessibility();
    modalA11y.classList.remove('hidden');
  });
  $('toggleDarkMode').addEventListener('click', () => {
    A.click();
    data.darkMode = !getEffectiveDark();
    ST.save(data);
    applyAccessibility();
    showToast(data.darkMode ? '🌙 Dark Mode (Fotofobia) ativado' : '☀️ Modo claro restaurado');
  });
  $('toggleReduceFlash').addEventListener('click', () => {
    A.click();
    data.reduceFlash = !data.reduceFlash;
    ST.save(data);
    applyAccessibility();
    showToast(data.reduceFlash ? '🛡️ Flashes e tremores reduzidos' : 'Efeitos completos restaurados');
  });
  document.querySelectorAll('#colorblindOptions .cb-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      A.click();
      data.colorblind = btn.dataset.cb || 'off';
      ST.save(data);
      applyAccessibility();
      showToast(data.colorblind === 'off' ? 'Paleta padrão restaurada' : '👁️ Modo Daltônico ativado');
    });
  });
  $('btnOpenRanking').addEventListener('click', openRankingModal);
  $('btnOpenRankingResult').addEventListener('click', openRankingModal);

  btnRecHud.addEventListener('click', () => {
    A.click();
    if (recorder.isRecording()) {
      recorder.stop();
    } else {
      const res = recorder.start();
      if (!res.ok) {
        showToast('Gravação de vídeo não suportada neste navegador');
      } else {
        showToast('Gravando replay em vídeo... 🔴');
      }
    }
  });

  $('btnSubmitDaily').addEventListener('click', async () => {
    if (!lastSummary || lastSummary.mode !== 'daily') return;
    A.click();
    const clean = LB.sanitizeName($('inputPlayerName').value);
    if (!clean) {
      showToast('Digite um apelido de 2 a 18 letras');
      $('inputPlayerName').focus();
      return;
    }
    data.playerName = clean;
    ST.save(data);

    if (!LB.getConfig().configured) {
      showToast(`Apelido "${clean}" salvo no placar local!`);
      return;
    }
    const btn = $('btnSubmitDaily');
    btn.disabled = true;
    btn.textContent = '...';
    const res = await LB.submitDailyScore({
      dateKey: ST.getTodayKey(),
      dailyNumber: lastSummary.dailyNumber,
      playerName: clean,
      score: lastSummary.score,
      avgErr: lastSummary.avgErr,
      bestErr: lastSummary.bestErr,
      perfects: lastSummary.perfects,
      emojis: lastSummary.emojis,
      rank: lastSummary.rank,
    });
    if (res.ok) {
      btn.textContent = 'Enviado ✓';
      showToast('Placar enviado para o Ranking Global! 🌍');
    } else {
      btn.disabled = false;
      btn.textContent = 'Enviar';
      showToast('Erro ao enviar — tente novamente');
    }
  });

  function toggleSound() {
    data.sound = !data.sound;
    ST.save(data);
    syncSoundIcons();
    if (data.sound) A.click();
  }
  $('btnSoundHud').addEventListener('click', toggleSound);
  $('btnSoundHome').addEventListener('click', toggleSound);

  $('btnPause').addEventListener('click', () => {
    A.click();
    game.pause();
    syncSoundIcons();
    modalPause.classList.remove('hidden');
  });
  $('btnResume').addEventListener('click', () => {
    A.click();
    modalPause.classList.add('hidden');
    game.resume();
  });
  const btnClosePause = $('btnClosePause');
  if (btnClosePause) {
    btnClosePause.addEventListener('click', () => {
      A.click();
      modalPause.classList.add('hidden');
      game.resume();
    });
  }
  $('btnRestartPause').addEventListener('click', () => startGame(activeMode));
  $('btnHomePause').addEventListener('click', showHome);

  $('toggleSound').addEventListener('click', toggleSound);
  $('toggleVibrate').addEventListener('click', () => {
    data.vibrate = !data.vibrate;
    ST.save(data);
    syncSoundIcons();
    if (data.vibrate) A.vibrate(18);
  });

  $('btnZenIdeal').addEventListener('click', () => {
    A.click();
    game.revealZenIdeal();
  });
  $('btnZenSkip').addEventListener('click', () => {
    A.click();
    game.skipZenRound();
  });

  $('btnPlayAgain').addEventListener('click', () => {
    if (lastSummary && lastSummary.mode === 'daily') startGame('classic');
    else startGame(activeMode === 'zen' ? 'zen' : 'classic');
  });
  $('btnResultHome').addEventListener('click', showHome);

  $('btnShareCard').addEventListener('click', async () => {
    if (!lastSummary) return;
    A.click();
    const res = await SH.shareOrDownloadCard(lastSummary);
    if (res.ok && res.method === 'download') {
      showToast('Card PNG baixado! Poste nos Stories 📸');
    } else if (res.ok && res.method === 'share') {
      showToast('Compartilhado com sucesso! 🚀');
    }
  });

  $('btnCopyShare').addEventListener('click', async () => {
    if (!lastSummary) return;
    A.click();
    const ok = await SH.copyShareText(lastSummary);
    showToast(ok ? 'Resultado copiado! Cole no WhatsApp 💬' : 'Não foi possível copiar');
  });

  // Botão Reviver (+1 vida, 1x por partida no Modo Infinito)
  $('btnReviveAd').addEventListener('click', async () => {
    if (!ADS || revivedThisRun || !lastSummary || lastSummary.mode !== 'classic') return;
    A.click();
    const res = await ADS.showRewarded('Ganhar +1 ❤️ e continuar jogando');
    if (!res.rewarded) {
      showToast('Assista até o fim para reviver');
      return;
    }
    revivedThisRun = true;
    screenResult.classList.add('hidden');
    hud.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    game.revive();
    showToast('Revivido com +1 ❤️! Vai com tudo!');
  });

  // Botão Dobrar Pontos (2x, 1x por partida no Modo Infinito)
  $('btnDoubleAd').addEventListener('click', async () => {
    if (!ADS || doubledThisRun || !lastSummary || lastSummary.mode !== 'classic') return;
    A.click();
    const res = await ADS.showRewarded('Dobrar sua pontuação desta partida (2×)');
    if (!res.rewarded) {
      showToast('Assista até o fim para dobrar');
      return;
    }
    doubledThisRun = true;
    const oldScore = lastSummary.score;
    const newScore = oldScore * 2;
    lastSummary.score = newScore;
    $('resultScore').textContent = newScore;
    $('btnDoubleAd').classList.add('hidden');
    if ($('btnReviveAd').classList.contains('hidden')) {
      $('adRewardsBox').classList.add('hidden');
    }
    if (newScore > data.bestScore) {
      data.bestScore = newScore;
      lastSummary.isNewRecord = true;
      $('resultBestTag').classList.remove('hidden');
      A.newRecord();
    } else {
      A.slicePerfect(4, false);
    }
    ST.save(data);
    showToast(`Pontuação dobrada: ${oldScore} → ${newScore} pts! ⚡`);
  });

  // Fechamento de modais
  document.querySelectorAll('.close-modal').forEach((btn) => {
    btn.addEventListener('click', () => {
      A.click();
      const target = $(btn.dataset.close);
      if (target) target.classList.add('hidden');
    });
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) {
        if (backdrop === modalPause) {
          modalPause.classList.add('hidden');
          game.resume();
        } else {
          backdrop.classList.add('hidden');
        }
      }
    });
  });

  // Atalho de teclado (Esc pausa / retoma)
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') {
      const p = game.getPhase();
      if (p === 'ready' || p === 'entering' || p === 'sliced') {
        game.pause();
        modalPause.classList.remove('hidden');
      } else if (p === 'paused') {
        modalPause.classList.add('hidden');
        game.resume();
      }
    }
  });

  // Registra Service Worker se estiver em HTTP/HTTPS
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // Botão / gesto Voltar nativo do Android (Capacitor)
  if (NAT) {
    NAT.bindBackButton(() => {
      const openModal = [modalA11y, modalRanking, modalThemes, modalStats, modalHowTo].find(
        (m) => !m.classList.contains('hidden')
      );
      if (openModal) {
        openModal.classList.add('hidden');
        return true;
      }
      if (!modalPause.classList.contains('hidden')) {
        modalPause.classList.add('hidden');
        game.resume();
        return true;
      }
      if (!screenResult.classList.contains('hidden')) {
        showHome();
        return true;
      }
      const p = game.getPhase();
      if (p === 'ready' || p === 'entering' || p === 'sliced') {
        game.pause();
        syncSoundIcons();
        modalPause.classList.remove('hidden');
        return true;
      }
      return false; // Na tela inicial, deixa o Android minimizar/fechar o app
    });
  }

  // Boot
  syncSoundIcons();
  applyTheme(data.theme);
  applyAccessibility();
  refreshHome();
  game.init();
  if (ADS) ADS.init();
  if (NAT) {
    requestAnimationFrame(() => NAT.hideSplash());
  }
})();
