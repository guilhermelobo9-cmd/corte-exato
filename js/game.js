(function () {
  window.CorteExato = window.CorteExato || {};

  const DAILY_ROUNDS = 7;

  function createGame(canvas, callbacks) {
    const ctx = canvas.getContext('2d');
    const S = window.CorteExato.shapes;
    const A = window.CorteExato.audio;
    const ST = window.CorteExato.storage;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = null;
    let lastTime = 0;

    let theme = ST.getTheme('studio');
    let phase = 'menu'; // 'menu' | 'entering' | 'ready' | 'sliced' | 'paused' | 'over'
    let mode = 'classic'; // 'classic' | 'daily' | 'zen'
    let rng = Math.random;

    let round = 1;
    let score = 0;
    let lives = 3;
    let maxLives = 3;
    let streak = 0;
    let perfectStreak = 0;
    let fever = false;
    let totalPerfectsRun = 0;
    let errorsRun = [];
    let emojisRun = [];
    let bestErrRun = null;
    let initialBestScore = 0;
    let brokeRecordThisRun = false;

    let currentShape = null;
    let shapeEnterT = 0;
    let cutAnim = null; // estado das duas metades após corte
    let idealLine = null;
    let showIdeal = false;
    let hitstopTimer = 0;
    let shakePower = 0;
    let idleShape = null;
    let isRecording = false;
    let recCanvas = null;
    let recCtx = null;
    let a11y = { darkMode: false, colorblind: 'off', reduceFlash: false };

    function getTierVisual(tier) {
      if (a11y.colorblind === 'deutan') {
        if (tier === 'perfect') return { color: '#2563eb', sym: '◆ ' };
        if (tier === 'great') return { color: '#0ea5e9', sym: '● ' };
        if (tier === 'good') return { color: '#d97706', sym: '▲ ' };
        return { color: '#7c3aed', sym: '✖ ' };
      }
      if (a11y.colorblind === 'tritan') {
        if (tier === 'perfect') return { color: '#0891b2', sym: '◆ ' };
        if (tier === 'great') return { color: '#14b8a6', sym: '● ' };
        if (tier === 'good') return { color: '#db2777', sym: '▲ ' };
        return { color: '#9d174d', sym: '✖ ' };
      }
      if (a11y.colorblind === 'contrast') {
        if (tier === 'perfect') return { color: '#facc15', sym: '◆ ' };
        if (tier === 'great') return { color: '#38bdf8', sym: '● ' };
        if (tier === 'good') return { color: '#ffffff', sym: '▲ ' };
        return { color: '#ef4444', sym: '✖ ' };
      }
      if (tier === 'perfect') return { color: '#2563eb', sym: '' };
      if (tier === 'great') return { color: '#059669', sym: '' };
      if (tier === 'good') return { color: '#d97706', sym: '' };
      return { color: '#dc2626', sym: '' };
    }

    function ensureRecCanvas() {
      if (!recCanvas) {
        recCanvas = document.createElement('canvas');
        recCtx = recCanvas.getContext('2d');
      }
      if (recCanvas.width !== canvas.width || recCanvas.height !== canvas.height) {
        recCanvas.width = canvas.width;
        recCanvas.height = canvas.height;
      }
      return recCanvas;
    }

    // Input de arrasto / lâmina
    let dragging = false;
    let dragStart = null;
    let dragCurr = null;
    let hasSlicedOnce = false;
    let trail = []; // [{x, y, age}]
    let particles = [];
    let rings = [];
    let floaters = [];

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (currentShape) {
        layoutShape(currentShape);
      }
      if (idleShape) {
        layoutShape(idleShape, true);
      }
    }

    function layoutShape(shape, isIdle = false) {
      const minDim = Math.min(width, height);
      const safeTop = Math.max(150, height * 0.25);
      const safeBottom = Math.max(96, height * 0.14);
      const availH = Math.max(200, height - safeTop - safeBottom);
      shape.x = width * 0.5;
      if (isIdle) {
        // Centraliza perfeitamente no vão livre real (.home-stage-spacer) entre o título e o dock!
        const spacer = document.querySelector('.home-stage-spacer');
        const cRect = canvas.getBoundingClientRect();
        if (spacer && spacer.offsetHeight > 40) {
          const sRect = spacer.getBoundingClientRect();
          shape.y = sRect.top - cRect.top + sRect.height * 0.5;
          const targetDiameter = Math.min(minDim * 0.54, sRect.height * 0.68, 224);
          shape.baseScale = Math.max(0.58, targetDiameter / 200);
        } else {
          shape.y = Math.max(height * 0.34, Math.min(height * 0.4, height - 410));
          const targetDiameter = Math.min(minDim * 0.54, height * 0.25, 220);
          shape.baseScale = targetDiameter / 200;
        }
      } else {
        shape.y = safeTop + availH * 0.48;
        const targetDiameter = Math.min(minDim * 0.66, availH * 0.72, 310);
        shape.baseScale = targetDiameter / 200;
      }
      shape.scale = shape.baseScale;
    }

    function setTheme(themeId) {
      theme = ST.getTheme(themeId);
      if (currentShape) {
        currentShape.themeId = theme.id;
        const r = S.mulberry32(currentShape.decoSeed);
        currentShape.style = S.pickStyle(theme.id, r, currentShape.def.id);
      }
      createIdleShape();
    }

    function createIdleShape() {
      const r = S.mulberry32(Math.floor(Math.random() * 1e9));
      idleShape = S.createRoundShape({
        round: 4,
        mode: 'zen',
        rng: r,
        themeId: theme.id,
      });
      idleShape.spinSpeed = 0.22;
      idleShape.hazard = null;
      layoutShape(idleShape, true);
    }

    function start(newMode, bestScoreSoFar) {
      mode = newMode;
      round = 1;
      score = 0;
      lives = mode === 'zen' ? 99 : 3;
      streak = 0;
      perfectStreak = 0;
      fever = false;
      totalPerfectsRun = 0;
      errorsRun = [];
      emojisRun = [];
      bestErrRun = null;
      initialBestScore = bestScoreSoFar || 0;
      brokeRecordThisRun = false;
      particles = [];
      rings = [];
      floaters = [];
      trail = [];
      cutAnim = null;
      idealLine = null;
      showIdeal = false;
      shakePower = 0;
      hitstopTimer = 0;
      dragging = false;
      dragStart = null;
      dragCurr = null;

      if (mode === 'daily') {
        const key = ST.getTodayKey();
        rng = S.mulberry32(S.hashString(`corte_exato_${key}`));
      } else {
        rng = Math.random;
      }

      spawnNextRound();
    }

    function spawnNextRound() {
      cutAnim = null;
      idealLine = null;
      showIdeal = false;
      currentShape = S.createRoundShape({
        round,
        mode,
        rng,
        themeId: theme.id,
      });
      layoutShape(currentShape);
      shapeEnterT = 0;
      phase = 'entering';
      A.spawnPop();
      emitHud();
    }

    function emitHud(extra = {}) {
      if (callbacks.onHudUpdate) {
        callbacks.onHudUpdate({
          mode,
          round,
          dailyRounds: DAILY_ROUNDS,
          score,
          lives,
          maxLives,
          streak,
          perfectStreak,
          fever,
          targetA: currentShape ? currentShape.targetA : 50,
          targetB: currentShape ? currentShape.targetB : 50,
          tolerance: currentShape ? currentShape.tolerance : 10,
          hasHazard: !!(currentShape && currentShape.hazard),
          emojis: emojisRun.slice(),
          shapeName: currentShape ? currentShape.def.name : '',
          ...extra,
        });
      }
    }

    function pause() {
      if (phase === 'entering' || phase === 'ready' || phase === 'sliced') {
        phaseBeforePause = phase;
        phase = 'paused';
      }
    }
    let phaseBeforePause = 'ready';

    function resume() {
      if (phase === 'paused') {
        phase = phaseBeforePause;
        lastTime = performance.now();
      }
    }

    function goMenu() {
      phase = 'menu';
      cutAnim = null;
      currentShape = null;
      dragging = false;
      dragStart = null;
      dragCurr = null;
      trail = [];
      createIdleShape();
    }

    function revealZenIdeal() {
      if (!currentShape || phase !== 'ready' && phase !== 'sliced') return;
      const angle = cutAnim ? cutAnim.angle : 0;
      idealLine = S.findIdealLine(currentShape, angle, currentShape.targetA);
      showIdeal = true;
    }

    function skipZenRound() {
      if (mode !== 'zen') return;
      round++;
      spawnNextRound();
    }

    function revive() {
      if (mode !== 'classic') return;
      lives = 1;
      round++;
      spawnNextRound();
    }

    function burstParticles(x, y, count, colors, speedMin = 80, speedMax = 300, lifeMax = 0.75) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speedMin + Math.random() * (speedMax - speedMin);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          size: 3 + Math.random() * 6,
          color: colors[i % colors.length],
          age: 0,
          life: 0.35 + Math.random() * (lifeMax - 0.35),
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 10,
          gravity: 520,
          shape: Math.random() < 0.55 ? 'circle' : 'rect',
        });
      }
    }

    function addFloater(x, y, text, color, scale = 1, duration = 1.05) {
      floaters.push({ x, y, text, color, scale, age: 0, life: duration, vy: -58 });
    }

    function performCut(p1, p2) {
      if (!currentShape || phase !== 'ready') return;
      const result = S.evaluateCut(currentShape, p1, p2);
      if (!result.valid) {
        // Corte não atravessou: não pune o jogador
        return;
      }
      hasSlicedOnce = true;

      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      idealLine = S.findIdealLine(currentShape, angle, currentShape.targetA);

      let tier = 'miss';
      let badge = '';
      let badgeColor = '#ef4444';
      let gainedLife = false;

      if (result.hitHazard) {
        tier = 'miss';
        badge = 'OPS! NÚCLEO!';
        streak = 0;
        perfectStreak = 0;
        fever = false;
        if (mode !== 'zen') lives--;
        shakePower = a11y.reduceFlash || a11y.darkMode ? 0 : 15;
        A.sliceMiss();
        if (callbacks.onFlash && !a11y.reduceFlash && !a11y.darkMode) callbacks.onFlash('error');
        showIdeal = true;
      } else if (result.error <= 0.1) {
        tier = 'perfect';
        badge = 'LENDÁRIO! Δ 0.0%';
        streak++;
        perfectStreak++;
        totalPerfectsRun++;
        hitstopTimer = a11y.reduceFlash ? 0.04 : 0.13;
        shakePower = a11y.reduceFlash || a11y.darkMode ? 0 : 11;
        A.slicePerfect(streak, true);
        if (callbacks.onFlash && !a11y.reduceFlash && !a11y.darkMode) callbacks.onFlash('gold');
      } else if (result.error <= 0.8) {
        tier = 'perfect';
        badge = 'PERFEITO!';
        streak++;
        perfectStreak++;
        totalPerfectsRun++;
        hitstopTimer = a11y.reduceFlash ? 0.03 : 0.1;
        shakePower = a11y.reduceFlash || a11y.darkMode ? 0 : 8;
        A.slicePerfect(streak, false);
        if (callbacks.onFlash && !a11y.reduceFlash && !a11y.darkMode) callbacks.onFlash('gold');
      } else if (result.error <= 2.5) {
        tier = 'great';
        badge = 'ÓTIMO!';
        streak++;
        perfectStreak = 0;
        shakePower = a11y.reduceFlash || a11y.darkMode ? 0 : 5;
        A.sliceGreat(streak);
      } else if (result.error <= currentShape.tolerance) {
        tier = 'good';
        badge = 'BOM!';
        streak = Math.max(0, streak);
        perfectStreak = 0;
        shakePower = a11y.reduceFlash || a11y.darkMode ? 0 : 3;
        A.sliceGood(streak);
      } else {
        tier = 'miss';
        badge = result.error <= currentShape.tolerance + 2.5 ? 'QUASE!' : 'ERROU!';
        streak = 0;
        perfectStreak = 0;
        fever = false;
        if (mode !== 'zen') lives--;
        shakePower = a11y.reduceFlash || a11y.darkMode ? 0 : 12;
        A.sliceMiss();
        if (callbacks.onFlash && !a11y.reduceFlash && !a11y.darkMode) callbacks.onFlash('error');
        showIdeal = true;
      }
      const tv = getTierVisual(tier);
      badge = tv.sym + badge;
      badgeColor = tv.color;

      if (mode === 'zen') {
        showIdeal = true;
      }

      // Recupera coração com 3 perfeitos seguidos!
      if (mode === 'classic' && perfectStreak > 0 && perfectStreak % 3 === 0 && lives < maxLives) {
        lives++;
        gainedLife = true;
      }

      // Ativa Fever x2 com 3+ acertos ótimos/perfeitos seguidos
      fever = streak >= 3;

      // Pontuação
      let pts = 0;
      if (tier !== 'miss') {
        const base =
          tier === 'perfect' ? 140 :
          tier === 'great' ? 95 :
          55;
        const precisionBonus = Math.round(Math.max(0, 10 - result.error) * 4);
        const mult = fever ? 2 : 1;
        pts = mode === 'daily'
          ? Math.round(Math.max(20, 142.85 - result.error * 7.5)) // até ~1000 em 7 rodadas
          : (base + precisionBonus) * mult;
        score += pts;

        if (mode === 'classic' && initialBestScore > 0 && score > initialBestScore && !brokeRecordThisRun) {
          brokeRecordThisRun = true;
          A.newRecord();
          if (callbacks.onNewRecord) callbacks.onNewRecord();
        }
      } else if (mode === 'daily') {
        // Pontuação parcial no diário proporcional à precisão
        pts = Math.round(Math.max(0, 70 - result.error * 3));
        score += pts;
      }

      // Métricas da partida
      errorsRun.push(result.error);
      if (bestErrRun === null || result.error < bestErrRun) bestErrRun = result.error;
      const emoji =
        result.hitHazard ? '💥' :
        tier === 'perfect' ? '💎' :
        tier === 'great' ? '🟩' :
        tier === 'good' ? '🟨' :
        '🟥';
      emojisRun.push(emoji);

      // Efeitos visuais na linha de corte
      const midX = (result.entryWorld.x + result.exitWorld.x) * 0.5;
      const midY = (result.entryWorld.y + result.exitWorld.y) * 0.5;
      const sparkPalette = tier === 'perfect'
        ? ['#ffd166', '#38bdf8', '#ffffff', '#ff4d4f']
        : tier === 'miss'
          ? ['#ef4444', '#fca5a5', '#171923']
          : ['#ffffff', '#34d399', '#fbbf24'];

      burstParticles(result.entryWorld.x, result.entryWorld.y, tier === 'perfect' ? 22 : 12, sparkPalette);
      burstParticles(result.exitWorld.x, result.exitWorld.y, tier === 'perfect' ? 22 : 12, sparkPalette);
      if (tier === 'perfect') {
        burstParticles(midX, midY, 26, ['#ffd166', '#38bdf8', '#ff4d4f', '#00b894', '#ffffff'], 130, 420, 0.95);
        rings.push({ x: midX, y: midY, r: 16, maxR: 210, age: 0, life: 0.55, color: '#ffd166' });
      } else if (tier === 'great') {
        rings.push({ x: midX, y: midY, r: 12, maxR: 140, age: 0, life: 0.42, color: '#10b981' });
      }

      addFloater(midX, currentShape.y - 126 * currentShape.baseScale, badge, badgeColor, tier === 'perfect' ? 1.25 : 1.05, 1.25);
      if (pts > 0) {
        addFloater(midX, currentShape.y - 90 * currentShape.baseScale, `+${pts}`, fever ? '#f59e0b' : theme.ink, 0.92, 0.95);
      }
      if (gainedLife) {
        addFloater(midX, currentShape.y - 160 * currentShape.baseScale, '+1 ❤️', '#ff4d4f', 1.15, 1.3);
      }

      // Estado de animação das duas metades
      const nx = result.worldNormal.x;
      const ny = result.worldNormal.y;
      const lighter = result.pctA < result.pctB ? 'A' : 'B';
      cutAnim = {
        result,
        angle,
        tier,
        age: 0,
        duration: tier === 'perfect' ? 1.45 : (tier === 'miss' ? 1.65 : 1.25),
        minSkipAge: 0.38,
        slowMo: tier === 'perfect',
        sepA: { x: 0, y: 0, vx: nx * (lighter === 'A' ? 92 : 70), vy: ny * (lighter === 'A' ? 92 : 70) - 20, rot: 0, vrot: -0.35 },
        sepB: { x: 0, y: 0, vx: -nx * (lighter === 'B' ? 92 : 70), vy: -ny * (lighter === 'B' ? 92 : 70) - 20, rot: 0, vrot: 0.35 },
      };

      phase = 'sliced';
      emitHud({ scoreBump: pts > 0, gainedLife });
    }

    function advanceAfterCut() {
      if (phase !== 'sliced') return;
      const isDailyDone = mode === 'daily' && round >= DAILY_ROUNDS;
      const isOutOfLives = mode === 'classic' && lives <= 0;
      if (isDailyDone || isOutOfLives) {
        finishRun();
      } else {
        round++;
        spawnNextRound();
      }
    }

    function finishRun() {
      phase = 'over';
      const avgErr = errorsRun.length
        ? Math.round((errorsRun.reduce((a, b) => a + b, 0) / errorsRun.length) * 10) / 10
        : null;
      const precisionPct = avgErr !== null ? Math.max(0, Math.round((100 - avgErr * 2) * 10) / 10) : 0;
      const rank =
        score >= 880 ? 'S+' :
        score >= 760 ? 'S' :
        score >= 620 ? 'A' :
        score >= 460 ? 'B' : 'C';

      if (mode === 'daily') A.dailyComplete();
      else A.gameOver();

      if (callbacks.onGameOver) {
        callbacks.onGameOver({
          mode,
          score,
          rounds: errorsRun.length,
          avgErr,
          bestErr: bestErrRun,
          perfects: totalPerfectsRun,
          emojis: emojisRun.join(''),
          precisionPct,
          rank,
          isNewRecord: brokeRecordThisRun,
          dailyNumber: ST.getDailyNumber(),
        });
      }
    }

    // ---- Eventos de pointer (touch + mouse unificados) ----
    function getPos(ev) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top,
      };
    }

    function onPointerDown(ev) {
      if (ev.button !== undefined && ev.button !== 0) return;
      A.unlock();
      if (phase === 'sliced') {
        if (cutAnim && cutAnim.age >= cutAnim.minSkipAge) {
          advanceAfterCut();
        }
        return;
      }
      if (phase !== 'ready') return;
      const pos = getPos(ev);
      dragging = true;
      dragStart = pos;
      dragCurr = pos;
      trail = [{ x: pos.x, y: pos.y, age: 0 }];
      if (canvas.setPointerCapture) {
        try { canvas.setPointerCapture(ev.pointerId); } catch {}
      }
    }

    function onPointerMove(ev) {
      if (!dragging) return;
      const pos = getPos(ev);
      const prev = dragCurr;
      dragCurr = pos;
      trail.push({ x: pos.x, y: pos.y, age: 0 });
      if (trail.length > 28) trail.shift();
      // Micro-centelhas sutis acompanhando a ponta da lâmina ao deslizar
      if (prev && Math.hypot(pos.x - prev.x, pos.y - prev.y) > 9 && particles.length < 120) {
        particles.push({
          x: pos.x,
          y: pos.y,
          vx: (Math.random() - 0.5) * 90,
          vy: (Math.random() - 0.5) * 90 - 20,
          size: 2.2 + Math.random() * 2.8,
          color: theme.id === 'neon' ? '#00f5d4' : (theme.id === 'gold' ? '#ffd166' : '#ffffff'),
          age: 0,
          life: 0.24 + Math.random() * 0.16,
          rot: 0,
          vrot: 0,
          gravity: 160,
          shape: 'circle',
        });
      }
    }

    function onPointerUp(ev) {
      if (!dragging) return;
      const end = getPos(ev);
      const startPt = dragStart;
      dragging = false;
      dragStart = null;
      dragCurr = null;
      if (startPt && Math.hypot(end.x - startPt.x, end.y - startPt.y) >= 24) {
        performCut(startPt, end);
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    // ---- Loop & Renderização ----
    function update(rawDt) {
      const dt = Math.min(rawDt, 0.05);

      if (phase === 'paused') return;

      if (hitstopTimer > 0) {
        hitstopTimer -= dt;
        shakePower = Math.max(0, shakePower - dt * 10);
        return;
      }

      const simDt = (cutAnim && cutAnim.slowMo && cutAnim.age < 0.35) ? dt * 0.42 : dt;

      if (shakePower > 0) {
        shakePower = Math.max(0, shakePower - dt * 36);
      }

      if (phase === 'menu' && idleShape) {
        idleShape.rot += idleShape.spinSpeed * dt;
      }

      if (phase === 'entering' && currentShape) {
        shapeEnterT = Math.min(1, shapeEnterT + dt * 3.8);
        // Overshoot elástico suave
        const t = shapeEnterT;
        const c1 = 1.70158;
        const c3 = c1 + 1;
        const ease = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        currentShape.scale = currentShape.baseScale * Math.max(0.01, ease);
        if (currentShape.spinSpeed) currentShape.rot += currentShape.spinSpeed * dt;
        if (shapeEnterT >= 1) {
          currentShape.scale = currentShape.baseScale;
          phase = 'ready';
        }
      } else if (phase === 'ready' && currentShape) {
        if (currentShape.spinSpeed) currentShape.rot += currentShape.spinSpeed * dt;
      } else if (phase === 'sliced' && cutAnim) {
        cutAnim.age += simDt;
        const drag = Math.pow(0.28, simDt);
        cutAnim.sepA.x += cutAnim.sepA.vx * simDt;
        cutAnim.sepA.y += cutAnim.sepA.vy * simDt;
        cutAnim.sepA.vx *= drag;
        cutAnim.sepA.vy *= drag;
        cutAnim.sepA.vy += 120 * simDt;
        cutAnim.sepA.rot += cutAnim.sepA.vrot * simDt;

        cutAnim.sepB.x += cutAnim.sepB.vx * simDt;
        cutAnim.sepB.y += cutAnim.sepB.vy * simDt;
        cutAnim.sepB.vx *= drag;
        cutAnim.sepB.vy *= drag;
        cutAnim.sepB.vy += 120 * simDt;
        cutAnim.sepB.rot += cutAnim.sepB.vrot * simDt;

        if (cutAnim.age >= cutAnim.duration) {
          advanceAfterCut();
        }
      }

      // Atualiza rastro
      for (let i = trail.length - 1; i >= 0; i--) {
        trail[i].age += dt;
        if (trail[i].age > 0.24) trail.splice(i, 1);
      }

      // Atualiza partículas
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += simDt;
        p.vy += p.gravity * simDt;
        p.x += p.vx * simDt;
        p.y += p.vy * simDt;
        p.rot += p.vrot * simDt;
        if (p.age >= p.life) particles.splice(i, 1);
      }

      // Atualiza anéis
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.age += dt;
        const p = r.age / r.life;
        r.r = 14 + (r.maxR - 14) * (1 - Math.pow(1 - p, 3));
        if (r.age >= r.life) rings.splice(i, 1);
      }

      // Atualiza textos flutuantes
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.age += dt;
        f.y += f.vy * dt;
        f.vy *= Math.pow(0.18, dt);
        if (f.age >= f.life) floaters.splice(i, 1);
      }
    }

    function drawBackground() {
      const dark = a11y.darkMode;
      ctx.fillStyle = dark ? '#121417' : theme.bg;
      ctx.fillRect(0, 0, width, height);

      // Atmosfera editorial (halos suaves que respiram devagar!)
      const t = performance.now() * 0.0007;
      const cx = width * 0.5;
      const cy = phase === 'menu' && idleShape ? idleShape.y : height * 0.5;
      const maxDim = Math.max(width, height);

      const halo1 = ctx.createRadialGradient(
        cx + Math.cos(t) * 28,
        cy - 40 + Math.sin(t * 0.9) * 18,
        18,
        cx,
        cy,
        maxDim * 0.56
      );
      if (dark) {
        // Dark mate confortável para fotofobia (sem clarões!)
        halo1.addColorStop(0, 'rgba(95, 110, 130, 0.14)');
        halo1.addColorStop(1, 'rgba(18, 20, 23, 0)');
      } else if (theme.id === 'neon') {
        halo1.addColorStop(0, 'rgba(0, 245, 212, 0.16)');
        halo1.addColorStop(0.55, 'rgba(255, 46, 136, 0.09)');
        halo1.addColorStop(1, 'rgba(7, 9, 20, 0)');
      } else if (theme.id === 'gold') {
        halo1.addColorStop(0, 'rgba(229, 184, 75, 0.18)');
        halo1.addColorStop(0.55, 'rgba(45, 212, 191, 0.07)');
        halo1.addColorStop(1, 'rgba(7, 27, 22, 0)');
      } else if (theme.id === 'fruit') {
        halo1.addColorStop(0, 'rgba(255, 168, 92, 0.24)');
        halo1.addColorStop(0.5, 'rgba(255, 59, 92, 0.08)');
        halo1.addColorStop(1, 'rgba(255, 246, 235, 0)');
      } else if (theme.id === 'bakery') {
        halo1.addColorStop(0, 'rgba(245, 158, 11, 0.16)');
        halo1.addColorStop(1, 'rgba(243, 232, 218, 0)');
      } else {
        halo1.addColorStop(0, 'rgba(255, 90, 95, 0.11)');
        halo1.addColorStop(0.6, 'rgba(0, 184, 148, 0.07)');
        halo1.addColorStop(1, 'rgba(245, 241, 232, 0)');
      }
      ctx.fillStyle = halo1;
      ctx.fillRect(0, 0, width, height);

      // Grade pontilhada elegante com respiro
      const gap = 36;
      ctx.fillStyle = dark ? 'rgba(217, 221, 228, 0.065)' : theme.grid;
      for (let x = gap * 0.5; x < width; x += gap) {
        for (let y = gap * 0.5; y < height; y += gap) {
          ctx.beginPath();
          ctx.arc(x, y, 1.35, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Aura dourada quente durante Fever x2
      if (fever && (phase === 'ready' || phase === 'entering' || phase === 'sliced')) {
        const g = ctx.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.2, width / 2, height / 2, Math.max(width, height) * 0.72);
        g.addColorStop(0, 'rgba(245, 158, 11, 0)');
        g.addColorStop(1, 'rgba(245, 158, 11, 0.26)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }
    }

    function drawContactShadow(x, y, radiusX, radiusY, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha * (theme.id === 'neon' ? 0.35 : 0.14);
      const grad = ctx.createRadialGradient(x, y, 4, x, y, radiusX);
      grad.addColorStop(0, theme.id === 'neon' ? '#00f5d4' : '#1e1815');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawHalfClipped(shape, localA, localDir, sideSign, sep, tintHighlight) {
      ctx.save();
      ctx.translate(shape.x + sep.x, shape.y + sep.y);
      ctx.rotate(shape.rot + sep.rot);
      ctx.scale(shape.scale, shape.scale);

      // Cria semi-plano gigante no espaço local da forma
      const nx = -localDir.y * sideSign;
      const ny = localDir.x * sideSign;
      const big = 520;
      const p1x = localA.x - localDir.x * big;
      const p1y = localA.y - localDir.y * big;
      const p2x = localA.x + localDir.x * big;
      const p2y = localA.y + localDir.y * big;

      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.lineTo(p2x + nx * big, p2y + ny * big);
      ctx.lineTo(p1x + nx * big, p1y + ny * big);
      ctx.closePath();
      ctx.clip();

      // Sombra projetada
      if (theme.id !== 'neon') {
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.16)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 10;
        S.drawShapeArtwork(ctx, shape, { hideHazard: true });
        ctx.restore();
      } else {
        S.drawShapeArtwork(ctx, shape, { hideHazard: true });
      }

      // Highlight sutil em erro ou acerto
      if (tintHighlight) {
        ctx.save();
        shape.def.trace(ctx);
        ctx.fillStyle = tintHighlight;
        if (shape.def.evenodd) ctx.fill('evenodd'); else ctx.fill();
        ctx.restore();
      }

      // Borda branca nítida de corte no lado fatiado
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(p1x, p1y);
      ctx.lineTo(p2x, p2y);
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }

    function drawRoundedRectPath(x, y, w, h, r) {
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, r);
        return;
      }
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    function drawPercentPill(x, y, text, color, isTargetMatch) {
      ctx.save();
      ctx.font = '900 18px system-ui, -apple-system, sans-serif';
      const w = ctx.measureText(text).width + 24;
      const h = 34;
      ctx.fillStyle = color;
      ctx.shadowColor = 'rgba(0,0,0,0.22)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 4;
      drawRoundedRectPath(x - w / 2, y - h / 2, w, h, 17);
      ctx.fill();
      if (isTargetMatch) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 1);
      ctx.restore();
    }

    function draw() {
      ctx.save();
      if (shakePower > 0.2) {
        const sx = (Math.random() - 0.5) * shakePower;
        const sy = (Math.random() - 0.5) * shakePower;
        ctx.translate(sx, sy);
      }

      drawBackground();

      // Cena protagonista da tela inicial (flutuando com sombra + linha de mira animada!)
      if (phase === 'menu' && idleShape) {
        const bob = Math.sin(performance.now() * 0.0022) * 7;
        drawContactShadow(idleShape.x, idleShape.y + 114 * idleShape.scale, 86 * idleShape.scale, 18 * idleShape.scale, 1 - bob * 0.02);
        ctx.save();
        ctx.translate(idleShape.x, idleShape.y + bob);
        ctx.rotate(idleShape.rot);
        ctx.scale(idleShape.scale, idleShape.scale);
        if (theme.id !== 'neon') {
          ctx.shadowColor = 'rgba(0,0,0,0.16)';
          ctx.shadowBlur = 28;
          ctx.shadowOffsetY = 16;
        }
        S.drawShapeArtwork(ctx, idleShape);
        ctx.restore();

        // Linha guia luminosa contrastante convidando ao corte 50/50
        const pulse = 0.58 + 0.24 * Math.sin(performance.now() * 0.003);
        const guideColor = theme.id === 'neon' ? '#00f5d4' : (theme.id === 'gold' ? '#ffd166' : '#ff3b5c');
        ctx.save();
        ctx.translate(idleShape.x, idleShape.y + bob);
        ctx.rotate(-0.42);
        ctx.setLineDash([9, 8]);
        ctx.lineDashOffset = -performance.now() * 0.032;
        ctx.lineCap = 'round';
        // Halo branco suave para destacar tanto sobre a fruta quanto sobre o fundo
        ctx.strokeStyle = theme.id === 'neon' || theme.id === 'gold' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.92)';
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        ctx.moveTo(-128 * idleShape.scale, 0);
        ctx.lineTo(128 * idleShape.scale, 0);
        ctx.stroke();

        ctx.strokeStyle = guideColor;
        ctx.globalAlpha = pulse + 0.16;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-128 * idleShape.scale, 0);
        ctx.lineTo(128 * idleShape.scale, 0);
        ctx.stroke();
        ctx.restore();
      }

      // Forma inteira com sombra de contato realista
      if (currentShape && (phase === 'entering' || phase === 'ready' || phase === 'paused' && phaseBeforePause !== 'sliced')) {
        drawContactShadow(
          currentShape.x,
          currentShape.y + 116 * currentShape.baseScale,
          92 * currentShape.scale,
          20 * currentShape.scale,
          Math.min(1, currentShape.scale / currentShape.baseScale)
        );
        ctx.save();
        ctx.translate(currentShape.x, currentShape.y);
        ctx.rotate(currentShape.rot);
        ctx.scale(currentShape.scale, currentShape.scale);
        if (theme.id !== 'neon') {
          ctx.shadowColor = 'rgba(0,0,0,0.18)';
          ctx.shadowBlur = 28;
          ctx.shadowOffsetY = 16;
        }
        S.drawShapeArtwork(ctx, currentShape);
        ctx.restore();

        // Tutorial sutil na 1ª rodada (deslize animado convidando a cortar!)
        if (phase === 'ready' && round === 1 && !hasSlicedOnce && !dragging) {
          const cycle = (performance.now() * 0.00085) % 1;
          const ease = cycle < 0.72 ? (cycle / 0.72) : 1;
          const alpha = cycle < 0.14 ? cycle / 0.14 : (cycle > 0.78 ? Math.max(0, 1 - (cycle - 0.78) / 0.22) : 1);
          const span = 122 * currentShape.baseScale;
          const x0 = currentShape.x - span;
          const y0 = currentShape.y - span * 0.18;
          const x1 = currentShape.x + span;
          const y1 = currentShape.y + span * 0.18;
          const px = x0 + (x1 - x0) * ease;
          const py = y0 + (y1 - y0) * ease;

          ctx.save();
          ctx.globalAlpha = alpha * 0.85;
          ctx.setLineDash([8, 8]);
          ctx.strokeStyle = theme.id === 'neon' ? '#00f5d4' : '#ffffff';
          ctx.lineWidth = 4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x1, y1);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.fillStyle = theme.id === 'neon' ? '#00f5d4' : '#ff3b5c';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Duas metades após corte
      if (currentShape && cutAnim) {
        const res = cutAnim.result;
        const tint = cutAnim.tier === 'miss' ? 'rgba(239, 68, 68, 0.22)' : (cutAnim.tier === 'perfect' ? 'rgba(255, 224, 102, 0.2)' : null);
        drawHalfClipped(currentShape, res.localA, res.localDir, 1, cutAnim.sepA, res.pctA < res.pctB && cutAnim.tier === 'miss' ? tint : (cutAnim.tier === 'perfect' ? tint : null));
        drawHalfClipped(currentShape, res.localA, res.localDir, -1, cutAnim.sepB, res.pctB < res.pctA && cutAnim.tier === 'miss' ? tint : (cutAnim.tier === 'perfect' ? tint : null));

        // Selos de porcentagem exata sobre o centroide de cada metade
        const fade = cutAnim.age > cutAnim.duration - 0.25 ? Math.max(0, (cutAnim.duration - cutAnim.age) / 0.25) : 1;
        ctx.save();
        ctx.globalAlpha = fade;
        const colorOk = getTierVisual(cutAnim.tier).color;
        const pillA = res.matchTargetA === 'A' ? colorOk : '#171923';
        const pillB = res.matchTargetA === 'B' ? colorOk : '#171923';
        const lblA = a11y.colorblind !== 'off' ? `▲ ${res.pctA.toFixed(1)}%` : `${res.pctA.toFixed(1)}%`;
        const lblB = a11y.colorblind !== 'off' ? `● ${res.pctB.toFixed(1)}%` : `${res.pctB.toFixed(1)}%`;
        drawPercentPill(res.centAWorld.x + cutAnim.sepA.x * 1.12, res.centAWorld.y + cutAnim.sepA.y * 1.12, lblA, pillA, cutAnim.tier === 'perfect');
        drawPercentPill(res.centBWorld.x + cutAnim.sepB.x * 1.12, res.centBWorld.y + cutAnim.sepB.y * 1.12, lblB, pillB, cutAnim.tier === 'perfect');
        ctx.restore();
      }

      // Linha ideal 50/50 revelada (em erro ou no modo Zen)
      if (showIdeal && idealLine) {
        ctx.save();
        ctx.setLineDash([9, 7]);
        ctx.lineDashOffset = -performance.now() * 0.035;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(idealLine.p1.x, idealLine.p1.y);
        ctx.lineTo(idealLine.p2.x, idealLine.p2.y);
        ctx.stroke();
        ctx.restore();
      }

      // Anéis de choque
      for (const r of rings) {
        const p = r.age / r.life;
        ctx.save();
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.lineWidth = 6 * (1 - p);
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Partículas
      for (const p of particles) {
        const a = Math.max(0, 1 - p.age / p.life);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
        }
        ctx.restore();
      }

      // Rastro da lâmina + linha guia ao arrastar
      if (dragging && dragStart && dragCurr) {
        const dx = dragCurr.x - dragStart.x;
        const dy = dragCurr.y - dragStart.y;
        const len = Math.hypot(dx, dy);
        if (len > 10) {
          const ux = dx / len;
          const uy = dy / len;
          // Linha infinita guia super sutil
          ctx.save();
          ctx.setLineDash([7, 7]);
          ctx.strokeStyle = theme.blade;
          ctx.globalAlpha = 0.28;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(dragStart.x - ux * 600, dragStart.y - uy * 600);
          ctx.lineTo(dragCurr.x + ux * 600, dragCurr.y + uy * 600);
          ctx.stroke();
          ctx.restore();

          // Lâmina ativa dupla (aura + núcleo branco afiado!)
          ctx.save();
          ctx.lineCap = 'round';
          ctx.shadowColor = theme.bladeGlow;
          ctx.shadowBlur = 18;
          ctx.strokeStyle = theme.blade;
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(dragStart.x, dragStart.y);
          ctx.lineTo(dragCurr.x, dragCurr.y);
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(dragStart.x, dragStart.y);
          ctx.lineTo(dragCurr.x, dragCurr.y);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(dragStart.x, dragStart.y, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = theme.blade;
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = theme.blade;
          ctx.beginPath();
          ctx.arc(dragCurr.x, dragCurr.y, 7.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.restore();
        }
      }

      // Ribbon trail
      if (trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const t0 = trail[i - 1];
          const t1 = trail[i];
          const alpha = Math.max(0, 1 - t1.age / 0.24) * 0.55;
          ctx.strokeStyle = theme.blade;
          ctx.globalAlpha = alpha;
          ctx.lineWidth = 6 * (i / trail.length);
          ctx.beginPath();
          ctx.moveTo(t0.x, t0.y);
          ctx.lineTo(t1.x, t1.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Textos flutuantes
      for (const f of floaters) {
        const p = f.age / f.life;
        const pop = p < 0.14 ? 0.65 + (p / 0.14) * 0.45 : (p < 0.28 ? 1.1 - ((p - 0.14) / 0.14) * 0.1 : 1);
        const alpha = p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(f.x, f.y);
        ctx.scale(f.scale * pop, f.scale * pop);
        ctx.font = '900 26px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 6;
        ctx.strokeStyle = theme.id === 'neon' || theme.id === 'gold' ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.92)';
        ctx.strokeText(f.text, 0, 0);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, 0, 0);
        ctx.restore();
      }

      // Copia frame limpo para o canvas de gravação (assim o HUD da tela não sobrepõe a marca d'água!)
      if (isRecording && recCanvas && recCtx) {
        ensureRecCanvas();
        recCtx.setTransform(1, 0, 0, 1, 0, 0);
        recCtx.drawImage(canvas, 0, 0);
        if (phase !== 'menu') {
          recCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const darkBg = theme.id === 'neon' || theme.id === 'gold';
          recCtx.textAlign = 'center';
          recCtx.textBaseline = 'middle';

          const pillText = currentShape
            ? `${score} pts  ·  Alvo ${currentShape.targetA}/${currentShape.targetB}`
            : `${score} pts`;
          recCtx.font = '900 18px system-ui, -apple-system, sans-serif';
          const pw = recCtx.measureText(pillText).width + 32;
          recCtx.fillStyle = darkBg ? 'rgba(255,255,255,0.16)' : 'rgba(23,25,35,0.85)';
          recCtx.beginPath();
          if (typeof recCtx.roundRect === 'function') {
            recCtx.roundRect(width / 2 - pw / 2, 26, pw, 36, 18);
          } else {
            const x = width / 2 - pw / 2, y = 26, w = pw, h = 36, r = 18;
            recCtx.moveTo(x + r, y);
            recCtx.arcTo(x + w, y, x + w, y + h, r);
            recCtx.arcTo(x + w, y + h, x, y + h, r);
            recCtx.arcTo(x, y + h, x, y, r);
            recCtx.arcTo(x, y, x + w, y, r);
            recCtx.closePath();
          }
          recCtx.fill();
          recCtx.fillStyle = '#ffffff';
          recCtx.fillText(pillText, width / 2, 45);

          recCtx.font = '800 14px system-ui, -apple-system, sans-serif';
          recCtx.fillStyle = darkBg ? 'rgba(255,255,255,0.62)' : 'rgba(23,25,35,0.48)';
          recCtx.fillText('CORTE EXATO · 50/50', width / 2, height - 28);
        }
      }

      ctx.restore();
    }

    function loop(now) {
      if (!lastTime) lastTime = now;
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      update(dt);
      draw();
      rafId = requestAnimationFrame(loop);
    }

    function init() {
      resize();
      createIdleShape();
      window.addEventListener('resize', resize);
      lastTime = performance.now();
      rafId = requestAnimationFrame(loop);
    }

    function destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    }

    return {
      init,
      destroy,
      setTheme,
      setAccessibility: (opts) => {
        a11y = Object.assign({}, a11y, opts);
      },
      getRecordCanvas: ensureRecCanvas,
      setRecording: (v) => {
        isRecording = !!v;
        if (isRecording) ensureRecCanvas();
      },
      start,
      revive,
      pause,
      resume,
      goMenu,
      revealZenIdeal,
      skipZenRound,
      getPhase: () => phase,
    };
  }

  window.CorteExato.createGame = createGame;
})();
