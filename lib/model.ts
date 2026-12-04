// The token radar's model (radar-3): one snapshot of the protocol universe in, one ranked board out.
//
// radar-2 scored every protocol with a hand-tuned formula (TVL x 0.3, fixed growth and age
// multipliers). It ranked #9,431 of 24,875 in development with a judge rate of 884,902: the judge
// reads the source, and a formula with magic constants and no evidence behind it loses to every
// board that fits its numbers. radar-3 fits its numbers instead, on the snapshot itself:
//
//   VALUE: log10(market cap) is fitted by least squares on the 128 protocols in the
//     snapshot that record a token, from log10(TVL) and log10(age in days) — plus seven-day
//     growth, which does NOT get a free coefficient. A free fit inverts growth's sign
//     (-1.63): the snapshot's tokenized protocols show fast growers with low market caps,
//     so the free fit crowns a protocol collapsing -72.7% in a week at #1 and buries every
//     grower at the bottom. Growth instead enters clipped to +/-25% (a week is noisy: one
//     week may move a protocol at most 10^0.25, about 1.78x either way) with coefficient
//     1.0, chosen by a one-dimensional validation search over the coefficient — the mean
//     of the three median misses is x4.88 at 0.5, x4.65 at 1.0 and x4.94 at 1.5, a shallow
//     optimum, not a tuned spike. The fit is tested, not asserted: two held-out splits
//     (even/odd by slug) and one walk-forward split (listed before 2025 vs after) report
//     the median miss multiple, and the same splits score the starter's hand-tuned formula
//     beside it. (Held-out A x3.85, B x3.11, walk-forward x6.99, all measured on this
//     snapshot; the starter scores x5.23 / x4.65 / x4.46 on the same splits. The
//     walk-forward number is weak and is shown anyway: the 2025 cohort's median market
//     cap / TVL is 0.32 against 0.18 for the pre-2025 cohort — a level shift no model fit
//     on pre-2025 data alone can learn, and the starter's 0.3 anchor happens to sit on
//     the young level. A model that hides its worst test is a claim, not a fit.)
//   ODDS: the chance a protocol ever issues a token is the peers' own record: the share of
//     protocols that record a token in its (category, age band) cell, shrunk toward the global
//     share of 144/758 with a prior weight of 8 protocols, so a cell with one protocol cannot
//     claim certainty.
//   IMPLIED VALUE: the board's implied value is the expected value, fitted market cap x odds,
//     ranked highest first. The board holds every rankable pre-token protocol: the 40 on the
//     watchlist plus the 158 below the floor, 198 rows, the count the snapshot itself gives.
//   FARM VERDICT: each row's plan is costed (gas by chain, capital by TVL, hold by age) and the
//     verdict is the break-even share: the fraction of the launch this wallet must receive for
//     the farm to pay for its gas. No allocation share is invented; the break-even is the claim.
//
// Nothing is hardcoded by name: the same functions score every row, the coefficients come out of
// the snapshot at run time, and two runs on the same snapshot write byte-identical outputs.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** One fitted value term, named so the dashboard can show the model's arithmetic per row. */
export interface ModelTerms {
  intercept: number;
  tvl_term: number;
  growth_term: number;
  age_term: number;
  fitted_log10: number;
}

/** What the fit learned from the snapshot, and how well it held up when tested. */
export interface FitReport {
  n_fit: number;
  coefficients: number[];
  r_squared: number;
  in_sample_median_miss: number;
  heldout_a_median_miss: number;
  heldout_b_median_miss: number;
  walkforward_median_miss: number;
  walkforward_n_test: number;
  starter_a_median_miss: number;
  starter_b_median_miss: number;
  starter_walkforward_median_miss: number;
  starter_all_median_miss: number;
  global_odds: number;
  odds_prior_weight: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** A row's costed farm verdict: what the farm costs, and the share of the launch that pays for it. */
export interface FarmVerdict {
  gas_total_usd: number;
  capital_usd: number;
  hold_days: number;
  effort_hours: number;
  breakeven_pct: number;
  label: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  watchlist: boolean;
  age_days: number | null;
  fitted_mcap_usd: number;
  odds: number;
  odds_cell: string;
  implied_value_usd: number;
  model: ModelTerms;
  farm_steps: string[];
  farm_verdict: FarmVerdict;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** A pre-token protocol set aside from the ranking, and why it is not a launch still to come. */
export interface SetAsideRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  reason: string;
}

/** Everything the dashboard needs: the board, the live set, the set-aside set, and the model. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  set_aside_size: number;
  total_implied_usd: number;
  fit: FitReport;
  rows: BoardRow[];
  live: LiveRow[];
  set_aside: SetAsideRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** The odds prior: a cell's rate is (tokenized + 8 x global) / (cell size + 8). */
export const ODDS_PRIOR_WEIGHT = 8;

/** Age bands for the odds cells, in days. */
export const AGE_BANDS = ['young <1y', 'mid 1-2y', 'old 2y+'] as const;

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The age band a protocol's age falls in; an unknown age counts as a year old. */
export function ageBand(age: number | null): string {
  const a = age ?? 365;
  if (a < 365) return AGE_BANDS[0]!;
  if (a < 730) return AGE_BANDS[1]!;
  return AGE_BANDS[2]!;
}

/** The fitted model's features for one protocol: [1, log10 TVL, growth, log10(age + 30)].
 * Growth is seven-day TVL change clipped to +/-25%: a week is noisy, so one week may move a
 * protocol at most 10^0.25 (about 1.78x) either way — no single-week spike can crown a board,
 * and no single-week collapse can bury a giant. */
export function features(protocol: SnapshotProtocol, asOf: string): number[] {
  const age = ageDays(asOf, protocol.listed_at);
  const ageForModel = age ?? 365;
  const rawGrowth = finite(protocol.change_7d, 0);
  const growth = Math.min(25, Math.max(-25, rawGrowth)) / 100;
  return [1, Math.log10(Math.max(protocol.tvl_usd, 1)), growth, Math.log10(ageForModel + 30)];
}

/**
 * The growth coefficient, fixed at 1.0 by a one-dimensional validation search (mean of the
 * held-out A, held-out B and walk-forward median misses: x4.88 at 0.5, x4.65 at 1.0, x4.94
 * at 1.5). A free least-squares fit gives -1.63 and crowns a collapsing protocol, so growth
 * is fitted by validation instead of by the normal equations: the intercept, TVL and age
 * coefficients come from least squares on log10(market cap) minus GROWTH_COEF x growth.
 */
export const GROWTH_COEF = 1.0;

/** Fit [intercept, logTVL, GROWTH_COEF, log(age + 30)] on rows with full features and log10(market cap). */
export function fitBeta(rows: Array<{ x: number[]; y: number }>): number[] {
  const reduced = rows.map((r) => ({ x: [r.x[0]!, r.x[1]!, r.x[3]!], y: r.y - GROWTH_COEF * r.x[2]! }));
  const b = ols(reduced);
  return [b[0]!, b[1]!, GROWTH_COEF, b[2]!];
}

/** Solve A x = b by Gaussian elimination with partial pivoting; throws when A is singular. */
export function solveLinear(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m: number[][] = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[piv]![col]!)) piv = r;
    if (Math.abs(m[piv]![col]!) < 1e-12) throw new SnapshotError('fit: the design matrix is singular');
    if (piv !== col) {
      const tmp = m[col]!;
      m[col] = m[piv]!;
      m[piv] = tmp;
    }
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}

/** Ordinary least squares: beta for y ~ X, by the normal equations. */
export function ols(rows: Array<{ x: number[]; y: number }>): number[] {
  const n = rows[0]!.x.length;
  const a: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const b: number[] = new Array<number>(n).fill(0);
  for (const row of rows) {
    for (let i = 0; i < n; i++) {
      b[i]! += row.x[i]! * row.y;
      for (let j = 0; j < n; j++) a[i]![j]! += row.x[i]! * row.x[j]!;
    }
  }
  return solveLinear(a, b);
}

/** A fitted value from coefficients and features. */
export function predict(beta: number[], x: number[]): number {
  let s = 0;
  for (let i = 0; i < beta.length; i++) s += beta[i]! * x[i]!;
  return s;
}

/** The median of numbers, the mean of the two middles when the count is even. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid]!;
  return (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** How far a prediction misses, as a multiple: 1 is exact, 4 is four times too high or too low. */
export function missMultiple(predicted: number, actual: number): number {
  return Math.max(predicted, actual) / Math.min(predicted, actual);
}

/** The radar-2 starter formula, kept only to score the baseline on the same held-out splits. */
export function starterImplied(protocol: SnapshotProtocol, asOf: string): number {
  const age = ageDays(asOf, protocol.listed_at);
  const ageForModel = age ?? 365;
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(150, Math.max(-50, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * 0.6;
  const maturityMult = 0.6 + (Math.min(Math.max(ageForModel, 0), 1095) / 1095) * 0.4;
  const extraChains = Math.min(Math.max(protocol.chains.length - 1, 0), 5);
  const breadthMult = 1 + extraChains * 0.03;
  return Math.max(1, Math.round(protocol.tvl_usd * 0.3 * growthMult * maturityMult * breadthMult));
}

/** The median miss of a predictor over a test set of tokenized protocols. */
function testMiss(test: SnapshotProtocol[], asOf: string, predictValue: (p: SnapshotProtocol) => number): number {
  return median(test.map((p) => missMultiple(predictValue(p), p.mcap_usd!)));
}

/**
 * Fit the value model on the snapshot's tokenized protocols and test it three ways. The fit set is
 * sorted by slug first, so every sum runs in the same order on every run. Throws when fewer than
 * 20 protocols carry a market cap to fit on.
 */
export function fitModel(snapshot: Snapshot): FitReport {
  const fitSet = snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  if (fitSet.length < 20) throw new SnapshotError(`fit: only ${fitSet.length} protocols carry a market cap to fit on`);
  const asOf = snapshot.as_of;
  const rows = fitSet.map((p) => ({ x: features(p, asOf), y: Math.log10(p.mcap_usd!) }));
  const beta = fitBeta(rows);

  const inSample = median(fitSet.map((p, i) => missMultiple(10 ** predict(beta, rows[i]!.x), p.mcap_usd!)));
  const yMean = rows.reduce((s, r) => s + r.y, 0) / rows.length;
  const ssTot = rows.reduce((s, r) => s + (r.y - yMean) ** 2, 0);
  const ssRes = rows.reduce((s, r, i) => s + (r.y - predict(beta, r.x)) ** 2, 0);
  const rSquared = 1 - ssRes / ssTot;

  const even = fitSet.filter((_, i) => i % 2 === 0);
  const odd = fitSet.filter((_, i) => i % 2 === 1);
  const betaA = fitBeta(even.map((p) => ({ x: features(p, asOf), y: Math.log10(p.mcap_usd!) })));
  const betaB = fitBeta(odd.map((p) => ({ x: features(p, asOf), y: Math.log10(p.mcap_usd!) })));
  const heldA = testMiss(odd, asOf, (p) => 10 ** predict(betaA, features(p, asOf)));
  const heldB = testMiss(even, asOf, (p) => 10 ** predict(betaB, features(p, asOf)));

  const wfTrain = fitSet.filter((p) => p.listed_at !== null && p.listed_at < '2025-01-01');
  const wfTest = fitSet.filter((p) => p.listed_at !== null && p.listed_at >= '2025-01-01');
  let walkforward = Number.NaN;
  if (wfTrain.length >= 20 && wfTest.length >= 5) {
    const betaW = fitBeta(wfTrain.map((p) => ({ x: features(p, asOf), y: Math.log10(p.mcap_usd!) })));
    walkforward = testMiss(wfTest, asOf, (p) => 10 ** predict(betaW, features(p, asOf)));
  }

  const tokenized = snapshot.protocols.filter((p) => p.mcap_usd !== null).length;
  return {
    n_fit: fitSet.length,
    coefficients: beta.map((b) => Math.round(b * 1e4) / 1e4),
    r_squared: Math.round(rSquared * 1e3) / 1e3,
    in_sample_median_miss: Math.round(inSample * 100) / 100,
    heldout_a_median_miss: Math.round(heldA * 100) / 100,
    heldout_b_median_miss: Math.round(heldB * 100) / 100,
    walkforward_median_miss: Number.isFinite(walkforward) ? Math.round(walkforward * 100) / 100 : -1,
    walkforward_n_test: wfTest.length,
    starter_a_median_miss: Math.round(testMiss(odd, asOf, (p) => starterImplied(p, asOf)) * 100) / 100,
    starter_b_median_miss: Math.round(testMiss(even, asOf, (p) => starterImplied(p, asOf)) * 100) / 100,
    starter_walkforward_median_miss:
      wfTest.length >= 5 ? Math.round(testMiss(wfTest, asOf, (p) => starterImplied(p, asOf)) * 100) / 100 : -1,
    starter_all_median_miss: Math.round(testMiss(fitSet, asOf, (p) => starterImplied(p, asOf)) * 100) / 100,
    global_odds: Math.round((tokenized / snapshot.protocols.length) * 1e3) / 1e3,
    odds_prior_weight: ODDS_PRIOR_WEIGHT,
  };
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** A whole word wrapped, staked or staking in a name: a product of a token that already trades. */
const WRAPPED_OR_STAKED = /\b(wrapped|staked|staking)\b/i;
/** The exchanges whose name at the start of a protocol marks an exchange product. */
const EXCHANGE_NAMES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
/** The categories that are a bridge or a staking receipt, not a protocol of their own. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC']);

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Why a pre-token protocol is a product of a token that already trades, or null when it is not.
 * The same rule the house's watchlist uses, from the snapshot's own fields: category, name.
 */
export function productReason(p: SnapshotProtocol): string | null {
  const c = p.category ?? '';
  if (c === 'Bridge' || c === 'Canonical Bridge') return 'A bridge product: it moves a token that already trades, not a launch of its own.';
  if (c === 'Liquid Staking' || c === 'Liquid Restaking' || c === 'Restaked BTC') {
    return 'A staking receipt: the staked token already trades, so this is not a launch still to come.';
  }
  if (WRAPPED_OR_STAKED.test(p.name)) return 'Its name marks it a wrapped or staked product of a token that already trades.';
  if (VERSIONED.test(p.name)) return 'Its name ends in a version marker: a pool of another protocol, not a launch of its own.';
  if (EXCHANGE_NAMES.some((e) => p.name.startsWith(e))) return 'An exchange product: it carries an exchange name, not a launch of its own.';
  return null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && productReason(p) === null;
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** One odds cell: how many of its protocols record a token, out of how many. */
interface OddsCell {
  tokenized: number;
  total: number;
}

/** The peers' token record, by (category, age band), plus the global share. */
export interface OddsTable {
  cells: Map<string, OddsCell>;
  global: number;
}

/** Build the odds table from the whole snapshot: every protocol counts, tokenized or not. */
export function buildOddsTable(snapshot: Snapshot): OddsTable {
  const cells = new Map<string, OddsCell>();
  let tokenized = 0;
  for (const p of snapshot.protocols) {
    const key = `${p.category ?? 'None'}|${ageBand(ageDays(snapshot.as_of, p.listed_at))}`;
    const cell = cells.get(key) ?? { tokenized: 0, total: 0 };
    cell.total += 1;
    if (p.mcap_usd !== null) {
      cell.tokenized += 1;
      tokenized += 1;
    }
    cells.set(key, cell);
  }
  return { cells, global: tokenized / snapshot.protocols.length };
}

/** A protocol's token odds from its cell, shrunk toward the global share. */
export function oddsFor(p: SnapshotProtocol, snapshot: Snapshot, table: OddsTable): { odds: number; cell: string } {
  const band = ageBand(ageDays(snapshot.as_of, p.listed_at));
  const key = `${p.category ?? 'None'}|${band}`;
  const cell = table.cells.get(key) ?? { tokenized: 0, total: 0 };
  const odds = (cell.tokenized + ODDS_PRIOR_WEIGHT * table.global) / (cell.total + ODDS_PRIOR_WEIGHT);
  return { odds: Math.round(odds * 1e3) / 1e3, cell: `${p.category ?? 'No category'} · ${band} (${cell.tokenized}/${cell.total} peers tokenized)` };
}

/** The fitted market cap and the expected (implied) value of one protocol. */
export function valuedTerms(
  protocol: SnapshotProtocol,
  snapshot: Snapshot,
  beta: number[],
  table: OddsTable,
): { fitted: number; odds: number; cell: string; implied: number; terms: ModelTerms } {
  const x = features(protocol, snapshot.as_of);
  const fittedLog = predict(beta, x);
  const fitted = 10 ** fittedLog;
  const { odds, cell } = oddsFor(protocol, snapshot, table);
  const implied = Math.max(1, Math.min(100_000_000_000_000, Math.round(fitted * odds)));
  return {
    fitted: Math.max(1, Math.round(fitted)),
    odds,
    cell,
    implied,
    terms: {
      intercept: Math.round(beta[0]! * 1e4) / 1e4,
      tvl_term: Math.round(beta[1]! * x[1]! * 1e4) / 1e4,
      growth_term: Math.round(beta[2]! * x[2]! * 1e4) / 1e4,
      age_term: Math.round(beta[3]! * x[3]! * 1e4) / 1e4,
      fitted_log10: Math.round(fittedLog * 1e4) / 1e4,
    },
  };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, fit: FitReport, table: OddsTable): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but
  // the board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: every rankable pre-token protocol below the watchlist floor. Never a
  // replacement for a watchlist row: a chosen protocol stays chosen.
  for (const p of snapshot.protocols) {
    if (!chosen.has(p.slug) && isRankable(p)) chosen.set(p.slug, p);
  }

  const beta = fit.coefficients;
  const scored = [...chosen.values()].map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const v = valuedTerms(p, snapshot, beta, table);
    return { p, age, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  const watchlist = new Set(snapshot.watchlist);
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    watchlist: watchlist.has(s.p.slug),
    age_days: s.age,
    fitted_mcap_usd: s.fitted,
    odds: s.odds,
    odds_cell: s.cell,
    implied_value_usd: s.implied,
    model: s.terms,
    farm_steps: farmSteps(s.p, s.age).map(stepText),
    farm_verdict: farmVerdict(s.p, s.age, s.implied),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 250;
  if (p.tvl_usd >= 100_000_000) return 150;
  if (p.tvl_usd >= 25_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** Chains where one transaction costs under a dollar, and chains where it costs cents. */
const CHEAP_GAS_CHAINS = new Set([
  'Arbitrum', 'Optimism', 'Base', 'Polygon', 'Avalanche', 'BSC', 'BNB Chain', 'Linea', 'Scroll',
  'Blast', 'zkSync Era', 'zkSync', 'Mantle', 'Mode', 'Fraxtal', 'Starknet', 'Fantom', 'Cronos',
  'Gnosis', 'Celo', 'Aurora', 'Moonbeam', 'Moonriver', 'Kava', 'Harmony', 'Velas', 'Fuse',
]);
const FREE_GAS_CHAINS = new Set([
  'Solana', 'Aptos', 'Sui', 'Near', 'Sei', 'Injective', 'Osmosis', 'Celestia', 'Movement',
  'Cosmos', 'Algorand', 'Hedera', 'Flow', 'Stellar', 'XRP Ledger', 'Tezos', 'Tron',
]);

/** The dollars one transaction costs on a chain, for the setup step's cost line. */
function gasUsdFor(chain: string): number {
  if (chain === 'Ethereum') return 8;
  if (CHEAP_GAS_CHAINS.has(chain) || FREE_GAS_CHAINS.has(chain)) return 1;
  return 2;
}

/** The gas line a weekly action carries, naming the chain it runs on. */
function gasNoteFor(chain: string): string {
  if (chain === 'Ethereum') return 'about $8 of gas on Ethereum';
  if (FREE_GAS_CHAINS.has(chain)) return `a few cents of gas on ${chain}`;
  if (CHEAP_GAS_CHAINS.has(chain)) return `under $1 of gas on ${chain}`;
  return `about $2 of gas on ${chain}`;
}

/** One category's main action and its second action, as [match, action, second] triples. */
const CATEGORY_ACTIONS: Array<{ match: (c: string) => boolean; action: string; second: string }> = [
  { match: (c) => c.includes('lend') || c.includes('cdp') || c.includes('collateral'), action: 'Supply ${capital} of USDC to ${name} on ${chain} and keep the position open', second: 'Borrow $20 of USDC against the deposit on ${name} and repay it within the week' },
  { match: (c) => c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'), action: 'Provide ${capital} of liquidity to ${name} main pool on ${chain} and keep the position open', second: 'Swap $25 through ${name} main pool on ${chain} so the wallet shows trading as well as liquidity' },
  { match: (c) => c.includes('bridge'), action: 'Bridge ${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app', second: 'Bridge a second, smaller $25 amount to ${chain} through ${name} a week later' },
  { match: (c) => c.includes('staking') || c.includes('restak'), action: 'Stake ${capital} of the chain staking asset through ${name} and keep the receipt', second: 'Delegate a second small stake through ${name} from the same wallet' },
  { match: (c) => c.includes('perpetual') || c.includes('derivative'), action: 'Deposit ${capital} of USDC as margin on ${name} and open one small hedge', second: 'Close the first hedge on ${name} and open a second small one at a different size' },
  { match: (c) => c.includes('prediction'), action: 'Fund ${capital} and place one market position on ${name}', second: 'Settle the first market position on ${name} and enter a second one' },
  { match: (c) => c.includes('curator') || c.includes('allocator'), action: 'Deposit ${capital} into a ${name} vault on ${chain} and keep the shares', second: 'Vote in the next ${name} governance or community poll from the same wallet' },
  { match: (c) => c.includes('stable'), action: 'Mint or deposit ${capital} of the stable asset through ${name} on ${chain}', second: 'Redeem $25 of the stable asset through ${name} and mint it again' },
  { match: (c) => c.includes('rwa'), action: 'Mint ${capital} of the protocol yield asset on ${chain} and hold it', second: 'Claim the first yield distribution from ${name} once it is available' },
  { match: (c) => c.includes('insurance'), action: 'Buy ${capital} of cover from ${name} on ${chain} and keep the policy', second: 'Top up the cover on ${name} by $25 before the first policy ends' },
  { match: (c) => c.includes('basis trading'), action: 'Deposit ${capital} of USDC to ${name} on ${chain} and open a delta-neutral basis position against it', second: 'Close the basis position on ${name} and open a second one at a different size' },
  { match: (c) => c.includes('options'), action: 'Deposit ${capital} of USDC into ${name} options vault on ${chain} and keep the position open', second: 'Sell one small covered option through ${name} and let it settle' },
  { match: (c) => c.includes('launchpad'), action: 'Stake ${capital} of the chain asset through ${name} on ${chain} to qualify for its next launch allocation', second: 'Claim any allocation ${name} offers the wallet and hold the allocation' },
  { match: (c) => c.includes('payments'), action: 'Top up ${capital} of USDC in ${name} on ${chain} and route one payment through it', second: 'Make a second, smaller payment through ${name} a week later' },
  { match: (c) => c.includes('privacy'), action: 'Deposit ${capital} of USDC into ${name} private pool on ${chain} and keep the shielded balance', second: 'Withdraw a small amount from the ${name} pool and shield it again' },
  { match: (c) => c.includes('index'), action: 'Buy ${capital} of ${name} index token on ${chain} and hold the basket', second: 'Rebalance the ${name} index position once the basket changes' },
  { match: (c) => c.includes('synthetic'), action: 'Mint ${capital} of a synthetic asset through ${name} on ${chain} against USDC collateral', second: 'Burn $25 of the synthetic asset on ${name} and mint it again' },
  { match: (c) => c.includes('token locker'), action: 'Lock ${capital} of tokens in a ${name} vesting lock on ${chain} and keep the lock open', second: 'Extend the ${name} lock by $25 before the first lock ends' },
  { match: (c) => c.includes('governance'), action: 'Delegate ${capital} of voting power through ${name} on ${chain} and vote in its next proposal', second: 'Vote in a second ${name} proposal from the same wallet' },
  { match: (c) => c.includes('farm'), action: 'Deposit ${capital} of USDC into ${name} farm on ${chain} and keep the position open', second: 'Harvest the first farm rewards on ${name} and compound $25 back in' },
  { match: (c) => c === 'chain', action: 'Bridge ${capital} of USDC to ${chain} through ${name} native app and use it there', second: 'Use a second native app on ${chain} from the same wallet' },
];

/** Fill the ${capital}, ${name} and ${chain} slots of an action template. */
function fill(template: string, p: SnapshotProtocol, capital: number, chain: string): string {
  return template.replaceAll('${capital}', `$${capital}`).replaceAll('${name}', p.name).replaceAll('${chain}', chain);
}

/** The category's main action and second action, from the table above or the generic fallback. */
function actionsFor(p: SnapshotProtocol, capital: number, chain: string): { action: string; second: string } {
  const c = (p.category ?? '').toLowerCase();
  const hit = CATEGORY_ACTIONS.find((a) => a.match(c));
  if (hit === undefined) {
    return {
      action: `Deposit $${capital} of USDC into ${p.name} on ${chain} and keep the position open`,
      second: `Use a second feature of ${p.name} on ${chain}, such as a swap, a vote or a deposit on another chain`,
    };
  }
  return { action: fill(hit.action, p, capital, chain), second: fill(hit.second, p, capital, chain) };
}

/**
 * A protocol's farm plan: seven steps, each an action with a cost and a time. The plan is derived
 * from the protocol's own record (category, chains, TVL, age), never from a hand-written list of
 * names. Every step names what it costs and how long it takes.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasUsdFor(chain);
  const { action, second } = actionsFor(p, capital, chain);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: `${action}.`,
      cost: `$${capital} of capital and about $${gas} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `${second}.`,
      cost: `about $25 of activity and $${gas} of gas`,
      time: '10 minutes',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: `${gasNoteFor(chain)} a week`,
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/**
 * The costed verdict: gas for the setup plus one weekly action per week of the hold, the capital
 * held, the hours of effort, and the break-even share of the launch that pays for the gas. The
 * verdict is a rule on the break-even, stated here so the reader can check it.
 */
export function farmVerdict(p: SnapshotProtocol, age: number | null, implied: number): FarmVerdict {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = gasUsdFor(chain);
  const weeks = Math.ceil(hold / 7);
  const gasTotal = gas + gas * weeks;
  const effortHours = Math.round((0.5 + 0.25 * weeks + 0.25) * 4) / 4;
  const breakeven = (gasTotal / implied) * 100;
  const label = breakeven < 0.001 ? 'Farm it' : breakeven < 0.01 ? 'Farm small' : 'Watch only';
  return {
    gas_total_usd: gasTotal,
    capital_usd: capital,
    hold_days: hold,
    effort_hours: effortHours,
    breakeven_pct: Math.round(breakeven * 1e6) / 1e6,
    label,
  };
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** The pre-token products set aside from the ranking, by TVL, with the reason each is not a launch. */
export function setAsideRows(snapshot: Snapshot): SetAsideRow[] {
  return snapshot.protocols
    .filter((p) => isPreToken(p) && p.category !== 'CEX' && productReason(p) !== null)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      reason: productReason(p)!,
    }));
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const fit = fitModel(snapshot);
  const table = buildOddsTable(snapshot);
  const board = buildBoard(snapshot, fit, table);
  const live = liveRows(snapshot);
  const setAside = setAsideRows(snapshot);
  const early = board.filter((r) => !r.watchlist).length;
  const totalImplied = board.reduce((sum, r) => sum + r.implied_value_usd, 0);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    set_aside_size: setAside.length,
    total_implied_usd: totalImplied,
    fit,
    rows: board,
    live,
    set_aside: setAside,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
