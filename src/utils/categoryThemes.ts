import { ShopCategory } from '../types';

export interface CategoryPalette {
  name: string;
  c50: string;
  c100: string;
  c200: string;
  c500: string;
  c600: string;
  c700: string;
  c800: string;
  glow: string;
}

export const CATEGORY_PALETTES: Record<ShopCategory, CategoryPalette> = {
  'Kirana & Grocery': {
    name: 'Grocery Purple & White',
    c50: '#F5F3FF',
    c100: '#EDE9FE',
    c200: '#DDD6FE',
    c500: '#8B5CF6',
    c600: '#7C3AED',
    c700: '#6D28D9',
    c800: '#5B21B6',
    glow: 'rgba(124, 58, 237, 0.22)'
  },
  'Pharmacy & Medical': {
    name: 'Pharma Green & White',
    c50: '#ECFDF5',
    c100: '#D1FAE5',
    c200: '#A7F3D0',
    c500: '#10B981',
    c600: '#059669',
    c700: '#047857',
    c800: '#065F46',
    glow: 'rgba(5, 150, 105, 0.22)'
  },
  'Clothing & Apparel': {
    name: 'Apparel Rose & White',
    c50: '#FFF1F2',
    c100: '#FFE4E6',
    c200: '#FECDD3',
    c500: '#F43F5E',
    c600: '#E11D48',
    c700: '#BE123C',
    c800: '#9F1239',
    glow: 'rgba(225, 29, 72, 0.22)'
  },
  'Electronics & Mobile': {
    name: 'Electronics Blue & White',
    c50: '#EFF6FF',
    c100: '#DBEAFE',
    c200: '#BFDBFE',
    c500: '#3B82F6',
    c600: '#2563EB',
    c700: '#1D4ED8',
    c800: '#1E40AF',
    glow: 'rgba(37, 99, 235, 0.22)'
  },
  'Hardware & Electrical': {
    name: 'Hardware Amber & White',
    c50: '#FFFBEB',
    c100: '#FEF3C7',
    c200: '#FDE68A',
    c500: '#F59E0B',
    c600: '#D97706',
    c700: '#B45309',
    c800: '#92400E',
    glow: 'rgba(217, 119, 6, 0.22)'
  },
  'Stationery & Books': {
    name: 'Stationery Indigo & White',
    c50: '#EEF2FF',
    c100: '#E0E7FF',
    c200: '#C7D2FE',
    c500: '#6366F1',
    c600: '#4F46E5',
    c700: '#4338CA',
    c800: '#3730A3',
    glow: 'rgba(79, 70, 229, 0.22)'
  },
  'Bakery & Dairy': {
    name: 'Bakery Caramel & White',
    c50: '#FFF7ED',
    c100: '#FFEDD5',
    c200: '#FED7AA',
    c500: '#F97316',
    c600: '#EA580C',
    c700: '#C2410C',
    glow: 'rgba(234, 88, 12, 0.22)',
    c800: '#9A3412'
  },
  'Salon & Beauty': {
    name: 'Salon Orchid & White',
    c50: '#FDF4FF',
    c100: '#FAE8FF',
    c200: '#F5D0FE',
    c500: '#D946EF',
    c600: '#C026D3',
    c700: '#A21CAF',
    c800: '#86198F',
    glow: 'rgba(192, 38, 211, 0.22)'
  },
  'Cafe & Restaurant': {
    name: 'Cafe Crimson & White',
    c50: '#FEF2F2',
    c100: '#FEE2E2',
    c200: '#FECACA',
    c500: '#EF4444',
    c600: '#DC2626',
    c700: '#B91C1C',
    c800: '#991B1B',
    glow: 'rgba(220, 38, 38, 0.22)'
  },
  'General & Other': {
    name: 'Calm Teal & White',
    c50: '#F0FDFA',
    c100: '#CCFBF1',
    c200: '#99F6E4',
    c500: '#14B8A6',
    c600: '#0D9488',
    c700: '#0F766E',
    c800: '#115E59',
    glow: 'rgba(13, 148, 136, 0.22)'
  }
};

export function applyCategoryPalette(category: ShopCategory): CategoryPalette {
  const palette = CATEGORY_PALETTES[category] || CATEGORY_PALETTES['General & Other'];
  if (typeof document !== 'undefined') {
    const s = document.documentElement.style;
    s.setProperty('--accent-50', palette.c50);
    s.setProperty('--accent-100', palette.c100);
    s.setProperty('--accent-200', palette.c200);
    s.setProperty('--accent-500', palette.c500);
    s.setProperty('--accent-600', palette.c600);
    s.setProperty('--accent-700', palette.c700);
    s.setProperty('--accent-800', palette.c800);
    s.setProperty('--accent-glow', palette.glow);
  }
  return palette;
}
