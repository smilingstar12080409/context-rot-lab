/**
 * VisualEngine Lab — Episode A7: Context Rot Lab Controller & 60fps Canvas Renderer
 * Supports:
 *   - Interactive dragging of the EUR Rule Needle directly on both canvases
 *   - 5 animated story presets (1-5 keys) + F1-F4 Director Camera Focus + R Clean Record + V 9:16 Shorts
 *   - Smooth tweening API (window.ContextLabDirector) for deterministic Playwright broadcast capture
 */
(() => {
  'use strict';

  const Engine = window.ContextRotEngine;
  const Sfx = window.ContextLabSfx;

  const state = {
    contextK: 2,
    needlePos: 0.08,
    distractors: 0,
    coherentHaystack: true,
    preset: 1,
    focusMode: 'none', // none | attention | curve | output
    verticalMode: false,
    cleanMode: false,
    paused: false,
    lastStatus: 'ok',
    dragging: false,
    t: 0,
    tween: null,
  };

  const STORY_META = {
    1: {
      kicker: 'CHAPTER 01 · THE 128K ILLUSION',
      headline: '128K Tokens In — Why One Clear Rule Silently Breaks',
      sub: 'No crash. No overflow. Stretch the chat and watch the output flip from EUR (€) to USD ($).',
      v1: 'WHY AI GETS DUMBER',
      v2: 'IN LONG CHATS',
    },
    2: {
      kicker: 'CHAPTER 02 · FIXED 100% SOFTMAX BUDGET & ATTENTION SINKS',
      headline: 'Every Token Fights Over One Fixed 100% Attention Pie',
      sub: 'Extra chat tokens dilute the rule into a hairline — while Attention Sinks absorb ~30% up front.',
      v1: '100% SOFTMAX BUDGET',
      v2: 'DILUTED BY NOISE',
    },
    3: {
      kicker: 'CHAPTER 03 · LOST IN THE MIDDLE (STANFORD U-CURVE)',
      headline: 'Same 64K Chat — Drag the Rule to the Middle and Watch It Plunge',
      sub: 'Accuracy drops >20 percentage points in the middle valley, then snaps back at the end.',
      v1: 'LOST IN THE MIDDLE',
      v2: '23-POINT ACCURACY DROP',
    },
    4: {
      kicker: 'CHAPTER 04 · CHROMA DISTRACTOR TRAP (18 FRONTIER MODELS)',
      headline: '4 Outdated USD Turns Hijack Over Half the Softmax Budget',
      sub: 'Coherent old chat history rots models faster than random text because distractors look like truth.',
      v1: '4 OLD USD TURNS',
      v2: 'HIJACK 59% ATTENTION',
    },
    5: {
      kicker: 'CHAPTER 05 · CONTEXT ENGINEERING (COMPACT, PRUNE & PIN)',
      headline: 'Prune Distractors, Compact to 4K, Pin Rule to the Edge',
      sub: 'Bigger windows do not beat Softmax math — cleaner context snaps recall straight back to 96%.',
      v1: 'COMPACT & PIN FIX',
      v2: 'RECALL SNAPS TO 96%',
    },
  };

  // DOM References
  const el = {
    storyKicker: document.getElementById('storyKicker'),
    storyHeadline: document.getElementById('storyHeadline'),
    storySub: document.getElementById('storySub'),
    windowPill: document.getElementById('windowPill'),
    budgetSummary: document.getElementById('budgetSummary'),
    segSink: document.getElementById('segSink'),
    segNeedle: document.getElementById('segNeedle'),
    segDist: document.getElementById('segDist'),
    segNoise: document.getElementById('segNoise'),
    curveMeta: document.getElementById('curveMeta'),
    verdictPill: document.getElementById('verdictPill'),
    recallBox: document.getElementById('recallBox'),
    recallNum: document.getElementById('recallNum'),
    outputStatusTag: document.getElementById('outputStatusTag'),
    jsonCurrency: document.getElementById('jsonCurrency'),
    formulaMain: document.getElementById('formulaMain'),
    mNeedle: document.getElementById('mNeedle'),
    mSink: document.getElementById('mSink'),
    mDist: document.getElementById('mDist'),
    mNoise: document.getElementById('mNoise'),
    sliderContext: document.getElementById('sliderContext'),
    sliderDepth: document.getElementById('sliderDepth'),
    sliderDist: document.getElementById('sliderDist'),
    valContext: document.getElementById('valContext'),
    valDepth: document.getElementById('valDepth'),
    valDist: document.getElementById('valDist'),
    btnCoherent: document.getElementById('btnCoherent'),
    btnCompact: document.getElementById('btnCompact'),
    btnFocus: document.getElementById('btnFocus'),
    btnVertical: document.getElementById('btnVertical'),
    btnClean: document.getElementById('btnClean'),
    presetBtns: Array.from(document.querySelectorAll('.preset-btn')),
    canvasMain: document.getElementById('attentionCanvas'),
    canvasCurve: document.getElementById('uCurveCanvas'),
    canvasVert: document.getElementById('attentionCanvasVertical'),
    // Vertical DOM
    vTitle1: document.getElementById('vTitle1'),
    vTitle2: document.getElementById('vTitle2'),
    vHeroCard: document.getElementById('vHeroCard'),
    vCtxBadge: document.getElementById('vCtxBadge'),
    vDistBadge: document.getElementById('vDistBadge'),
    vSegSink: document.getElementById('vSegSink'),
    vSegNeedle: document.getElementById('vSegNeedle'),
    vSegDist: document.getElementById('vSegDist'),
    vSegNoise: document.getElementById('vSegNoise'),
    vOutVal: document.getElementById('vOutVal'),
    vRecallCard: document.getElementById('vRecallCard'),
    vRecallPct: document.getElementById('vRecallPct'),
  };

  function depthRegionLabel(pos) {
    if (pos <= 0.22) return 'Start · Primacy';
    if (pos >= 0.78) return 'End · Recency';
    return 'Middle · Valley';
  }

  function resizeCanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return null;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: rect.width, h: rect.height };
  }

  function updateDOM(res) {
    // Window pill
    const tokStr = `${Math.round(res.contextK)},000 / 1,000,000 tok`;
    el.windowPill.textContent = tokStr;

    // Budget bar
    const pSink = res.shares.sink * 100;
    const pNeedle = res.shares.needle * 100;
    const pDist = res.shares.distractor * 100;
    const pNoise = Math.max(0, 100 - pSink - pNeedle - pDist);

    el.segSink.style.width = `${pSink.toFixed(1)}%`;
    el.segSink.textContent = pSink >= 10 ? `Sink ${Math.round(pSink)}%` : '';
    el.segNeedle.style.width = `${pNeedle.toFixed(1)}%`;
    el.segNeedle.textContent = pNeedle >= 9 ? `Rule ${Math.round(pNeedle)}%` : (pNeedle >= 4 ? `${Math.round(pNeedle)}%` : '');
    el.segDist.style.width = `${pDist.toFixed(1)}%`;
    el.segDist.textContent = pDist >= 10 ? `Distractors ${Math.round(pDist)}%` : '';
    el.segNoise.style.width = `${pNoise.toFixed(1)}%`;
    el.segNoise.textContent = pNoise >= 11 ? `Noise ${Math.round(pNoise)}%` : '';

    el.budgetSummary.textContent =
      `Rule ${res.mathProof.needleExpRatio}% · Sink ${res.mathProof.sinkPct}% · Dist ${res.mathProof.distractorPct}% · Noise ${res.mathProof.noisePct}%`;

    // Curve meta
    el.curveMeta.textContent = `RULE DEPTH: ${res.needlePct}% (${depthRegionLabel(res.needlePos).toUpperCase()})`;

    // Inspector verdict + recall + JSON
    el.verdictPill.textContent = res.verdictText;
    el.verdictPill.className = `verdict-pill ${res.status}`;
    el.recallBox.className = `recall-box ${res.status}`;
    el.recallNum.textContent = `${res.recallPct}%`;

    if (res.status === 'fail') {
      el.outputStatusTag.textContent = '✕ SILENT HALLUCINATION';
      el.outputStatusTag.style.color = '#f87171';
      el.jsonCurrency.textContent = '"USD ($)"';
      el.jsonCurrency.className = 'json-val-fail';
    } else {
      el.outputStatusTag.textContent = res.status === 'warn' ? '⚠ FRAGILE PASS' : '✓ RULE FOLLOWED';
      el.outputStatusTag.style.color = res.status === 'warn' ? '#fbbf24' : '#34d399';
      el.jsonCurrency.textContent = '"EUR (€)"';
      el.jsonCurrency.className = 'json-val-ok';
    }

    // Live Softmax formula proof
    el.formulaMain.textContent = `α(Rule) = e^${res.mathProof.needleLogit} / Σ e^sⱼ = ${res.mathProof.needleExpRatio}%`;
    el.mNeedle.textContent = `${res.mathProof.needleExpRatio}%`;
    el.mSink.textContent = `${res.mathProof.sinkPct}%`;
    el.mDist.textContent = `${res.mathProof.distractorPct}%`;
    el.mNoise.textContent = `${res.mathProof.noisePct}%`;

    // Sync sliders & labels
    el.sliderContext.value = String(Math.round(res.contextK));
    el.valContext.textContent = `${Math.round(res.contextK)}K tokens`;
    el.sliderDepth.value = String(res.needlePct);
    el.valDepth.textContent = `${res.needlePct}% (${depthRegionLabel(res.needlePos)})`;
    el.sliderDist.value = String(res.distractors);
    el.valDist.textContent = `${res.distractors} distractor${res.distractors === 1 ? '' : 's'}`;

    el.btnCoherent.textContent = res.coherent ? 'Haystack: Coherent' : 'Haystack: Shuffled';
    el.btnCoherent.classList.toggle('active-toggle', res.coherent);

    // Vertical stage sync
    el.vCtxBadge.textContent = `CONTEXT: ${Math.round(res.contextK)}K TOKENS`;
    el.vDistBadge.textContent = res.distractors > 0
      ? `${res.distractors} USD DISTRACTORS`
      : `DEPTH: ${res.needlePct}%`;
    el.vHeroCard.className = `v-hero-card ${res.status}`;
    el.vTitle2.className = `v-title-2 ${res.status}`;

    el.vSegSink.style.width = `${pSink.toFixed(1)}%`;
    el.vSegSink.textContent = pSink >= 14 ? `SINK ${Math.round(pSink)}%` : '';
    el.vSegNeedle.style.width = `${pNeedle.toFixed(1)}%`;
    el.vSegNeedle.textContent = pNeedle >= 14 ? `RULE ${Math.round(pNeedle)}%` : (pNeedle >= 6 ? `${Math.round(pNeedle)}%` : '');
    el.vSegDist.style.width = `${pDist.toFixed(1)}%`;
    el.vSegDist.textContent = pDist >= 14 ? `USD ${Math.round(pDist)}%` : '';
    el.vSegNoise.style.width = `${pNoise.toFixed(1)}%`;
    el.vSegNoise.textContent = pNoise >= 18 ? `NOISE ${Math.round(pNoise)}%` : '';

    if (res.status === 'fail') {
      el.vOutVal.textContent = '✕ "USD ($)"';
      el.vOutVal.className = 'v-out-val fail';
    } else {
      el.vOutVal.textContent = '✓ "EUR (€)"';
      el.vOutVal.className = 'v-out-val';
    }
    el.vRecallCard.className = `v-recall-card ${res.status}`;
    el.vRecallPct.textContent = `${res.recallPct}%`;

    // Trigger subtle audio feedback on state flip
    if (state.lastStatus !== res.status) {
      if (res.status === 'fail') Sfx.playRotDrop();
      else if (state.lastStatus === 'fail' && res.status === 'ok') Sfx.playRecover();
      state.lastStatus = res.status;
    }
  }

  /**
   * Draw the Context Window Ribbon & Curved Softmax Attention Beams
   * Works cleanly for both 16:9 Main Canvas and 9:16 Vertical Canvas!
   */
  function drawAttentionMicroscope(canvas, res, compact) {
    const info = resizeCanvas(canvas);
    if (!info) return;
    const { ctx, w, h } = info;
    ctx.clearRect(0, 0, w, h);

    const padX = compact ? 16 : 28;
    const usableW = w - padX * 2;
    const ribbonY = compact ? h * 0.64 : h * 0.68;
    const ribbonH = compact ? 36 : 46;
    const queryX = w - padX - (compact ? 28 : 44);
    const queryY = compact ? 30 : 38;

    // Subtle horizontal architectural grid lines
    ctx.strokeStyle = 'rgba(17, 19, 21, 0.045)';
    ctx.lineWidth = 1;
    for (let gy = 26; gy < ribbonY - 8; gy += 32) {
      ctx.beginPath();
      ctx.moveTo(padX, gy);
      ctx.lineTo(w - padX, gy);
      ctx.stroke();
    }

    const n = res.bins.length;
    const gap = compact ? 2 : 3;
    const binW = (usableW - gap * (n - 1)) / n;

    // Density cue: subtle scale bar under ribbon showing 2K -> 128K expansion
    const fillRatio = Math.min(1, Math.log2(res.contextK / 2 + 1) / Math.log2(65));

    // 1) Draw Curved Softmax Attention Beams from Query (top-right) -> each bin
    for (let i = 0; i < n; i++) {
      const b = res.bins[i];
      const bx = padX + i * (binW + gap) + binW / 2;
      const by = ribbonY;

      let stroke = 'rgba(148, 163, 184, 0.22)';
      let lw = Math.max(0.7, b.weight * (compact ? 18 : 26));
      let arcBoost = 0.22;

      if (b.kind === 'sink') {
        stroke = `rgba(51, 65, 85, ${Math.min(0.72, 0.24 + b.weight * 1.4)})`;
        lw = Math.max(1.8, Math.min(compact ? 7 : 10, b.weight * (compact ? 22 : 32)));
        arcBoost = 0.42;
      } else if (b.kind === 'needle') {
        const strong = b.weight > 0.2;
        stroke = strong ? 'rgba(4, 120, 87, 0.92)' : 'rgba(4, 120, 87, 0.55)';
        lw = Math.max(2.0, Math.min(compact ? 11 : 16, b.weight * (compact ? 26 : 36)));
        arcBoost = 0.34;
      } else if (b.kind === 'distractor') {
        stroke = 'rgba(217, 119, 6, 0.88)';
        lw = Math.max(2.2, Math.min(compact ? 9 : 13, b.weight * (compact ? 30 : 42)));
        arcBoost = 0.28;
      } else {
        // Draw noise strands smoothly proportional to context length
        if (i % 2 === 1 && res.contextK < 16) continue;
        stroke = `rgba(133, 140, 150, ${(0.08 + 0.26 * fillRatio).toFixed(2)})`;
        lw = 0.8 + 0.9 * fillRatio;
      }

      const cpX = (bx + queryX) * 0.5;
      const cpY = Math.min(queryY + 12, ribbonY - (ribbonY - queryY) * (0.55 + arcBoost));

      ctx.beginPath();
      ctx.moveTo(queryX, queryY + 14);
      ctx.quadraticCurveTo(cpX, cpY, bx, by);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      ctx.stroke();

      // Animated traveling photon pulse along key beams (Needle, Distractors, Sink)
      if (b.kind === 'needle' || b.kind === 'distractor' || (b.kind === 'sink' && i === 0)) {
        const speed = b.kind === 'needle' ? 0.58 : (b.kind === 'distractor' ? 0.68 : 0.35);
        const phase = (state.t * speed + i * 0.19) % 1;
        // Quadratic Bezier point at u = phase (from Query -> Token)
        const u = phase;
        const inv = 1 - u;
        const px = inv * inv * queryX + 2 * inv * u * cpX + u * u * bx;
        const py = inv * inv * (queryY + 14) + 2 * inv * u * cpY + u * u * by;

        ctx.beginPath();
        ctx.arc(px, py, b.kind === 'needle' ? (compact ? 4 : 5.2) : (compact ? 3.2 : 4), 0, Math.PI * 2);
        ctx.fillStyle = b.kind === 'needle' ? '#047857' : (b.kind === 'distractor' ? '#d97706' : '#334155');
        ctx.fill();
      }
    }

    // 2) Draw Query Node pill (top-right)
    const qPillW = compact ? 132 : 196;
    const qPillH = compact ? 26 : 32;
    const qLeft = Math.min(w - padX - qPillW, queryX - qPillW * 0.72);
    roundRect(ctx, qLeft, queryY - qPillH / 2 + 4, qPillW, qPillH, 999);
    ctx.fillStyle = '#111315';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 ${compact ? 10 : 11.5}px "JetBrains Mono", Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(compact ? 'QUERY: BILLING?' : 'QUERY: "CURRENCY?"', qLeft + qPillW / 2, queryY + 4);

    // 3) Draw the 48-bin Context Ribbon
    for (let i = 0; i < n; i++) {
      const b = res.bins[i];
      const x = padX + i * (binW + gap);
      let fill = '#e7e4dc';
      let border = '#d5d1c7';

      if (b.kind === 'sink') {
        fill = '#334155';
        border = '#1e293b';
      } else if (b.kind === 'needle') {
        fill = '#047857';
        border = '#065f46';
      } else if (b.kind === 'distractor') {
        fill = '#f59e0b';
        border = '#b45309';
      } else {
        // Subtle shade variation for chat noise density
        const dense = 236 - Math.round(fillRatio * 24) - (i % 3) * 4;
        fill = `rgb(${dense}, ${dense - 3}, ${dense - 9})`;
      }

      const extraH = (b.kind === 'needle' || b.kind === 'distractor') ? (compact ? 8 : 10) : 0;
      roundRect(ctx, x, ribbonY - extraH / 2, binW, ribbonH + extraH, compact ? 3 : 4);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = (b.kind === 'needle') ? 2 : 1;
      ctx.stroke();
    }

    // 4) Callout Tags anchored cleanly with ZERO overlap at any needle depth (4%..96%)
    // Sink tag sits cleanly ABOVE the left Sink bars
    const sinkX = padX + binW;
    drawTag(ctx, sinkX, ribbonY - (compact ? 19 : 22), `SINK ${Math.round(res.shares.sink * 100)}%`, '#334155', '#ffffff', compact ? 9.5 : 11, 'left');

    // Needle tag sits cleanly BELOW the emerald Needle bar
    const needleX = padX + res.needleBin * (binW + gap) + binW / 2;
    const nLabel = compact
      ? `★ EUR (${res.mathProof.needleExpRatio}%)`
      : `★ RULE: EUR (€) · ${res.mathProof.needleExpRatio}%`;
    drawTag(ctx, Math.max(padX + 68, Math.min(w - padX - 68, needleX)), ribbonY + ribbonH + (compact ? 18 : 22), nLabel, '#047857', '#ffffff', compact ? 10 : 11.5, 'center');

    // Distractor count badge if active
    if (res.distractorBins.length > 0 && !compact) {
      const lastD = res.distractorBins[res.distractorBins.length - 1];
      const dx = padX + lastD.bin * (binW + gap) + binW / 2;
      drawTag(ctx, Math.max(padX + 90, Math.min(w - padX - 90, dx)), ribbonY - 22, `⚠ ${res.distractors}× USD DISTRACTORS (${res.mathProof.distractorPct}%)`, '#fffbeb', '#b45309', 11, 'center', '#f59e0b');
    }

    // Bottom axis ticks (0% Start | 50% Middle | 100% End)
    if (!compact) {
      ctx.fillStyle = '#858c96';
      ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillText('0% START', padX, h - 8);
      ctx.textAlign = 'center';
      ctx.fillText(`50% MIDDLE (${Math.round(res.contextK / 2)}K tok)`, w / 2, h - 8);
      ctx.textAlign = 'right';
      ctx.fillText(`100% END (${Math.round(res.contextK)}K tok)`, w - padX, h - 8);
    }
  }

  function drawTag(ctx, x, y, text, bg, fg, fontSize, align, borderColor) {
    ctx.font = `800 ${fontSize}px "JetBrains Mono", Consolas, monospace`;
    const tw = ctx.measureText(text).width;
    const pw = tw + 14;
    const ph = fontSize + 10;
    let left = x - pw / 2;
    if (align === 'left') left = x - 6;
    if (align === 'right') left = x - pw + 6;
    roundRect(ctx, left, y - ph / 2, pw, ph, 6);
    ctx.fillStyle = bg;
    ctx.fill();
    if (borderColor) {
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, left + pw / 2, y + 0.5);
  }

  function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  /**
   * Draw Stanford Lost-in-the-Middle Live U-Shaped Recall Curve
   */
  function drawUCurve(canvas, res) {
    const info = resizeCanvas(canvas);
    if (!info) return;
    const { ctx, w, h } = info;
    ctx.clearRect(0, 0, w, h);

    const padL = 44;
    const padR = 20;
    const padT = 14;
    const padB = 26;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    // Soft danger zone fill below 55% (Hallucination threshold)
    const threshY = padT + ph * (1 - 0.55);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.055)';
    ctx.fillRect(padL, threshY, pw, padT + ph - threshY);

    // Horizontal grid lines (100%, 75%, 55% cliff, 25%)
    const ticks = [
      { v: 100, lbl: '100%', col: 'rgba(17,19,21,0.08)' },
      { v: 75, lbl: '75%', col: 'rgba(17,19,21,0.06)' },
      { v: 55, lbl: 'ROT', col: 'rgba(220,38,38,0.45)', dash: true },
      { v: 25, lbl: '25%', col: 'rgba(17,19,21,0.06)' },
    ];
    ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
    ctx.textBaseline = 'middle';
    ticks.forEach((tk) => {
      const y = padT + ph * (1 - tk.v / 100);
      ctx.save();
      if (tk.dash) ctx.setLineDash([5, 4]);
      ctx.strokeStyle = tk.col;
      ctx.lineWidth = tk.dash ? 1.5 : 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(w - padR, y);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = tk.dash ? '#dc2626' : '#858c96';
      ctx.textAlign = 'right';
      ctx.fillText(tk.lbl, padL - 7, y);
    });

    // Plot smooth U-curve path
    const pts = res.uCurve.map((pt) => ({
      x: padL + pt.pos * pw,
      y: padT + ph * (1 - pt.recallPct / 100),
      val: pt.recallPct,
    }));

    // Gradient area under curve
    const grad = ctx.createLinearGradient(0, padT, 0, padT + ph);
    if (res.status === 'fail') {
      grad.addColorStop(0, 'rgba(220, 38, 38, 0.16)');
      grad.addColorStop(1, 'rgba(220, 38, 38, 0.01)');
    } else {
      grad.addColorStop(0, 'rgba(4, 120, 87, 0.18)');
      grad.addColorStop(1, 'rgba(4, 120, 87, 0.01)');
    }

    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.lineTo(pts[pts.length - 1].x, padT + ph);
    ctx.lineTo(pts[0].x, padT + ph);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Main curve stroke
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = res.status === 'fail' ? '#dc2626' : (res.status === 'warn' ? '#b45309' : '#047857');
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Live pulsing marker at current needlePos
    const curX = padL + res.needlePos * pw;
    const curY = padT + ph * (1 - res.recallPct / 100);
    const dotCol = res.status === 'fail' ? '#dc2626' : (res.status === 'warn' ? '#d97706' : '#047857');

    // Vertical drop guide
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = dotCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(curX, curY);
    ctx.lineTo(curX, padT + ph);
    ctx.stroke();
    ctx.restore();

    // Pulse ring
    const pulseR = 9 + 4 * Math.sin(state.t * 4.5);
    ctx.beginPath();
    ctx.arc(curX, curY, pulseR, 0, Math.PI * 2);
    ctx.fillStyle = res.status === 'fail' ? 'rgba(220,38,38,0.18)' : 'rgba(4,120,87,0.18)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(curX, curY, 6, 0, Math.PI * 2);
    ctx.fillStyle = dotCol;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Floating value pill near dot
    const pillY = curY < padT + 28 ? curY + 22 : curY - 20;
    drawTag(ctx, Math.max(padL + 36, Math.min(w - padR - 36, curX)), pillY, `${res.recallPct}%`, dotCol, '#ffffff', 11, 'center');

    // Bottom X labels
    ctx.fillStyle = '#858c96';
    ctx.font = '700 10.5px "JetBrains Mono", Consolas, monospace';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText('START (PRIMACY)', padL, h - 6);
    ctx.textAlign = 'center';
    ctx.fillText('MIDDLE VALLEY (LOST IN MIDDLE)', padL + pw / 2, h - 6);
    ctx.textAlign = 'right';
    ctx.fillText('END (RECENCY)', w - padR, h - 6);
  }

  // Smooth tween helper for cinematic camera/parameter transitions
  function tweenTo(target, durationMs = 1100) {
    const start = {
      contextK: state.contextK,
      needlePos: state.needlePos,
      distractors: state.distractors,
    };
    state.tween = {
      start,
      target: {
        contextK: target.contextK ?? state.contextK,
        needlePos: target.needlePos ?? state.needlePos,
        distractors: target.distractors ?? state.distractors,
      },
      t0: performance.now(),
      dur: Math.max(120, durationMs),
    };
    if (typeof target.coherentHaystack === 'boolean') {
      state.coherentHaystack = target.coherentHaystack;
    }
  }

  function applyStoryMeta(presetNum) {
    state.preset = presetNum;
    const meta = STORY_META[presetNum] || STORY_META[1];
    el.storyKicker.textContent = meta.kicker;
    el.storyHeadline.textContent = meta.headline;
    el.storySub.textContent = meta.sub;
    el.vTitle1.textContent = meta.v1;
    el.vTitle2.textContent = meta.v2;
    el.presetBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.preset) === presetNum));
  }

  function runPreset(num, instant = false) {
    applyStoryMeta(num);
    const dur = instant ? 60 : 950;
    if (num === 1) {
      setFocus('none');
      tweenTo({ contextK: 2, needlePos: 0.08, distractors: 0, coherentHaystack: true }, dur);
    } else if (num === 2) {
      setFocus('attention');
      tweenTo({ contextK: 128, needlePos: 0.50, distractors: 0, coherentHaystack: true }, dur);
    } else if (num === 3) {
      setFocus('curve');
      tweenTo({ contextK: 64, needlePos: 0.50, distractors: 0, coherentHaystack: true }, dur);
    } else if (num === 4) {
      setFocus('output');
      tweenTo({ contextK: 64, needlePos: 0.50, distractors: 4, coherentHaystack: true }, dur);
    } else if (num === 5) {
      setFocus('none');
      tweenTo({ contextK: 4, needlePos: 0.94, distractors: 0, coherentHaystack: true }, dur);
    }
  }

  const FOCUS_ORDER = ['none', 'attention', 'curve', 'output'];
  const FOCUS_LABELS = {
    none: 'F1 Overview',
    attention: 'F2 Attention',
    curve: 'F3 U-Curve',
    output: 'F4 Output',
  };

  function setFocus(mode) {
    state.focusMode = mode;
    document.body.classList.remove('focus-attention', 'focus-curve', 'focus-output');
    if (mode !== 'none') document.body.classList.add(`focus-${mode}`);
    el.btnFocus.textContent = FOCUS_LABELS[mode] || 'F1 Overview';
  }

  function setVertical(on) {
    state.verticalMode = Boolean(on);
    document.body.classList.toggle('vertical-mode', state.verticalMode);
    el.btnVertical.classList.toggle('active', state.verticalMode);
  }

  function setClean(on) {
    state.cleanMode = Boolean(on);
    document.body.classList.toggle('clean-mode', state.cleanMode);
    el.btnClean.classList.toggle('active', state.cleanMode);
  }

  // Interactive needle dragging on either main attention canvas or U-curve canvas
  function bindCanvasDrag(canvas, padL, padR) {
    const updateFromClientX = (clientX) => {
      const rect = canvas.getBoundingClientRect();
      const frac = (clientX - rect.left - padL) / Math.max(20, rect.width - padL - padR);
      state.tween = null;
      state.needlePos = Math.max(0.04, Math.min(0.96, frac));
      Sfx.playTick(state.needlePos * 120);
    };
    canvas.addEventListener('pointerdown', (e) => {
      state.dragging = true;
      canvas.setPointerCapture(e.pointerId);
      updateFromClientX(e.clientX);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      updateFromClientX(e.clientX);
    });
    canvas.addEventListener('pointerup', () => { state.dragging = false; });
    canvas.addEventListener('pointercancel', () => { state.dragging = false; });
  }

  bindCanvasDrag(el.canvasMain, 28, 28);
  bindCanvasDrag(el.canvasCurve, 44, 20);
  bindCanvasDrag(el.canvasVert, 16, 16);

  // Sliders & Buttons
  el.sliderContext.addEventListener('input', () => {
    state.tween = null;
    state.contextK = Number(el.sliderContext.value);
    Sfx.playTick(state.contextK);
  });
  el.sliderDepth.addEventListener('input', () => {
    state.tween = null;
    state.needlePos = Number(el.sliderDepth.value) / 100;
    Sfx.playTick(state.needlePos * 140);
  });
  el.sliderDist.addEventListener('input', () => {
    state.tween = null;
    state.distractors = Number(el.sliderDist.value);
    Sfx.playTick(state.distractors * 55);
  });
  el.btnCoherent.addEventListener('click', () => {
    state.coherentHaystack = !state.coherentHaystack;
    Sfx.playTick(180);
  });
  el.btnCompact.addEventListener('click', () => {
    runPreset(5, false);
  });
  el.presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => runPreset(Number(btn.dataset.preset), false));
  });
  el.btnFocus.addEventListener('click', () => {
    const idx = (FOCUS_ORDER.indexOf(state.focusMode) + 1) % FOCUS_ORDER.length;
    setFocus(FOCUS_ORDER[idx]);
  });
  el.btnVertical.addEventListener('click', () => setVertical(!state.verticalMode));
  el.btnClean.addEventListener('click', () => setClean(!state.cleanMode));

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '5') runPreset(Number(e.key), false);
    else if (e.key === 'r' || e.key === 'R') setClean(!state.cleanMode);
    else if (e.key === 'v' || e.key === 'V') setVertical(!state.verticalMode);
    else if (e.key === ' ') { e.preventDefault(); state.paused = !state.paused; }
    else if (e.key === 'F1') { e.preventDefault(); setFocus('none'); }
    else if (e.key === 'F2') { e.preventDefault(); setFocus('attention'); }
    else if (e.key === 'F3') { e.preventDefault(); setFocus('curve'); }
    else if (e.key === 'F4') { e.preventDefault(); setFocus('output'); }
  });

  // URL query parameters for clean headless capture (?vertical=1&clean=1)
  const qs = new URLSearchParams(window.location.search);
  if (qs.get('vertical') === '1') setVertical(true);
  if (qs.get('clean') === '1') setClean(true);

  // Director API for automated Playwright recording
  window.ContextLabDirector = {
    setState(patch) {
      state.tween = null;
      if (typeof patch.contextK === 'number') state.contextK = patch.contextK;
      if (typeof patch.needlePos === 'number') state.needlePos = patch.needlePos;
      if (typeof patch.distractors === 'number') state.distractors = patch.distractors;
      if (typeof patch.coherentHaystack === 'boolean') state.coherentHaystack = patch.coherentHaystack;
      if (typeof patch.preset === 'number') applyStoryMeta(patch.preset);
      if (typeof patch.focus === 'string') setFocus(patch.focus);
      if (typeof patch.vertical === 'boolean') setVertical(patch.vertical);
      if (typeof patch.clean === 'boolean') setClean(patch.clean);
    },
    tweenTo,
    runPreset,
    setFocus,
    setVertical,
    setClean,
    getEval: () => Engine.evaluate(state),
  };

  // Main 60fps Animation Loop
  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    if (!state.paused) state.t += dt;

    if (state.tween) {
      const p = Math.min(1, (now - state.tween.t0) / state.tween.dur);
      const ease = 1 - Math.pow(1 - p, 3);
      state.contextK = state.tween.start.contextK + (state.tween.target.contextK - state.tween.start.contextK) * ease;
      state.needlePos = state.tween.start.needlePos + (state.tween.target.needlePos - state.tween.start.needlePos) * ease;
      state.distractors = Math.round(state.tween.start.distractors + (state.tween.target.distractors - state.tween.start.distractors) * ease);
      if (p >= 1) state.tween = null;
    }

    const res = Engine.evaluate(state);
    updateDOM(res);

    if (!state.verticalMode) {
      drawAttentionMicroscope(el.canvasMain, res, false);
      drawUCurve(el.canvasCurve, res);
    } else {
      const isNativeFull = window.innerHeight >= 1500;
      drawAttentionMicroscope(el.canvasVert, res, !isNativeFull);
    }

    requestAnimationFrame(frame);
  }

  applyStoryMeta(1);
  requestAnimationFrame(frame);
})();
