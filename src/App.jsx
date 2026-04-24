import { useEffect, useRef, useState, useCallback } from 'react';
import { createUniver, LocaleType, mergeLocales } from '@univerjs/presets';
import { UniverSheetsCorePreset } from '@univerjs/preset-sheets-core';
import UniverPresetSheetsCoreEnUS from '@univerjs/preset-sheets-core/locales/en-US';
import '@univerjs/preset-sheets-core/lib/index.css';
import Papa from 'papaparse';
import BioPanel from './bio/panel.jsx';
import { SAMPLE_BIODIVERSITY } from './core/data.js';
import './styles/base.css';
import './styles/univer.css';

export default function App() {
  const containerRef = useRef(null);
  const univerRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const { univerAPI } = createUniver({
      locale: LocaleType.EN_US,
      locales: {
        [LocaleType.EN_US]: mergeLocales(UniverPresetSheetsCoreEnUS),
      },
      presets: [
        UniverSheetsCorePreset({
          container: containerRef.current,
        }),
      ],
    });

    univerAPI.createWorkbook({});
    univerRef.current = univerAPI;

    setTimeout(() => {
      loadDataToSheet(univerAPI, SAMPLE_BIODIVERSITY.data);
      setReady(true);
    }, 500);

    return () => univerAPI.dispose?.();
  }, []);

  function loadDataToSheet(api, jsonData) {
    if (!jsonData?.length) return;
    const sheet = api.getActiveWorkbook()?.getActiveSheet();
    if (!sheet) return;
    const headers = Object.keys(jsonData[0]);
    headers.forEach((h, c) => {
      sheet.getRange(0, c, 1, 1).setValue(h);
    });
    jsonData.forEach((row, r) => {
      headers.forEach((h, c) => {
        sheet.getRange(r + 1, c, 1, 1).setValue(row[h]);
      });
    });
  }

  function handleCSVImport(e) {
    const file = e.target.files[0];
    if (!file || !univerRef.current) return;
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: ({ data }) => loadDataToSheet(univerRef.current, data),
    });
    e.target.value = '';
  }

  function handleCSVExport() {
    const api = univerRef.current;
    if (!api) return;
    const sheet = api.getActiveWorkbook()?.getActiveSheet();
    if (!sheet) return;
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    const rows = [];
    for (let r = 0; r <= lastRow; r++) {
      const row = {};
      for (let c = 0; c <= lastCol; c++) {
        const header = sheet.getRange(0, c, 1, 1).getValue() ?? `Col${c}`;
        row[header] = sheet.getRange(r, c, 1, 1).getValue();
      }
      rows.push(row);
    }
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'biosheet_export.csv';
    a.click();
  }

  const getAllCols = useCallback(() => {
    const api = univerRef.current;
    if (!api) return {};
    const sheet = api.getActiveWorkbook()?.getActiveSheet();
    if (!sheet) return {};
    const lastRow = sheet.getLastRow();
    const lastCol = sheet.getLastColumn();
    const result = {};
    for (let c = 0; c <= lastCol; c++) {
      const header = sheet.getRange(0, c, 1, 1).getValue() ?? `Col${c}`;
      const vals = [];
      for (let r = 1; r <= lastRow; r++) {
        const v = sheet.getRange(r, c, 1, 1).getValue();
        if (v !== null && v !== '' && !isNaN(v)) vals.push(+v);
      }
      if (vals.length) result[header] = vals;
    }
    return result;
  }, []);

  return (
    <div style={{
      display: 'flex', flexDirection: 'column',
      height: '100vh', background: '#0D0D0D',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: '10px',
        padding: '8px 16px',
        background: 'rgba(20,20,20,0.85)',
        backdropFilter: 'blur(12px)',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        flexShrink: 0, zIndex: 10,
      }}>
        <span style={{
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: '15px', fontWeight: '700',
          color: '#D97757', letterSpacing: '-0.5px',
        }}>
          BioSheet
        </span>
        <span style={{ fontSize: '11px', color: '#4A4845', marginRight: '8px' }}>
          Bio-Nexus Research Tools
        </span>
        <label style={{
          padding: '5px 12px', fontSize: '12px',
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '6px', color: '#8A8580',
          cursor: 'pointer',
        }}>
          Import CSV
          <input type="file" accept=".csv" onChange={handleCSVImport} style={{ display: 'none' }} />
        </label>
        <button onClick={handleCSVExport} style={{
          padding: '5px 12px', fontSize: '12px',
          background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '6px', color: '#8A8580',
          cursor: 'pointer',
        }}>
          Export CSV
        </button>
      </div>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
        <div ref={containerRef} style={{ flex: 1, overflow: 'hidden' }} />
        {ready && <BioPanel getAllCols={getAllCols} />}
      </div>
    </div>
  );
}