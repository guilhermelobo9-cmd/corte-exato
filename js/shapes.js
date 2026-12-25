(function () {
  window.CorteExato = window.CorteExato || {};

  // Gerador determinístico Mulberry32 para Desafio Diário
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hashString(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  // ---- Definições de caminhos geométricos no espaço normalizado [-100, 100] ----
  function makeRegularPolygon(sides, rx, ry, rotOffset = -Math.PI / 2) {
    const pts = [];
    for (let i = 0; i < sides; i++) {
      const a = rotOffset + (i * Math.PI * 2) / sides;
      pts.push([Math.cos(a) * rx, Math.sin(a) * ry]);
    }
    return (ctx) => {
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
    };
  }

  function traceRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function tracePoly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  const SHAPE_DEFS = [
    // Tier 1: Clássicas e super satisfatórias
    {
      id: 'circle',
      tier: 1,
      name: 'Círculo',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.arc(0, 0, 88, 0, Math.PI * 2);
        ctx.closePath();
      },
    },
    {
      id: 'square',
      tier: 1,
      name: 'Bloco',
      trace: (ctx) => traceRoundRect(ctx, -82, -82, 164, 164, 24),
    },
    {
      id: 'capsule',
      tier: 1,
      name: 'Cápsula',
      trace: (ctx) => traceRoundRect(ctx, -98, -56, 196, 112, 56),
    },
    {
      id: 'triangle',
      tier: 1,
      name: 'Triângulo',
      trace: makeRegularPolygon(3, 98, 98, -Math.PI / 2),
    },
    {
      id: 'diamond',
      tier: 1,
      name: 'Losango',
      trace: (ctx) => tracePoly(ctx, [[0, -96], [84, 0], [0, 96], [-84, 0]]),
    },
    {
      id: 'hex',
      tier: 1,
      name: 'Hexágono',
      trace: makeRegularPolygon(6, 92, 92, 0),
    },

    // Tier 2: Orgânicas & icônicas
    {
      id: 'heart',
      tier: 2,
      name: 'Coração',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.moveTo(0, 84);
        ctx.bezierCurveTo(-18, 66, -98, 16, -94, -36);
        ctx.bezierCurveTo(-90, -86, -30, -96, 0, -48);
        ctx.bezierCurveTo(30, -96, 90, -86, 94, -36);
        ctx.bezierCurveTo(98, 16, 18, 66, 0, 84);
        ctx.closePath();
      },
    },
    {
      id: 'star',
      tier: 2,
      name: 'Estrela',
      trace: (ctx) => {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 98 : 44;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          pts.push([Math.cos(a) * r, Math.sin(a) * r]);
        }
        tracePoly(ctx, pts);
      },
    },
    {
      id: 'drop',
      tier: 2,
      name: 'Gota',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.moveTo(0, -98);
        ctx.bezierCurveTo(34, -46, 86, -6, 82, 34);
        ctx.bezierCurveTo(78, 78, 42, 96, 0, 96);
        ctx.bezierCurveTo(-42, 96, -78, 78, -82, 34);
        ctx.bezierCurveTo(-86, -6, -34, -46, 0, -98);
        ctx.closePath();
      },
    },
    {
      id: 'trapezoid',
      tier: 2,
      name: 'Trapézio',
      trace: (ctx) => tracePoly(ctx, [[-56, -76], [56, -76], [100, 74], [-100, 74]]),
    },
    {
      id: 'cross',
      tier: 2,
      name: 'Cruz',
      trace: (ctx) => {
        const w = 34;
        const l = 92;
        tracePoly(ctx, [
          [-w, -l], [w, -l], [w, -w], [l, -w],
          [l, w], [w, w], [w, l], [-w, l],
          [-w, w], [-l, w], [-l, -w], [-w, -w],
        ]);
      },
    },
    {
      id: 'house',
      tier: 2,
      name: 'Casa',
      trace: (ctx) => tracePoly(ctx, [[0, -96], [94, -18], [72, -18], [72, 88], [-72, 88], [-72, -18], [-94, -18]]),
    },
    {
      id: 'arrow',
      tier: 2,
      name: 'Seta',
      trace: (ctx) => tracePoly(ctx, [[0, -96], [88, -6], [40, -6], [40, 92], [-40, 92], [-40, -6], [-88, -6]]),
    },
    {
      id: 'oval_tilted',
      tier: 2,
      name: 'Semente',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.ellipse(0, 0, 102, 62, 0, 0, Math.PI * 2);
        ctx.closePath();
      },
    },

    // Tier 3: Assimétricas, furadas e virais!
    {
      id: 'l_block',
      tier: 3,
      name: 'Peça L',
      trace: (ctx) => tracePoly(ctx, [[-76, -92], [-6, -92], [-6, 22], [84, 22], [84, 92], [-76, 92]]),
    },
    {
      id: 't_block',
      tier: 3,
      name: 'Peça T',
      trace: (ctx) => tracePoly(ctx, [[-94, -74], [94, -74], [94, -10], [34, -10], [34, 88], [-34, 88], [-34, -10], [-94, -10]]),
    },
    {
      id: 'crescent',
      tier: 3,
      name: 'Lua',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.arc(10, 0, 88, 0.32 * Math.PI, 1.68 * Math.PI, false);
        ctx.arc(46, 0, 68, 1.6 * Math.PI, 0.4 * Math.PI, true);
        ctx.closePath();
      },
    },
    {
      id: 'donut',
      tier: 3,
      name: 'Donut',
      evenodd: true,
      hasHole: true,
      trace: (ctx) => {
        ctx.beginPath();
        ctx.arc(0, 0, 92, 0, Math.PI * 2, false);
        ctx.moveTo(36, 0);
        ctx.arc(0, 0, 36, 0, Math.PI * 2, true);
        ctx.closePath();
      },
    },
    {
      id: 'bolt',
      tier: 3,
      name: 'Raio',
      trace: (ctx) => tracePoly(ctx, [[18, -98], [-64, 12], [-8, 12], [-26, 98], [68, -14], [10, -14]]),
    },
    {
      id: 'crown',
      tier: 3,
      name: 'Coroa',
      trace: (ctx) => tracePoly(ctx, [[-92, 74], [-96, -54], [-42, 6], [0, -78], [42, 6], [96, -54], [92, 74]]),
    },
    {
      id: 'asym_blob',
      tier: 3,
      name: 'Nugget',
      trace: (ctx) => tracePoly(ctx, [[-82, -48], [-12, -88], [64, -68], [98, 12], [58, 86], [-22, 76], [-92, 34]]),
    },
    {
      id: 'ghost',
      tier: 3,
      name: 'Fantasma',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.arc(0, -16, 72, Math.PI, 0, false);
        ctx.lineTo(72, 82);
        ctx.lineTo(44, 62);
        ctx.lineTo(22, 84);
        ctx.lineTo(0, 62);
        ctx.lineTo(-22, 84);
        ctx.lineTo(-44, 62);
        ctx.lineTo(-72, 82);
        ctx.closePath();
      },
    },
    {
      id: 'fish',
      tier: 3,
      name: 'Peixe',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.moveTo(94, 0);
        ctx.quadraticCurveTo(38, -76, -34, -44);
        ctx.lineTo(-96, -72);
        ctx.lineTo(-70, 0);
        ctx.lineTo(-96, 72);
        ctx.lineTo(-34, 44);
        ctx.quadraticCurveTo(38, 76, 94, 0);
        ctx.closePath();
      },
    },
    {
      id: 'bottle',
      tier: 3,
      name: 'Frasco',
      trace: (ctx) => tracePoly(ctx, [
        [-22, -96], [22, -96], [22, -46], [68, -6], [76, 56], [52, 92], [-52, 92], [-76, 56], [-68, -6], [-22, -46],
      ]),
    },
    {
      id: 'gem_cut',
      tier: 2,
      name: 'Joia',
      trace: (ctx) => tracePoly(ctx, [[-52, -78], [52, -78], [98, -18], [0, 96], [-98, -18]]),
    },
    {
      id: 'cake_slice',
      tier: 2,
      name: 'Bolo',
      trace: (ctx) => tracePoly(ctx, [[-94, -56], [42, -90], [96, -12], [96, 84], [-94, 84]]),
    },
    {
      id: 'popsicle',
      tier: 2,
      name: 'Picolé',
      trace: (ctx) => {
        ctx.beginPath();
        ctx.arc(0, -34, 58, Math.PI, 0, false);
        ctx.lineTo(58, 38);
        ctx.lineTo(18, 38);
        ctx.lineTo(18, 96);
        ctx.lineTo(-18, 96);
        ctx.lineTo(-18, 38);
        ctx.lineTo(-58, 38);
        ctx.closePath();
      },
    },
  ];

  // Paletas por tema
  const STUDIO_COLORS = [
    { fill: '#ff5a5f', fill2: '#ff8a65', rim: '#c9383c', spec: 'rgba(255,255,255,0.28)', core: '#ffe0d6' },
    { fill: '#00b894', fill2: '#38d9a9', rim: '#007f66', spec: 'rgba(255,255,255,0.25)', core: '#d8fff4' },
    { fill: '#4f46e5', fill2: '#818cf8', rim: '#3730a3', spec: 'rgba(255,255,255,0.26)', core: '#e4e7ff' },
    { fill: '#f59e0b', fill2: '#fbbf24', rim: '#b45309', spec: 'rgba(255,255,255,0.32)', core: '#fff5d1' },
    { fill: '#ec4899', fill2: '#f472b6', rim: '#be185d', spec: 'rgba(255,255,255,0.28)', core: '#ffe0f0' },
    { fill: '#06b6d4', fill2: '#38bdf8', rim: '#0e7490', spec: 'rgba(255,255,255,0.28)', core: '#d6f8ff' },
  ];

  const NEON_COLORS = [
    { fill: '#ff2e88', fill2: '#ff6ba9', rim: '#ff9ec8', glow: 'rgba(255,46,136,0.55)', core: '#240b1d' },
    { fill: '#00f5d4', fill2: '#6bfee8', rim: '#b8fff3', glow: 'rgba(0,245,212,0.52)', core: '#072220' },
    { fill: '#8b5cf6', fill2: '#b794f4', rim: '#e0ccff', glow: 'rgba(139,92,246,0.55)', core: '#17102c' },
    { fill: '#ffd166', fill2: '#ffe49e', rim: '#fff2cc', glow: 'rgba(255,209,102,0.5)', core: '#261e07' },
    { fill: '#38bdf8', fill2: '#7dd3fc', rim: '#d0f0ff', glow: 'rgba(56,189,248,0.52)', core: '#091f2c' },
  ];

  const GOLD_COLORS = [
    { fill: '#d4a33a', fill2: '#f5d477', rim: '#fff1bf', spec: 'rgba(255,255,255,0.38)', core: '#3c2c0b' },
    { fill: '#10b981', fill2: '#34d399', rim: '#a7f3d0', spec: 'rgba(255,255,255,0.3)', core: '#073629' },
    { fill: '#e11d48', fill2: '#fb7185', rim: '#fecdd3', spec: 'rgba(255,255,255,0.32)', core: '#3d0815' },
    { fill: '#2563eb', fill2: '#60a5fa', rim: '#bfdbfe', spec: 'rgba(255,255,255,0.34)', core: '#0b1e49' },
    { fill: '#e7e2d5', fill2: '#ffffff', rim: '#d4a33a', spec: 'rgba(255,255,255,0.45)', core: '#3c3932', marble: true },
  ];

  const FRUIT_STYLES = [
    // Frutas
    { id: 'watermelon', label: 'Melancia', fill: '#ff3b5c', fill2: '#ff6b81', rind: '#22c55e', pith: '#f6fff0', seed: '#1f2937' },
    { id: 'orange', label: 'Laranja', fill: '#fb8500', fill2: '#ffb703', rind: '#ea580c', pith: '#fff7ed', segments: true },
    { id: 'kiwi', label: 'Kiwi', fill: '#65a30d', fill2: '#a3e635', rind: '#78350f', pith: '#ecfccb', seed: '#1c1917', core: '#fef9c3' },
    { id: 'pitaya', label: 'Pitaya', fill: '#fff1f5', fill2: '#ffffff', rind: '#db2777', pith: '#f472b6', seed: '#18181b', denseSeeds: true },
    { id: 'lemon', label: 'Limão', fill: '#facc15', fill2: '#fef08a', rind: '#eab308', pith: '#fefce8', segments: true },
    // Comidas & Doces
    { id: 'pizza', label: 'Pizza', fill: '#f5b942', fill2: '#fbd06d', rind: '#c26b2a', pith: '#e11d48', pepperoni: true },
    { id: 'sushi', label: 'Sushi', fill: '#f8fafc', fill2: '#ffffff', rind: '#1f2937', pith: '#374151', salmon: true },
    { id: 'cheese', label: 'Queijo', fill: '#facc15', fill2: '#fde047', rind: '#d97706', pith: '#fef3c7', cheeseHoles: true },
    { id: 'donut_mix', label: 'Donut', fill: '#d69e66', fill2: '#e9bd8f', rind: '#a46b3b', pith: '#fbcfe8', icing: '#f472b6', sprinkles: true },
    { id: 'cake', label: 'Bolo', fill: '#fdf2f8', fill2: '#ffffff', rind: '#db2777', pith: '#fce7f3', cakeLayers: true },
    // Objetos ASMR & Luxo
    { id: 'goldbar', label: 'Ouro', fill: '#eab308', fill2: '#fef08a', rind: '#a16207', pith: '#fef9c3', metallic: true },
    { id: 'soap', label: 'Sabonete', fill: '#c4b5fd', fill2: '#e9d5ff', rind: '#8b5cf6', pith: '#f5f3ff', marbleSoap: true },
    { id: 'crystal', label: 'Cristal', fill: '#0ea5e9', fill2: '#7dd3fc', rind: '#0369a1', pith: '#e0f2fe', facets: true },
    { id: 'rainbow', label: 'Arco-íris', fill: '#ec4899', fill2: '#f472b6', rind: '#6366f1', pith: '#ffffff', rainbowStripes: true },
  ];

  const BAKERY_STYLES = [
    { id: 'donut', label: 'Glacê', fill: '#d69e66', fill2: '#e9bd8f', icing: '#f472b6', sprinkles: true },
    { id: 'pizza', label: 'Pizza', fill: '#f5b942', fill2: '#fbd06d', crust: '#c26b2a', pepperoni: true },
    { id: 'matcha', label: 'Matcha', fill: '#e6d3b3', fill2: '#f3e5cc', icing: '#65a30d', sprinkles: true },
    { id: 'berry', label: 'Choco', fill: '#5b3a29', fill2: '#7a4e37', icing: '#3b2216', sprinkles: true },
    { id: 'sushi', label: 'Salmão', fill: '#f8fafc', fill2: '#ffffff', crust: '#1f2937', salmon: true },
  ];

  // Offscreen canvas para gerar a máscara exata de cada forma
  const MASK_SIZE = 220;
  const MASK_HALF = MASK_SIZE / 2;
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = MASK_SIZE;
  maskCanvas.height = MASK_SIZE;
  const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

  function buildMaskPoints(shapeDef) {
    maskCtx.clearRect(0, 0, MASK_SIZE, MASK_SIZE);
    maskCtx.save();
    maskCtx.translate(MASK_HALF, MASK_HALF);
    shapeDef.trace(maskCtx);
    maskCtx.fillStyle = '#000';
    if (shapeDef.evenodd) maskCtx.fill('evenodd');
    else maskCtx.fill();
    maskCtx.restore();

    const img = maskCtx.getImageData(0, 0, MASK_SIZE, MASK_SIZE).data;
    const pts = [];
    // Amostragem de passo 2 -> ~4.000-7.000 pontos (precisão excelente e <0.25ms por corte!)
    const step = 2;
    let minX = MASK_HALF, maxX = -MASK_HALF, minY = MASK_HALF, maxY = -MASK_HALF;
    for (let y = 0; y < MASK_SIZE; y += step) {
      const rowOffset = y * MASK_SIZE * 4;
      for (let x = 0; x < MASK_SIZE; x += step) {
        if (img[rowOffset + x * 4 + 3] > 128) {
          const lx = x - MASK_HALF;
          const ly = y - MASK_HALF;
          pts.push(lx, ly);
          if (lx < minX) minX = lx;
          if (lx > maxX) maxX = lx;
          if (ly < minY) minY = ly;
          if (ly > maxY) maxY = ly;
        }
      }
    }
    return {
      coords: new Float32Array(pts),
      count: pts.length / 2,
      bounds: { minX, maxX, minY, maxY },
    };
  }

  const maskCache = {};
  function getMask(shapeDef) {
    if (!maskCache[shapeDef.id]) {
      maskCache[shapeDef.id] = buildMaskPoints(shapeDef);
    }
    return maskCache[shapeDef.id];
  }

  function pickStyle(themeId, rng, shapeId) {
    if (themeId === 'neon') return NEON_COLORS[Math.floor(rng() * NEON_COLORS.length)];
    if (themeId === 'gold') return GOLD_COLORS[Math.floor(rng() * GOLD_COLORS.length)];
    if (themeId === 'fruit') return FRUIT_STYLES[Math.floor(rng() * FRUIT_STYLES.length)];
    if (themeId === 'bakery') {
      if (shapeId === 'donut') return BAKERY_STYLES[0];
      return BAKERY_STYLES[Math.floor(rng() * BAKERY_STYLES.length)];
    }
    return STUDIO_COLORS[Math.floor(rng() * STUDIO_COLORS.length)];
  }

  function createRoundShape(opts) {
    const { round, mode, rng, themeId } = opts;
    // Escolhe tier conforme rodada
    let pool;
    if (mode === 'zen') {
      pool = SHAPE_DEFS;
    } else if (round <= 2) {
      pool = SHAPE_DEFS.filter((s) => s.tier === 1);
    } else if (round <= 5) {
      pool = SHAPE_DEFS.filter((s) => s.tier <= 2);
    } else {
      pool = SHAPE_DEFS;
    }
    const def = pool[Math.floor(rng() * pool.length)];
    const mask = getMask(def);
    const style = pickStyle(themeId, rng, def.id);

    // Alvo da rodada
    let targetA = 50;
    if (mode === 'daily') {
      const targets = [50, 50, 40, 50, 30, 50, 35];
      targetA = targets[(round - 1) % targets.length];
    } else if (mode === 'classic' && round >= 4) {
      const roll = rng();
      if (roll < 0.22) targetA = 30;
      else if (roll < 0.42) targetA = 40;
      else if (roll < 0.52 && round >= 8) targetA = 25;
      else targetA = 50;
    } else if (mode === 'zen' && round > 1 && round % 4 === 0) {
      targetA = rng() < 0.5 ? 30 : 40;
    }

    // Tolerância afunila com a rodada
    let tolerance = 10;
    if (mode === 'daily') {
      tolerance = 8;
    } else if (mode === 'zen') {
      tolerance = 8;
    } else {
      tolerance = Math.max(3.0, +(10 - (round - 1) * 0.55).toFixed(1));
    }

    // Rotação inicial e giro
    const initialRot = def.id === 'circle' || def.id === 'donut'
      ? 0
      : (rng() - 0.5) * (round <= 2 ? 0.5 : Math.PI * 1.4);
    let spinSpeed = 0;
    if (mode === 'classic' && round >= 6 && rng() < Math.min(0.65, 0.25 + round * 0.03)) {
      spinSpeed = (rng() < 0.5 ? 1 : -1) * (0.28 + Math.min(0.55, (round - 5) * 0.045));
    } else if (mode === 'daily' && round >= 5) {
      spinSpeed = (round % 2 === 0 ? 1 : -1) * 0.34;
    }

    // Núcleo proibido (evitar cortar!) em rodadas avançadas
    let hazard = null;
    const allowHazard =
      !def.hasHole &&
      ((mode === 'classic' && round >= 8 && targetA <= 40 && rng() < 0.55) ||
       (mode === 'daily' && round === 6));
    if (allowHazard) {
      // Coloca em um ponto dentro da máscara, afastado do centro
      let hx = 0, hy = 0;
      for (let attempt = 0; attempt < 25; attempt++) {
        const idx = Math.floor(rng() * mask.count) * 2;
        const px = mask.coords[idx];
        const py = mask.coords[idx + 1];
        const dist = Math.hypot(px, py);
        if (dist > 34 && dist < 64) {
          hx = px;
          hy = py;
          break;
        }
      }
      if (Math.hypot(hx, hy) > 20) {
        hazard = { x: hx, y: hy, r: 13 };
      }
    }

    // Sementes/confeitos determinísticos para frutas & padaria
    const decoSeed = Math.floor(rng() * 1e9);

    return {
      def,
      mask,
      style,
      themeId,
      targetA,
      targetB: 100 - targetA,
      tolerance,
      rot: initialRot,
      spinSpeed,
      hazard,
      decoSeed,
      scale: 1,
      x: 0,
      y: 0,
    };
  }

  // Converte ponto do mundo (canvas CSS px) para espaço local normalizado da forma
  function worldToLocal(shape, wx, wy) {
    const dx = wx - shape.x;
    const dy = wy - shape.y;
    const c = Math.cos(-shape.rot);
    const s = Math.sin(-shape.rot);
    return {
      x: (dx * c - dy * s) / shape.scale,
      y: (dx * s + dy * c) / shape.scale,
    };
  }

  function localToWorld(shape, lx, ly) {
    const c = Math.cos(shape.rot);
    const s = Math.sin(shape.rot);
    return {
      x: shape.x + (lx * c - ly * s) * shape.scale,
      y: shape.y + (lx * s + ly * c) * shape.scale,
    };
  }

  function evaluateCut(shape, p1World, p2World) {
    const a = worldToLocal(shape, p1World.x, p1World.y);
    const b = worldToLocal(shape, p2World.x, p2World.y);
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const len = Math.hypot(vx, vy);
    if (len < 12) return { valid: false };

    const nx = -vy / len;
    const ny = vx / len;
    const tx = vx / len;
    const ty = vy / len;

    const coords = shape.mask.coords;
    const total = shape.mask.count;

    let countA = 0, sumAx = 0, sumAy = 0;
    let countB = 0, sumBx = 0, sumBy = 0;
    let minProj = Infinity, maxProj = -Infinity;

    for (let i = 0; i < total; i++) {
      const px = coords[i * 2];
      const py = coords[i * 2 + 1];
      const rx = px - a.x;
      const ry = py - a.y;
      const side = rx * nx + ry * ny;
      if (side >= 0) {
        countA++;
        sumAx += px;
        sumAy += py;
      } else {
        countB++;
        sumBx += px;
        sumBy += py;
      }
      if (Math.abs(side) < 3.2) {
        const proj = rx * tx + ry * ty;
        if (proj < minProj) minProj = proj;
        if (proj > maxProj) maxProj = proj;
      }
    }

    // Não atravessou a forma
    if (countA === 0 || countB === 0) {
      return { valid: false };
    }

    const pctRawA = (countA / total) * 100;
    const pctRawB = 100 - pctRawA;
    // Ignora raspadas microscópicas acidentais
    if (pctRawA < 0.8 || pctRawB < 0.8) {
      return { valid: false };
    }

    // Centroides locais das duas metades
    const centALocal = { x: sumAx / countA, y: sumAy / countA };
    const centBLocal = { x: sumBx / countB, y: sumBy / countB };

    // Fallback seguro caso o corte seja muito próximo da borda
    if (maxProj === -Infinity) {
      const pMidA = (centALocal.x - a.x) * tx + (centALocal.y - a.y) * ty;
      const pMidB = (centBLocal.x - a.x) * tx + (centBLocal.y - a.y) * ty;
      minProj = Math.min(pMidA, pMidB);
      maxProj = Math.max(pMidA, pMidB);
    }

    // Alinha o lado menor ao targetA se targetA != 50 (justo em qualquer direção de corte!)
    const errDirect = Math.abs(pctRawA - shape.targetA);
    const errFlip = Math.abs(pctRawB - shape.targetA);
    const error = Math.min(errDirect, errFlip);

    // Pontos de entrada/saída no mundo para faíscas na borda
    const entryWorld = localToWorld(shape, a.x + tx * minProj, a.y + ty * minProj);
    const exitWorld = localToWorld(shape, a.x + tx * maxProj, a.y + ty * maxProj);

    // Checa colisão com núcleo proibido
    let hitHazard = false;
    if (shape.hazard) {
      const distLine = Math.abs((shape.hazard.x - a.x) * nx + (shape.hazard.y - a.y) * ny);
      const projH = (shape.hazard.x - a.x) * tx + (shape.hazard.y - a.y) * ty;
      if (distLine <= shape.hazard.r + 2.5 && projH >= minProj - 8 && projH <= maxProj + 8) {
        hitHazard = true;
      }
    }

    // Normal no mundo para separar as metades
    const c = Math.cos(shape.rot);
    const s = Math.sin(shape.rot);
    const worldNormal = {
      x: nx * c - ny * s,
      y: nx * s + ny * c,
    };

    const pctA = Math.round(pctRawA * 10) / 10;
    const pctB = Math.round((100 - pctA) * 10) / 10;

    // Lado que mais combina com targetA / targetB
    const matchTargetA = errDirect <= errFlip ? 'A' : 'B';

    return {
      valid: true,
      pctA,
      pctB,
      pctRawA,
      pctRawB,
      error: Math.round(error * 10) / 10,
      matchTargetA,
      hitHazard,
      localA: a,
      localB: b,
      localNormal: { x: nx, y: ny },
      localDir: { x: tx, y: ty },
      worldNormal,
      entryWorld,
      exitWorld,
      centAWorld: localToWorld(shape, centALocal.x, centALocal.y),
      centBWorld: localToWorld(shape, centBLocal.x, centBLocal.y),
    };
  }

  // Encontra a linha paralela que dá EXATAMENTE a proporção targetA
  function findIdealLine(shape, angleRad, targetPct) {
    // Normal perpendicular ao ângulo de corte
    const tx = Math.cos(angleRad);
    const ty = Math.sin(angleRad);
    // Converte direção do mundo para local
    const c = Math.cos(-shape.rot);
    const s = Math.sin(-shape.rot);
    const ltx = tx * c - ty * s;
    const lty = tx * s + ty * c;
    const lnx = -lty;
    const lny = ltx;

    const coords = shape.mask.coords;
    const total = shape.mask.count;

    function fractionAbove(offset) {
      let cnt = 0;
      for (let i = 0; i < total; i++) {
        const d = coords[i * 2] * lnx + coords[i * 2 + 1] * lny;
        if (d >= offset) cnt++;
      }
      return (cnt / total) * 100;
    }

    let lo = -110;
    let hi = 110;
    for (let it = 0; it < 14; it++) {
      const mid = (lo + hi) * 0.5;
      if (fractionAbove(mid) > targetPct) lo = mid;
      else hi = mid;
    }
    const bestOffset = (lo + hi) * 0.5;
    const cx = lnx * bestOffset;
    const cy = lny * bestOffset;
    const p1 = localToWorld(shape, cx - ltx * 135, cy - lty * 135);
    const p2 = localToWorld(shape, cx + ltx * 135, cy + lty * 135);
    return { p1, p2 };
  }

  // Renderização rica e temática da forma no espaço local [-100, 100]
  function drawShapeArtwork(ctx, shape, opts = {}) {
    const { def, style, themeId, decoSeed } = shape;
    const rng = mulberry32(decoSeed);

    ctx.save();
    def.trace(ctx);

    if (themeId === 'neon') {
      const grad = ctx.createLinearGradient(-85, -85, 85, 85);
      grad.addColorStop(0, style.core);
      grad.addColorStop(1, style.fill);
      ctx.save();
      ctx.shadowColor = style.glow;
      ctx.shadowBlur = opts.noShadow ? 0 : 24;
      ctx.fillStyle = grad;
      if (def.evenodd) ctx.fill('evenodd'); else ctx.fill();
      ctx.restore();

      // Clip interior para grade/detalhe cyber
      ctx.save();
      if (def.evenodd) ctx.clip('evenodd'); else ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1.5;
      for (let i = -90; i <= 90; i += 22) {
        ctx.beginPath();
        ctx.moveTo(i, -110);
        ctx.lineTo(i + 26, 110);
        ctx.stroke();
      }
      ctx.restore();

      def.trace(ctx);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = style.rim;
      ctx.stroke();
    } else if (themeId === 'fruit') {
      // Polpa + casca + sementes/gomos!
      const grad = ctx.createRadialGradient(-20, -24, 12, 0, 0, 104);
      grad.addColorStop(0, style.fill2);
      grad.addColorStop(1, style.fill);
      ctx.fillStyle = grad;
      if (def.evenodd) ctx.fill('evenodd'); else ctx.fill();

      ctx.save();
      if (def.evenodd) ctx.clip('evenodd'); else ctx.clip();

      if (style.segments) {
        // Gomos de laranja/limão
        ctx.strokeStyle = style.pith;
        ctx.lineWidth = 5;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * 110, Math.sin(a) * 110);
          ctx.stroke();
        }
        ctx.fillStyle = style.pith;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
      } else if (style.id === 'kiwi') {
        ctx.fillStyle = style.core;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = style.seed;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI * 2) / 16 + rng() * 0.1;
          const r = 38 + rng() * 6;
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * r, Math.sin(a) * r, 3.6, 2, a, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (style.denseSeeds) {
        ctx.fillStyle = style.seed;
        for (let i = 0; i < 36; i++) {
          const sx = (rng() - 0.5) * 165;
          const sy = (rng() - 0.5) * 165;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (style.pepperoni) {
        for (let i = 0; i < 9; i++) {
          const px = (rng() - 0.5) * 124;
          const py = (rng() - 0.5) * 124;
          ctx.fillStyle = '#b91c1c';
          ctx.beginPath(); ctx.arc(px, py, 14, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(px - 2, py - 2, 10, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#16a34a';
        for (let i = 0; i < 5; i++) {
          ctx.save();
          ctx.translate((rng() - 0.5) * 112, (rng() - 0.5) * 112);
          ctx.rotate(rng() * Math.PI);
          ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
      } else if (style.salmon) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath(); ctx.arc(0, 0, 46, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath(); ctx.arc(-18, -14, 15, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath(); ctx.arc(16, 12, 14, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath(); ctx.arc(-2, 18, 11, 0, Math.PI * 2); ctx.fill();
      } else if (style.cheeseHoles) {
        for (let i = 0; i < 11; i++) {
          const hx = (rng() - 0.5) * 140;
          const hy = (rng() - 0.5) * 140;
          const hr = 7 + rng() * 14;
          ctx.fillStyle = '#d97706';
          ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#b45309';
          ctx.beginPath(); ctx.arc(hx - 2, hy - 2, hr * 0.72, 0, Math.PI * 2); ctx.fill();
        }
      } else if (style.sprinkles) {
        ctx.fillStyle = style.icing;
        ctx.beginPath(); ctx.arc(0, 0, 74, 0, Math.PI * 2); ctx.fill();
        const spCols = ['#fbbf24', '#38bdf8', '#f43f5e', '#34d399', '#ffffff'];
        for (let i = 0; i < 26; i++) {
          const a = rng() * Math.PI * 2;
          const r = 14 + rng() * 52;
          ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r); ctx.rotate(rng() * Math.PI);
          ctx.fillStyle = spCols[i % spCols.length];
          ctx.fillRect(-6, -2.2, 12, 4.4);
          ctx.restore();
        }
      } else if (style.cakeLayers) {
        const bands = ['#5b3a29', '#fda4af', '#fef3c7', '#5b3a29', '#fb7185', '#fef9c3'];
        const bh = 210 / bands.length;
        bands.forEach((c, idx) => {
          ctx.fillStyle = c;
          ctx.fillRect(-120, -105 + idx * bh, 240, bh + 1);
        });
      } else if (style.metallic) {
        const shine = ctx.createLinearGradient(-110, -110, 110, 110);
        shine.addColorStop(0, 'rgba(255,255,255,0.55)');
        shine.addColorStop(0.28, 'rgba(255,255,255,0.0)');
        shine.addColorStop(0.55, 'rgba(255,255,255,0.38)');
        shine.addColorStop(1, 'rgba(120,53,15,0.28)');
        ctx.fillStyle = shine;
        ctx.fillRect(-120, -120, 240, 240);
        ctx.strokeStyle = 'rgba(161, 98, 7, 0.45)';
        ctx.lineWidth = 4;
        ctx.strokeRect(-54, -34, 108, 68);
      } else if (style.marbleSoap) {
        const cols = ['#a78bfa', '#5eead4', '#f9a8d4', '#ede9fe'];
        for (let i = 0; i < 6; i++) {
          ctx.strokeStyle = cols[i % cols.length];
          ctx.lineWidth = 10 + (i % 2) * 6;
          ctx.beginPath();
          ctx.moveTo(-120, -90 + i * 36);
          ctx.bezierCurveTo(-40, -60 + i * 30, 30, -110 + i * 38, 120, -70 + i * 32);
          ctx.stroke();
        }
      } else if (style.facets) {
        const fCols = ['rgba(255,255,255,0.38)', 'rgba(14,165,233,0.45)', 'rgba(56,189,248,0.35)', 'rgba(3,105,161,0.32)'];
        for (let i = 0; i < 6; i++) {
          const a0 = (i * Math.PI) / 3;
          const a1 = ((i + 1) * Math.PI) / 3;
          ctx.fillStyle = fCols[i % fCols.length];
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a0) * 140, Math.sin(a0) * 140);
          ctx.lineTo(Math.cos(a1) * 140, Math.sin(a1) * 140);
          ctx.closePath(); ctx.fill();
        }
      } else if (style.rainbowStripes) {
        const rb = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'];
        const sh = 210 / rb.length;
        ctx.save(); ctx.rotate(-0.35);
        rb.forEach((c, idx) => { ctx.fillStyle = c; ctx.fillRect(-160, -105 + idx * sh, 320, sh + 2); });
        ctx.restore();
      } else {
        // Sementes de melancia
        ctx.fillStyle = style.seed;
        for (let i = 0; i < 14; i++) {
          const a = (i * Math.PI * 2) / 14 + rng() * 0.15;
          const r = 28 + rng() * 34;
          ctx.save();
          ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
          ctx.rotate(a + Math.PI / 2);
          ctx.beginPath();
          ctx.ellipse(0, 0, 3.2, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();

      // Parte branca + casca
      def.trace(ctx);
      ctx.lineWidth = 14;
      ctx.strokeStyle = style.pith;
      ctx.stroke();
      def.trace(ctx);
      ctx.lineWidth = 7;
      ctx.strokeStyle = style.rind;
      ctx.stroke();
    } else if (themeId === 'bakery') {
      const grad = ctx.createRadialGradient(-24, -24, 14, 0, 0, 108);
      grad.addColorStop(0, style.fill2);
      grad.addColorStop(1, style.fill);
      ctx.fillStyle = grad;
      if (def.evenodd) ctx.fill('evenodd'); else ctx.fill();

      ctx.save();
      if (def.evenodd) ctx.clip('evenodd'); else ctx.clip();
      if (style.pepperoni) {
        for (let i = 0; i < 10; i++) {
          const px = (rng() - 0.5) * 128;
          const py = (rng() - 0.5) * 128;
          ctx.fillStyle = '#c0392b';
          ctx.beginPath();
          ctx.arc(px, py, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e74c3c';
          ctx.beginPath();
          ctx.arc(px - 2, py - 2, 10, 0, Math.PI * 2);
          ctx.fill();
        }
        // Folhas de manjericão
        ctx.fillStyle = '#22c55e';
        for (let i = 0; i < 5; i++) {
          const bx = (rng() - 0.5) * 110;
          const by = (rng() - 0.5) * 110;
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(rng() * Math.PI);
          ctx.beginPath();
          ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (style.salmon) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(-18, -14, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(16, 12, 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (style.sprinkles) {
        ctx.fillStyle = style.icing;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.fill();
        const spColors = ['#fbbf24', '#38bdf8', '#f43f5e', '#34d399', '#ffffff'];
        for (let i = 0; i < 26; i++) {
          const a = rng() * Math.PI * 2;
          const r = 16 + rng() * 52;
          ctx.save();
          ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
          ctx.rotate(rng() * Math.PI);
          ctx.fillStyle = spColors[i % spColors.length];
          ctx.fillRect(-6, -2.2, 12, 4.4);
          ctx.restore();
        }
      }
      ctx.restore();

      def.trace(ctx);
      ctx.lineWidth = 6;
      ctx.strokeStyle = style.crust || '#9c6644';
      ctx.stroke();
    } else if (themeId === 'gold') {
      const grad = ctx.createLinearGradient(-90, -90, 90, 90);
      grad.addColorStop(0, style.fill2);
      grad.addColorStop(0.45, style.fill);
      grad.addColorStop(1, style.core);
      ctx.fillStyle = grad;
      if (def.evenodd) ctx.fill('evenodd'); else ctx.fill();

      ctx.save();
      if (def.evenodd) ctx.clip('evenodd'); else ctx.clip();
      if (style.marble) {
        ctx.strokeStyle = 'rgba(180, 142, 58, 0.35)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 5; i++) {
          ctx.beginPath();
          ctx.moveTo(-110, -80 + i * 38);
          ctx.bezierCurveTo(-40, -60 + i * 30, 30, -10 + i * 25, 110, -40 + i * 40);
          ctx.stroke();
        }
      }
      // Reflexo metálico diagonal
      const gloss = ctx.createLinearGradient(-90, -90, 40, 40);
      gloss.addColorStop(0, 'rgba(255,255,255,0.42)');
      gloss.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      ctx.fillStyle = gloss;
      ctx.fillRect(-110, -110, 220, 220);
      ctx.restore();

      def.trace(ctx);
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = style.rim;
      ctx.stroke();
    } else {
      // Tema Estúdio (argila minimalista tátil!)
      const grad = ctx.createLinearGradient(-76, -86, 76, 86);
      grad.addColorStop(0, style.fill2);
      grad.addColorStop(1, style.fill);
      ctx.fillStyle = grad;
      if (def.evenodd) ctx.fill('evenodd'); else ctx.fill();

      // Brilho suave superior + textura pontilhada sutil
      ctx.save();
      if (def.evenodd) ctx.clip('evenodd'); else ctx.clip();
      ctx.fillStyle = style.spec;
      ctx.beginPath();
      ctx.ellipse(-28, -42, 68, 38, -0.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 12; i++) {
        ctx.beginPath();
        ctx.arc((rng() - 0.5) * 160, (rng() - 0.5) * 160, 2 + rng() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      def.trace(ctx);
      ctx.lineWidth = 4;
      ctx.strokeStyle = style.rim;
      ctx.stroke();
    }

    // Desenha núcleo proibido se existir
    if (shape.hazard && !opts.hideHazard) {
      const h = shape.hazard;
      ctx.save();
      ctx.translate(h.x, h.y);
      // Halo pulsante
      const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.14;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, h.r * 1.5 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Esfera
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, 0, h.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      // X branco
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4.5, -4.5); ctx.lineTo(4.5, 4.5);
      ctx.moveTo(4.5, -4.5); ctx.lineTo(-4.5, 4.5);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  window.CorteExato.shapes = {
    SHAPE_DEFS,
    mulberry32,
    hashString,
    pickStyle,
    createRoundShape,
    evaluateCut,
    findIdealLine,
    drawShapeArtwork,
    worldToLocal,
    localToWorld,
  };
})();
