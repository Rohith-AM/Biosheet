import React, { useState, useEffect, useRef } from 'react';
import { FunctionSquare } from 'lucide-react';
import { FORMULA_CATALOG } from '../formulas';
import { FormulaDefinition, AppTheme } from '../types';

interface FormulaBarProps {
  activeCell: string;
  value: string;
  onChange: (val: string) => void;
  onSubmit: () => void;
  theme: AppTheme;
}

export const FormulaBar: React.FC<FormulaBarProps> = ({
  activeCell,
  value,
  onChange,
  onSubmit,
  theme,
}) => {
  const [suggestions, setSuggestions] = useState<FormulaDefinition[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const isLight = theme === 'light';

  useEffect(() => {
    if (value.startsWith('=')) {
      const match = value.match(/^=([A-Z_]*)$/i);
      if (match) {
        const query = match[1].toUpperCase();
        const matches = FORMULA_CATALOG.filter((f) =>
          f.name.startsWith(query)
        );
        setSuggestions(matches.slice(0, 6));
        setSelectedIndex(0);
        return;
      }
    }
    setSuggestions([]);
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        const chosen = suggestions[selectedIndex];
        onChange(`=${chosen.name}(`);
        setSuggestions([]);
        return;
      }
      if (e.key === 'Escape') {
        setSuggestions([]);
        return;
      }
    }

    if (e.key === 'Enter') {
      onSubmit();
    }
  };

  return (
    <div
      className={`relative flex items-center border-b px-3 py-1.5 gap-2 transition-colors ${
        isLight
          ? 'bg-slate-50 border-slate-300 text-slate-800'
          : 'bg-slate-900 border-slate-800 text-slate-200'
      }`}
    >
      {/* Active Cell Badge */}
      <div
        className={`flex items-center justify-center min-w-[3.5rem] px-2 py-1 rounded text-xs font-mono font-bold select-none border ${
          isLight
            ? 'bg-white border-slate-300 text-emerald-700 shadow-sm'
            : 'bg-slate-800 border-slate-700 text-emerald-400'
        }`}
      >
        {activeCell}
      </div>

      <div className={`h-4 w-px ${isLight ? 'bg-slate-300' : 'bg-slate-800'}`} />

      {/* fx symbol */}
      <div className="flex items-center select-none">
        <FunctionSquare className={`w-4 h-4 ${isLight ? 'text-emerald-600' : 'text-emerald-500'}`} />
      </div>

      {/* Formula Input */}
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Enter value or formula (=SHANNON, =MICHAELIS, =T_TEST...)"
        className={`flex-1 font-mono text-xs px-2.5 py-1 rounded border outline-none transition-colors ${
          isLight
            ? 'bg-white text-slate-900 border-slate-300 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 shadow-inner'
            : 'bg-slate-950 text-slate-100 border-slate-800 focus:border-emerald-500'
        }`}
        spellCheck={false}
      />

      {/* Autocomplete Suggestions Overlay */}
      {suggestions.length > 0 && (
        <div
          className={`absolute left-16 top-10 w-96 border shadow-2xl rounded-md z-50 overflow-hidden divide-y ${
            isLight
              ? 'bg-white border-slate-300 divide-slate-100 text-slate-800'
              : 'bg-slate-900 border-slate-700 divide-slate-800 text-slate-200'
          }`}
        >
          {suggestions.map((s, idx) => (
            <div
              key={s.name}
              onMouseDown={() => {
                onChange(`=${s.name}(`);
                setSuggestions([]);
              }}
              className={`p-2.5 cursor-pointer text-xs transition-colors ${
                idx === selectedIndex
                  ? isLight
                    ? 'bg-emerald-50 text-emerald-900 font-medium'
                    : 'bg-emerald-950/80 text-emerald-200'
                  : isLight
                  ? 'hover:bg-slate-50 text-slate-700'
                  : 'hover:bg-slate-800 text-slate-300'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`font-mono font-bold ${
                    isLight ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                >
                  {s.signature}
                </span>
                <span
                  className={`text-[10px] px-1 py-0.5 rounded ${
                    isLight ? 'bg-slate-100 text-slate-600' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {s.category}
                </span>
              </div>
              <p
                className={`text-[11px] mt-0.5 ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                {s.description}
              </p>
              <div
                className={`text-[10px] font-mono mt-0.5 ${
                  isLight ? 'text-slate-500' : 'text-slate-500'
                }`}
              >
                {s.equation}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
