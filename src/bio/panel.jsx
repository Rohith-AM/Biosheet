import { useState } from 'react';
import {
  shannonIndex, simpsonIndex, pielouEvenness,
  speciesRichness, hardyWeinberg, descriptiveStats,
  chiSquare, welchTTest
} from './stats.js';

const ANALYSES = [
  { id: 'shannon',     label: 'Shannon Index',      group: 'Diversity' },
  { id: 'simpson',     label: 'Simpson Index',       group: 'Diversity' },
  { id: 'richness',    label: 'Species Richness',    group: 'Diversity' },
  { id: 'evenness',    label: 'Pielou Evenness',     group: 'Diversity' },
  { id: 'hw',          label: 'Hardy-Weinberg',      group: 'Genetics'  },
  { id: 'descriptive', label: 'Descriptive Stats',   group: 'Statistics'},
  { id: 'chisq',       label: 'Chi-Square Test',     group: 'Statistics'},
  { id: 'ttest',       label: "Welch's T-Test",      group: 'Statistics'},
];

export default function BioPanel({ getColData, getAllCols }) {
  const [selected, setSelected] = useState('shannon');
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);
  const [isOpen, setIsOpen] = useState(true);

  function runAnalysis() {
    setError(null);
    setResults(null);
    try {
      const cols = getAllCols();
      const colNames = Object.keys(cols);

      if (!colNames.length) {
        setError('No numeric data found in spreadsheet.');
        return;
      }

      let output = {};

      if (selected === 'shannon') {
        colNames.forEach(name => {
          output[name] = { "H'": shannonIndex(cols[name]).toFixed(4) };
        });
      } else if (selected === 'simpson') {
        colNames.forEach(name => {
          output[name] = { 'D': simpsonIndex(cols[name]).toFixed(4) };
        });
      } else if (selected === 'richness') {
        colNames.forEach(name => {
          output[name] = { 'S': speciesRichness(cols[name]) + ' species' };
        });
      } else if (selected === 'evenness') {
        colNames.forEach(name => {
          output[name] = { 'J': pielouEvenness(cols[name]).toFixed(4) };
        });
      } else if (selected === 'hw') {
        const first = cols[colNames[0]];
        const p = first[0];
        if (isNaN(p) || p < 0 || p > 1) {
          setError('First cell must be allele frequency p (0 to 1).');
          return;
        }
        const hw = hardyWeinberg(p);
        output['Expected'] = {
          'p': p.toFixed(3),
          'q': (1 - p).toFixed(3),
          'AA (p²)': hw.AA.toFixed(4),
          'Aa (2pq)': hw.Aa.toFixed(4),
          'aa (q²)': hw.aa.toFixed(4),
        };
      } else if (selected === 'descriptive') {
        colNames.forEach(name => {
          const s = descriptiveStats(cols[name]);
          if (!s) return;
          output[name] = {
            'n': s.n,
            'mean': s.mean.toFixed(3),
            'median': s.median.toFixed(3),
            'SD': s.sd.toFixed(3),
            'min': s.min,
            'max': s.max,
          };
        });
      } else if (selected === 'chisq') {
        const first = cols[colNames[0]];
        const r = chiSquare(first);
        output['Result'] = {
          'χ²': r.chi2.toFixed(4),
          'df': r.df,
          'n': r.n,
        };
      } else if (selected === 'ttest') {
        if (colNames.length < 2) {
          setError('Need two numeric columns for T-Test.');
          return;
        }
        const r = welchTTest(cols[colNames[0]], cols[colNames[1]]);
        output[`${colNames[0]} vs ${colNames[1]}`] = {
          't': r.t.toFixed(4),
          'df': r.df,
          'mean diff': r.meanDiff.toFixed(4),
        };
      }

      setResults(output);
    } catch (e) {
      setError('Error: ' + e.message);
    }
  }

  const groups = [...new Set(ANALYSES.map(a => a.group))];

  return (
    <div style={{
      width: isOpen ? '220px' : '36px',
      height: '100%',
      background: 'rgba(20,20,20,0.7)',
      backdropFilter: 'blur(12px)',
      borderLeft: '1px solid rgba(255,255,255,0.08)',
      display: 'flex',
      flexDirection: 'column',
      transition: 'width 0.25s ease',
      overflow: 'hidden',
      flexShrink: 0,
    }}>

      {/* Toggle button */}
      <button onClick={() => setIsOpen(o => !o)} style={{
        background: 'none', border: 'none',
        color: '#D97757', cursor: 'pointer',
        padding: '10px', fontSize: '14px',
        alignSelf: isOpen ? 'flex-end' : 'center',
        flexShrink: 0,
      }}>
        {isOpen ? '→' : '←'}
      </button>

      {isOpen && (
        <>
          {/* Analysis list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 0 8px' }}>
            {groups.map(group => (
              <div key={group}>
                <div style={{
                  fontSize: '10px', color: '#4A4845',
                  padding: '10px 14px 4px',
                  textTransform: 'uppercase', letterSpacing: '0.08em',
                }}>
                  {group}
                </div>
                {ANALYSES.filter(a => a.group === group).map(a => (
                  <div key={a.id} onClick={() => setSelected(a.id)} style={{
                    padding: '7px 14px',
                    fontSize: '12px',
                    cursor: 'pointer',
                    color: selected === a.id ? '#D97757' : '#8A8580',
                    background: selected === a.id ? 'rgba(217,119,87,0.1)' : 'transparent',
                    borderLeft: selected === a.id ? '2px solid #D97757' : '2px solid transparent',
                    transition: 'all 0.15s',
                  }}>
                    {a.label}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Run button */}
          <div style={{ padding: '10px 12px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <button onClick={runAnalysis} style={{
              width: '100%', padding: '8px',
              background: '#D97757', color: '#0D0D0D',
              border: 'none', borderRadius: '6px',
              fontWeight: '600', fontSize: '12px',
              cursor: 'pointer', letterSpacing: '0.04em',
            }}>
              RUN ANALYSIS
            </button>
          </div>

          {/* Results */}
          {(results || error) && (
            <div style={{
              padding: '10px 12px',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              maxHeight: '220px', overflowY: 'auto',
            }}>
              {error && (
                <div style={{ color: '#E24B4A', fontSize: '11px' }}>{error}</div>
              )}
              {results && Object.entries(results).map(([colName, vals]) => (
                <div key={colName} style={{ marginBottom: '10px' }}>
                  <div style={{
                    fontSize: '10px', color: '#D97757',
                    marginBottom: '4px', fontWeight: '600',
                  }}>
                    {colName}
                  </div>
                  {Object.entries(vals).map(([k, v]) => (
                    <div key={k} style={{
                      display: 'flex', justifyContent: 'space-between',
                      fontSize: '11px', padding: '2px 0',
                      borderBottom: '1px solid rgba(255,255,255,0.04)',
                      fontFamily: 'monospace',
                    }}>
                      <span style={{ color: '#8A8580' }}>{k}</span>
                      <span style={{ color: '#F0EDE8' }}>{v}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}