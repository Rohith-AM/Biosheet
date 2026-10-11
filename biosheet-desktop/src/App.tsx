import React, { useState, useEffect, useCallback } from 'react';
import { GridMap, SelectionRange, AppTheme, PrecisionMode } from './types';
import { Toolbar } from './components/Toolbar';
import { FormulaBar } from './components/FormulaBar';
import { SpreadsheetGrid } from './components/SpreadsheetGrid';
import { StatusBar } from './components/StatusBar';
import { ChartModal } from './components/ChartModal';
import { PRESETS } from './presets';
import { recalculateGrid, coordToA1 } from './engineClient';

export const App: React.FC = () => {
  const [grid, setGrid] = useState<GridMap>(() => PRESETS[0].data);
  const [activeCell, setActiveCell] = useState<string>('B12');
  const [selectionRange, setSelectionRange] = useState<SelectionRange | null>({
    startCol: 1,
    startRow: 1,
    endCol: 1,
    endRow: 8,
  });
  const [engine, setEngine] = useState<'rust_kernel' | 'local_fallback'>('rust_kernel');
  const [latencyMs, setLatencyMs] = useState<number>(0.15);
  const [theme, setTheme] = useState<AppTheme>('dark');
  const [precisionMode, setPrecisionMode] = useState<PrecisionMode>('standard_17');
  const [isChartOpen, setIsChartOpen] = useState(false);

  const runRecalc = useCallback(
    async (currentGrid: GridMap, mode: PrecisionMode = precisionMode) => {
      const res = await recalculateGrid(currentGrid, mode);
      setGrid(res.updatedGrid);
      setEngine(res.engine);
      setLatencyMs(res.latencyMs);
    },
    [precisionMode]
  );

  // Initial calculation pass on load
  useEffect(() => {
    runRecalc(grid, precisionMode);
  }, []);

  const handleTogglePrecision = () => {
    const nextMode: PrecisionMode = precisionMode === 'standard_17' ? 'ultra_21' : 'standard_17';
    setPrecisionMode(nextMode);
    runRecalc(grid, nextMode);
  };

  const handleUpdateCell = async (coord: string, raw: string) => {
    const nextGrid = {
      ...grid,
      [coord]: {
        raw,
        value: raw,
        numericValue: isNaN(parseFloat(raw)) ? undefined : parseFloat(raw),
      },
    };
    setGrid(nextGrid);
    await runRecalc(nextGrid, precisionMode);
  };

  const handleLoadPreset = async (presetId: string) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setGrid(preset.data);
      setActiveCell('B2');
      await runRecalc(preset.data, precisionMode);
    }
  };

  const handleClear = () => {
    setGrid({});
    setActiveCell('A1');
    setSelectionRange(null);
  };

  // Export full project as native .biosheet format (JSON containing formulas & graph state)
  const handleExportBiosheet = () => {
    const project = {
      app: 'BioSheet',
      version: '2.0',
      format: 'biosheet',
      exportedAt: new Date().toISOString(),
      precisionMode,
      activeCell,
      selectionRange,
      grid,
    };
    const blob = new Blob([JSON.stringify(project, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `experiment_${new Date().toISOString().slice(0, 10)}.biosheet`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import native .biosheet project file
  const handleImportBiosheet = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const data = JSON.parse(evt.target?.result as string);
        if (data.grid && typeof data.grid === 'object') {
          const nextGrid = data.grid;
          const nextMode: PrecisionMode = data.precisionMode || 'standard_17';
          setGrid(nextGrid);
          setPrecisionMode(nextMode);
          if (data.activeCell) setActiveCell(data.activeCell);
          if (data.selectionRange) setSelectionRange(data.selectionRange);
          await runRecalc(nextGrid, nextMode);
        } else {
          alert('Invalid .biosheet project format');
        }
      } catch {
        alert('Failed to parse .biosheet project file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportCsv = () => {
    let maxRow = 0;
    let maxCol = 0;

    for (const key of Object.keys(grid)) {
      const match = key.match(/^([A-Z]+)(\d+)$/);
      if (match) {
        let col = 0;
        for (let i = 0; i < match[1].length; i++) {
          col = col * 26 + (match[1].charCodeAt(i) - 64);
        }
        maxCol = Math.max(maxCol, col);
        maxRow = Math.max(maxRow, parseInt(match[2], 10));
      }
    }

    if (maxRow === 0) return;

    let csvContent = '';
    for (let r = 0; r < maxRow; r++) {
      const rowVals: string[] = [];
      for (let c = 0; c < maxCol; c++) {
        const key = coordToA1(c, r);
        const cell = grid[key];
        const val = cell ? cell.value : '';
        rowVals.push(`"${val.replace(/"/g, '""')}"`);
      }
      csvContent += rowVals.join(',') + '\n';
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'biosheet_export.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      if (!text) return;

      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const nextGrid: GridMap = {};

      for (let r = 0; r < lines.length; r++) {
        const cols = lines[r].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        for (let c = 0; c < cols.length; c++) {
          const key = coordToA1(c, r);
          nextGrid[key] = {
            raw: cols[c],
            value: cols[c],
            numericValue: isNaN(parseFloat(cols[c])) ? undefined : parseFloat(cols[c]),
          };
        }
      }

      setGrid(nextGrid);
      await runRecalc(nextGrid, precisionMode);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeCellData = grid[activeCell];
  const formulaBarValue = activeCellData ? activeCellData.raw : '';

  return (
    <div
      className={`flex flex-col h-screen w-screen font-sans overflow-hidden transition-colors ${
        theme === 'light' ? 'bg-white text-slate-900' : 'bg-slate-950 text-slate-100'
      }`}
    >
      {/* Top Scientific Toolbar */}
      <Toolbar
        onLoadPreset={handleLoadPreset}
        onClear={handleClear}
        onRecalculate={() => runRecalc(grid, precisionMode)}
        onOpenChart={() => setIsChartOpen(true)}
        onExportCsv={handleExportCsv}
        onImportCsv={handleImportCsv}
        onExportBiosheet={handleExportBiosheet}
        onImportBiosheet={handleImportBiosheet}
        onInsertFormula={(syntax) => handleUpdateCell(activeCell, syntax)}
        engine={engine}
        latencyMs={latencyMs}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        precisionMode={precisionMode}
        onTogglePrecision={handleTogglePrecision}
      />

      {/* Formula Bar with Autocomplete */}
      <FormulaBar
        activeCell={activeCell}
        value={formulaBarValue}
        onChange={(val) => {
          setGrid((prev) => ({
            ...prev,
            [activeCell]: {
              ...(prev[activeCell] || { raw: val, value: val }),
              raw: val,
            },
          }));
        }}
        onSubmit={() => runRecalc(grid, precisionMode)}
        theme={theme}
      />

      {/* Interactive Spreadsheet Canvas Grid */}
      <SpreadsheetGrid
        grid={grid}
        activeCell={activeCell}
        onSelectCell={(key) => setActiveCell(key)}
        onUpdateCell={handleUpdateCell}
        selectionRange={selectionRange}
        onSelectRange={setSelectionRange}
        theme={theme}
        precisionMode={precisionMode}
      />

      {/* Bottom Aggregation & Precision Status Bar */}
      <StatusBar
        grid={grid}
        selectionRange={selectionRange}
        activeCell={activeCell}
        engine={engine}
        latencyMs={latencyMs}
        theme={theme}
        precisionMode={precisionMode}
        onTogglePrecision={handleTogglePrecision}
      />

      {/* Scientific Plot Visualizer Modal */}
      <ChartModal
        isOpen={isChartOpen}
        onClose={() => setIsChartOpen(false)}
        grid={grid}
        selectionRange={selectionRange}
        theme={theme}
      />
    </div>
  );
};

export default App;
