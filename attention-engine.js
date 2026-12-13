/**
 * VisualEngine Lab — Episode A7: Context Rot & Softmax Attention Math Engine
 * -------------------------------------------------------------------------
 * Deterministic mathematical simulation of:
 *   1) Real Scaled Dot-Product Softmax Attention normalization (Sigma alpha_i = 1.0)
 *   2) Attention Sinks (Xiao et al., MIT StreamingLLM): initial-token pressure valve
 *   3) Positional U-Curve / Lost in the Middle (Liu et al., Stanford): primacy + recency vs trough
 *   4) Semantic Distractor Hijacking (Chroma Context Rot, July 2025): additive & coherent-haystack decay
 *
 * Exposes window.ContextRotEngine (classic IIFE, zero CORS / module issues on file:// or HTTP).
 */
(() => {
  'use strict';

  const DISTRACTOR_TEMPLATES = [
    { id: 'D1', tag: 'OLD TURN #4', text: 'Legacy Billing: defaults to USD ($)' },
    { id: 'D2', tag: 'Q2 INVOICE', text: 'Archived Export: billed in USD ($)' },
    { id: 'D3', tag: 'DRAFT SPEC', text: 'Temp Override: switch currency to USD ($)' },
    { id: 'D4', tag: 'SLACK PASTE', text: 'Client Note: pricing table in USD ($)' },
  ];

  // Visual bin count for the Context Ribbon (48 architectural token blocks)
  const RIBBON_BINS = 48;

  /**
   * Compute exact positional U-curve multiplier (Liu et al. Lost in the Middle).
   * position in [0.02, 0.98]: high near 0 (primacy) and 1 (recency), trough around 0.48-0.55.
   */
  function positionalLogitShift(pos, contextK) {
    // Only significant once context grows past ~8K tokens
    const lengthFactor = Math.min(1.0, Math.log2(Math.max(2, contextK) / 2) / 6.0); // 0 at 2K -> 1 at 128K
    const centered = (pos - 0.48) / 0.48; // -1 at start, 0 at middle, +1 at end
    const uShape = Math.min(1.0, centered * centered); // 0 in middle, 1 at edges
    // Slight recency advantage over primacy (matches empirical Transformer behavior)
    const recencyEdge = pos > 0.72 ? 0.24 * ((pos - 0.72) / 0.28) : 0;
    const primacyEdge = pos < 0.22 ? 0.14 * ((0.22 - pos) / 0.22) : 0;
    // Penalty in the middle grows with context length
    const troughPenalty = -2.25 * (1.0 - uShape) * lengthFactor;
    return troughPenalty + (recencyEdge + primacyEdge) * lengthFactor;
  }

  /**
   * Core Softmax Attention & Recall solver.
   * params:
   *   contextK: number (2 to 128, representing 2K..128K tokens)
   *   needlePos: number (0.04 to 0.96, normalized depth in context)
   *   distractors: integer (0 to 4)
   *   coherentHaystack: boolean (true = coherent chat history, false = shuffled random text)
   *   pinned: boolean (true = Compact & Pin state)
   */
  function evaluate(params) {
    const contextK = Math.max(2, Math.min(128, Number(params.contextK) || 2));
    const needlePos = Math.max(0.04, Math.min(0.96, Number(params.needlePos) || 0.08));
    const distractors = Math.max(0, Math.min(4, Math.round(Number(params.distractors) || 0)));
    const coherent = params.coherentHaystack !== false;

    const totalTokens = Math.round(contextK * 1000);
    // Effective background tokens represented in Softmax denominator (scaled smoothly with N)
    const bgCount = Math.max(80, Math.round(totalTokens * 0.92));

    // Raw dot-product logits (q·k / sqrt(d_k))
    const posShift = positionalLogitShift(needlePos, contextK);
    // Coherent haystack creates mild semantic competition even in background tokens (Chroma 2025)
    const bgLogit = coherent ? 0.14 : -0.35;
    const needleLogit = 9.45 + posShift;

    // Attention Sinks (4 initial anchor tokens, Xiao et al.): absorb ~25%-38% of Softmax budget
    const sinkLogit = 10.15 + 0.16 * Math.log2(contextK / 2);
    const sinkExp = 4 * Math.exp(sinkLogit * 0.85);

    // Needle exp weight (spans ~18 critical tokens)
    const needleExp = 18 * Math.exp(needleLogit * 0.85);

    // Distractor exp weight: each plausible USD turn sits semantically close to the billing query!
    // Coherent distractors hijack much harder than shuffled fragments.
    const distractorLogitBase = coherent ? 9.45 : 7.85;
    const distractorPositions = [0.24, 0.42, 0.68, 0.84].slice(0, distractors);
    let distractorExpTotal = 0;
    const distractorWeightsRaw = distractorPositions.map((dp, idx) => {
      // Distractors near the recent end hijack even more strongly
      const dShift = positionalLogitShift(dp, contextK) * 0.35 + (dp > 0.65 ? 0.32 : 0);
      const w = 18 * Math.exp((distractorLogitBase + dShift) * 0.85);
      distractorExpTotal += w;
      return {
        ...DISTRACTOR_TEMPLATES[idx],
        pos: dp,
        rawExp: w,
      };
    });

    // Background noise sum: sublinear-to-linear accumulation across N tokens dilutes Softmax!
    const bgExp = Math.pow(bgCount, 0.96) * Math.exp(bgLogit) * 1.45;

    const Z = sinkExp + needleExp + distractorExpTotal + bgExp;

    const shareSink = sinkExp / Z;
    const shareNeedle = needleExp / Z;
    const shareDistractor = distractorExpTotal / Z;
    const shareNoise = bgExp / Z;

    // Signal-to-interference ratio driving real recall accuracy (%)
    // Compares Needle attention against Distractor hijacking + Noise floor
    const signalScore = shareNeedle / Math.max(0.015, shareNeedle + shareDistractor * 0.95 + shareNoise * 0.22);
    const recallProb = Math.max(0.16, Math.min(0.97, 0.08 + 0.89 * Math.pow(signalScore, 0.72)));
    const recallPct = Math.round(recallProb * 100);

    // Status classification
    let status = 'ok';
    let predictedCurrency = 'EUR (€)';
    let verdictText = 'OBEYS RULE · EUR (€)';
    if (recallPct < 55) {
      status = 'fail';
      predictedCurrency = 'USD ($)';
      verdictText = 'CONTEXT ROT · HALLUCINATED USD ($)';
    } else if (recallPct < 78) {
      status = 'warn';
      predictedCurrency = 'EUR (€)';
      verdictText = 'FRAGILE SIGNAL · HIGH DRIFT RISK';
    }

    // Build 48 visual ribbon bins with exact per-bin attention mass
    const needleBin = Math.max(2, Math.min(RIBBON_BINS - 2, Math.round(needlePos * (RIBBON_BINS - 1))));
    const distractorBins = distractorWeightsRaw.map((d) => {
      let b = Math.max(2, Math.min(RIBBON_BINS - 2, Math.round(d.pos * (RIBBON_BINS - 1))));
      if (b === needleBin) b = Math.min(RIBBON_BINS - 2, b + 2);
      return {
        ...d,
        bin: b,
        share: d.rawExp / Z,
      };
    });

    const bins = [];
    for (let i = 0; i < RIBBON_BINS; i++) {
      let kind = 'noise';
      let weight = shareNoise / (RIBBON_BINS - 3 - distractorBins.length);
      let label = '';
      if (i <= 1) {
        kind = 'sink';
        weight = shareSink / 2;
        label = i === 0 ? 'SINK' : '';
      } else if (i === needleBin) {
        kind = 'needle';
        weight = shareNeedle;
        label = 'EUR €';
      } else {
        const dm = distractorBins.find((d) => d.bin === i);
        if (dm) {
          kind = 'distractor';
          weight = dm.share;
          label = 'USD $';
        }
      }
      bins.push({ index: i, kind, weight, label });
    }

    // Precompute full U-curve (21 samples from 4% to 96% depth) at current contextK & distractors
    const uCurve = [];
    for (let k = 0; k <= 20; k++) {
      const p = 0.04 + (0.92 * k) / 20;
      const pShift = positionalLogitShift(p, contextK);
      const nE = 18 * Math.exp((9.45 + pShift) * 0.85);
      const zLocal = sinkExp + nE + distractorExpTotal + bgExp;
      const sN = nE / zLocal;
      const sD = distractorExpTotal / zLocal;
      const sB = bgExp / zLocal;
      const sig = sN / Math.max(0.015, sN + sD * 0.95 + sB * 0.22);
      const rPct = Math.round(Math.max(0.16, Math.min(0.97, 0.08 + 0.89 * Math.pow(sig, 0.72))) * 100);
      uCurve.push({ pos: p, recallPct: rPct });
    }

    return {
      contextK,
      totalTokens,
      needlePos,
      needlePct: Math.round(needlePos * 100),
      distractors,
      coherent,
      status,
      predictedCurrency,
      verdictText,
      recallPct,
      shares: {
        sink: shareSink,
        needle: shareNeedle,
        distractor: shareDistractor,
        noise: shareNoise,
      },
      mathProof: {
        needleLogit: Number(needleLogit.toFixed(2)),
        needleExpRatio: (shareNeedle * 100).toFixed(1),
        sinkPct: (shareSink * 100).toFixed(1),
        distractorPct: (shareDistractor * 100).toFixed(1),
        noisePct: (shareNoise * 100).toFixed(1),
        bgCount,
      },
      bins,
      needleBin,
      distractorBins,
      uCurve,
    };
  }

  window.ContextRotEngine = {
    RIBBON_BINS,
    DISTRACTOR_TEMPLATES,
    evaluate,
  };
})();
