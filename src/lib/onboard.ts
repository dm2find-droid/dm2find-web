// DM2find destination onboarding (dm2find.ai/onboard) — browser side.
// One n8n webhook ("Connect · Destination"): POST /webhook/onboard with { action, ... }.
import { N8N_WEBHOOK_BASE } from './connect';

export const ONBOARD_ENDPOINT = `${N8N_WEBHOOK_BASE}/onboard`;
const CODE_RE = /^[a-f0-9]{32}$/i;

export function readCode(name: 'invite' | 'c'): string {
  const v = new URLSearchParams(location.search).get(name)?.trim() ?? '';
  return CODE_RE.test(v) ? v.toLowerCase() : '';
}

export interface ApiResult {
  success: boolean;
  message?: string;
  [key: string]: unknown;
}

export async function callOnboard(body: Record<string, unknown>): Promise<ApiResult> {
  try {
    const res = await fetch(ONBOARD_ENDPOINT, {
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

export interface Place {
  label: string;
  cityname: string;
  latitude: number;
  longitude: number;
  state_province: string;
  department: string;
  iso: string;
  kind: string;
}

export interface Step {
  key: string;
  done: boolean;
  locked?: boolean;
  /** false: a channel the destination did not choose (shown under "More channels") */
  wanted?: boolean;
  link?: string;
  detail?: unknown;
}

/** Channels a destination can choose at registration (keys as in tenants.onboarding_channels). */
export const CHANNEL_CHOICES: { group: string; items: [string, string][] }[] = [
  { group: 'On your website', items: [['webchat', 'Chat on your website'], ['voice_web', 'Voice on your website']] },
  { group: 'Messaging apps', items: [
    ['whatsapp', 'WhatsApp'], ['whatsapp_voice', 'WhatsApp calls (voice)'], ['facebook', 'Facebook Messenger'],
    ['instagram', 'Instagram Direct'], ['telegram', 'Telegram'], ['line', 'LINE'], ['kakao', 'KakaoTalk'],
    ['naver', 'Naver TalkTalk'], ['viber', 'Viber'], ['wechat', 'WeChat'], ['zalo', 'Zalo']] },
];
export const CHANNEL_KEYS = CHANNEL_CHOICES.flatMap((g) => g.items.map(([k]) => k));

export const LANGUAGES: [string, string][] = [
  ['fr', 'French'], ['en', 'English'], ['de', 'German'], ['es', 'Spanish'], ['pt', 'Portuguese'],
  ['nl', 'Dutch'], ['it', 'Italian'], ['pl', 'Polish'], ['no', 'Norwegian'], ['ar', 'Arabic'],
  ['zh', 'Chinese'], ['ja', 'Japanese'], ['ko', 'Korean'],
];

/** The language list for the tenant: main language first, then the others, no duplicates. */
export function languageList(main: string, others: string[]): string[] {
  return [main, ...others].filter((l, i, a) => /^[a-z]{2}$/.test(l) && a.indexOf(l) === i);
}

export const STEP_TEXT: Record<string, { title: string; todo: string; group: 'setup' | 'channel' }> = {
  destination:    { title: 'Destination registered',      todo: '', group: 'setup' },
  data:           { title: 'Tourism data for your area',  todo: 'DM2find adds data sources for your area.', group: 'setup' },
  webchat:        { title: 'Chat on your website',        todo: 'DM2find sets this up with you.', group: 'setup' },
  voice_web:      { title: 'Voice on your website',       todo: 'Optional. DM2find sets this up with you.', group: 'setup' },
  go_live:        { title: 'Go live',                     todo: 'DM2find checks everything and switches your concierge live.', group: 'setup' },
  whatsapp:       { title: 'WhatsApp',                    todo: 'Connect your WhatsApp number.', group: 'channel' },
  whatsapp_voice: { title: 'WhatsApp calls',              todo: 'DM2find switches this on once WhatsApp is connected.', group: 'channel' },
  facebook:       { title: 'Facebook Messenger',          todo: 'Connect your Facebook Page.', group: 'channel' },
  instagram:      { title: 'Instagram Direct',            todo: 'Connect your Instagram professional account.', group: 'channel' },
  telegram:       { title: 'Telegram',                    todo: 'Connect a Telegram bot.', group: 'channel' },
  line:           { title: 'LINE',                        todo: 'Connect your LINE Official Account.', group: 'channel' },
  kakao:          { title: 'KakaoTalk',                   todo: 'Connect your KakaoTalk Channel chatbot.', group: 'channel' },
  naver:          { title: 'Naver TalkTalk',              todo: 'Connect your TalkTalk account.', group: 'channel' },
  viber:          { title: 'Viber',                       todo: 'Connect your Viber bot.', group: 'channel' },
  wechat:         { title: 'WeChat',                      todo: 'Connect your verified WeChat Service Account.', group: 'channel' },
  zalo:           { title: 'Zalo',                        todo: 'Connect a Zalo bot.', group: 'channel' },
};

/** Only links to our own connect pages are shown. */
export function safeConnectLink(link: unknown): string | undefined {
  const s = String(link ?? '');
  return /^https:\/\/(www\.)?dm2find\.ai\/connect\/[a-z-]+(\?c=[a-f0-9]{32})?$/i.test(s) ? s : undefined;
}

/** "715 places to visit · 2 upcoming events" from the data step. */
export function dataSummary(detail: unknown): { text: string; warnings: string[] } {
  const d = (detail && typeof detail === 'object' ? detail : {}) as { places?: unknown; events_upcoming?: unknown; warnings?: unknown };
  const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v).toLocaleString('en-GB') : '?');
  const warnings = Array.isArray(d.warnings) ? d.warnings.map(String) : [];
  return { text: `${n(d.places)} places to visit · ${n(d.events_upcoming)} upcoming events`, warnings };
}
