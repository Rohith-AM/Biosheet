export function shannonIndex(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return 0;
  return -counts
    .filter(x => x > 0)
    .reduce((s, x) => {
      const p = x / total;
      return s + p * Math.log(p);
    }, 0);
}

export function simpsonIndex(counts) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 1) return 0;
  return 1 - counts.reduce((s, x) => s + x * (x - 1), 0) / (total * (total - 1));
}

export function pielouEvenness(counts) {
  const S = counts.filter(x => x > 0).length;
  if (S <= 1) return 1;
  return shannonIndex(counts) / Math.log(S);
}

export function speciesRichness(counts) {
  return counts.filter(x => x > 0).length;
}

export function hardyWeinberg(p) {
  const q = 1 - p;
  return { AA: p * p, Aa: 2 * p * q, aa: q * q };
}

export function descriptiveStats(vals) {
  if (!vals.length) return null;
  const sorted = [...vals].sort((a, b) => a - b);
  const n = vals.length;
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const variance = vals.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1);
  const median = n % 2 === 0
    ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2
    : sorted[Math.floor(n / 2)];
  return {
    n, mean, median,
    sd: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[n - 1],
    variance
  };
}

export function chiSquare(observed) {
  const total = observed.reduce((a, b) => a + b, 0);
  const expected = observed.map(() => total / observed.length);
  const chi2 = observed.reduce((s, o, i) => s + (o - expected[i]) ** 2 / expected[i], 0);
  return { chi2, df: observed.length - 1, n: observed.length };
}

export function welchTTest(a, b) {
  const sa = descriptiveStats(a);
  const sb = descriptiveStats(b);
  if (!sa || !sb) return null;
  const se = Math.sqrt(sa.variance / sa.n + sb.variance / sb.n);
  const t = (sa.mean - sb.mean) / se;
  const df = Math.round(
    (sa.variance / sa.n + sb.variance / sb.n) ** 2 /
    ((sa.variance / sa.n) ** 2 / (sa.n - 1) + (sb.variance / sb.n) ** 2 / (sb.n - 1))
  );
  return { t, df, meanDiff: sa.mean - sb.mean };
}