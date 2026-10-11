import React from 'react';
import { SelectionRange, GridMap } from '../types';
import { coordToA1 } from '../engineClient';
import { Activity } from 'lucide-react';

interface StatusBarProps {
  grid: GridMap;
  selectionRange: SelectionRange | null;
  activeCell: string;
  engine: 'rust_kernel' | 'local_fallback';
  latencyMs: number;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  grid,
  selectionRange,
  activeCell,
  engine,
  latencyMs,
}) => {
  // Compute summary stats for currently selected cells
  const selectedNums: number[] = [];

  if (selectionRange) {
    for (let c = selectionRange.startCol; c <= selectionRange.endCol; c++) {
      for (let r = selectionRange.startRow; r <= selectionRange.endRow; r++) {
        const key = coordToA1(c, r);
        const cell = grid[key];
        if (cell?.numericValue !== undefined && !isNaN(cell.numericValue)) {
          selectedNums.push(cell.numericValue);
        }
      }
    }
  }

  const count = selectedNums.length;
  const sum = selectedNums.reduce((a, b) => a + b, 0);
  const mean = count > 0 ? sum / count : 0;
  const min = count > 0 ? Math.min(...selectedNums) : 0;
  const max = count > 0 ? Math.max(...selectedNums) : 0;

  // Shannon index on selection if multiple positive values
  let shannon: number | null = null;
  if (count > 1) {
    const pos = selectedNums.filter((x) => x > 0);
    const tot = pos.reduce((a, b) => a + b, 0);
    if (tot > 0) {
      shannon = 0;
      for (const p of pos) {
        const pi = p / tot;
        shannon -= pi * Math.log(pi);
      }
    }
  }

  const selectionText = selectionRange
    ? `${coordToA1(selectionRange.startCol, selectionRange.startRow)}:${coordToA1(
        selectionRange.endCol,
        selectionRange.endRow
      )} (${
        (selectionRange.endCol - selectionRange.startCol + 1) *
        (selectionRange.endRow - selectionRange.startRow + 1)
      } cells)`
    : activeCell;

  return (
    <footer className="bg-slate-900 border-t border-slate-800 px-3 py-1 flex items-center justify-between text-[11px] font-mono text-slate-400 select-none">
      {/* Selection Label */}
      <div className="flex items-center gap-3">
        <span className="text-slate-300 font-bold">{selectionText}</span>
        {count > 0 && (
          <div className="flex items-center gap-3 text-slate-400">
            <span>Count: <strong className="text-slate-200">{count}</strong></span>
            <span>Sum: <strong className="text-emerald-400">{sum.toFixed(3)}</strong></span>
            <span>Average: <strong className="text-emerald-400">{mean.toFixed(3)}</strong></span>
            <span>Min: <strong className="text-slate-200">{min}</strong></span>
            <span>Max: <strong className="text-slate-200">{max}</strong></span>
            {shannon !== null && (
              <span>H': <strong className="text-cyan-400">{shannon.toFixed(4)}</strong></span>
            )}
          </div>
        )}
      </div>

      {/* Latency & Precision Badge */}
      <div className="flex items-center gap-2 text-slate-500">
        <Activity className="w-3 h-3 text-emerald-400" />
        <span>
          Kernel:{' '}
          <span className="text-emerald-400 font-bold">
            {engine === 'rust_kernel' ? 'Rust Daemon (Neumaier Float64)' : 'Client Local'}
          </span>
        </span>
        <span>•</span>
        <span>
          Latency:{' '}
          <span className="text-slate-300 font-bold">{latencyMs} ms</span>
        </span>
      </div>
    </footer>
  );
};
