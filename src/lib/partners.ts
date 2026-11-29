// DM2find partner links (dm2find.ai/partners?k=<key>) — browser side.
// One n8n webhook ("Partners · DMO"): POST /webhook/partner-admin with { action, k, ... }.
// The key in the link is the DMO's access; the server finds the destination from it.
import { N8N_WEBHOOK_BASE } from './connect';
import qrcode from './vendor/qrcode.mjs';

export const PARTNERS_ENDPOINT = `${N8N_WEBHOOK_BASE}/partner-admin`;
const KEY_RE = /^[a-f0-9]{40}$/;

export function readKey(): string {
  const v = new URLSearchParams(location.search).get('k')?.trim().toLowerCase() ?? '';
  return KEY_RE.test(v) ? v : '';
}

export interface ApiResult {
  success: boolean;
  message?: string;
  [key: string]: unknown;
}

export async function callPartners(body: Record<string, unknown>): Promise<ApiResult> {
  try {
    const res = await fetch(PARTNERS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      return j && typeof j === 'object' ? (j as ApiResult) : { success: false, message: 'Unexpected server response.' };
    } catch {
      return { success: false, message: `Unexpected server response (HTTP ${res.status}).` };
    }
  } catch {
    return { success: false, message: 'Could not reach the DM2find server. Check your connection and try again.' };
  }
}

export interface Tenant {
  slug: string;
  name: string;
  brand_name: string;
  cityname: string | null;
  iso: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_km: number;
  brand_primary: string | null;
  chat_url: string;
}

export interface Usage { conversations: number; messages: number }

export interface Partner {
  code: string;
  name: string;
  partner_type: string;
  status: 'pending' | 'active' | 'paused';
  city: string | null;
  latitude: number;
  longitude: number;
  radius_km: number | null;
  brand_primary: string | null;
  avatar_url: string | null;
  website: string | null;
  email: string | null;
  hide_own_category: boolean;
  monthly_cap: number | null;
  created_at: string;
  km_from_tenant: number | null;
  url: string;
  embed: string;
  this_month: Usage;
  last_month: Usage;
  messages_total: number;
}

export interface MonthRow { month: string; conversations: number; messages: number }

export interface Place {
  label: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  km_from_destination: number | null;
  kind: string;
}

/** The types a DMO can choose, in the order of the list. */
export const PARTNER_TYPES: [string, string][] = [
  ['accommodation', 'Accommodation (hotel, B&B, campsite, holiday home)'],
  ['restaurant', 'Restaurant, café or bar'],
  ['attraction', 'Attraction or sight'],
  ['museum', 'Museum or gallery'],
  ['activity', 'Activity or tour'],
  ['shop', 'Shop'],
  ['wellness', 'Wellness or spa'],
  ['transport', 'Transport (rental, taxi, boat)'],
  ['venue', 'Venue (theatre, concert hall, congress centre)'],
  ['other', 'Other'],
];
export const TYPE_SHORT: Record<string, string> = {
  accommodation: 'Accommodation', restaurant: 'Restaurant', attraction: 'Attraction', museum: 'Museum',
  activity: 'Activity', shop: 'Shop', wellness: 'Wellness', transport: 'Transport', venue: 'Venue', other: 'Other',
};
/** Which part of the search is switched off for which type (same rule as the SQL). */
export const HIDES: Record<string, string> = {
  accommodation: 'Do not suggest other places to stay',
  restaurant: 'Do not suggest other restaurants',
};

/** Only our own links are shown or opened. */
export function safeChatUrl(u: unknown): string {
  const s = String(u ?? '');
  return /^https:\/\/chat\.dm2find\.ai\/[a-z0-9-]+\?p=[a-z0-9]{8,16}$/.test(s) ? s : '';
}
export function safeEmbed(e: unknown): string {
  const s = String(e ?? '');
  return /^<iframe src="https:\/\/chat\.dm2find\.ai\/t\/[a-z0-9-]+\?embed=1&p=[a-z0-9]{8,16}" [^<>]*><\/iframe>$/.test(s) ? s : '';
}
export function safeHttps(u: unknown): string {
  const s = String(u ?? '').trim();
  return /^https:\/\/[^\s"<>]+$/.test(s) ? s : '';
}

export function fmtNumber(n: unknown): string {
  return Number.isFinite(Number(n)) ? Number(n).toLocaleString('en-GB') : '0';
}
export function fmtMonth(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return ym;
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** A file name from a partner name: "Hôtel Démo Krutenau" -> "hotel-demo-krutenau". */
export function fileSlug(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'partner';
}

/** Draws the QR code of a link on a canvas: black on white, 4 modules of quiet zone, about `size` pixels wide. */
export function drawQr(canvas: HTMLCanvasElement, text: string, size = 1024): void {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 4;
  const cell = Math.max(1, Math.floor(size / (n + quiet * 2)));
  const px = cell * (n + quiet * 2);
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, px, px);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
    }
  }
}

/** The same QR code as an SVG file (for print: it stays sharp at any size). */
export function qrSvg(text: string): string {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr.createSvgTag({ cellSize: 8, margin: 32, scalable: true });
}

export async function copyText(text: string, fallbackFrom?: HTMLTextAreaElement | HTMLInputElement): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (!fallbackFrom) return false;
    fallbackFrom.focus();
    fallbackFrom.select();
    try { return document.execCommand('copy'); } catch { return false; }
  }
}
