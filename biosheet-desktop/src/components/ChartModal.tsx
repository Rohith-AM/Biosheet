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
import { coordToA1 } from '../engineClient';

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
  const isLight = theme === 'light';

  if (!isOpen) return null;

  // Extract selected rows and columns
  const startCol = selectionRange ? selectionRange.startCol : 0;
  const endCol = selectionRange ? selectionRange.endCol : 2;
  const startRow = selectionRange ? selectionRange.startRow : 0;
  const endRow = selectionRange ? selectionRange.endRow : 10;

  // Row 0 usually contains headers
  const labels: string[] = [];
  const seriesData: { label: string; data: number[] }[] = [];

  // Determine series names from row 0 if available
  const hasHeaders = startRow > 0;
  const headerRow = hasHeaders ? 0 : startRow;
  const dataStartRow = hasHeaders ? startRow : startRow + 1;

  for (let c = startCol + 1; c <= endCol; c++) {
    const headerCell = grid[coordToA1(c, headerRow)];
    const seriesName = headerCell ? headerCell.value : `Series ${c + 1}`;
    seriesData.push({ label: seriesName, data: [] });
  }

  for (let r = dataStartRow; r <= endRow; r++) {
    const xCell = grid[coordToA1(startCol, r)];
    const xLabel = xCell ? xCell.value : `Row ${r + 1}`;
    labels.push(xLabel);

    seriesData.forEach((s, idx) => {
      const colIdx = startCol + 1 + idx;
      const cell = grid[coordToA1(colIdx, r)];
      const num = cell?.numericValue ?? parseFloat(cell?.raw ?? '0') ?? 0;
      s.data.push(isNaN(num) ? 0 : num);
    });
  }

  // Pre-configured scientific palette
  const colors = [
    { border: '#10b981', bg: 'rgba(16, 185, 129, 0.2)' }, // Emerald
    { border: '#06b6d4', bg: 'rgba(6, 182, 212, 0.2)' },  // Cyan
    { border: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.2)' }, // Purple
    { border: '#f59e0b', bg: 'rgba(245, 158, 11, 0.2)' }, // Amber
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
      return { x: isNaN(xParsed) ? i : xParsed, y: yVal };
    });

    return {
      label: s.label,
      data: points,
      borderColor: c.border,
      backgroundColor: c.border,
      pointRadius: 5,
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

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div
        className={`w-full max-w-4xl rounded-xl shadow-2xl border flex flex-col overflow-hidden transition-colors ${
          isLight ? 'bg-white border-slate-300' : 'bg-slate-900 border-slate-700'
        }`}
        style={{ height: '70vh' }}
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
            <span className="text-xs text-slate-400 font-mono">
              [Range: {startCol}:{startRow} → {endCol}:{endRow}]
            </span>
          </div>

          <div className="flex items-center gap-2">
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
                    ? 'bg-emerald-600 text-white font-medium'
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
                    ? 'bg-emerald-600 text-white font-medium'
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
                    ? 'bg-emerald-600 text-white font-medium'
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
              className={`p-1.5 rounded hover:bg-rose-500/10 text-slate-400 hover:text-rose-500 transition-colors`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Chart Canvas Body */}
        <div className="flex-1 p-5 relative">
          {chartType === 'line' && <Line data={chartData} options={chartOptions} />}
          {chartType === 'bar' && <Bar data={chartData} options={chartOptions} />}
          {chartType === 'scatter' && (
            <Scatter data={{ datasets: scatterDatasets }} options={chartOptions} />
          )}
        </div>
      </div>
    </div>
  );
};
