import React, { useState, useRef, useEffect, useMemo } from 'react';
import { GridMap, SelectionRange, AppTheme, PrecisionMode } from '../types';
import { colToLetter, coordToA1, letterToCol } from '../engineClient';
import { Plus } from 'lucide-react';

interface SpreadsheetGridProps {
  grid: GridMap;
  activeCell: string;
  onSelectCell: (coord: string) => void;
  onUpdateCell: (coord: string, raw: string) => void;
  selectionRange: SelectionRange | null;
  onSelectRange: (range: SelectionRange | null) => void;
  theme: AppTheme;
  precisionMode?: PrecisionMode;
}

export const SpreadsheetGrid: React.FC<SpreadsheetGridProps> = ({
  grid,
  activeCell,
  onSelectCell,
  onUpdateCell,
  selectionRange,
  onSelectRange,
  theme,
  precisionMode = 'standard_17',
}) => {
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editText, setEditText] = useState('');
  const [dragStart, setDragStart] = useState<{ col: number; row: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [extraRows, setExtraRows] = useState(0);
  const [extraCols, setExtraCols] = useState(0);
  const gridContainerRef = useRef<HTMLDivElement>(null);

  const isLight = theme === 'light';

  // Compute maximum row and col in dataset to dynamically expand grid
  const { maxRowInData, maxColInData } = useMemo(() => {
    let maxR = 0;
    let maxC = 0;
    for (const key of Object.keys(grid)) {
      const match = key.match(/^([A-Z]+)(\d+)$/);
      if (match) {
        const col = letterToCol(match[1]);
        const row = parseInt(match[2], 10) - 1;
        if (row > maxR) maxR = row;
        if (col > maxC) maxC = col;
      }
    }
    return { maxRowInData: maxR, maxColInData: maxC };
  }, [grid]);

  const totalRows = Math.max(100, maxRowInData + 25) + extraRows;
  const totalCols = Math.max(26, maxColInData + 5) + extraCols;

  // Global mouseup to release drag anywhere in window
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      setIsDragging(false);
    };
    window.addEventListener('mouseup', handleGlobalMouseUp);
    return () => window.removeEventListener('mouseup', handleGlobalMouseUp);
  }, []);

  const getColWidthClass = (colIdx: number) => {
    return colIdx === 0 ? 'w-64 min-w-[16rem]' : 'w-36 min-w-[9rem]';
  };

  const handleMouseDown = (col: number, row: number, e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only primary left-click

    const key = coordToA1(col, row);

    if (e.shiftKey && dragStart) {
      onSelectRange({
        startCol: Math.min(dragStart.col, col),
        startRow: Math.min(dragStart.row, row),
        endCol: Math.max(dragStart.col, col),
        endRow: Math.max(dragStart.row, row),
      });
      onSelectCell(key);
    } else {
      setDragStart({ col, row });
      setIsDragging(true);
      onSelectCell(key);
      onSelectRange({ startCol: col, startRow: row, endCol: col, endRow: row });
    }
  };

  const handleMouseEnter = (col: number, row: number) => {
    if (isDragging && dragStart) {
      onSelectRange({
        startCol: Math.min(dragStart.col, col),
        startRow: Math.min(dragStart.row, row),
        endCol: Math.max(dragStart.col, col),
        endRow: Math.max(dragStart.row, row),
      });
    }
  };

  const handleDoubleClick = (col: number, row: number) => {
    const key = coordToA1(col, row);
    setEditingCell(key);
    const cell = grid[key];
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
        // Move down 1 cell
        const match = activeCell.match(/^([A-Z]+)(\d+)$/);
        if (match) {
          const col = letterToCol(match[1]);
          const row = parseInt(match[2], 10) - 1;
          const nextRow = Math.min(totalRows - 1, row + 1);
          const nextKey = coordToA1(col, nextRow);
          onSelectCell(nextKey);
          onSelectRange({ startCol: col, startRow: nextRow, endCol: col, endRow: nextRow });
        }
      } else if (e.key === 'Escape') {
        setEditingCell(null);
      }
      return;
    }

    // Navigation mode
    const match = activeCell.match(/^([A-Z]+)(\d+)$/);
    if (!match) return;

    const col = letterToCol(match[1]);
    const row = parseInt(match[2], 10) - 1;

    let targetCol = col;
    let targetRow = row;

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      targetRow = Math.max(0, row - 1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      targetRow = Math.min(totalRows - 1, row + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      targetCol = Math.max(0, col - 1);
    } else if (e.key === 'ArrowRight' || e.key === 'Tab') {
      e.preventDefault();
      targetCol = Math.min(totalCols - 1, col + 1);
    } else if (e.key === 'Enter' || e.key === 'F2') {
      e.preventDefault();
      handleDoubleClick(col, row);
      return;
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      onUpdateCell(activeCell, '');
      return;
    } else {
      return;
    }

    if (e.shiftKey) {
      const anchor = dragStart || { col, row };
      onSelectRange({
        startCol: Math.min(anchor.col, targetCol),
        startRow: Math.min(anchor.row, targetRow),
        endCol: Math.max(anchor.col, targetCol),
        endRow: Math.max(anchor.row, targetRow),
      });
      onSelectCell(coordToA1(targetCol, targetRow));
    } else {
      setDragStart({ col, row: targetRow });
      const nextKey = coordToA1(targetCol, targetRow);
      onSelectCell(nextKey);
      onSelectRange({ startCol: targetCol, startRow: targetRow, endCol: targetCol, endRow: targetRow });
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
              : 'bg-slate-900 border-slate-800 shadow-sm'
          }`}
        >
          {/* Top-Left Corner Cell */}
          <div
            className={`w-12 h-7 flex items-center justify-center border-r text-[10px] font-bold sticky left-0 z-30 select-none ${
              isLight
                ? 'bg-slate-200 border-slate-300 text-slate-500'
                : 'bg-slate-900 border-slate-800 text-slate-400'
            }`}
          >
            #
          </div>

          {/* Column Header Letters */}
          {Array.from({ length: totalCols }).map((_, colIdx) => (
            <div
              key={colIdx}
              className={`${getColWidthClass(
                colIdx
              )} h-7 flex items-center justify-center border-r text-[11px] font-bold select-none ${
                isLight
                  ? 'bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              {colToLetter(colIdx)}
            </div>
          ))}
        </div>

        {/* Data Rows */}
        {Array.from({ length: totalRows }).map((_, rowIdx) => (
          <div
            key={rowIdx}
            className={`flex ${
              isLight
                ? 'hover:bg-slate-50'
                : 'hover:bg-slate-900/30'
            }`}
          >
            {/* Sticky Row Number Column */}
            <div
              className={`w-12 h-7 flex items-center justify-center border-r border-b text-[10px] font-bold sticky left-0 z-10 select-none ${
                isLight
                  ? 'bg-slate-150 border-slate-300 text-slate-600'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              {rowIdx + 1}
            </div>

            {/* Cells in Current Row */}
            {Array.from({ length: totalCols }).map((_, colIdx) => {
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
                  onMouseDown={(e) => handleMouseDown(colIdx, rowIdx, e)}
                  onMouseEnter={() => handleMouseEnter(colIdx, rowIdx)}
                  onDoubleClick={() => handleDoubleClick(colIdx, rowIdx)}
                  className={`${getColWidthClass(
                    colIdx
                  )} h-7 px-2 flex items-center border-r border-b text-xs overflow-hidden relative cursor-cell transition-all ${
                    isLight
                      ? 'border-slate-200 bg-white'
                      : 'border-white/[0.08] bg-[#090d19]'
                  } ${
                    isActive
                      ? isLight
                        ? 'ring-2 ring-emerald-600 bg-emerald-50/70 z-10'
                        : 'ring-1.5 ring-emerald-400 bg-emerald-950/40 z-10'
                      : inSelection
                      ? isLight
                        ? 'bg-emerald-100/50'
                        : 'bg-emerald-950/25'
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
                      title={
                        cell
                          ? `${cell.raw}${
                              typeof cell.numericValue === 'number'
                                ? `\nExact (21-Digit): ${cell.numericValue.toPrecision(21)}`
                                : ''
                            }`
                          : ''
                      }
                    >
                      {cell
                        ? precisionMode === 'ultra_21' && typeof cell.numericValue === 'number'
                          ? cell.numericValue.toPrecision(21)
                          : cell.value
                        : ''}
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

        {/* Dynamic Grid Expansion Footer */}
        <div
          className={`px-5 py-3 flex items-center justify-between border-t border-b text-xs select-none transition-colors ${
            isLight
              ? 'bg-slate-100/90 border-slate-200 text-slate-600'
              : 'bg-slate-900/80 border-slate-800 text-slate-400'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="font-medium">
              Grid Viewport: <strong className={isLight ? 'text-slate-900' : 'text-slate-200'}>{totalCols} Cols × {totalRows} Rows</strong>
            </span>
            <span className="text-slate-400">•</span>
            <span className="text-[11px] text-emerald-500 font-mono flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Dynamic Auto-Expansion
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setExtraRows((r) => r + 100)}
              className={`flex items-center gap-1 px-3 py-1 rounded border text-xs font-medium transition-all ${
                isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700 shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-slate-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-emerald-500" />
              <span>Add 100 Rows</span>
            </button>
            <button
              onClick={() => setExtraRows((r) => r + 500)}
              className={`flex items-center gap-1 px-3 py-1 rounded border text-xs font-medium transition-all ${
                isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700 shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-slate-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-emerald-500" />
              <span>Add 500 Rows</span>
            </button>
            <button
              onClick={() => setExtraCols((c) => c + 10)}
              className={`flex items-center gap-1 px-3 py-1 rounded border text-xs font-medium transition-all ${
                isLight
                  ? 'bg-white hover:bg-slate-50 border-slate-300 text-slate-700 shadow-sm'
                  : 'bg-slate-800 hover:bg-slate-750 border-slate-700 text-slate-300'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-emerald-500" />
              <span>Add 10 Cols</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
