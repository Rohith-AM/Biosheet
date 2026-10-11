import React, { useState, useRef } from 'react';
import { GridMap, SelectionRange } from '../types';
import { colToLetter, coordToA1 } from '../engineClient';

interface SpreadsheetGridProps {
  grid: GridMap;
  activeCell: string;
  onSelectCell: (coord: string) => void;
  onUpdateCell: (coord: string, raw: string) => void;
  selectionRange: SelectionRange | null;
  onSelectRange: (range: SelectionRange | null) => void;
}

const TOTAL_COLS = 26; // A through Z
const TOTAL_ROWS = 100; // 100 rows

export const SpreadsheetGrid: React.FC<SpreadsheetGridProps> = ({
  grid,
  activeCell,
  onSelectCell,
  onUpdateCell,
  selectionRange,
  onSelectRange,
}) => {
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [dragStart, setDragStart] = useState<{ col: number; row: number } | null>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  const handleCellClick = (col: number, row: number, e: React.MouseEvent) => {
    const key = coordToA1(col, row);
    onSelectCell(key);

    if (e.shiftKey && dragStart) {
      onSelectRange({
        startCol: Math.min(dragStart.col, col),
        startRow: Math.min(dragStart.row, row),
        endCol: Math.max(dragStart.col, col),
        endRow: Math.max(dragStart.row, row),
      });
    } else {
      setDragStart({ col, row });
      onSelectRange({ startCol: col, startRow: row, endCol: col, endRow: row });
    }
  };

  const handleDoubleClick = (col: number, row: number) => {
    const key = coordToA1(col, row);
    const cell = grid[key];
    setEditingCell(key);
    setEditText(cell ? cell.raw : '');
  };

  const commitEdit = () => {
    if (editingCell) {
      onUpdateCell(editingCell, editText);
      setEditingCell(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (editingCell) {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitEdit();
      } else if (e.key === 'Escape') {
        setEditingCell(null);
      }
      return;
    }

    // Grid Navigation
    const match = activeCell.match(/^([A-Z]+)(\d+)$/);
    if (!match) return;
    let col = match[1].charCodeAt(0) - 65;
    let row = parseInt(match[2], 10) - 1;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      row = Math.max(0, row - 1);
      const nextKey = coordToA1(col, row);
      onSelectCell(nextKey);
      onSelectRange({ startCol: col, startRow: row, endCol: col, endRow: row });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      row = Math.min(TOTAL_ROWS - 1, row + 1);
      const nextKey = coordToA1(col, row);
      onSelectCell(nextKey);
      onSelectRange({ startCol: col, startRow: row, endCol: col, endRow: row });
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      col = Math.max(0, col - 1);
      const nextKey = coordToA1(col, row);
      onSelectCell(nextKey);
      onSelectRange({ startCol: col, startRow: row, endCol: col, endRow: row });
    } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault();
      col = Math.min(TOTAL_COLS - 1, col + 1);
      const nextKey = coordToA1(col, row);
      onSelectCell(nextKey);
      onSelectRange({ startCol: col, startRow: row, endCol: col, endRow: row });
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      handleDoubleClick(col, row);
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onUpdateCell(activeCell, '');
    }
  };

  return (
    <div
      ref={gridContainerRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      className="flex-1 overflow-auto bg-slate-950 outline-none select-none relative font-mono text-xs"
    >
      <div className="inline-block min-w-full">
        {/* Column Headers Row */}
        <div className="flex sticky top-0 z-20 bg-slate-900 border-b border-slate-800">
          <div className="w-12 h-6 flex items-center justify-center bg-slate-900 border-r border-slate-800 text-[10px] text-slate-500 font-bold sticky left-0 z-30">
            #
          </div>
          {Array.from({ length: TOTAL_COLS }).map((_, colIdx) => (
            <div
              key={colIdx}
              className="w-28 h-6 flex items-center justify-center bg-slate-900 border-r border-slate-800 text-[11px] font-bold text-slate-400 select-none"
            >
              {colToLetter(colIdx)}
            </div>
          ))}
        </div>

        {/* Data Rows */}
        {Array.from({ length: TOTAL_ROWS }).map((_, rowIdx) => (
          <div key={rowIdx} className="flex border-b border-slate-900 hover:bg-slate-900/30">
            {/* Sticky Row Number */}
            <div className="w-12 h-6 flex items-center justify-center bg-slate-900 border-r border-slate-800 text-[10px] text-slate-500 font-semibold sticky left-0 z-10 select-none">
              {rowIdx + 1}
            </div>

            {/* Cells in Row */}
            {Array.from({ length: TOTAL_COLS }).map((_, colIdx) => {
              const cellKey = coordToA1(colIdx, rowIdx);
              const cell = grid[cellKey];
              const isActive = activeCell === cellKey;
              const isEditing = editingCell === cellKey;

              const inSelection =
                selectionRange &&
                colIdx >= selectionRange.startCol &&
                colIdx <= selectionRange.endCol &&
                rowIdx >= selectionRange.startRow &&
                rowIdx <= selectionRange.endRow;

              const isNumeric = cell?.numericValue !== undefined;
              const hasFormula = cell?.raw.startsWith('=');
              const hasError = !!cell?.error;

              return (
                <div
                  key={colIdx}
                  onClick={(e) => handleCellClick(colIdx, rowIdx, e)}
                  onDoubleClick={() => handleDoubleClick(colIdx, rowIdx)}
                  className={`w-28 h-6 px-1.5 flex items-center border-r border-slate-900 text-xs overflow-hidden relative cursor-cell transition-all ${
                    isActive
                      ? 'border-2 border-emerald-400 z-10 bg-emerald-950/20'
                      : inSelection
                      ? 'bg-emerald-950/30'
                      : ''
                  }`}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onBlur={commitEdit}
                      className="w-full h-full bg-slate-950 text-emerald-300 font-mono text-xs outline-none px-1"
                    />
                  ) : (
                    <span
                      className={`truncate w-full ${
                        hasError
                          ? 'text-rose-400 font-bold'
                          : hasFormula
                          ? 'text-emerald-300 font-medium'
                          : isNumeric
                          ? 'text-slate-100 text-right'
                          : 'text-slate-300 text-left'
                      }`}
                      title={cell?.raw}
                    >
                      {cell ? cell.value : ''}
                    </span>
                  )}

                  {/* Formula Marker Dot */}
                  {hasFormula && !hasError && !isEditing && (
                    <div className="absolute top-0.5 right-0.5 w-1 h-1 bg-emerald-400 rounded-full" />
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
