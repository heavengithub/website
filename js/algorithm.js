// ═══════════════════════════════════════════════════════════════════
//  HIERARCHY WEALTH ALLOCATION ALGORITHM v2.0
//  Full portfolio engine — corpus → diversified blueprint
// ═══════════════════════════════════════════════════════════════════

const ALGO = (() => {

  // ── BASE ALLOCATION WEIGHTS BY RISK PROFILE ──────────────────────
  // [conservative, balanced, aggressive] — sum = 100
  const BASE_WEIGHTS = {
    realEstate:   [15, 28, 12],
    equities:     [ 5, 18, 38],
    mutualFunds:  [10, 20, 25],
    fixedDeposit: [30, 14,  5],
    gold:         [20, 10,  5],
    bonds:        [15,  6,  3],
    international:[ 0,  2,  7],
    alternatives: [ 5,  2,  5],
  };

  // ── HORIZON MULTIPLIERS ──────────────────────────────────────────
  // Longer horizons → more growth assets, less safety
  const HORIZON_ADJUST = {
    '1-3 Years':  { realEstate:-8, equities:-10, mutualFunds:-5, fixedDeposit:+15, gold:+5, bonds:+10, international:-3, alternatives:-4 },
    '3 Years':    { realEstate:-8, equities:-10, mutualFunds:-5, fixedDeposit:+15, gold:+5, bonds:+10, international:-3, alternatives:-4 },
    '5 Years':    { realEstate: 0, equities:  0, mutualFunds: 0, fixedDeposit:  0, gold: 0, bonds:  0, international: 0, alternatives: 0 },
    '10 Years':   { realEstate:+5, equities: +8, mutualFunds:+5, fixedDeposit: -8, gold:-3, bonds: -5, international:+2, alternatives:-4 },
    '15+ Years':  { realEstate:+8, equities:+15, mutualFunds:+7, fixedDeposit:-15, gold:-5, bonds: -8, international:+3, alternatives:-5 },
  };

  // ── CORPUS-BASED UNLOCK RULES ────────────────────────────────────
  // Some assets require minimum corpus
  const CORPUS_RULES = {
    realEstate:    2000000,   // ₹20L min (direct property)
    alternatives:  500000,    // ₹5L min
    international: 100000,    // ₹1L min
    bonds:         50000,     // ₹50k min
  };

  // ── EXPECTED RETURNS (annual, %) ────────────────────────────────
  const RETURNS = {
    realEstate:    12.5,
    equities:      14.2,
    mutualFunds:   11.8,
    fixedDeposit:   7.4,
    gold:           9.1,
    bonds:          7.2,
    international: 12.0,
    alternatives:  13.5,
  };

  // ── VOLATILITY / RISK SCORES (%) ────────────────────────────────
  const VOLATILITY = {
    realEstate:    8.0,
    equities:     22.0,
    mutualFunds:  14.0,
    fixedDeposit:  0.5,
    gold:         12.0,
    bonds:         4.0,
    international:18.0,
    alternatives: 10.0,
  };

  // ── LIQUIDITY SCORES (1=illiquid, 5=instant) ────────────────────
  const LIQUIDITY = {
    realEstate:    1,
    equities:      5,
    mutualFunds:   4,
    fixedDeposit:  3,
    gold:          4,
    bonds:         3,
    international: 4,
    alternatives:  2,
  };

  // ── TAX EFFICIENCY NOTES ────────────────────────────────────────
  const TAX_NOTES = {
    realEstate:    'LTCG with indexation after 2 years',
    equities:      'LTCG 10% above ₹1L; STCG 15%',
    mutualFunds:   'LTCG/STCG by fund type; ELSS saves ₹46,800',
    fixedDeposit:  'Taxed at income slab rate',
    gold:          'SGBs: tax-free on maturity; ETFs: LTCG',
    bonds:         'Tax-free bonds: exempt; others at slab rate',
    international: 'Debt fund taxation (marginal rate)',
    alternatives:  'Varies by instrument',
  };

  // ── DISPLAY NAMES ───────────────────────────────────────────────
  const LABELS = {
    realEstate:    'Real Estate',
    equities:      'Equities',
    mutualFunds:   'Mutual Funds',
    fixedDeposit:  'Fixed Deposits',
    gold:          'Gold',
    bonds:         'Bonds',
    international: 'International',
    alternatives:  'Alternatives',
  };

  const COLORS = {
    realEstate:    '#C9A84C',
    equities:      '#6B9ED6',
    mutualFunds:   '#7AB87A',
    fixedDeposit:  '#B88FD6',
    gold:          '#E8D5A3',
    bonds:         '#D68B8B',
    international: '#88C4D8',
    alternatives:  '#F0A070',
  };

  const ICONS = {
    realEstate:    '🏗️',
    equities:      '📈',
    mutualFunds:   '🌱',
    fixedDeposit:  '🏦',
    gold:          '🥇',
    bonds:         '📃',
    international: '🌐',
    alternatives:  '🔮',
  };

  // ── INSTRUMENT RECOMMENDATIONS BY ASSET + RISK ──────────────────
  const INSTRUMENTS = {
    realEstate: {
      conservative: ['REITs (Nexus Select Trust, Embassy REIT)', 'Fractional ownership platforms', 'InvITs for indirect RE exposure'],
      balanced:     ['Residential plot — Tier-2 city (Ahmedabad, Pune outskirts)', 'Commercial shop in growing micro-market', 'REIT allocation for liquidity portion'],
      aggressive:   ['Commercial office space — GIFT City or BKC', 'Tier-2 land — agricultural/NA conversion play', 'Pre-launch residential with developer lock-in'],
    },
    equities: {
      conservative: ['Nifty 50 Index Fund (Motilal Oswal / UTI)', 'Nifty Next 50 Index Fund', 'Dividend yield stocks — blue chips only'],
      balanced:     ['Nifty 50 + Nifty Midcap 150 basket (60:40)', 'Direct large-cap stocks (HDFC, TCS, Reliance)', 'Sectoral ETF — Banking or IT (10% tactical)'],
      aggressive:   ['Mid-cap & Small-cap basket (Axis, Nippon, HDFC)', 'Momentum factor ETF', 'Direct small-cap stocks (high-conviction picks)', 'IPO allocation via grey market or HNI quota'],
    },
    mutualFunds: {
      conservative: ['SBI Conservative Hybrid Fund', 'HDFC Balanced Advantage Fund', 'Debt fund — Short Duration category'],
      balanced:     ['Mirae Asset ELSS (tax-saving, ₹1.5L/yr)', 'Parag Parikh Flexi Cap Fund', 'HDFC Balanced Advantage Fund', 'Nifty 50 Index Fund (passive core)'],
      aggressive:   ['Axis Small Cap Fund', 'Quant Active Fund (momentum-driven)', 'PGIM India Midcap Opportunities', 'International feeder: Motilal S&P 500'],
    },
    fixedDeposit: {
      conservative: ['SBI FD — 5Y @ 7.5% (laddered)', 'HDFC Bank FD — 3Y @ 7.2%', 'Senior citizen rates if applicable (+0.5%)', 'Unity Small Finance Bank — 9.5% (up to ₹5L DICGC)'],
      balanced:     ['Laddered FDs: 1Y + 3Y + 5Y across 2 banks', 'HDFC Bank + SBI split', 'RBI Floating Rate Bonds @ 8.05%'],
      aggressive:   ['Short-term FD — 6M for liquidity buffer', 'RBI Floating Rate Bonds for safety allocation'],
    },
    gold: {
      conservative: ['Sovereign Gold Bonds — 2.5% interest + price appreciation', 'Gold ETF — SBI / Nippon Gold BeES (liquid portion)', 'Physical gold — 5-10% of gold allocation'],
      balanced:     ['SGBs (primary — tax-free on maturity)', 'Gold ETF (30% of gold — for liquidity)', 'Digital Gold for SIP accumulation'],
      aggressive:   ['Gold ETF only (full liquidity)', 'Gold Futures (only with hedging experience)'],
    },
    bonds: {
      conservative: ['GOI 7.40% 2035 G-Sec', 'NHAI Tax-Free Bond (6.8% tax-free)', 'IRFC Tax-Free Bond', 'RBI 7.75% Savings Bond'],
      balanced:     ['NHAI / IRFC Tax-Free Bonds', 'AAA Corporate Bond — L&T Finance, HDFC', '5Y G-Sec via RBI Retail Direct'],
      aggressive:   ['AA Corporate Bond for higher yield', 'Short-duration bond fund instead of direct bonds'],
    },
    international: {
      conservative: ['Not recommended at conservative risk profile'],
      balanced:     ['Motilal Oswal S&P 500 Index Fund', 'Edelweiss US Technology ETF (10% of intl)'],
      aggressive:   ['Motilal Oswal S&P 500 Fund (core)', 'Kotak Nasdaq 100 FoF', 'Edelweiss Europe Dynamic Equity Offshore'],
    },
    alternatives: {
      conservative: ['Grip Invest — Asset leasing (12–14% p.a.)', 'IndiGrid InvIT (infrastructure yield)'],
      balanced:     ['Grip Invest or Wint Wealth (corporate bonds)', 'Nexus Select REIT (retail real estate income)', 'P2P — LendenClub (small allocation, ₹50K max)'],
      aggressive:   ['Startup equity via AngelList India or LetsVenture', 'Structured notes (corpus > ₹50L)', 'P2P Lending — LendenClub / Faircent', 'Invoice discounting platforms'],
    },
  };

  // ── MAIN ALGORITHM ───────────────────────────────────────────────
  function calculate({ corpus, riskScore, horizon, liquidity }) {
    const riskIdx = riskScore <= 2 ? 0 : riskScore <= 3 ? 1 : 2;
    const riskKey  = ['conservative','balanced','aggressive'][riskIdx];

    // 1. Start with base weights
    const raw = {};
    Object.keys(BASE_WEIGHTS).forEach(k => {
      raw[k] = BASE_WEIGHTS[k][riskIdx];
    });

    // 2. Apply horizon adjustments
    const horizonKey = horizon || '5 Years';
    const adj = HORIZON_ADJUST[horizonKey] || HORIZON_ADJUST['5 Years'];
    Object.keys(adj).forEach(k => { raw[k] = Math.max(0, raw[k] + adj[k]); });

    // 3. Apply corpus unlock rules — if corpus too small, redirect to alternatives
    Object.keys(CORPUS_RULES).forEach(k => {
      if (corpus < CORPUS_RULES[k]) {
        const removed = raw[k];
        raw[k] = 0;
        // redistribute to FD and MF
        raw.fixedDeposit = (raw.fixedDeposit || 0) + Math.floor(removed * 0.6);
        raw.mutualFunds  = (raw.mutualFunds  || 0) + Math.floor(removed * 0.4);
      }
    });

    // 4. Apply liquidity preference
    if (liquidity === 'high') {
      // Shift illiquid assets to liquid
      const shift = Math.min(raw.realEstate, 10);
      raw.realEstate   -= shift;
      raw.equities     += Math.floor(shift * 0.5);
      raw.mutualFunds  += Math.ceil(shift * 0.5);
    }

    // 5. Normalise to exactly 100%
    const total = Object.values(raw).reduce((a,b) => a+b, 0);
    const normalised = {};
    let runningSum = 0;
    const keys = Object.keys(raw);
    keys.forEach((k, i) => {
      if (i === keys.length - 1) {
        normalised[k] = 100 - runningSum; // ensure sum = 100
      } else {
        normalised[k] = Math.round((raw[k] / total) * 100);
        runningSum += normalised[k];
      }
      if (normalised[k] < 0) normalised[k] = 0;
    });

    // 6. Build allocation objects (only non-zero)
    const allocations = Object.keys(normalised)
      .filter(k => normalised[k] > 0)
      .sort((a, b) => normalised[b] - normalised[a])
      .map(k => ({
        key:         k,
        label:       LABELS[k],
        icon:        ICONS[k],
        color:       COLORS[k],
        percent:     normalised[k],
        amount:      Math.round(corpus * normalised[k] / 100),
        expectedReturn: RETURNS[k],
        volatility:  VOLATILITY[k],
        liquidity:   LIQUIDITY[k],
        taxNote:     TAX_NOTES[k],
        instruments: INSTRUMENTS[k][riskKey] || [],
      }));

    // 7. Portfolio-level metrics
    const weightedReturn = allocations.reduce((sum, a) =>
      sum + (a.expectedReturn * a.percent / 100), 0);

    const weightedVolatility = allocations.reduce((sum, a) =>
      sum + (a.volatility * a.percent / 100), 0);

    const diversificationScore = calcDiversificationScore(allocations);
    const liquidityScore = calcLiquidityScore(allocations);

    // 8. Scenario projections (simple compound)
    const scenarios = buildScenarios(corpus, weightedReturn, weightedVolatility);

    // 9. Rebalancing schedule
    const rebalancingTips = buildRebalancingTips(allocations, riskKey);

    return {
      riskKey,
      riskScore,
      horizon,
      corpus,
      allocations,
      metrics: {
        weightedReturn:       +weightedReturn.toFixed(2),
        weightedVolatility:   +weightedVolatility.toFixed(2),
        diversificationScore,
        liquidityScore,
        assetCount: allocations.length,
      },
      scenarios,
      rebalancingTips,
    };
  }

  // ── DIVERSIFICATION SCORE (0–100) ───────────────────────────────
  function calcDiversificationScore(allocations) {
    // Herfindahl–Hirschman Index inverse: more spread = higher score
    const hhi = allocations.reduce((s, a) => s + Math.pow(a.percent/100, 2), 0);
    return Math.round((1 - hhi) * 100 * (allocations.length / 8));
  }

  // ── LIQUIDITY SCORE (0–100) ──────────────────────────────────────
  function calcLiquidityScore(allocations) {
    const score = allocations.reduce((s, a) => s + (a.liquidity * a.percent / 100), 0);
    return Math.round((score / 5) * 100);
  }

  // ── SCENARIO PROJECTIONS ─────────────────────────────────────────
  function buildScenarios(corpus, avgReturn, volatility) {
    const years = [1, 3, 5, 10, 15, 20];
    const scenarios = {};

    years.forEach(y => {
      const base = corpus * Math.pow(1 + avgReturn/100, y);
      const bull = corpus * Math.pow(1 + (avgReturn + volatility*0.5)/100, y);
      const bear = corpus * Math.pow(1 + Math.max(0, avgReturn - volatility*0.5)/100, y);
      scenarios[y] = {
        base: Math.round(base),
        bull: Math.round(bull),
        bear: Math.round(bear),
        gain: Math.round(base - corpus),
        gainPct: +(((base/corpus)-1)*100).toFixed(1),
      };
    });
    return scenarios;
  }

  // ── REBALANCING TIPS ─────────────────────────────────────────────
  function buildRebalancingTips(allocations, riskKey) {
    const tips = [
      'Review your full portfolio allocation every 12 months minimum.',
      'Rebalance if any single asset class drifts more than ±5% from target.',
    ];
    if (riskKey === 'aggressive') tips.push('With high equity exposure, monitor market valuations — reduce equity by 5% if Nifty P/E exceeds 25.');
    if (allocations.find(a => a.key === 'realEstate' && a.percent > 20)) tips.push('Real estate is illiquid — ensure 6 months of expenses in liquid form at all times.');
    if (allocations.find(a => a.key === 'fixedDeposit' && a.percent > 15)) tips.push('Ladder your FDs across 1Y, 3Y, 5Y to avoid reinvestment risk and maintain liquidity.');
    if (allocations.find(a => a.key === 'gold')) tips.push('Gold SGBs have an 8-year lock-in but earn 2.5% interest — factor this into your liquidity planning.');
    return tips;
  }

  // ── PUBLIC API ───────────────────────────────────────────────────
  return { calculate, LABELS, COLORS, ICONS, RETURNS, VOLATILITY, LIQUIDITY };

})();
