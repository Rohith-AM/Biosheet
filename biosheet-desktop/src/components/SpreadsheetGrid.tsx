import React, { useState, useRef } from 'react';
import { GridMap, SelectionRange, AppTheme } from '../types';
import { colToLetter, coordToA1 } from '../engineClient';

interface SpreadsheetGridProps {
  grid: GridMap;
  activeCell: string;
  onSelectCell: (coord: string) => void;
  onUpdateCell: (coord: string, raw: string) => void;
  selectionRange: SelectionRange | null;
  onSelectRange: (range: SelectionRange | null) => void;
  theme: AppTheme;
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
  theme,
}) => {
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [dragStart, setDragStart] = useState<{ col: number; row: number } | null>(null);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  const isLight = theme === 'light';

  const getColWidthClass = (colIdx: number) => {
    return colIdx === 0 ? 'w-64 min-w-[16rem]' : 'w-36 min-w-[9rem]';
  };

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
      className={`flex-1 overflow-auto outline-none select-none relative font-mono text-xs transition-colors ${
        isLight ? 'bg-slate-100 text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      <div className="inline-block min-w-full">
        {/* Column Headers Row */}
        <div
          className={`flex sticky top-0 z-20 border-b transition-colors ${
            isLight
              ? 'bg-slate-200 border-slate-300'
              : 'bg-slate-900 border-slate-700 shadow-sm'
          }`}
        >
          {/* Top-Left Corner Cell */}
          <div
            className={`w-12 h-7 flex items-center justify-center border-r text-[10px] font-bold sticky left-0 z-30 select-none ${
              isLight
                ? 'bg-slate-200 border-slate-300 text-slate-500'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            #
          </div>

          {/* Column Header Letters */}
          {Array.from({ length: TOTAL_COLS }).map((_, colIdx) => (
            <div
              key={colIdx}
              className={`${getColWidthClass(
                colIdx
              )} h-7 flex items-center justify-center border-r text-[11px] font-bold select-none ${
                isLight
                  ? 'bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              {colToLetter(colIdx)}
            </div>
          ))}
        </div>

        {/* Data Rows */}
        {Array.from({ length: TOTAL_ROWS }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className={`flex ${
              isLight
                ? 'hover:bg-slate-50'
                : 'hover:bg-slate-900/40'
            }`}
          >
            {/* Sticky Row Number Column */}
            <div
              className={`w-12 h-7 flex items-center justify-center border-r border-b text-[10px] font-bold sticky left-0 z-10 select-none ${
                isLight
                  ? 'bg-slate-150 border-slate-300 text-slate-600'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
              }`}
            >
              {rowIdx + 1}
            </div>

            {/* Cells in Current Row */}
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
                  className={`${getColWidthClass(
                    colIdx
                  )} h-7 px-2 flex items-center border-r border-b text-xs overflow-hidden relative cursor-cell transition-all ${
                    isLight
                      ? 'border-slate-300 bg-white'
                      : 'border-slate-750/70 bg-slate-925'
                  } ${
                    isActive
                      ? isLight
                        ? 'ring-2 ring-emerald-600 bg-emerald-50 z-10'
                        : 'ring-2 ring-emerald-400 bg-emerald-950/40 z-10'
                      : inSelection
                      ? isLight
                        ? 'bg-emerald-100/60'
                        : 'bg-emerald-950/30'
                      : ''
                  }`}
                  style={!isLight ? { backgroundColor: isActive ? '#064e3b33' : '#0a0f1d' } : undefined}
                >
                  {isEditing ? (
                    <input
                      autoFocus
                      type="text"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onBlur={commitEdit}
                      className={`w-full h-full font-mono text-xs outline-none px-1 rounded-sm ${
                        isLight
                          ? 'bg-white text-emerald-800'
                          : 'bg-slate-950 text-emerald-300'
                      }`}
                    />
                  ) : (
                    <span
                      className={`truncate w-full select-none ${
                        hasError
                          ? 'text-rose-500 font-bold'
                          : hasFormula
                          ? isLight
                            ? 'text-emerald-700 font-semibold'
                            : 'text-emerald-300 font-medium'
                          : isNumeric
                          ? isLight
                            ? 'text-slate-900 text-right'
                            : 'text-slate-100 text-right font-medium'
                          : isLight
                          ? 'text-slate-800 text-left'
                          : 'text-slate-200 text-left'
                      }`}
                      title={cell?.raw}
                    >
                      {cell ? cell.value : ''}
                    </span>
                  )}

                  {/* Formula Marker Dot */}
                  {hasFormula && !hasError && !isEditing && (
                    <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-sm" />
                  )}

                  {/* Excel-style Active Cell Corner Fill Handle */}
                  {isActive && !isEditing && (
                    <div
                      className={`absolute -bottom-1 -right-1 w-2.5 h-2.5 rounded-sm shadow-md cursor-crosshair z-20 ${
                        isLight ? 'bg-emerald-600 border border-white' : 'bg-emerald-400 border border-slate-950'
                      }`}
                      title="Drag to auto-fill formula"
                    />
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
