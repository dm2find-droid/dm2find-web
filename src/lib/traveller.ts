// Traveller profile page (/me) — config, API client and texts (browser-side).
// Nothing secret lives here. The page talks to one n8n webhook; every rule
// (vocabulary, consent, the EU scope) is enforced in the database, not here.

import { N8N_WEBHOOK_BASE } from './connect';

export const PROFILE_ENDPOINT = `${N8N_WEBHOOK_BASE}/traveller-profile`;
export const PAGE_URL = 'https://dm2find.ai/me';

/**
 * Sign-in buttons. Empty = the page offers link codes only.
 * Add a provider here only after it is switched on in Supabase Auth (guide, step 9).
 * `id` is the Supabase provider id: 'google', 'facebook', 'kakao', 'custom:line', 'custom:telegram'.
 */
export const AUTH: { url: string; providers: { id: string; label: string }[] } = {
  url: 'https://supabase.dm2find.ai/auth/v1',
  providers: [
    // { id: 'google', label: 'Google' },
    // { id: 'facebook', label: 'Facebook' },
    // { id: 'kakao', label: 'Kakao' },
    // { id: 'custom:line', label: 'LINE' },
    // { id: 'custom:telegram', label: 'Telegram' },
  ],
};

export type PrefValue = string | string[] | boolean | null;
export interface VocabKey { key: string; kind: 'enum' | 'list' | 'bool'; allowed: string[] }
export interface ProfileState {
  ok: boolean;
  error?: string;
  exists?: boolean;
  tenant?: { slug: string; scope: 'eu' | 'global' };
  prefs?: Record<string, PrefValue>;
  eu_only?: number;
  linked?: { provider: string; tenant: string }[];
  vocab?: VocabKey[];
  lang?: string;
  code?: string;
  code_minutes?: number;
  saved?: string[];
  cleared?: string[];
  rejected?: string[];
}

const TOKEN_RE = /^[a-f0-9]{32}$/;
const K_TOKEN = 'dm2find_tp_token';
const K_LANG = 'dm2find_tp_lang';
const K_CONSENT = 'dm2find_tp_consent';

function store(key: string, value: string | null): void {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch { /* storage blocked: the page still works until it is reloaded */ }
}
function load(key: string): string {
  try { return sessionStorage.getItem(key) ?? ''; } catch { return ''; }
}

export interface Arrival {
  token: string;
  lang: string;
  /** set when the visitor comes back from a sign-in */
  accessToken: string;
  /** set when the sign-in was refused or cancelled */
  authError: string;
}

/**
 * Reads the link the chat sent (#t=…&l=…) or the return from a sign-in
 * (#access_token=…), keeps the session token for this tab, and removes
 * everything from the address bar so a screenshot or a shared link gives nothing away.
 */
export function readArrival(href: string): Arrival {
  const url = new URL(href);
  const frag = new URLSearchParams(url.hash.replace(/^#/, ''));
  const t = (frag.get('t') ?? '').trim();
  const l = (frag.get('l') ?? '').trim().toLowerCase();
  if (TOKEN_RE.test(t)) store(K_TOKEN, t);
  if (/^[a-z]{2}$/.test(l)) store(K_LANG, l);
  const accessToken = frag.get('access_token') ?? '';
  const authError = frag.get('error_description') ?? frag.get('error') ?? url.searchParams.get('error_description') ?? url.searchParams.get('error') ?? '';
  return { token: load(K_TOKEN), lang: load(K_LANG), accessToken, authError };
}

export function cleanAddressBar(): void {
  try { history.replaceState(null, '', location.pathname); } catch { /* not allowed in this context */ }
}

export function rememberConsent(given: boolean): void { store(K_CONSENT, given ? '1' : null); }
export function consentRemembered(): boolean { return load(K_CONSENT) === '1'; }
export function forgetSession(): void { store(K_TOKEN, null); store(K_CONSENT, null); }

export function authorizeUrl(providerId: string): string {
  const p = new URLSearchParams({ provider: providerId, redirect_to: PAGE_URL });
  return `${AUTH.url}/authorize?${p}`;
}

export async function api(action: string, token: string, extra: Record<string, unknown> = {}): Promise<ProfileState> {
  try {
    const res = await fetch(PROFILE_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...extra, action, token }),
    });
    const text = await res.text();
    try {
      const j = JSON.parse(text) as ProfileState;
      return typeof j === 'object' && j !== null && typeof j.ok === 'boolean' ? j : { ok: false, error: 'server' };
    } catch {
      return { ok: false, error: 'server' };
    }
  } catch {
    return { ok: false, error: 'network' };
  }
}

/** The form's values as the API wants them: every key, empty ones included (empty clears). */
export function collectPrefs(vocab: VocabKey[], form: HTMLElement): Record<string, PrefValue> {
  const out: Record<string, PrefValue> = {};
  for (const v of vocab) {
    const inputs = Array.from(form.querySelectorAll<HTMLInputElement>(`input[data-key="${v.key}"]`));
    if (v.kind === 'bool') out[v.key] = inputs.some((i) => i.checked);
    else if (v.kind === 'list') out[v.key] = inputs.filter((i) => i.checked).map((i) => i.value);
    else out[v.key] = inputs.find((i) => i.checked)?.value ?? '';
  }
  return out;
}

/** "K7QD-M2XP" from whatever was typed or pasted ("link k7qd m2xp"). Empty when it is not a code. */
export function normaliseCode(raw: string): string {
  const s = raw.toUpperCase().replace(/^\s*\/?LINK[\s:]*/, '').replace(/[^A-Z0-9]/g, '');
  return s.length === 8 ? `${s.slice(0, 4)}-${s.slice(4)}` : '';
}

// ── texts ───────────────────────────────────────────────────────────────────
export const PAGE_LANGS = ['en', 'fr', 'nl', 'de', 'es', 'it', 'pt', 'ja', 'ko', 'zh'] as const;
export type PageLang = (typeof PAGE_LANGS)[number];
export function pageLang(l: string): PageLang {
  return (PAGE_LANGS as readonly string[]).includes(l) ? (l as PageLang) : 'en';
}

type Dict = Record<string, string>;

const UI: Record<PageLang, Dict> = {
  en: {
    title: 'Your travel profile',
    lead: 'Tell the concierge once who you travel with and what you like. Every DM2find destination can then take it into account, in each chat you link.',
    need_link_title: 'Open this page from a chat',
    need_link_text: 'Send PROFILE to any DM2find concierge (WhatsApp, Telegram, LINE and others). It replies with your personal link to this page.',
    expired_title: 'This link has expired',
    expired_text: 'Links are valid for 30 minutes. Send PROFILE in the chat again for a new one.',
    loading: 'Loading…',
    prefs_title: 'Your preferences',
    none: 'No preference',
    g_party: 'Travelling with', g_dog: 'Dog', g_interests: 'Interests', g_budget: 'Budget', g_pace: 'Pace', g_transport: 'Getting around',
    dog_yes: 'I travel with a dog',
    consent: 'I agree that DM2find keeps these preferences under a random ID and uses them to tailor answers at every DM2find destination. No name, email address or phone number is stored. I can delete my profile at any time.',
    privacy: 'Privacy policy',
    save: 'Save', saving: 'Saving…', saved: 'Saved.',
    need_consent: 'Tick the box to agree first.',
    eu_note: 'This destination runs on AI hosted in the EU. What you save here is used only at EU-hosted destinations.',
    eu_only_note: '{n} of your preferences are kept for EU-hosted destinations only. They are not shown or used here.',
    other_title: 'Use it in another chat',
    other_text: 'Get a code here, then send it in the other chat. WhatsApp and Telegram recognise you at every destination without a code.',
    get_code: 'Get a code',
    code_send: 'Send this message in the other chat within {m} minutes:',
    copy: 'Copy', copied: 'Copied',
    have_code: 'Have a code from another chat?',
    add_chat: 'Use that profile here',
    code_bad: 'That code is not valid or has expired.',
    code_wait: 'Too many attempts. Try again in an hour.',
    code_ok: 'Done. This chat now uses that profile.',
    signin_title: 'Or recognise me by sign-in',
    signin_text: 'Sign in once with the same account in each chat and they share one profile. DM2find keeps no name or email address from the sign-in.',
    signin_with: 'Continue with {p}',
    signin_ok: 'Signed in. This chat is linked.',
    signin_failed: 'The sign-in did not work. Please try again.',
    linked_title: 'Linked',
    delete_title: 'Delete my profile',
    delete_text: 'Removes your preferences and every link, for all destinations and chats.',
    delete_btn: 'Delete my profile', delete_confirm: 'Yes, delete everything', deleted: 'Your profile has been deleted.',
    error_network: 'Could not reach DM2find. Check your connection and try again.',
    error_server: 'Something went wrong. Please try again.',
  },
  fr: {
    title: 'Votre profil voyageur',
    lead: 'Dites une fois au concierge avec qui vous voyagez et ce que vous aimez. Chaque destination DM2find peut ensuite en tenir compte, dans chaque conversation que vous reliez.',
    need_link_title: 'Ouvrez cette page depuis une conversation',
    need_link_text: 'Envoyez PROFILE à un concierge DM2find (WhatsApp, Telegram, LINE et autres). Il vous répond avec votre lien personnel vers cette page.',
    expired_title: 'Ce lien a expiré',
    expired_text: 'Les liens sont valables 30 minutes. Envoyez de nouveau PROFILE dans la conversation.',
    loading: 'Chargement…',
    prefs_title: 'Vos préférences',
    none: 'Sans préférence',
    g_party: 'Vous voyagez', g_dog: 'Chien', g_interests: "Centres d'intérêt", g_budget: 'Budget', g_pace: 'Rythme', g_transport: 'Déplacements',
    dog_yes: 'Je voyage avec un chien',
    consent: "J'accepte que DM2find conserve ces préférences sous un identifiant aléatoire et les utilise pour adapter les réponses dans chaque destination DM2find. Aucun nom, adresse e-mail ou numéro de téléphone n'est enregistré. Je peux supprimer mon profil à tout moment.",
    privacy: 'Politique de confidentialité',
    save: 'Enregistrer', saving: 'Enregistrement…', saved: 'Enregistré.',
    need_consent: "Cochez d'abord la case pour accepter.",
    eu_note: "Cette destination fonctionne avec une IA hébergée dans l'UE. Ce que vous enregistrez ici n'est utilisé que dans les destinations hébergées dans l'UE.",
    eu_only_note: "{n} de vos préférences sont réservées aux destinations hébergées dans l'UE. Elles ne sont ni affichées ni utilisées ici.",
    other_title: "L'utiliser dans une autre conversation",
    other_text: "Obtenez un code ici, puis envoyez-le dans l'autre conversation. WhatsApp et Telegram vous reconnaissent dans chaque destination sans code.",
    get_code: 'Obtenir un code',
    code_send: "Envoyez ce message dans l'autre conversation dans les {m} minutes :",
    copy: 'Copier', copied: 'Copié',
    have_code: "Vous avez un code d'une autre conversation ?",
    add_chat: 'Utiliser ce profil ici',
    code_bad: "Ce code n'est pas valide ou a expiré.",
    code_wait: 'Trop de tentatives. Réessayez dans une heure.',
    code_ok: 'C\'est fait. Cette conversation utilise maintenant ce profil.',
    signin_title: 'Ou me reconnaître par connexion',
    signin_text: "Connectez-vous une fois avec le même compte dans chaque conversation et elles partagent un seul profil. DM2find ne conserve ni nom ni adresse e-mail de la connexion.",
    signin_with: 'Continuer avec {p}',
    signin_ok: 'Connecté. Cette conversation est reliée.',
    signin_failed: "La connexion n'a pas abouti. Veuillez réessayer.",
    linked_title: 'Relié',
    delete_title: 'Supprimer mon profil',
    delete_text: 'Supprime vos préférences et tous les liens, pour toutes les destinations et conversations.',
    delete_btn: 'Supprimer mon profil', delete_confirm: 'Oui, tout supprimer', deleted: 'Votre profil a été supprimé.',
    error_network: 'Impossible de joindre DM2find. Vérifiez votre connexion et réessayez.',
    error_server: "Une erreur s'est produite. Veuillez réessayer.",
  },
  nl: {
    title: 'Je reisprofiel',
    lead: 'Vertel de concierge één keer met wie je reist en wat je leuk vindt. Elke DM2find-bestemming kan er dan rekening mee houden, in elke chat die je koppelt.',
    need_link_title: 'Open deze pagina vanuit een chat',
    need_link_text: 'Stuur PROFILE naar een DM2find-concierge (WhatsApp, Telegram, LINE en andere). Je krijgt je persoonlijke link naar deze pagina terug.',
    expired_title: 'Deze link is verlopen',
    expired_text: 'Links zijn 30 minuten geldig. Stuur opnieuw PROFILE in de chat voor een nieuwe.',
    loading: 'Laden…',
    prefs_title: 'Je voorkeuren',
    none: 'Geen voorkeur',
    g_party: 'Met wie', g_dog: 'Hond', g_interests: 'Interesses', g_budget: 'Budget', g_pace: 'Tempo', g_transport: 'Vervoer ter plaatse',
    dog_yes: 'Ik reis met een hond',
    consent: 'Ik ga ermee akkoord dat DM2find deze voorkeuren bewaart onder een willekeurig ID en ze gebruikt om antwoorden af te stemmen op elke DM2find-bestemming. Er wordt geen naam, e-mailadres of telefoonnummer opgeslagen. Ik kan mijn profiel altijd verwijderen.',
    privacy: 'Privacyverklaring',
    save: 'Opslaan', saving: 'Opslaan…', saved: 'Opgeslagen.',
    need_consent: 'Vink eerst het vakje aan om akkoord te gaan.',
    eu_note: 'Deze bestemming draait op AI die in de EU wordt gehost. Wat je hier opslaat, wordt alleen gebruikt op bestemmingen die in de EU worden gehost.',
    eu_only_note: '{n} van je voorkeuren worden alleen bewaard voor bestemmingen die in de EU worden gehost. Ze worden hier niet getoond of gebruikt.',
    other_title: 'Gebruik het in een andere chat',
    other_text: 'Vraag hier een code aan en stuur die in de andere chat. WhatsApp en Telegram herkennen je op elke bestemming zonder code.',
    get_code: 'Code aanvragen',
    code_send: 'Stuur dit bericht binnen {m} minuten in de andere chat:',
    copy: 'Kopiëren', copied: 'Gekopieerd',
    have_code: 'Heb je een code uit een andere chat?',
    add_chat: 'Gebruik dat profiel hier',
    code_bad: 'Die code is ongeldig of verlopen.',
    code_wait: 'Te veel pogingen. Probeer het over een uur opnieuw.',
    code_ok: 'Gelukt. Deze chat gebruikt nu dat profiel.',
    signin_title: 'Of herken mij via inloggen',
    signin_text: 'Log in elke chat één keer in met hetzelfde account en ze delen één profiel. DM2find bewaart geen naam of e-mailadres van het inloggen.',
    signin_with: 'Doorgaan met {p}',
    signin_ok: 'Ingelogd. Deze chat is gekoppeld.',
    signin_failed: 'Het inloggen is niet gelukt. Probeer het opnieuw.',
    linked_title: 'Gekoppeld',
    delete_title: 'Mijn profiel verwijderen',
    delete_text: 'Verwijdert je voorkeuren en alle koppelingen, voor alle bestemmingen en chats.',
    delete_btn: 'Mijn profiel verwijderen', delete_confirm: 'Ja, alles verwijderen', deleted: 'Je profiel is verwijderd.',
    error_network: 'DM2find is niet bereikbaar. Controleer je verbinding en probeer het opnieuw.',
    error_server: 'Er ging iets mis. Probeer het opnieuw.',
  },
  de: {
    title: 'Dein Reiseprofil',
    lead: 'Sag dem Concierge einmal, mit wem du reist und was dir gefällt. Jedes DM2find-Reiseziel kann es dann berücksichtigen, in jedem Chat, den du verknüpfst.',
    need_link_title: 'Öffne diese Seite aus einem Chat',
    need_link_text: 'Sende PROFILE an einen DM2find-Concierge (WhatsApp, Telegram, LINE und andere). Du erhältst deinen persönlichen Link zu dieser Seite.',
    expired_title: 'Dieser Link ist abgelaufen',
    expired_text: 'Links sind 30 Minuten gültig. Sende im Chat erneut PROFILE, um einen neuen zu erhalten.',
    loading: 'Wird geladen…',
    prefs_title: 'Deine Vorlieben',
    none: 'Keine Angabe',
    g_party: 'Unterwegs mit', g_dog: 'Hund', g_interests: 'Interessen', g_budget: 'Budget', g_pace: 'Tempo', g_transport: 'Unterwegs vor Ort',
    dog_yes: 'Ich reise mit Hund',
    consent: 'Ich bin einverstanden, dass DM2find diese Vorlieben unter einer zufälligen ID speichert und sie nutzt, um Antworten an jedem DM2find-Reiseziel anzupassen. Es werden weder Name noch E-Mail-Adresse oder Telefonnummer gespeichert. Ich kann mein Profil jederzeit löschen.',
    privacy: 'Datenschutzerklärung',
    save: 'Speichern', saving: 'Wird gespeichert…', saved: 'Gespeichert.',
    need_consent: 'Setze zuerst das Häkchen, um zuzustimmen.',
    eu_note: 'Dieses Reiseziel läuft mit KI, die in der EU gehostet wird. Was du hier speicherst, wird nur an in der EU gehosteten Reisezielen verwendet.',
    eu_only_note: '{n} deiner Vorlieben sind nur für in der EU gehostete Reiseziele gespeichert. Sie werden hier weder angezeigt noch verwendet.',
    other_title: 'In einem anderen Chat verwenden',
    other_text: 'Hol dir hier einen Code und sende ihn im anderen Chat. WhatsApp und Telegram erkennen dich an jedem Reiseziel ohne Code.',
    get_code: 'Code anfordern',
    code_send: 'Sende diese Nachricht innerhalb von {m} Minuten im anderen Chat:',
    copy: 'Kopieren', copied: 'Kopiert',
    have_code: 'Hast du einen Code aus einem anderen Chat?',
    add_chat: 'Dieses Profil hier verwenden',
    code_bad: 'Dieser Code ist ungültig oder abgelaufen.',
    code_wait: 'Zu viele Versuche. Versuche es in einer Stunde erneut.',
    code_ok: 'Erledigt. Dieser Chat verwendet jetzt dieses Profil.',
    signin_title: 'Oder per Anmeldung erkennen',
    signin_text: 'Melde dich in jedem Chat einmal mit demselben Konto an, dann teilen sie sich ein Profil. DM2find speichert weder Namen noch E-Mail-Adresse aus der Anmeldung.',
    signin_with: 'Weiter mit {p}',
    signin_ok: 'Angemeldet. Dieser Chat ist verknüpft.',
    signin_failed: 'Die Anmeldung hat nicht funktioniert. Bitte versuche es erneut.',
    linked_title: 'Verknüpft',
    delete_title: 'Mein Profil löschen',
    delete_text: 'Entfernt deine Vorlieben und alle Verknüpfungen, für alle Reiseziele und Chats.',
    delete_btn: 'Mein Profil löschen', delete_confirm: 'Ja, alles löschen', deleted: 'Dein Profil wurde gelöscht.',
    error_network: 'DM2find ist nicht erreichbar. Prüfe deine Verbindung und versuche es erneut.',
    error_server: 'Etwas ist schiefgelaufen. Bitte versuche es erneut.',
  },
  es: {
    title: 'Tu perfil de viaje',
    lead: 'Dile una vez al concierge con quién viajas y qué te gusta. Cada destino de DM2find podrá tenerlo en cuenta, en cada chat que vincules.',
    need_link_title: 'Abre esta página desde un chat',
    need_link_text: 'Envía PROFILE a un concierge de DM2find (WhatsApp, Telegram, LINE y otros). Te responderá con tu enlace personal a esta página.',
    expired_title: 'Este enlace ha caducado',
    expired_text: 'Los enlaces son válidos durante 30 minutos. Envía de nuevo PROFILE en el chat para obtener otro.',
    loading: 'Cargando…',
    prefs_title: 'Tus preferencias',
    none: 'Sin preferencia',
    g_party: 'Viajas con', g_dog: 'Perro', g_interests: 'Intereses', g_budget: 'Presupuesto', g_pace: 'Ritmo', g_transport: 'Cómo te mueves',
    dog_yes: 'Viajo con perro',
    consent: 'Acepto que DM2find guarde estas preferencias con un identificador aleatorio y las use para adaptar las respuestas en cada destino de DM2find. No se guarda nombre, correo electrónico ni número de teléfono. Puedo eliminar mi perfil en cualquier momento.',
    privacy: 'Política de privacidad',
    save: 'Guardar', saving: 'Guardando…', saved: 'Guardado.',
    need_consent: 'Marca primero la casilla para aceptar.',
    eu_note: 'Este destino funciona con IA alojada en la UE. Lo que guardes aquí solo se usa en destinos alojados en la UE.',
    eu_only_note: '{n} de tus preferencias se guardan solo para destinos alojados en la UE. Aquí no se muestran ni se usan.',
    other_title: 'Úsalo en otro chat',
    other_text: 'Obtén un código aquí y envíalo en el otro chat. WhatsApp y Telegram te reconocen en cada destino sin código.',
    get_code: 'Obtener un código',
    code_send: 'Envía este mensaje en el otro chat en un plazo de {m} minutos:',
    copy: 'Copiar', copied: 'Copiado',
    have_code: '¿Tienes un código de otro chat?',
    add_chat: 'Usar ese perfil aquí',
    code_bad: 'Ese código no es válido o ha caducado.',
    code_wait: 'Demasiados intentos. Inténtalo de nuevo dentro de una hora.',
    code_ok: 'Listo. Este chat ya usa ese perfil.',
    signin_title: 'O reconóceme al iniciar sesión',
    signin_text: 'Inicia sesión una vez con la misma cuenta en cada chat y compartirán un solo perfil. DM2find no guarda nombre ni correo electrónico del inicio de sesión.',
    signin_with: 'Continuar con {p}',
    signin_ok: 'Sesión iniciada. Este chat está vinculado.',
    signin_failed: 'El inicio de sesión no ha funcionado. Inténtalo de nuevo.',
    linked_title: 'Vinculado',
    delete_title: 'Eliminar mi perfil',
    delete_text: 'Elimina tus preferencias y todos los vínculos, en todos los destinos y chats.',
    delete_btn: 'Eliminar mi perfil', delete_confirm: 'Sí, eliminar todo', deleted: 'Tu perfil se ha eliminado.',
    error_network: 'No se pudo conectar con DM2find. Revisa tu conexión e inténtalo de nuevo.',
    error_server: 'Algo ha fallado. Inténtalo de nuevo.',
  },
  it: {
    title: 'Il tuo profilo di viaggio',
    lead: 'Di\' una volta al concierge con chi viaggi e cosa ti piace. Ogni destinazione DM2find potrà tenerne conto, in ogni chat che colleghi.',
    need_link_title: 'Apri questa pagina da una chat',
    need_link_text: 'Invia PROFILE a un concierge DM2find (WhatsApp, Telegram, LINE e altri). Ti risponde con il tuo link personale a questa pagina.',
    expired_title: 'Questo link è scaduto',
    expired_text: 'I link sono validi 30 minuti. Invia di nuovo PROFILE nella chat per riceverne uno nuovo.',
    loading: 'Caricamento…',
    prefs_title: 'Le tue preferenze',
    none: 'Nessuna preferenza',
    g_party: 'Viaggi con', g_dog: 'Cane', g_interests: 'Interessi', g_budget: 'Budget', g_pace: 'Ritmo', g_transport: 'Come ti sposti',
    dog_yes: 'Viaggio con un cane',
    consent: 'Accetto che DM2find conservi queste preferenze con un ID casuale e le usi per adattare le risposte in ogni destinazione DM2find. Non vengono memorizzati nome, indirizzo e-mail o numero di telefono. Posso eliminare il mio profilo in qualsiasi momento.',
    privacy: 'Informativa sulla privacy',
    save: 'Salva', saving: 'Salvataggio…', saved: 'Salvato.',
    need_consent: 'Spunta prima la casella per accettare.',
    eu_note: "Questa destinazione usa un'IA ospitata nell'UE. Ciò che salvi qui viene usato solo nelle destinazioni ospitate nell'UE.",
    eu_only_note: "{n} delle tue preferenze sono conservate solo per le destinazioni ospitate nell'UE. Qui non vengono mostrate né usate.",
    other_title: "Usalo in un'altra chat",
    other_text: "Richiedi un codice qui e invialo nell'altra chat. WhatsApp e Telegram ti riconoscono in ogni destinazione senza codice.",
    get_code: 'Richiedi un codice',
    code_send: "Invia questo messaggio nell'altra chat entro {m} minuti:",
    copy: 'Copia', copied: 'Copiato',
    have_code: "Hai un codice da un'altra chat?",
    add_chat: 'Usa quel profilo qui',
    code_bad: 'Il codice non è valido o è scaduto.',
    code_wait: "Troppi tentativi. Riprova tra un'ora.",
    code_ok: 'Fatto. Questa chat ora usa quel profilo.',
    signin_title: "Oppure riconoscimi con l'accesso",
    signin_text: "Accedi una volta con lo stesso account in ogni chat e condivideranno un unico profilo. DM2find non conserva nome né indirizzo e-mail dell'accesso.",
    signin_with: 'Continua con {p}',
    signin_ok: 'Accesso eseguito. Questa chat è collegata.',
    signin_failed: "L'accesso non è riuscito. Riprova.",
    linked_title: 'Collegato',
    delete_title: 'Elimina il mio profilo',
    delete_text: 'Rimuove le tue preferenze e tutti i collegamenti, per tutte le destinazioni e le chat.',
    delete_btn: 'Elimina il mio profilo', delete_confirm: 'Sì, elimina tutto', deleted: 'Il tuo profilo è stato eliminato.',
    error_network: 'Impossibile raggiungere DM2find. Controlla la connessione e riprova.',
    error_server: 'Qualcosa è andato storto. Riprova.',
  },
  pt: {
    title: 'O seu perfil de viagem',
    lead: 'Diga uma vez ao concierge com quem viaja e do que gosta. Cada destino DM2find pode então tê-lo em conta, em cada conversa que associar.',
    need_link_title: 'Abra esta página a partir de uma conversa',
    need_link_text: 'Envie PROFILE a um concierge DM2find (WhatsApp, Telegram, LINE e outros). Ele responde com a sua ligação pessoal para esta página.',
    expired_title: 'Esta ligação expirou',
    expired_text: 'As ligações são válidas durante 30 minutos. Envie novamente PROFILE na conversa para obter outra.',
    loading: 'A carregar…',
    prefs_title: 'As suas preferências',
    none: 'Sem preferência',
    g_party: 'Viaja com', g_dog: 'Cão', g_interests: 'Interesses', g_budget: 'Orçamento', g_pace: 'Ritmo', g_transport: 'Como se desloca',
    dog_yes: 'Viajo com um cão',
    consent: 'Aceito que a DM2find guarde estas preferências com um ID aleatório e as utilize para adaptar as respostas em cada destino DM2find. Não é guardado nome, endereço de e-mail nem número de telefone. Posso eliminar o meu perfil a qualquer momento.',
    privacy: 'Política de privacidade',
    save: 'Guardar', saving: 'A guardar…', saved: 'Guardado.',
    need_consent: 'Assinale primeiro a caixa para aceitar.',
    eu_note: 'Este destino funciona com IA alojada na UE. O que guardar aqui só é utilizado em destinos alojados na UE.',
    eu_only_note: '{n} das suas preferências são guardadas apenas para destinos alojados na UE. Não são mostradas nem utilizadas aqui.',
    other_title: 'Utilizar noutra conversa',
    other_text: 'Obtenha um código aqui e envie-o na outra conversa. O WhatsApp e o Telegram reconhecem-no em cada destino sem código.',
    get_code: 'Obter um código',
    code_send: 'Envie esta mensagem na outra conversa dentro de {m} minutos:',
    copy: 'Copiar', copied: 'Copiado',
    have_code: 'Tem um código de outra conversa?',
    add_chat: 'Utilizar esse perfil aqui',
    code_bad: 'Esse código não é válido ou expirou.',
    code_wait: 'Demasiadas tentativas. Tente novamente dentro de uma hora.',
    code_ok: 'Feito. Esta conversa já utiliza esse perfil.',
    signin_title: 'Ou reconhecer-me ao iniciar sessão',
    signin_text: 'Inicie sessão uma vez com a mesma conta em cada conversa e elas partilham um só perfil. A DM2find não guarda nome nem endereço de e-mail do início de sessão.',
    signin_with: 'Continuar com {p}',
    signin_ok: 'Sessão iniciada. Esta conversa está associada.',
    signin_failed: 'O início de sessão não funcionou. Tente novamente.',
    linked_title: 'Associado',
    delete_title: 'Eliminar o meu perfil',
    delete_text: 'Remove as suas preferências e todas as associações, em todos os destinos e conversas.',
    delete_btn: 'Eliminar o meu perfil', delete_confirm: 'Sim, eliminar tudo', deleted: 'O seu perfil foi eliminado.',
    error_network: 'Não foi possível contactar a DM2find. Verifique a ligação e tente novamente.',
    error_server: 'Algo correu mal. Tente novamente.',
  },
  ja: {
    title: 'トラベルプロフィール',
    lead: '誰と旅行するか、何が好きかを一度コンシェルジュに伝えてください。連携したすべてのチャットで、DM2findの各目的地がそれを踏まえてご案内します。',
    need_link_title: 'チャットからこのページを開いてください',
    need_link_text: 'DM2findのコンシェルジュ（WhatsApp、Telegram、LINEなど）に PROFILE と送信してください。このページへの専用リンクが届きます。',
    expired_title: 'リンクの有効期限が切れました',
    expired_text: 'リンクの有効期限は30分です。チャットでもう一度 PROFILE と送信してください。',
    loading: '読み込み中…',
    prefs_title: 'お好み',
    none: '指定なし',
    g_party: '同行者', g_dog: '犬', g_interests: '興味', g_budget: '予算', g_pace: 'ペース', g_transport: '現地での移動',
    dog_yes: '犬と一緒に旅行します',
    consent: 'DM2findがこれらの設定をランダムなIDで保存し、DM2findの各目的地での回答の調整に使用することに同意します。氏名、メールアドレス、電話番号は保存されません。プロフィールはいつでも削除できます。',
    privacy: 'プライバシーポリシー',
    save: '保存', saving: '保存中…', saved: '保存しました。',
    need_consent: '先にチェックを入れて同意してください。',
    eu_note: 'この目的地はEU域内でホストされたAIで運用されています。ここで保存した内容は、EU域内でホストされた目的地でのみ使用されます。',
    eu_only_note: '設定のうち{n}件はEU域内でホストされた目的地専用として保存されています。ここでは表示も使用もされません。',
    other_title: '別のチャットで使う',
    other_text: 'ここでコードを取得し、別のチャットで送信してください。WhatsAppとTelegramは、コードなしでどの目的地でも認識されます。',
    get_code: 'コードを取得',
    code_send: '{m}分以内に、別のチャットでこのメッセージを送信してください：',
    copy: 'コピー', copied: 'コピーしました',
    have_code: '別のチャットのコードをお持ちですか？',
    add_chat: 'そのプロフィールをここで使う',
    code_bad: 'コードが無効か、有効期限が切れています。',
    code_wait: '試行回数が多すぎます。1時間後にもう一度お試しください。',
    code_ok: '完了しました。このチャットでそのプロフィールが使われます。',
    signin_title: 'またはログインで認識する',
    signin_text: '各チャットで同じアカウントに一度ログインすると、ひとつのプロフィールを共有できます。DM2findはログインから氏名やメールアドレスを保存しません。',
    signin_with: '{p}で続行',
    signin_ok: 'ログインしました。このチャットを連携しました。',
    signin_failed: 'ログインできませんでした。もう一度お試しください。',
    linked_title: '連携済み',
    delete_title: 'プロフィールを削除',
    delete_text: 'すべての目的地とチャットについて、設定と連携をすべて削除します。',
    delete_btn: 'プロフィールを削除', delete_confirm: 'はい、すべて削除します', deleted: 'プロフィールを削除しました。',
    error_network: 'DM2findに接続できませんでした。接続を確認して、もう一度お試しください。',
    error_server: '問題が発生しました。もう一度お試しください。',
  },
  ko: {
    title: '여행 프로필',
    lead: '누구와 여행하는지, 무엇을 좋아하는지 컨시어지에게 한 번만 알려 주세요. 연결한 모든 채팅에서 DM2find의 각 여행지가 이를 반영해 안내합니다.',
    need_link_title: '채팅에서 이 페이지를 열어 주세요',
    need_link_text: 'DM2find 컨시어지(WhatsApp, Telegram, LINE 등)에게 PROFILE 을 보내 주세요. 이 페이지로 연결되는 개인 링크를 보내 드립니다.',
    expired_title: '링크가 만료되었습니다',
    expired_text: '링크는 30분간 유효합니다. 채팅에서 PROFILE 을 다시 보내 주세요.',
    loading: '불러오는 중…',
    prefs_title: '선호 사항',
    none: '선택 안 함',
    g_party: '동행', g_dog: '반려견', g_interests: '관심사', g_budget: '예산', g_pace: '여행 속도', g_transport: '현지 이동',
    dog_yes: '반려견과 함께 여행합니다',
    consent: 'DM2find가 이 선호 사항을 임의의 ID로 보관하고, 모든 DM2find 여행지에서 답변을 맞추는 데 사용하는 것에 동의합니다. 이름, 이메일 주소, 전화번호는 저장되지 않습니다. 프로필은 언제든지 삭제할 수 있습니다.',
    privacy: '개인정보 처리방침',
    save: '저장', saving: '저장 중…', saved: '저장되었습니다.',
    need_consent: '먼저 동의란에 체크해 주세요.',
    eu_note: '이 여행지는 EU 내에서 호스팅되는 AI로 운영됩니다. 여기에서 저장한 내용은 EU 내에서 호스팅되는 여행지에서만 사용됩니다.',
    eu_only_note: '선호 사항 중 {n}개는 EU 내에서 호스팅되는 여행지 전용으로 보관됩니다. 여기에서는 표시되거나 사용되지 않습니다.',
    other_title: '다른 채팅에서 사용하기',
    other_text: '여기에서 코드를 받아 다른 채팅에 보내 주세요. WhatsApp과 Telegram은 코드 없이도 모든 여행지에서 인식됩니다.',
    get_code: '코드 받기',
    code_send: '{m}분 안에 다른 채팅에서 이 메시지를 보내 주세요:',
    copy: '복사', copied: '복사됨',
    have_code: '다른 채팅에서 받은 코드가 있나요?',
    add_chat: '그 프로필을 여기에서 사용',
    code_bad: '코드가 올바르지 않거나 만료되었습니다.',
    code_wait: '시도 횟수가 너무 많습니다. 1시간 후에 다시 시도해 주세요.',
    code_ok: '완료되었습니다. 이제 이 채팅에서 그 프로필을 사용합니다.',
    signin_title: '또는 로그인으로 인식하기',
    signin_text: '각 채팅에서 같은 계정으로 한 번 로그인하면 하나의 프로필을 공유합니다. DM2find는 로그인에서 이름이나 이메일 주소를 보관하지 않습니다.',
    signin_with: '{p}(으)로 계속',
    signin_ok: '로그인되었습니다. 이 채팅이 연결되었습니다.',
    signin_failed: '로그인하지 못했습니다. 다시 시도해 주세요.',
    linked_title: '연결됨',
    delete_title: '내 프로필 삭제',
    delete_text: '모든 여행지와 채팅에서 선호 사항과 모든 연결을 삭제합니다.',
    delete_btn: '내 프로필 삭제', delete_confirm: '예, 모두 삭제합니다', deleted: '프로필이 삭제되었습니다.',
    error_network: 'DM2find에 연결할 수 없습니다. 연결 상태를 확인하고 다시 시도해 주세요.',
    error_server: '문제가 발생했습니다. 다시 시도해 주세요.',
  },
  zh: {
    title: '您的旅行档案',
    lead: '只需告诉礼宾助手一次您与谁同行、喜欢什么。在您关联的每个聊天中，DM2find 的每个目的地都会据此为您推荐。',
    need_link_title: '请从聊天中打开此页面',
    need_link_text: '向任意 DM2find 礼宾助手（WhatsApp、Telegram、LINE 等）发送 PROFILE，它会回复您专属的页面链接。',
    expired_title: '此链接已过期',
    expired_text: '链接有效期为 30 分钟。请在聊天中再次发送 PROFILE 获取新链接。',
    loading: '加载中…',
    prefs_title: '您的偏好',
    none: '不指定',
    g_party: '同行人', g_dog: '狗', g_interests: '兴趣', g_budget: '预算', g_pace: '节奏', g_transport: '当地出行',
    dog_yes: '我带狗出行',
    consent: '我同意 DM2find 以随机 ID 保存这些偏好，并用于在每个 DM2find 目的地调整回答。不会保存姓名、电子邮箱或电话号码。我可以随时删除我的档案。',
    privacy: '隐私政策',
    save: '保存', saving: '正在保存…', saved: '已保存。',
    need_consent: '请先勾选同意。',
    eu_note: '此目的地使用托管在欧盟境内的 AI。您在此保存的内容仅用于托管在欧盟境内的目的地。',
    eu_only_note: '您有 {n} 项偏好仅为托管在欧盟境内的目的地保存，在此不会显示或使用。',
    other_title: '在其他聊天中使用',
    other_text: '在此获取代码，然后在另一个聊天中发送。WhatsApp 和 Telegram 无需代码即可在每个目的地识别您。',
    get_code: '获取代码',
    code_send: '请在 {m} 分钟内在另一个聊天中发送此消息：',
    copy: '复制', copied: '已复制',
    have_code: '有来自其他聊天的代码？',
    add_chat: '在此使用该档案',
    code_bad: '该代码无效或已过期。',
    code_wait: '尝试次数过多，请一小时后再试。',
    code_ok: '已完成。此聊天现在使用该档案。',
    signin_title: '或通过登录识别我',
    signin_text: '在每个聊天中用同一账号登录一次，它们就会共用一个档案。DM2find 不会保存登录中的姓名或电子邮箱。',
    signin_with: '使用 {p} 继续',
    signin_ok: '已登录。此聊天已关联。',
    signin_failed: '登录未成功，请重试。',
    linked_title: '已关联',
    delete_title: '删除我的档案',
    delete_text: '删除您在所有目的地和聊天中的偏好及全部关联。',
    delete_btn: '删除我的档案', delete_confirm: '是的，全部删除', deleted: '您的档案已删除。',
    error_network: '无法连接 DM2find。请检查网络后重试。',
    error_server: '出了点问题，请重试。',
  },
};

// Labels of the vocabulary. party and interests are the labels of the WhatsApp "Plan my trip" form.
// A value without a label (added later in traveller_pref_keys) is shown as the raw word.
const VALUES: Record<PageLang, Dict> = {
  en: {
    'party.solo': 'Alone', 'party.couple': 'As a couple', 'party.family': 'Family with children', 'party.friends': 'Friends', 'party.group': 'Group', 'party.business': 'Business trip',
    'interests.culture': 'Culture & museums', 'interests.history': 'History & heritage', 'interests.food': 'Food & drink', 'interests.nature': 'Nature & outdoors', 'interests.events': 'Events & festivals', 'interests.family': 'Children', 'interests.shopping': 'Shopping & markets', 'interests.nightlife': 'Nightlife', 'interests.wellness': 'Wellness', 'interests.sport': 'Sport',
    'budget.low': 'Budget', 'budget.mid': 'Mid-range', 'budget.high': 'Luxury',
    'pace.relaxed': 'Relaxed', 'pace.balanced': 'Balanced', 'pace.active': 'Active',
    'transport.walk': 'On foot', 'transport.bike': 'By bike', 'transport.public_transport': 'Public transport', 'transport.car': 'By car', 'transport.ev': 'Electric car',
  },
  fr: {
    'party.solo': 'Seul(e)', 'party.couple': 'En couple', 'party.family': 'En famille avec enfants', 'party.friends': 'Entre amis', 'party.group': 'En groupe', 'party.business': "Voyage d'affaires",
    'interests.culture': 'Culture & musées', 'interests.history': 'Histoire & patrimoine', 'interests.food': 'Gastronomie', 'interests.nature': 'Nature & plein air', 'interests.events': 'Événements & festivals', 'interests.family': 'Enfants', 'interests.shopping': 'Shopping & marchés', 'interests.nightlife': 'Vie nocturne', 'interests.wellness': 'Bien-être', 'interests.sport': 'Sport',
    'budget.low': 'Petit budget', 'budget.mid': 'Milieu de gamme', 'budget.high': 'Luxe',
    'pace.relaxed': 'Tranquille', 'pace.balanced': 'Équilibré', 'pace.active': 'Actif',
    'transport.walk': 'À pied', 'transport.bike': 'À vélo', 'transport.public_transport': 'Transports en commun', 'transport.car': 'En voiture', 'transport.ev': 'Voiture électrique',
  },
  nl: {
    'party.solo': 'Alleen', 'party.couple': "Met z'n tweeën", 'party.family': 'Gezin met kinderen', 'party.friends': 'Vrienden', 'party.group': 'Groep', 'party.business': 'Zakenreis',
    'interests.culture': 'Cultuur & musea', 'interests.history': 'Geschiedenis & erfgoed', 'interests.food': 'Eten & drinken', 'interests.nature': 'Natuur & buiten', 'interests.events': 'Evenementen & festivals', 'interests.family': 'Kinderen', 'interests.shopping': 'Winkelen & markten', 'interests.nightlife': 'Uitgaan', 'interests.wellness': 'Wellness', 'interests.sport': 'Sport',
    'budget.low': 'Voordelig', 'budget.mid': 'Middenklasse', 'budget.high': 'Luxe',
    'pace.relaxed': 'Rustig', 'pace.balanced': 'Gemiddeld', 'pace.active': 'Actief',
    'transport.walk': 'Te voet', 'transport.bike': 'Met de fiets', 'transport.public_transport': 'Openbaar vervoer', 'transport.car': 'Met de auto', 'transport.ev': 'Elektrische auto',
  },
  de: {
    'party.solo': 'Allein', 'party.couple': 'Zu zweit', 'party.family': 'Familie mit Kindern', 'party.friends': 'Freunde', 'party.group': 'Gruppe', 'party.business': 'Geschäftsreise',
    'interests.culture': 'Kultur & Museen', 'interests.history': 'Geschichte & Erbe', 'interests.food': 'Essen & Trinken', 'interests.nature': 'Natur & Outdoor', 'interests.events': 'Events & Festivals', 'interests.family': 'Kinder', 'interests.shopping': 'Shopping & Märkte', 'interests.nightlife': 'Nachtleben', 'interests.wellness': 'Wellness', 'interests.sport': 'Sport',
    'budget.low': 'Günstig', 'budget.mid': 'Mittelklasse', 'budget.high': 'Luxus',
    'pace.relaxed': 'Entspannt', 'pace.balanced': 'Ausgewogen', 'pace.active': 'Aktiv',
    'transport.walk': 'Zu Fuß', 'transport.bike': 'Mit dem Fahrrad', 'transport.public_transport': 'Öffentliche Verkehrsmittel', 'transport.car': 'Mit dem Auto', 'transport.ev': 'Elektroauto',
  },
  es: {
    'party.solo': 'Solo/a', 'party.couple': 'En pareja', 'party.family': 'Familia con niños', 'party.friends': 'Amigos', 'party.group': 'Grupo', 'party.business': 'Viaje de negocios',
    'interests.culture': 'Cultura y museos', 'interests.history': 'Historia y patrimonio', 'interests.food': 'Gastronomía', 'interests.nature': 'Naturaleza y aire libre', 'interests.events': 'Eventos y festivales', 'interests.family': 'Niños', 'interests.shopping': 'Compras y mercados', 'interests.nightlife': 'Vida nocturna', 'interests.wellness': 'Bienestar', 'interests.sport': 'Deporte',
    'budget.low': 'Económico', 'budget.mid': 'Gama media', 'budget.high': 'Lujo',
    'pace.relaxed': 'Tranquilo', 'pace.balanced': 'Equilibrado', 'pace.active': 'Activo',
    'transport.walk': 'A pie', 'transport.bike': 'En bicicleta', 'transport.public_transport': 'Transporte público', 'transport.car': 'En coche', 'transport.ev': 'Coche eléctrico',
  },
  it: {
    'party.solo': 'Da solo/a', 'party.couple': 'In coppia', 'party.family': 'Famiglia con bambini', 'party.friends': 'Amici', 'party.group': 'Gruppo', 'party.business': 'Viaggio di lavoro',
    'interests.culture': 'Cultura e musei', 'interests.history': 'Storia e patrimonio', 'interests.food': 'Cibo e vino', 'interests.nature': 'Natura e outdoor', 'interests.events': 'Eventi e festival', 'interests.family': 'Bambini', 'interests.shopping': 'Shopping e mercati', 'interests.nightlife': 'Vita notturna', 'interests.wellness': 'Benessere', 'interests.sport': 'Sport',
    'budget.low': 'Economico', 'budget.mid': 'Fascia media', 'budget.high': 'Lusso',
    'pace.relaxed': 'Rilassato', 'pace.balanced': 'Equilibrato', 'pace.active': 'Attivo',
    'transport.walk': 'A piedi', 'transport.bike': 'In bicicletta', 'transport.public_transport': 'Mezzi pubblici', 'transport.car': 'In auto', 'transport.ev': 'Auto elettrica',
  },
  pt: {
    'party.solo': 'Sozinho/a', 'party.couple': 'Em casal', 'party.family': 'Família com crianças', 'party.friends': 'Amigos', 'party.group': 'Grupo', 'party.business': 'Viagem de negócios',
    'interests.culture': 'Cultura e museus', 'interests.history': 'História e património', 'interests.food': 'Gastronomia', 'interests.nature': 'Natureza e ar livre', 'interests.events': 'Eventos e festivais', 'interests.family': 'Crianças', 'interests.shopping': 'Compras e mercados', 'interests.nightlife': 'Vida noturna', 'interests.wellness': 'Bem-estar', 'interests.sport': 'Desporto',
    'budget.low': 'Económico', 'budget.mid': 'Gama média', 'budget.high': 'Luxo',
    'pace.relaxed': 'Descontraído', 'pace.balanced': 'Equilibrado', 'pace.active': 'Ativo',
    'transport.walk': 'A pé', 'transport.bike': 'De bicicleta', 'transport.public_transport': 'Transportes públicos', 'transport.car': 'De carro', 'transport.ev': 'Carro elétrico',
  },
  ja: {
    'party.solo': 'ひとり', 'party.couple': 'カップル・夫婦', 'party.family': '子ども連れの家族', 'party.friends': '友人', 'party.group': 'グループ', 'party.business': '出張',
    'interests.culture': '文化・美術館', 'interests.history': '歴史・文化遺産', 'interests.food': 'グルメ', 'interests.nature': '自然・アウトドア', 'interests.events': 'イベント・祭り', 'interests.family': '子ども向け', 'interests.shopping': 'ショッピング・市場', 'interests.nightlife': 'ナイトライフ', 'interests.wellness': 'ウェルネス', 'interests.sport': 'スポーツ',
    'budget.low': '節約', 'budget.mid': '中価格帯', 'budget.high': '高級',
    'pace.relaxed': 'ゆったり', 'pace.balanced': 'ほどほど', 'pace.active': 'アクティブ',
    'transport.walk': '徒歩', 'transport.bike': '自転車', 'transport.public_transport': '公共交通機関', 'transport.car': '車', 'transport.ev': '電気自動車',
  },
  ko: {
    'party.solo': '혼자', 'party.couple': '커플·부부', 'party.family': '아이와 함께하는 가족', 'party.friends': '친구', 'party.group': '단체', 'party.business': '출장',
    'interests.culture': '문화·박물관', 'interests.history': '역사·문화유산', 'interests.food': '음식', 'interests.nature': '자연·야외 활동', 'interests.events': '행사·축제', 'interests.family': '어린이', 'interests.shopping': '쇼핑·시장', 'interests.nightlife': '나이트라이프', 'interests.wellness': '웰니스', 'interests.sport': '스포츠',
    'budget.low': '알뜰', 'budget.mid': '중간 가격대', 'budget.high': '럭셔리',
    'pace.relaxed': '여유롭게', 'pace.balanced': '적당히', 'pace.active': '활동적으로',
    'transport.walk': '도보', 'transport.bike': '자전거', 'transport.public_transport': '대중교통', 'transport.car': '자동차', 'transport.ev': '전기차',
  },
  zh: {
    'party.solo': '独自', 'party.couple': '情侣或夫妻', 'party.family': '带孩子的家庭', 'party.friends': '朋友', 'party.group': '团体', 'party.business': '商务出行',
    'interests.culture': '文化与博物馆', 'interests.history': '历史与遗产', 'interests.food': '美食', 'interests.nature': '自然与户外', 'interests.events': '活动与节庆', 'interests.family': '亲子', 'interests.shopping': '购物与市集', 'interests.nightlife': '夜生活', 'interests.wellness': '养生休闲', 'interests.sport': '运动',
    'budget.low': '经济', 'budget.mid': '中档', 'budget.high': '奢华',
    'pace.relaxed': '悠闲', 'pace.balanced': '适中', 'pace.active': '紧凑',
    'transport.walk': '步行', 'transport.bike': '骑行', 'transport.public_transport': '公共交通', 'transport.car': '自驾', 'transport.ev': '电动汽车',
  },
};

const PROVIDER_LABEL: Dict = {
  whatsapp: 'WhatsApp', telegram: 'Telegram', line: 'LINE', wechat: 'WeChat', kakao: 'KakaoTalk', facebook: 'Messenger',
  instagram: 'Instagram', zalo: 'Zalo', viber: 'Viber', tiktok: 'TikTok', naver: 'Naver TalkTalk', webchat: 'Web chat',
  login_google: 'Google', login_facebook: 'Facebook', login_kakao: 'Kakao', login_line: 'LINE (sign-in)', login_telegram: 'Telegram (sign-in)',
};

/** Text for a key, with {n} / {m} / {p} filled in. Falls back to English, then to the key. */
export function t(lang: PageLang, key: string, vars: Record<string, string | number> = {}): string {
  let s = UI[lang][key] ?? UI.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}
export function valueLabel(lang: PageLang, key: string, value: string): string {
  return VALUES[lang][`${key}.${value}`] ?? VALUES.en[`${key}.${value}`] ?? value;
}
export function groupLabel(lang: PageLang, key: string): string {
  const k = `g_${key}`;
  return UI[lang][k] ?? UI.en[k] ?? key;
}
export function providerLabel(provider: string): string {
  return PROVIDER_LABEL[provider] ?? provider.replace(/^login_/, '');
}
export const TEXT_KEYS = Object.keys(UI.en);
export const VALUE_KEYS = Object.keys(VALUES.en);
export const TEXT_LANGS = UI;
export const VALUE_LANGS = VALUES;
