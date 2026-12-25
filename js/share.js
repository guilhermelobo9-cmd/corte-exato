(function () {
  window.CorteExato = window.CorteExato || {};

  function buildShareText(summary) {
    if (summary.mode === 'daily') {
      return [
        `CORTE EXATO #${summary.dailyNumber} 🔪`,
        `Precisão: ${summary.precisionPct}% | Rank ${summary.rank}`,
        `Pontuação: ${summary.score} pts (erro médio ${summary.avgErr}%)`,
        summary.emojis,
        `Consegue bater o meu olho?`,
      ].join('\n');
    }
    return [
      `CORTE EXATO 🔪`,
      `Fiz ${summary.score} pts (${summary.rounds} rodadas)!`,
      `Corte mais exato: Δ ${summary.bestErr}% | ${summary.perfects} perfeitos 💎`,
      `Acha que tem olho melhor que o meu?`,
    ].join('\n');
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function renderShareCardCanvas(summary) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Fundo editorial vibrante
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#111524');
    bg.addColorStop(0.55, '#1b1f36');
    bg.addColorStop(1, '#261830');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Brilhos decorativos
    const g1 = ctx.createRadialGradient(220, 220, 40, 220, 220, 460);
    g1.addColorStop(0, 'rgba(255, 77, 79, 0.32)');
    g1.addColorStop(1, 'rgba(255, 77, 79, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(860, 1080, 40, 860, 1080, 480);
    g2.addColorStop(0, 'rgba(0, 245, 212, 0.25)');
    g2.addColorStop(1, 'rgba(0, 245, 212, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    // Grade sutil
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 2;
    for (let x = 60; x < W; x += 60) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 60; y < H; y += 60) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Ícone 50/50 dividido
    ctx.save();
    ctx.translate(W / 2, 230);
    ctx.save();
    ctx.translate(-14, -8);
    ctx.fillStyle = '#ff4d4f';
    ctx.beginPath();
    ctx.arc(0, 0, 86, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(14, 8);
    ctx.fillStyle = '#00d2a8';
    ctx.beginPath();
    ctx.arc(0, 0, 86, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-28, -110);
    ctx.lineTo(28, 110);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('50', -48, -2);
    ctx.fillText('50', 48, 8);
    ctx.restore();

    // Título
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = '900 68px system-ui, -apple-system, sans-serif';
    ctx.fillText('CORTE EXATO', W / 2, 392);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '700 30px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      summary.mode === 'daily'
        ? `DESAFIO DIÁRIO #${summary.dailyNumber}`
        : 'DESAFIO INFINITO 50/50',
      W / 2,
      448
    );

    // Card central
    roundRect(ctx, 100, 520, W - 200, 560, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Score gigante
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(summary.mode === 'daily' ? 'PONTUAÇÃO DIÁRIA' : 'PONTUAÇÃO FINAL', W / 2, 598);

    const scoreGrad = ctx.createLinearGradient(300, 620, 780, 760);
    scoreGrad.addColorStop(0, '#ffd166');
    scoreGrad.addColorStop(1, '#ff7a59');
    ctx.fillStyle = scoreGrad;
    ctx.font = '900 156px system-ui, -apple-system, sans-serif';
    ctx.fillText(String(summary.score), W / 2, 725);

    if (summary.mode === 'daily' && summary.emojis) {
      ctx.font = '60px system-ui, "Segoe UI Emoji", sans-serif';
      ctx.fillText(summary.emojis, W / 2, 845);
    } else if (summary.isNewRecord) {
      roundRect(ctx, W / 2 - 200, 814, 400, 58, 29);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.fillStyle = '#171923';
      ctx.font = '900 28px system-ui, -apple-system, sans-serif';
      ctx.fillText('🏆 NOVO RECORDE', W / 2, 845);
    }

    // Mini métricas
    const stats = [
      { lbl: 'RODADAS', val: String(summary.rounds) },
      { lbl: 'ERRO MÉDIO', val: summary.avgErr !== null ? `${summary.avgErr}%` : '—' },
      { lbl: 'MAIS EXATO', val: summary.bestErr !== null ? `Δ ${summary.bestErr}%` : '—' },
      { lbl: 'PERFEITOS', val: String(summary.perfects) },
    ];
    const colW = (W - 260) / 2;
    stats.forEach((st, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const bx = 130 + col * (colW + 0) + col * 0;
      const gap = 24;
      const cardW = (W - 280 - gap) / 2;
      const x = 140 + col * (cardW + gap);
      const y = 900 + row * 92;
      roundRect(ctx, x, y, cardW, 74, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = '900 32px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.val, x + 24, y + 39);
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.textAlign = 'right';
      ctx.font = '700 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(st.lbl, x + cardW - 24, y + 39);
      void bx;
    });

    // Call to action
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px system-ui, -apple-system, sans-serif';
    ctx.fillText('Você consegue cortar 50.0% / 50.0%?', W / 2, 1185);
    ctx.fillStyle = '#00f5d4';
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText('CORTE EXATO · Jogue grátis no celular', W / 2, 1238);

    return canvas;
  }

  async function shareOrDownloadCard(summary) {
    const canvas = renderShareCardCanvas(summary);
    const filename = summary.mode === 'daily'
      ? `corte-exato-diario-${summary.dailyNumber}.png`
      : `corte-exato-${summary.score}pts.png`;

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return { ok: false, method: 'none' };

    const file = new File([blob], filename, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: 'Corte Exato',
          text: buildShareText(summary),
        });
        return { ok: true, method: 'share' };
      } catch (e) {
        if (e && e.name === 'AbortError') return { ok: false, method: 'cancel' };
      }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { ok: true, method: 'download' };
  }

  async function copyShareText(summary) {
    const text = buildShareText(summary);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fallback abaixo
      }
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }

  window.CorteExato.share = {
    buildShareText,
    shareOrDownloadCard,
    copyShareText,
  };
})();
