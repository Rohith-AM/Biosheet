import Papa from 'papaparse';

export function parseCSV(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => resolve(results),
      error: (err) => reject(err),
    });
  });
}

export function exportCSV(data, filename = 'biosheet_export.csv') {
  const csv = Papa.unparse(data);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function getColumnData(univerAPI, colIndex) {
  const sheet = univerAPI.getActiveWorkbook()?.getActiveSheet();
  if (!sheet) return [];
  const range = sheet.getRange(1, colIndex, sheet.getLastRow(), 1);
  const values = [];
  range.forEach(cell => {
    const v = cell.getValue();
    if (v !== null && v !== '' && !isNaN(v)) values.push(+v);
  });
  return values;
}

export function getSheetAsArray(univerAPI) {
  const sheet = univerAPI.getActiveWorkbook()?.getActiveSheet();
  if (!sheet) return [];
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const result = [];
  for (let r = 0; r <= lastRow; r++) {
    const row = {};
    for (let c = 0; c <= lastCol; c++) {
      const header = sheet.getRange(0, c, 1, 1).getValue() || `Col${c}`;
      row[header] = sheet.getRange(r, c, 1, 1).getValue();
    }
    result.push(row);
  }
  return result;
}

export const SAMPLE_BIODIVERSITY = {
  name: 'Spider Biodiversity — APU Campus',
  data: [
    { Species: 'Hersilia savignyi', Site_A: 45, Site_B: 3,  Site_C: 18 },
    { Species: 'Argiope sp.',       Site_A: 12, Site_B: 28, Site_C: 9  },
    { Species: 'Lynx sp.',          Site_A: 8,  Site_B: 15, Site_C: 33 },
    { Species: 'Oxyopes sp.',       Site_A: 23, Site_B: 7,  Site_C: 14 },
    { Species: 'Tetragnatha sp.',   Site_A: 5,  Site_B: 42, Site_C: 6  },
    { Species: 'Pardosa sp.',       Site_A: 31, Site_B: 6,  Site_C: 25 },
    { Species: 'Salticus sp.',      Site_A: 17, Site_B: 22, Site_C: 8  },
    { Species: 'Thomisus sp.',      Site_A: 9,  Site_B: 11, Site_C: 20 },
  ]
};

export const SAMPLE_GENETICS = {
  name: 'Hardy-Weinberg Genetics',
  data: [
    { Allele_p: 0.6, Obs_AA: 38, Obs_Aa: 44, Obs_aa: 18 },
  ]
};