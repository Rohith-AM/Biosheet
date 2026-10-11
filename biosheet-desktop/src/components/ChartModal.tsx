import React, { useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar, Scatter } from 'react-chartjs-2';
import { X, Download, BarChart2, TrendingUp, ScatterChart } from 'lucide-react';
import { GridMap, SelectionRange, AppTheme } from '../types';
import { coordToA1, colToLetter } from '../engineClient';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend
);

interface ChartModalProps {
  isOpen: boolean;
  onClose: () => void;
  grid: GridMap;
  selectionRange: SelectionRange | null;
  theme: AppTheme;
}

export const ChartModal: React.FC<ChartModalProps> = ({
  isOpen,
  onClose,
  grid,
  selectionRange,
  theme,
}) => {
  const [chartType, setChartType] = useState<'line' | 'bar' | 'scatter'>('line');
  const [xAxisMode, setXAxisMode] = useState<'first_col' | 'row_index'>('first_col');
  const isLight = theme === 'light';

  if (!isOpen) return null;

  // Normalize selection bounds (handles drag in any direction)
  const startCol = selectionRange ? Math.min(selectionRange.startCol, selectionRange.endCol) : 0;
  const endCol = selectionRange ? Math.max(selectionRange.startCol, selectionRange.endCol) : 0;
  const startRow = selectionRange ? Math.min(selectionRange.startRow, selectionRange.endRow) : 0;
  const endRow = selectionRange ? Math.max(selectionRange.startRow, selectionRange.endRow) : 10;

  const colCount = endCol - startCol + 1;
  const rowCount = endRow - startRow + 1;

  const getCellVal = (c: number, r: number) => grid[coordToA1(c, r)]?.value ?? '';
  const getCellNum = (c: number, r: number) => {
    const cell = grid[coordToA1(c, r)];
    if (!cell) return NaN;
    if (typeof cell.numericValue === 'number' && !isNaN(cell.numericValue)) {
      return cell.numericValue;
    }
    const parsed = parseFloat(cell.raw ?? cell.value ?? '');
    return isNaN(parsed) ? NaN : parsed;
  };

  // Detect if selection includes a text header row
  const isRowHeader = (r: number) => {
    let hasString = false;
    for (let c = startCol; c <= endCol; c++) {
      const val = getCellVal(c, r).trim();
      const num = getCellNum(c, r);
      if (val !== '' && isNaN(num)) {
        hasString = true;
        break;
      }
    }
    return hasString;
  };

  const hasHeaderInSelection = rowCount > 1 && isRowHeader(startRow);
  const dataStartRow = hasHeaderInSelection ? startRow + 1 : startRow;

  const labels: string[] = [];
  const seriesData: { label: string; data: number[] }[] = [];

  if (colCount === 1) {
    // Single column selected (e.g. B2:B9, or A1:A8)
    const col = startCol;
    let sName = '';
    if (hasHeaderInSelection) {
      sName = getCellVal(col, startRow);
    } else if (startRow > 0 && isNaN(getCellNum(col, 0)) && getCellVal(col, 0).trim() !== '') {
      sName = getCellVal(col, 0);
    } else {
      sName = `Column ${colToLetter(col)}`;
    }

    // Check if Column 0 has contextual labels (e.g. species or time in Col A when Col B is selected)
    const hasCol0Labels =
      col > 0 &&
      Array.from({ length: endRow - dataStartRow + 1 }, (_, i) => dataStartRow + i).some(
        (r) => getCellVal(0, r).trim() !== ''
      );

    const yData: number[] = [];
    for (let r = dataStartRow; r <= endRow; r++) {
      if (hasCol0Labels) {
        const val = getCellVal(0, r);
        labels.push(val.trim() !== '' ? val : `Row ${r + 1}`);
      } else {
        labels.push(`${r + 1}`);
      }
      const num = getCellNum(col, r);
      yData.push(isNaN(num) ? 0 : num);
    }
    seriesData.push({ label: sName || `Column ${colToLetter(col)}`, data: yData });

  } else if (xAxisMode === 'first_col') {
    // Multi-column with First Column as X / Category labels
    for (let c = startCol + 1; c <= endCol; c++) {
      let sName = '';
      if (hasHeaderInSelection) {
        sName = getCellVal(c, startRow);
      } else if (startRow > 0 && isNaN(getCellNum(c, 0)) && getCellVal(c, 0).trim() !== '') {
        sName = getCellVal(c, 0);
      } else {
        sName = `Col ${colToLetter(c)}`;
      }
      seriesData.push({ label: sName || `Col ${colToLetter(c)}`, data: [] });
    }

    for (let r = dataStartRow; r <= endRow; r++) {
      const xVal = getCellVal(startCol, r);
      labels.push(xVal.trim() !== '' ? xVal : `Row ${r + 1}`);

      seriesData.forEach((s, idx) => {
        const c = startCol + 1 + idx;
        const num = getCellNum(c, r);
        s.data.push(isNaN(num) ? 0 : num);
      });
    }

  } else {
    // Multi-column with Row Index as X (all selected columns plotted as Y series)
    for (let c = startCol; c <= endCol; c++) {
      let sName = '';
      if (hasHeaderInSelection) {
        sName = getCellVal(c, startRow);
      } else if (startRow > 0 && isNaN(getCellNum(c, 0)) && getCellVal(c, 0).trim() !== '') {
        sName = getCellVal(c, 0);
      } else {
        sName = `Col ${colToLetter(c)}`;
      }
      seriesData.push({ label: sName || `Col ${colToLetter(c)}`, data: [] });
    }

    for (let r = dataStartRow; r <= endRow; r++) {
      labels.push(`Row ${r + 1}`);

      seriesData.forEach((s, idx) => {
        const c = startCol + idx;
        const num = getCellNum(c, r);
        s.data.push(isNaN(num) ? 0 : num);
      });
    }
  }

  // Pre-configured scientific palette
  const colors = [
    { border: '#10b981', bg: 'rgba(16, 185, 129, 0.2)' }, // Emerald
    { border: '#06b6d4', bg: 'rgba(6, 182, 212, 0.2)' },  // Cyan
    { border: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.2)' }, // Purple
    { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.2)' }, // Amber
    { border: '#ec4899', bg: 'rgba(236, 72, 153, 0.2)' }, // Pink
    { border: '#3b82f6', bg: 'rgba(59, 130, 246, 0.2)' }, // Blue
  ];

  const datasets = seriesData.map((s, idx) => {
    const c = colors[idx % colors.length];
    return {
      label: s.label,
      data: s.data,
      borderColor: c.border,
      backgroundColor: c.bg,
      borderWidth: 2,
      pointRadius: 4,
      pointHoverRadius: 6,
      tension: 0.25,
    };
  });

  const chartData = {
    labels,
    datasets,
  };

  // Convert for scatter if requested
  const scatterDatasets = seriesData.map((s, idx) => {
    const c = colors[idx % colors.length];
    const points = s.data.map((yVal, i) => {
      const xParsed = parseFloat(labels[i]);
      return { x: isNaN(xParsed) ? i + 1 : xParsed, y: yVal };
    });

    return {
      label: s.label,
      data: points,
      borderColor: c.border,
      backgroundColor: c.border,
      pointRadius: 6,
      hoverRadius: 8,
    };
  });

  const gridColor = isLight ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.08)';
  const textColor = isLight ? '#334155' : '#94a3b8';

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top' as const,
        labels: {
          color: textColor,
          font: { family: 'ui-monospace, monospace', size: 11 },
        },
      },
      tooltip: {
        backgroundColor: isLight ? '#ffffff' : '#0f172a',
        titleColor: isLight ? '#0f172a' : '#f8fafc',
        bodyColor: isLight ? '#334155' : '#cbd5e1',
        borderColor: isLight ? '#cbd5e1' : '#334155',
        borderWidth: 1,
      },
    },
    scales: {
      x: {
        grid: { color: gridColor },
        ticks: { color: textColor, font: { family: 'ui-monospace, monospace', size: 10 } },
      },
      y: {
        grid: { color: gridColor },
        ticks: { color: textColor, font: { family: 'ui-monospace, monospace', size: 10 } },
      },
    },
  };

  const handleDownloadPng = () => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = 'biosheet_plot.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const rangeA1 = `${coordToA1(startCol, startRow)}:${coordToA1(endCol, endRow)}`;
  const hasData = datasets.length > 0 && datasets.some((d) => d.data.length > 0);

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        className={`w-full max-w-4xl rounded-xl shadow-2xl border flex flex-col overflow-hidden transition-colors ${
          isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
        }`}
        style={{ height: '72vh' }}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-5 py-3 border-b ${
            isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800 bg-slate-950'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`font-bold text-sm tracking-tight ${
                isLight ? 'text-slate-800' : 'text-slate-100'
              }`}
            >
              📊 Scientific Plot Visualizer
            </span>
            <span className="text-xs text-emerald-500 font-mono font-medium bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              {rangeA1}
            </span>
            <span className="text-xs text-slate-400 font-mono hidden sm:inline">
              ({labels.length} points{seriesData.length > 1 ? `, ${seriesData.length} series` : ''})
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Multi-column X axis toggle */}
            {colCount > 1 && (
              <div
                className={`flex items-center rounded-lg p-0.5 border text-xs ${
                  isLight ? 'bg-slate-200 border-slate-300' : 'bg-slate-800 border-slate-700'
                }`}
              >
                <button
                  onClick={() => setXAxisMode('first_col')}
                  className={`px-2 py-1 rounded transition-colors ${
                    xAxisMode === 'first_col'
                      ? 'bg-emerald-600 text-white font-medium shadow-sm'
                      : isLight
                      ? 'text-slate-700 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="First column is X (Category / Independent variable)"
                >
                  X: Col {colToLetter(startCol)}
                </button>
                <button
                  onClick={() => setXAxisMode('row_index')}
                  className={`px-2 py-1 rounded transition-colors ${
                    xAxisMode === 'row_index'
                      ? 'bg-emerald-600 text-white font-medium shadow-sm'
                      : isLight
                      ? 'text-slate-700 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="All columns plotted as separate Y series against Row Index"
                >
                  X: Row #
                </button>
              </div>
            )}

            {/* Chart Type Selector */}
            <div
              className={`flex items-center rounded-lg p-0.5 border ${
                isLight ? 'bg-slate-200 border-slate-300' : 'bg-slate-800 border-slate-700'
              }`}
            >
              <button
                onClick={() => setChartType('line')}
                className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded transition-colors ${
                  chartType === 'line'
                    ? 'bg-emerald-600 text-white font-medium shadow-sm'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Line</span>
              </button>
              <button
                onClick={() => setChartType('bar')}
                className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded transition-colors ${
                  chartType === 'bar'
                    ? 'bg-emerald-600 text-white font-medium shadow-sm'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>Bar</span>
              </button>
              <button
                onClick={() => setChartType('scatter')}
                className={`flex items-center gap-1 text-xs px-2.5 py-1 rounded transition-colors ${
                  chartType === 'scatter'
                    ? 'bg-emerald-600 text-white font-medium shadow-sm'
                    : isLight
                    ? 'text-slate-700 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <ScatterChart className="w-3.5 h-3.5" />
                <span>Scatter (XY)</span>
              </button>
            </div>

            <button
              onClick={handleDownloadPng}
              className={`flex items-center gap-1 text-xs px-2.5 py-1.5 rounded border transition-colors ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-300'
              }`}
              title="Download publication-quality PNG"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PNG</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chart Canvas Body */}
        <div className="flex-1 p-5 relative flex items-center justify-center">
          {!hasData ? (
            <div className="text-center text-slate-400 text-sm">
              <p className="font-semibold mb-1">No numeric data found in selected range</p>
              <p className="text-xs text-slate-500">
                Select one or more columns with numeric values to render plots.
              </p>
            </div>
          ) : (
            <>
              {chartType === 'line' && <Line data={chartData} options={chartOptions} />}
              {chartType === 'bar' && <Bar data={chartData} options={chartOptions} />}
              {chartType === 'scatter' && (
                <Scatter data={{ datasets: scatterDatasets }} options={chartOptions} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
