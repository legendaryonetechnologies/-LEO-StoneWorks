import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { MeasurementUnit } from '@/types/domain';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function round2(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(safe);
}

export function formatArea(sqFt: number, displayUnit: 'sqft' | 'sqm' = 'sqft'): string {
  const safe = Number.isFinite(sqFt) ? sqFt : 0;
  if (displayUnit === 'sqm') {
    return `${round2(safe * 0.092903).toLocaleString('en-IN', { maximumFractionDigits: 2 })} sq.m`;
  }
  return `${round2(safe).toLocaleString('en-IN', { maximumFractionDigits: 2 })} sq.ft`;
}

export function convertToFeet(value: number, unit: MeasurementUnit): number {
  const safe = Number.isFinite(value) ? value : 0;
  switch (unit) {
    case 'in':
      return safe / 12;
    case 'ft':
      return safe;
    case 'cm':
      return safe / 30.48;
    case 'm':
      return safe * 3.28084;
    default:
      return safe;
  }
}

export function convertFromInches(inches: number, target: MeasurementUnit): number {
  const safe = Number.isFinite(inches) ? inches : 0;
  switch (target) {
    case 'in':
      return round2(safe);
    case 'ft':
      return round2(safe / 12);
    case 'cm':
      return round2(safe * 2.54);
    case 'm':
      return round2(safe * 0.0254);
    default:
      return round2(safe);
  }
}

export function computeAreaSqFt(length: number, width: number, unit: MeasurementUnit, quantity = 1): number {
  const l = Math.max(0, Number.isFinite(length) ? length : 0);
  const w = Math.max(0, Number.isFinite(width) ? width : 0);
  const q = Math.max(0, Number.isFinite(quantity) ? quantity : 0);
  return round2(convertToFeet(l, unit) * convertToFeet(w, unit) * q);
}

export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateRefCode(prefix: string, existingRefs: string[], year = 2026): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  for (const ref of existingRefs) {
    const match = ref.match(pattern);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > max) max = n;
    }
  }
  return `${prefix}-${year}-${String(max + 1).padStart(3, '0')}`;
}

/**
 * Generates an SVG data URL texture representing a realistic stone slab pattern
 * purely on the client side with zero external image dependencies.
 */
export function buildStonePreviewSvg(
  label: string,
  category: string,
  baseColor: string,
  veinColor: string,
  accentColor: string,
  seed = 1
): string {
  const s = Math.abs(seed * 9301 + 49297) % 233280;
  const x1 = 40 + (s % 120);
  const y1 = 20 + ((s * 3) % 80);
  const x2 = 220 + ((s * 7) % 140);
  const y2 = 100 + ((s * 5) % 100);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 280">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${baseColor}"/>
      <stop offset="55%" stop-color="${accentColor}"/>
      <stop offset="100%" stop-color="${baseColor}"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.14)"/>
      <stop offset="45%" stop-color="rgba(255,255,255,0.02)"/>
      <stop offset="100%" stop-color="rgba(0,0,0,0.18)"/>
    </linearGradient>
  </defs>
  <rect width="480" height="280" fill="url(#bg)"/>
  <g fill="none" stroke="${veinColor}" stroke-linecap="round" opacity="0.52">
    <path d="M -10 ${y1} Q ${x1} ${y1 + 55}, ${x2} ${y2 - 20} T 500 ${y2 + 40}" stroke-width="2.4"/>
    <path d="M -20 ${y1 + 90} Q ${x1 + 80} ${y1 + 20}, ${x2 + 40} ${y2 + 55} T 500 ${y1 + 110}" stroke-width="1.3" opacity="0.7"/>
    <path d="M ${x1 - 30} -10 Q ${x1 + 90} 110, ${x2 - 40} 180 T 460 295" stroke-width="1.1" opacity="0.65"/>
    <path d="M 60 295 Q ${x1 + 50} 190, ${x2 + 10} 95 T 490 12" stroke-width="0.9" opacity="0.45"/>
    <path d="M 10 ${y2 - 50} C 110 ${y1}, 260 ${y2 + 60}, 490 ${y1 + 30}" stroke-width="0.8" opacity="0.4"/>
  </g>
  <rect width="480" height="280" fill="url(#sheen)"/>
  <rect x="12" y="12" width="456" height="256" rx="4" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
  <rect x="18" y="226" width="210" height="36" rx="4" fill="rgba(20,22,25,0.58)"/>
  <text x="28" y="242" fill="#f3eee7" font-family="Inter, sans-serif" font-size="11" font-weight="600" letter-spacing="0.4">${escapeXml(label)}</text>
  <text x="28" y="255" fill="#dab07a" font-family="Inter, sans-serif" font-size="9" letter-spacing="0.8">${escapeXml(category.toUpperCase())}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function isOverdue(dateStr?: string, completed = false): boolean {
  if (!dateStr || completed) return false;
  const due = new Date(dateStr);
  if (Number.isNaN(due.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return due < today;
}
