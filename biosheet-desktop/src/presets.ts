import { GridMap } from './types';

export interface PresetDataset {
  id: string;
  title: string;
  category: string;
  description: string;
  data: GridMap;
}

export const PRESETS: PresetDataset[] = [
  {
    id: 'ecology_biodiversity',
    title: 'Rainforest Tree Species Abundance Matrix',
    category: 'Ecology',
    description: 'Species counts across two forest plots with Shannon, Simpson, Richness, and Evenness.',
    data: {
      'A1': { raw: 'Species Taxon', value: 'Species Taxon' },
      'B1': { raw: 'Plot A (Primary Forest)', value: 'Plot A (Primary Forest)' },
      'C1': { raw: 'Plot B (Fragmented)', value: 'Plot B (Fragmented)' },

      'A2': { raw: 'Dipterocarpus grandiflorus', value: 'Dipterocarpus grandiflorus' },
      'B2': { raw: '45', value: '45', numericValue: 45 },
      'C2': { raw: '12', value: '12', numericValue: 12 },

      'A3': { raw: 'Shorea albida', value: 'Shorea albida' },
      'B3': { raw: '38', value: '38', numericValue: 38 },
      'C3': { raw: '5', value: '5', numericValue: 5 },

      'A4': { raw: 'Hopea odorata', value: 'Hopea odorata' },
      'B4': { raw: '29', value: '29', numericValue: 29 },
      'C4': { raw: '2', value: '2', numericValue: 2 },

      'A5': { raw: 'Dryobalanops aromatica', value: 'Dryobalanops aromatica' },
      'B5': { raw: '24', value: '24', numericValue: 24 },
      'C5': { raw: '1', value: '1', numericValue: 1 },

      'A6': { raw: 'Pometia pinnata', value: 'Pometia pinnata' },
      'B6': { raw: '19', value: '19', numericValue: 19 },
      'C6': { raw: '42', value: '42', numericValue: 42 },

      'A7': { raw: 'Macaranga tanarius', value: 'Macaranga tanarius' },
      'B7': { raw: '15', value: '15', numericValue: 15 },
      'C7': { raw: '68', value: '68', numericValue: 68 },

      'A8': { raw: 'Pterocarpus indicus', value: 'Pterocarpus indicus' },
      'B8': { raw: '12', value: '12', numericValue: 12 },
      'C8': { raw: '3', value: '3', numericValue: 3 },

      'A9': { raw: 'Agathis borneensis', value: 'Agathis borneensis' },
      'B9': { raw: '8', value: '8', numericValue: 8 },
      'C9': { raw: '0', value: '0', numericValue: 0 },

      // Metrics
      'A11': { raw: 'Total Individuals (N)', value: 'Total Individuals (N)' },
      'B11': { raw: '=SUM(B2:B9)', value: '=SUM(B2:B9)' },
      'C11': { raw: '=SUM(C2:C9)', value: '=SUM(C2:C9)' },

      'A12': { raw: "Shannon Diversity Index (H')", value: "Shannon Diversity Index (H')" },
      'B12': { raw: '=SHANNON(B2:B9)', value: '=SHANNON(B2:B9)' },
      'C12': { raw: '=SHANNON(C2:C9)', value: '=SHANNON(C2:C9)' },

      'A13': { raw: 'Gini-Simpson Index (1 - D)', value: 'Gini-Simpson Index (1 - D)' },
      'B13': { raw: '=SIMPSON(B2:B9)', value: '=SIMPSON(B2:B9)' },
      'C13': { raw: '=SIMPSON(C2:C9)', value: '=SIMPSON(C2:C9)' },

      'A14': { raw: 'Species Richness (S)', value: 'Species Richness (S)' },
      'B14': { raw: '=RICHNESS(B2:B9)', value: '=RICHNESS(B2:B9)' },
      'C14': { raw: '=RICHNESS(C2:C9)', value: '=RICHNESS(C2:C9)' },

      'A15': { raw: "Pielou's Evenness (J)", value: "Pielou's Evenness (J)" },
      'B15': { raw: '=EVENNESS(B2:B9)', value: '=EVENNESS(B2:B9)' },
      'C15': { raw: '=EVENNESS(C2:C9)', value: '=EVENNESS(C2:C9)' },
    },
  },
  {
    id: 'biochem_kinetics',
    title: 'Michaelis-Menten Alkaline Phosphatase Kinetics',
    category: 'Biochemistry',
    description: 'Substrate concentration vs. reaction velocity with Michaelis equation.',
    data: {
      'A1': { raw: 'Substrate [S] (uM)', value: 'Substrate [S] (uM)' },
      'B1': { raw: 'Observed Velocity (uM/min)', value: 'Observed Velocity (uM/min)' },
      'C1': { raw: 'Fitted Model (Vmax=125, Km=18)', value: 'Fitted Model (Vmax=125, Km=18)' },

      'A2': { raw: '2.5', value: '2.5', numericValue: 2.5 },
      'B2': { raw: '15.2', value: '15.2', numericValue: 15.2 },
      'C2': { raw: '=MICHAELIS(A2, 125, 18)', value: '=MICHAELIS(A2, 125, 18)' },

      'A3': { raw: '5.0', value: '5.0', numericValue: 5.0 },
      'B3': { raw: '27.4', value: '27.4', numericValue: 27.4 },
      'C3': { raw: '=MICHAELIS(A3, 125, 18)', value: '=MICHAELIS(A3, 125, 18)' },

      'A4': { raw: '10.0', value: '10.0', numericValue: 10.0 },
      'B4': { raw: '44.8', value: '44.8', numericValue: 44.8 },
      'C4': { raw: '=MICHAELIS(A4, 125, 18)', value: '=MICHAELIS(A4, 125, 18)' },

      'A5': { raw: '20.0', value: '20.0', numericValue: 20.0 },
      'B5': { raw: '65.9', value: '65.9', numericValue: 65.9 },
      'C5': { raw: '=MICHAELIS(A5, 125, 18)', value: '=MICHAELIS(A5, 125, 18)' },

      'A6': { raw: '40.0', value: '40.0', numericValue: 40.0 },
      'B6': { raw: '86.1', value: '86.1', numericValue: 86.1 },
      'C6': { raw: '=MICHAELIS(A6, 125, 18)', value: '=MICHAELIS(A6, 125, 18)' },

      'A7': { raw: '80.0', value: '80.0', numericValue: 80.0 },
      'B7': { raw: '101.5', value: '101.5', numericValue: 101.5 },
      'C7': { raw: '=MICHAELIS(A7, 125, 18)', value: '=MICHAELIS(A7, 125, 18)' },

      'A9': { raw: 'Mean Observed Velocity', value: 'Mean Observed Velocity' },
      'B9': { raw: '=AVERAGE(B2:B7)', value: '=AVERAGE(B2:B7)' },
      'A10': { raw: 'Model Correlation (r)', value: 'Model Correlation (r)' },
      'B10': { raw: '=CORRELATION(B2:B7, C2:C7)', value: '=CORRELATION(B2:B7, C2:C7)' },
    },
  },
  {
    id: 'biostat_clinical',
    title: 'Clinical Biomarker Response (Welch t-test)',
    category: 'Biostatistics',
    description: 'Patient serum response between Control vs. Novel Inhibitor with two-sample t-test.',
    data: {
      'A1': { raw: 'Control (mg/dL)', value: 'Control (mg/dL)' },
      'B1': { raw: 'Treatment (mg/dL)', value: 'Treatment (mg/dL)' },

      'A2': { raw: '18.4', value: '18.4', numericValue: 18.4 },
      'B2': { raw: '12.1', value: '12.1', numericValue: 12.1 },

      'A3': { raw: '19.2', value: '19.2', numericValue: 19.2 },
      'B3': { raw: '11.8', value: '11.8', numericValue: 11.8 },

      'A4': { raw: '17.9', value: '17.9', numericValue: 17.9 },
      'B4': { raw: '13.4', value: '13.4', numericValue: 13.4 },

      'A5': { raw: '20.1', value: '20.1', numericValue: 20.1 },
      'B5': { raw: '10.9', value: '10.9', numericValue: 10.9 },

      'A6': { raw: '18.7', value: '18.7', numericValue: 18.7 },
      'B6': { raw: '12.5', value: '12.5', numericValue: 12.5 },

      'A7': { raw: '19.5', value: '19.5', numericValue: 19.5 },
      'B7': { raw: '11.2', value: '11.2', numericValue: 11.2 },

      'A9': { raw: 'Control Mean', value: 'Control Mean' },
      'B9': { raw: '=AVERAGE(A2:A7)', value: '=AVERAGE(A2:A7)' },

      'A10': { raw: 'Treatment Mean', value: 'Treatment Mean' },
      'B10': { raw: '=AVERAGE(B2:B7)', value: '=AVERAGE(B2:B7)' },

      'A11': { raw: "Welch t-test p-value", value: "Welch t-test p-value" },
      'B11': { raw: '=T_TEST(A2:A7, B2:B7)', value: '=T_TEST(A2:A7, B2:B7)' },
    },
  },
  {
    id: 'molbio_primers',
    title: 'PCR Oligo Thermodynamics & Melting Temperature',
    category: 'Genetics',
    description: 'Target forward/reverse primer sequences, GC content percentage, and Tm.',
    data: {
      'A1': { raw: 'Oligo ID', value: 'Oligo ID' },
      'B1': { raw: 'Sequence (5\' to 3\')', value: 'Sequence (5\' to 3\')' },
      'C1': { raw: 'GC Content (%)', value: 'GC Content (%)' },
      'D1': { raw: 'Melting Temp Tm (°C)', value: 'Melting Temp Tm (°C)' },

      'A2': { raw: 'GAPDH_Fwd', value: 'GAPDH_Fwd' },
      'B2': { raw: 'GAAGGTGAAGGTCGGAGTC', value: 'GAAGGTGAAGGTCGGAGTC' },
      'C2': { raw: '=GC_CONTENT(B2)', value: '=GC_CONTENT(B2)' },
      'D2': { raw: '=TM(B2)', value: '=TM(B2)' },

      'A3': { raw: 'GAPDH_Rev', value: 'GAPDH_Rev' },
      'B3': { raw: 'GAAGATGGTGATGGGATTTC', value: 'GAAGATGGTGATGGGATTTC' },
      'C3': { raw: '=GC_CONTENT(B3)', value: '=GC_CONTENT(B3)' },
      'D3': { raw: '=TM(B3)', value: '=TM(B3)' },

      'A4': { raw: 'ACTB_Fwd', value: 'ACTB_Fwd' },
      'B4': { raw: 'CATGTACGTTGCTATCCAGGC', value: 'CATGTACGTTGCTATCCAGGC' },
      'C4': { raw: '=GC_CONTENT(B4)', value: '=GC_CONTENT(B4)' },
      'D4': { raw: '=TM(B4)', value: '=TM(B4)' },

      'A5': { raw: 'ACTB_Rev', value: 'ACTB_Rev' },
      'B5': { raw: 'CTCCTTAATGTCACGCACGAT', value: 'CTCCTTAATGTCACGCACGAT' },
      'C5': { raw: '=GC_CONTENT(B5)', value: '=GC_CONTENT(B5)' },
      'D5': { raw: '=TM(B5)', value: '=TM(B5)' },
    },
  },
];
