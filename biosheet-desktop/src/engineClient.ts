import { GridMap, PrecisionMode, EngineType } from './types';
import initWasm, { batch_recalculate_wasm } from './wasm/biosheet_wasm';

const API_BASE = 'http://127.0.0.1:4567/api';

let wasmInitPromise: Promise<boolean> | null = null;

async function ensureWasmReady(): Promise<boolean> {
  if (!wasmInitPromise) {
    wasmInitPromise = initWasm()
      .then(() => true)
      .catch(() => false);
  }
  return wasmInitPromise;
}

export interface RecalcResult {
  updatedGrid: GridMap;
  engine: EngineType;
  latencyMs: number;
}

export function colToLetter(col: number): string {
  let temp = col + 1;
  let letter = '';
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter;
}

export function letterToCol(letters: string): number {
  let col = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return col - 1;
}

export function a1ToCoord(a1: string): { col: number; row: number } | null {
  const match = a1.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  return {
    col: letterToCol(match[1]),
    row: parseInt(match[2], 10) - 1,
  };
}

export function coordToA1(col: number, row: number): string {
  return `${colToLetter(col)}${row + 1}`;
}

export function expandRange(c1: string, c2: string): string[] {
  const p1 = a1ToCoord(c1);
  const p2 = a1ToCoord(c2);
  if (!p1 || !p2) return [];

  const minCol = Math.min(p1.col, p2.col);
  const maxCol = Math.max(p1.col, p2.col);
  const minRow = Math.min(p1.row, p2.row);
  const maxRow = Math.max(p1.row, p2.row);

  const coords: string[] = [];
  for (let c = minCol; c <= maxCol; c++) {
    for (let r = minRow; r <= maxRow; r++) {
      coords.push(coordToA1(c, r));
    }
  }
  return coords;
}

/// In-memory cache for UniProt database entries (~2KB JSON per entry)
const uniprotCache = new Map<string, Record<string, string | number>>();

export async function fetchUniProtSummary(
  accession: string
): Promise<Record<string, string | number>> {
  const acc = accession.trim().toUpperCase().replace(/["']/g, '');
  if (uniprotCache.has(acc)) {
    return uniprotCache.get(acc)!;
  }
  try {
    const res = await fetch(`https://rest.uniprot.org/uniprotkb/${acc}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const proteinName =
      data.proteinDescription?.recommendedName?.fullName?.value ||
      data.proteinDescription?.submissionNames?.[0]?.fullName?.value ||
      data.uniProtkbId ||
      acc;
    const gene = data.genes?.[0]?.geneName?.value || 'N/A';
    const organism = data.organism?.scientificName || 'N/A';
    const length = data.sequence?.length || 0;
    const massDa = data.sequence?.molWeight || 0;
    const massKda = Math.round((massDa / 1000) * 100) / 100;

    const summary: Record<string, string | number> = {
      name: proteinName,
      gene,
      organism,
      length,
      mass_da: massDa,
      mass_kda: massKda,
      mass: massKda,
    };
    uniprotCache.set(acc, summary);
    return summary;
  } catch (err: any) {
    const errObj = { error: `#ERROR! ${err.message || 'UniProt failed'}` };
    uniprotCache.set(acc, errObj as any);
    return errObj as any;
  }
}

/// Checks if Rust native scientific daemon is active
export async function checkKernelHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

export function formatScientificNumber(
  val: number,
  precisionMode: PrecisionMode = 'standard_17'
): string {
  if (precisionMode === 'ultra_21') {
    if (Math.abs(val) >= 1e21 || (Math.abs(val) < 1e-4 && val !== 0)) {
      return val.toPrecision(21);
    }
    const s = val.toPrecision(21);
    return s.includes('.') ? s.replace(/\.?0+$/, '') : s;
  }

  // Standard mode
  if (Math.abs(val) >= 1e15 || (Math.abs(val) < 1e-4 && val !== 0)) {
    return val.toExponential(4);
  }
  if (Number.isInteger(val)) {
    return val.toString();
  }
  return Number(val.toFixed(4)).toString();
}

/// Recalculates the entire spreadsheet grid via Rust backend or local client fallback
export async function recalculateGrid(
  grid: GridMap,
  precisionMode: PrecisionMode = 'standard_17'
): Promise<RecalcResult> {
  const start = performance.now();

  const formulas: Record<string, string> = {};
  const raw_values: Record<string, string> = {};

  // Pre-fetch any UniProt lookups asynchronously in parallel
  const uniprotFetches: Promise<any>[] = [];
  for (const cell of Object.values(grid)) {
    if (cell.raw.startsWith('=')) {
      const match = cell.raw.match(/UNIPROT\s*\(\s*["']?([A-Z0-9_]+)["']?/i);
      if (match) {
        uniprotFetches.push(fetchUniProtSummary(match[1]));
      }
    }
  }
  if (uniprotFetches.length > 0) {
    await Promise.allSettled(uniprotFetches);
  }

  for (const [key, cell] of Object.entries(grid)) {
    if (cell.raw.startsWith('=')) {
      formulas[key] = cell.raw;
    } else {
      raw_values[key] = cell.raw;
    }
  }

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost');

  // Attempt Rust Daemon API call only when running locally (avoids 1500ms timeout on Vercel)
  if (isLocalHost) try {
    const res = await fetch(`${API_BASE}/batch_recalculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formulas, raw_values }),
      signal: AbortSignal.timeout(400),
    });

    if (res.ok) {
      const data = await res.json();
      const updated: GridMap = { ...grid };

      // Apply calculated values
      for (const [key, numVal] of Object.entries(data.calculated as Record<string, number>)) {
        updated[key] = {
          ...updated[key],
          numericValue: numVal,
          value: formatScientificNumber(numVal, precisionMode),
          error: undefined,
        };
      }

      // Apply errors or resolve UniProt client functions if unhandled by pure Rust float DAG
      for (const [key, errMsg] of Object.entries(data.errors as Record<string, string>)) {
        const rawFormula = formulas[key] || '';
        const match = rawFormula.match(/UNIPROT\s*\(\s*["']?([A-Z0-9_]+)["']?(?:\s*,\s*["']?([A-Z_]+)["']?)?\s*\)/i);
        if (match) {
          const acc = match[1].toUpperCase();
          const field = (match[2] || 'name').toLowerCase();
          const info = uniprotCache.get(acc);
          if (info && !info.error) {
            const val = info[field] ?? info.name ?? 'N/A';
            const num = typeof val === 'number' ? val : parseFloat(String(val));
            updated[key] = {
              ...updated[key],
              value: String(val),
              numericValue: isNaN(num) ? undefined : num,
              error: undefined,
            };
            continue;
          }
        }

        updated[key] = {
          ...updated[key],
          value: errMsg,
          error: errMsg,
        };
      }

      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      return { updatedGrid: updated, engine: 'rust_kernel', latencyMs };
    }
  } catch {
    // Daemon unavailable; gracefully fallback to built-in client evaluation
  }

  // 2. Real compiled Rust `biosheet-core` via WebAssembly (runs in EVERY browser, zero server!)
  const wasmReady = await ensureWasmReady();
  if (wasmReady) {
    try {
      const wasmStart = performance.now();
      const rawJson = batch_recalculate_wasm(JSON.stringify({ formulas, raw_values }));
      const data = JSON.parse(rawJson);
      const updated: GridMap = { ...grid };

      for (const [key, numVal] of Object.entries((data.calculated || {}) as Record<string, number>)) {
        updated[key] = {
          ...updated[key],
          numericValue: numVal,
          value: formatScientificNumber(numVal, precisionMode),
          error: undefined,
        };
      }

      for (const [key, errMsg] of Object.entries((data.errors || {}) as Record<string, string>)) {
        const rawFormula = formulas[key] || '';
        const match = rawFormula.match(/UNIPROT\s*\(\s*["']?([A-Z0-9_]+)["']?(?:\s*,\s*["']?([A-Z_]+)["']?)?\s*\)/i);
        if (match) {
          const acc = match[1].toUpperCase();
          const field = (match[2] || 'name').toLowerCase();
          const info = uniprotCache.get(acc);
          if (info && !info.error) {
            const val = info[field] ?? info.name ?? 'N/A';
            const num = typeof val === 'number' ? val : parseFloat(String(val));
            updated[key] = {
              ...updated[key],
              value: String(val),
              numericValue: isNaN(num) ? undefined : num,
              error: undefined,
            };
            continue;
          }
        }

        updated[key] = {
          ...updated[key],
          value: errMsg,
          error: errMsg,
        };
      }

      const latencyMs = Math.round((performance.now() - wasmStart) * 100) / 100;
      return { updatedGrid: updated, engine: 'rust_wasm', latencyMs };
    } catch {
      // Fall through to JS fallback only if WASM invocation fails
    }
  }

  // 3. Client-side fallback evaluator (only if WASM is unavailable)
  const updated: GridMap = { ...grid };
  for (const [key, cell] of Object.entries(grid)) {
    if (cell.raw.startsWith('=')) {
      const evaluated = clientEvaluate(cell.raw, updated, precisionMode);
      updated[key] = {
        ...cell,
        value: evaluated.display,
        numericValue: evaluated.num,
        error: evaluated.error,
      };
    } else {
      const n = parseFloat(cell.raw);
      updated[key] = {
        ...cell,
        value: cell.raw,
        numericValue: isNaN(n) ? undefined : n,
      };
    }
  }

  const latencyMs = Math.round((performance.now() - start) * 100) / 100;
  return { updatedGrid: updated, engine: 'local_fallback', latencyMs };
}

function clientEvaluate(
  formula: string,
  grid: GridMap,
  precisionMode: PrecisionMode = 'standard_17'
): { display: string; num?: number; error?: string } {
  try {
    const text = formula.slice(1).trim();

    // Check UNIPROT function
    const uniMatch = text.match(/^UNIPROT\s*\(\s*["']?([A-Z0-9_]+)["']?(?:\s*,\s*["']?([A-Z_]+)["']?)?\s*\)$/i);
    if (uniMatch) {
      const acc = uniMatch[1].toUpperCase();
      const field = (uniMatch[2] || 'name').toLowerCase();
      const info = uniprotCache.get(acc);
      if (info) {
        if (info.error) return { display: String(info.error), error: String(info.error) };
        const val = info[field] ?? info.name ?? 'N/A';
        const num = typeof val === 'number' ? val : parseFloat(String(val));
        return { display: String(val), num: isNaN(num) ? undefined : num };
      }
      return { display: 'Loading UniProt...' };
    }

    // Check general functions
    const funcMatch = text.match(/^([A-Z_]+)\((.*)\)$/i);
    if (funcMatch) {
      const funcName = funcMatch[1].toUpperCase();
      const argsRaw = funcMatch[2].split(',').map((s) => s.trim());

      const getRangeNumbers = (rangeStr: string): number[] => {
        const parts = rangeStr.split(':');
        const coords = parts.length === 2 ? expandRange(parts[0], parts[1]) : [rangeStr];
        const nums: number[] = [];
        for (const c of coords) {
          const cell = grid[c];
          if (cell && cell.numericValue !== undefined && !isNaN(cell.numericValue)) {
            nums.push(cell.numericValue);
          }
        }
        return nums;
      };

      const getArgVal = (arg: string): number => {
        const cell = grid[arg.toUpperCase()];
        if (cell && cell.numericValue !== undefined) return cell.numericValue;
        const parsed = parseFloat(arg);
        return isNaN(parsed) ? 0 : parsed;
      };

      if (funcName === 'SUM') {
        const nums = getRangeNumbers(argsRaw[0]);
        const s = nums.reduce((a, b) => a + b, 0);
        return { display: formatScientificNumber(s, precisionMode), num: s };
      }

      if (funcName === 'MEAN' || funcName === 'AVERAGE') {
        const nums = getRangeNumbers(argsRaw[0]);
        if (nums.length === 0) return { display: '0', num: 0 };
        const m = nums.reduce((a, b) => a + b, 0) / nums.length;
        return { display: formatScientificNumber(m, precisionMode), num: m };
      }

      if (funcName === 'SHANNON') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        const tot = nums.reduce((a, b) => a + b, 0);
        if (tot === 0) return { display: '0', num: 0 };
        let h = 0;
        for (const n of nums) {
          const p = n / tot;
          h -= p * Math.log(p);
        }
        return { display: formatScientificNumber(h, precisionMode), num: h };
      }

      if (funcName === 'SIMPSON') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        const N = nums.reduce((a, b) => a + b, 0);
        if (N <= 1) return { display: '0', num: 0 };
        let numerator = 0;
        for (const n of nums) {
          numerator += n * (n - 1);
        }
        const d = 1 - numerator / (N * (N - 1));
        return { display: formatScientificNumber(d, precisionMode), num: d };
      }

      if (funcName === 'RICHNESS') {
        const s = getRangeNumbers(argsRaw[0]).filter((x) => x > 0).length;
        return { display: formatScientificNumber(s, precisionMode), num: s };
      }

      if (funcName === 'EVENNESS') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        const s = nums.length;
        const tot = nums.reduce((a, b) => a + b, 0);
        if (s <= 1 || tot === 0) return { display: '0', num: 0 };
        let h = 0;
        for (const n of nums) {
          const p = n / tot;
          h -= p * Math.log(p);
        }
        const j = h / Math.log(s);
        return { display: formatScientificNumber(j, precisionMode), num: j };
      }

      if (funcName === 'BEER_LAMBERT') {
        const a = getArgVal(argsRaw[0]);
        const eps = getArgVal(argsRaw[1]);
        const l = getArgVal(argsRaw[2]);
        if (eps * l === 0) return { display: '#DIV/0!', error: 'Division by zero' };
        const c = a / (eps * l);
        return { display: formatScientificNumber(c, precisionMode), num: c };
      }

      if (funcName === 'DILUTION') {
        const c1 = getArgVal(argsRaw[0]);
        const v1 = getArgVal(argsRaw[1]);
        const v2 = getArgVal(argsRaw[2]);
        if (v2 === 0) return { display: '#DIV/0!', error: 'Division by zero' };
        const c2 = (c1 * v1) / v2;
        return { display: formatScientificNumber(c2, precisionMode), num: c2 };
      }

      if (funcName === 'MIN') {
        const nums = getRangeNumbers(argsRaw[0]);
        if (nums.length === 0) return { display: '0', num: 0 };
        const m = Math.min(...nums);
        return { display: formatScientificNumber(m, precisionMode), num: m };
      }

      if (funcName === 'MAX') {
        const nums = getRangeNumbers(argsRaw[0]);
        if (nums.length === 0) return { display: '0', num: 0 };
        const m = Math.max(...nums);
        return { display: formatScientificNumber(m, precisionMode), num: m };
      }

      if (funcName === 'COUNT') {
        const c = getRangeNumbers(argsRaw[0]).length;
        return { display: formatScientificNumber(c, precisionMode), num: c };
      }

      if (funcName === 'STDEV') {
        const nums = getRangeNumbers(argsRaw[0]);
        if (nums.length < 2) return { display: '0', num: 0 };
        const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        const variance = nums.reduce((acc, x) => acc + (x - mean) ** 2, 0) / (nums.length - 1);
        const sd = Math.sqrt(variance);
        return { display: formatScientificNumber(sd, precisionMode), num: sd };
      }

      if (funcName === 'MICHAELIS') {
        const s = getArgVal(argsRaw[0]);
        const vmax = getArgVal(argsRaw[1]);
        const km = getArgVal(argsRaw[2]);
        const v = (vmax * s) / (km + s);
        return { display: formatScientificNumber(v, precisionMode), num: v };
      }

      if (funcName === 'GC_CONTENT') {
        const cell = grid[argsRaw[0].toUpperCase()];
        const seq = (cell ? cell.raw : argsRaw[0]).replace(/[^ATGCatgc]/g, '').toUpperCase();
        if (seq.length === 0) return { display: '0', num: 0 };
        let gc = 0;
        for (const ch of seq) if (ch === 'G' || ch === 'C') gc++;
        const pct = (gc / seq.length) * 100;
        return { display: formatScientificNumber(pct, precisionMode) + '%', num: pct };
      }

      if (funcName === 'TM') {
        const cell = grid[argsRaw[0].toUpperCase()];
        const seq = (cell ? cell.raw : argsRaw[0]).replace(/[^ATGCatgc]/g, '').toUpperCase();
        if (seq.length < 14) {
          let at = 0, gc = 0;
          for (const ch of seq) {
            if (ch === 'A' || ch === 'T') at++;
            if (ch === 'G' || ch === 'C') gc++;
          }
          const tm = 2 * at + 4 * gc;
          return { display: formatScientificNumber(tm, precisionMode) + ' °C', num: tm };
        }
        let gc = 0;
        for (const ch of seq) if (ch === 'G' || ch === 'C') gc++;
        const gcPct = (gc / seq.length) * 100;
        const tm = 81.5 + 16.6 * Math.log10(0.05) + 0.41 * gcPct - 600 / seq.length;
        return { display: formatScientificNumber(tm, precisionMode) + ' °C', num: tm };
      }
    }

    // Simple arithmetic fallback: replace cell references with their numeric values
    let expr = text;
    expr = expr.replace(/[A-Z]+\d+/gi, (cellRef) => {
      const cell = grid[cellRef.toUpperCase()];
      if (cell && cell.numericValue !== undefined) {
        return cell.numericValue.toString();
      }
      return '0';
    });

    // Safe mathematical evaluate
    const result = Function(`"use strict"; return (${expr})`)();
    if (typeof result === 'number' && !isNaN(result)) {
      return { display: formatScientificNumber(result, precisionMode), num: result };
    }
    return { display: String(result) };
  } catch (err: any) {
    return { display: '#ERROR!', error: err.message || 'Evaluation error' };
  }
}
