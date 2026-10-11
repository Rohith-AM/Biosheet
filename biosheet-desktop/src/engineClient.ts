import { GridMap } from './types';

const API_BASE = 'http://127.0.0.1:4567/api';

export interface RecalcResult {
  updatedGrid: GridMap;
  engine: 'rust_kernel' | 'local_fallback';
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

/// Checks if Rust native scientific daemon is active
export async function checkKernelHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(1000) });
    return res.ok;
  } catch {
    return false;
  }
}

/// Recalculates the entire spreadsheet grid via Rust backend or local client fallback
export async function recalculateGrid(grid: GridMap): Promise<RecalcResult> {
  const start = performance.now();

  const formulas: Record<string, string> = {};
  const raw_values: Record<string, string> = {};

  for (const [key, cell] of Object.entries(grid)) {
    if (cell.raw.startsWith('=')) {
      formulas[key] = cell.raw;
    } else {
      raw_values[key] = cell.raw;
    }
  }

  // Attempt Rust Daemon API call
  try {
    const res = await fetch(`${API_BASE}/batch_recalculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formulas, raw_values }),
      signal: AbortSignal.timeout(1500),
    });

    if (res.ok) {
      const data = await res.json();
      const updated: GridMap = { ...grid };

      // Apply calculated values
      for (const [key, numVal] of Object.entries(data.calculated as Record<string, number>)) {
        updated[key] = {
          ...updated[key],
          numericValue: numVal,
          value: formatScientificNumber(numVal),
          error: undefined,
        };
      }

      // Apply errors
      for (const [key, errMsg] of Object.entries(data.errors as Record<string, string>)) {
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

  // Client-side fallback evaluator
  const updated: GridMap = { ...grid };
  for (const [key, cell] of Object.entries(grid)) {
    if (cell.raw.startsWith('=')) {
      const evaluated = clientEvaluate(cell.raw, updated);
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

function formatScientificNumber(val: number): string {
  if (Math.abs(val) < 1e-4 && val !== 0) {
    return val.toExponential(4);
  }
  if (Number.isInteger(val)) {
    return val.toString();
  }
  return Number(val.toFixed(4)).toString();
}

function clientEvaluate(
  formula: string,
  grid: GridMap
): { display: string; num?: number; error?: string } {
  try {
    const text = formula.slice(1).trim();

    // Check functions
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
          } else if (cell && !isNaN(parseFloat(cell.raw))) {
            nums.push(parseFloat(cell.raw));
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
        const sum = nums.reduce((a, b) => a + b, 0);
        return { display: formatScientificNumber(sum), num: sum };
      }

      if (funcName === 'AVERAGE' || funcName === 'MEAN') {
        const nums = getRangeNumbers(argsRaw[0]);
        if (nums.length === 0) return { display: '0', num: 0 };
        const avg = nums.reduce((a, b) => a + b, 0) / nums.length;
        return { display: formatScientificNumber(avg), num: avg };
      }

      if (funcName === 'SHANNON') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        const total = nums.reduce((a, b) => a + b, 0);
        if (total <= 0) return { display: '0', num: 0 };
        let h = 0;
        for (const n of nums) {
          const p = n / total;
          h -= p * Math.log(p);
        }
        return { display: formatScientificNumber(h), num: h };
      }

      if (funcName === 'SIMPSON') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        const total = nums.reduce((a, b) => a + b, 0);
        if (total <= 1) return { display: '0', num: 0 };
        let num = 0;
        for (const n of nums) num += n * (n - 1);
        const d = 1 - num / (total * (total - 1));
        return { display: formatScientificNumber(d), num: d };
      }

      if (funcName === 'RICHNESS') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        return { display: nums.length.toString(), num: nums.length };
      }

      if (funcName === 'EVENNESS') {
        const nums = getRangeNumbers(argsRaw[0]).filter((x) => x > 0);
        const s = nums.length;
        if (s <= 1) return { display: '1', num: 1 };
        const total = nums.reduce((a, b) => a + b, 0);
        let h = 0;
        for (const n of nums) {
          const p = n / total;
          h -= p * Math.log(p);
        }
        const j = h / Math.log(s);
        return { display: formatScientificNumber(j), num: j };
      }

      if (funcName === 'MICHAELIS') {
        const s = getArgVal(argsRaw[0]);
        const vmax = getArgVal(argsRaw[1]);
        const km = getArgVal(argsRaw[2]);
        const v = (vmax * s) / (km + s);
        return { display: formatScientificNumber(v), num: v };
      }

      if (funcName === 'GC_CONTENT') {
        const cell = grid[argsRaw[0].toUpperCase()];
        const seq = (cell ? cell.raw : argsRaw[0]).replace(/[^ATGCatgc]/g, '').toUpperCase();
        if (seq.length === 0) return { display: '0', num: 0 };
        let gc = 0;
        for (const ch of seq) if (ch === 'G' || ch === 'C') gc++;
        const pct = (gc / seq.length) * 100;
        return { display: formatScientificNumber(pct) + '%', num: pct };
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
          return { display: formatScientificNumber(tm) + ' °C', num: tm };
        }
        let gc = 0;
        for (const ch of seq) if (ch === 'G' || ch === 'C') gc++;
        const gcPct = (gc / seq.length) * 100;
        const tm = 81.5 + 16.6 * Math.log10(0.05) + 0.41 * gcPct - 600 / seq.length;
        return { display: formatScientificNumber(tm) + ' °C', num: tm };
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
      return { display: formatScientificNumber(result), num: result };
    }
    return { display: String(result) };
  } catch (err: any) {
    return { display: '#ERROR!', error: err.message || 'Evaluation error' };
  }
}
