/**
 * The privacy policy in several languages.
 *
 * English is the original and stays at /privacy (the URL in the Meta, TikTok and
 * other app settings). Every translation lives at /<code>/privacy/ with its text in
 * src/legal/privacy/<code>.md. The list is wider than the site languages (LOCALES):
 * visitors in the messaging channels speak Portuguese, Turkish, Thai, Vietnamese,
 * Indonesian, Russian and Traditional Chinese too, and the welcome messages link here.
 *
 * code:  the URL segment (and the file name)
 * tag:   BCP 47 for lang= and hreflang= (zh is Simplified, zh-tw Traditional)
 */
export interface PrivacyLang {
  code: string;
  tag: string;
  name: string;        // the language in its own name, for the language list
  title: string;
  description: string;
  legal: string;       // the small label above the title
  updated: string;     // "Last updated"
  date: string;        // the date of the version, in this language
  contents: string;
  terms: string;       // link to the terms (English only)
  notice: string;      // translation notice: the English version prevails
  languages: string;   // "This page in other languages"
}

export const PRIVACY_UPDATED_EN = '30 November 2026';

export const PRIVACY_LANGS: PrivacyLang[] = [
  { code: 'en', tag: 'en', name: 'English', title: 'Privacy policy',
    description: 'What personal data DM2find processes when you use our website, chat and voice assistants, who receives it, and your rights.',
    legal: 'Legal', updated: 'Last updated', date: PRIVACY_UPDATED_EN, contents: 'Contents', terms: 'Terms and conditions',
    notice: '', languages: 'Other languages' },
  { code: 'nl', tag: 'nl', name: 'Nederlands', title: 'Privacyverklaring',
    description: 'Welke persoonsgegevens DM2find verwerkt als je onze website, chat- en spraakassistenten gebruikt, wie ze ontvangt en wat je rechten zijn.',
    legal: 'Juridisch', updated: 'Laatst bijgewerkt', date: '30 november 2026', contents: 'Inhoud', terms: 'Algemene voorwaarden (Engels)',
    notice: 'Dit is een vertaling. Als deze afwijkt van de Engelse versie, geldt de Engelse versie.', languages: 'Andere talen' },
  { code: 'fr', tag: 'fr', name: 'Français', title: 'Politique de confidentialité',
    description: 'Les données personnelles que DM2find traite lorsque vous utilisez notre site, nos assistants de chat et vocaux, qui les reçoit et quels sont vos droits.',
    legal: 'Mentions légales', updated: 'Dernière mise à jour', date: '30 novembre 2026', contents: 'Sommaire', terms: 'Conditions générales (en anglais)',
    notice: 'Ceci est une traduction. En cas de divergence avec la version anglaise, la version anglaise prévaut.', languages: 'Autres langues' },
  { code: 'de', tag: 'de', name: 'Deutsch', title: 'Datenschutzerklärung',
    description: 'Welche personenbezogenen Daten DM2find verarbeitet, wenn Sie unsere Website, unsere Chat- und Sprachassistenten nutzen, wer sie erhält und welche Rechte Sie haben.',
    legal: 'Rechtliches', updated: 'Zuletzt aktualisiert', date: '30. November 2026', contents: 'Inhalt', terms: 'Allgemeine Geschäftsbedingungen (Englisch)',
    notice: 'Dies ist eine Übersetzung. Weicht sie von der englischen Fassung ab, gilt die englische Fassung.', languages: 'Andere Sprachen' },
  { code: 'es', tag: 'es', name: 'Español', title: 'Política de privacidad',
    description: 'Qué datos personales trata DM2find cuando usa nuestro sitio web y nuestros asistentes de chat y de voz, quién los recibe y cuáles son sus derechos.',
    legal: 'Aviso legal', updated: 'Última actualización', date: '30 de noviembre de 2026', contents: 'Contenido', terms: 'Términos y condiciones (en inglés)',
    notice: 'Esta es una traducción. Si difiere de la versión en inglés, prevalece la versión en inglés.', languages: 'Otros idiomas' },
  { code: 'it', tag: 'it', name: 'Italiano', title: 'Informativa sulla privacy',
    description: 'Quali dati personali tratta DM2find quando usi il nostro sito e i nostri assistenti di chat e vocali, chi li riceve e quali sono i tuoi diritti.',
    legal: 'Note legali', updated: 'Ultimo aggiornamento', date: '30 novembre 2026', contents: 'Indice', terms: 'Termini e condizioni (in inglese)',
    notice: 'Questa è una traduzione. In caso di differenze con la versione inglese, prevale la versione inglese.', languages: 'Altre lingue' },
  { code: 'pt', tag: 'pt', name: 'Português', title: 'Política de privacidade',
    description: 'Que dados pessoais a DM2find trata quando utiliza o nosso site e os nossos assistentes de chat e de voz, quem os recebe e quais são os seus direitos.',
    legal: 'Informação legal', updated: 'Última atualização', date: '30 de novembro de 2026', contents: 'Índice', terms: 'Termos e condições (em inglês)',
    notice: 'Esta é uma tradução. Em caso de divergência com a versão inglesa, prevalece a versão inglesa.', languages: 'Outros idiomas' },
  { code: 'tr', tag: 'tr', name: 'Türkçe', title: 'Gizlilik politikası',
    description: 'Web sitemizi, sohbet ve sesli asistanlarımızı kullandığınızda DM2find’ın hangi kişisel verileri işlediği, bunları kimlerin aldığı ve haklarınız.',
    legal: 'Yasal', updated: 'Son güncelleme', date: '30 Kasım 2026', contents: 'İçindekiler', terms: 'Şartlar ve koşullar (İngilizce)',
    notice: 'Bu bir çeviridir. İngilizce sürümden farklı olması durumunda İngilizce sürüm geçerlidir.', languages: 'Diğer diller' },
  { code: 'ru', tag: 'ru', name: 'Русский', title: 'Политика конфиденциальности',
    description: 'Какие персональные данные обрабатывает DM2find, когда вы пользуетесь нашим сайтом, чат- и голосовыми ассистентами, кто их получает и каковы ваши права.',
    legal: 'Правовая информация', updated: 'Последнее обновление', date: '30 ноября 2026 г.', contents: 'Содержание', terms: 'Условия использования (на английском)',
    notice: 'Это перевод. В случае расхождений с английской версией действует английская версия.', languages: 'Другие языки' },
  { code: 'zh', tag: 'zh-Hans', name: '简体中文', title: '隐私声明',
    description: '您使用我们的网站、聊天助手和语音助手时，DM2find 处理哪些个人数据、谁会收到这些数据，以及您享有哪些权利。',
    legal: '法律信息', updated: '最后更新', date: '2026年11月30日', contents: '目录', terms: '条款和条件（英文）',
    notice: '本页为译文。如与英文版本有出入，以英文版本为准。', languages: '其他语言' },
  { code: 'zh-tw', tag: 'zh-Hant', name: '繁體中文', title: '隱私權聲明',
    description: '您使用我們的網站、聊天助理和語音助理時，DM2find 處理哪些個人資料、誰會收到這些資料，以及您享有哪些權利。',
    legal: '法律資訊', updated: '最後更新', date: '2026年11月30日', contents: '目錄', terms: '條款與條件（英文）',
    notice: '本頁為譯文。如與英文版本有出入，以英文版本為準。', languages: '其他語言' },
  { code: 'ja', tag: 'ja', name: '日本語', title: 'プライバシーポリシー',
    description: '当社のウェブサイト、チャットアシスタント、音声アシスタントをご利用いただく際に DM2find が取り扱う個人データ、その提供先、およびお客様の権利について説明します。',
    legal: '法的情報', updated: '最終更新日', date: '2026年11月30日', contents: '目次', terms: '利用規約（英語）',
    notice: '本ページは翻訳です。英語版と内容が異なる場合は、英語版が優先します。', languages: '他の言語' },
  { code: 'ko', tag: 'ko', name: '한국어', title: '개인정보 처리방침',
    description: '웹사이트, 채팅 및 음성 어시스턴트를 이용할 때 DM2find가 처리하는 개인정보, 이를 받는 곳, 그리고 이용자의 권리에 대해 설명합니다.',
    legal: '법적 고지', updated: '최종 업데이트', date: '2026년 11월 30일', contents: '목차', terms: '이용약관(영문)',
    notice: '이 페이지는 번역본입니다. 영문본과 내용이 다를 경우 영문본이 우선합니다.', languages: '다른 언어' },
  { code: 'th', tag: 'th', name: 'ไทย', title: 'นโยบายความเป็นส่วนตัว',
    description: 'ข้อมูลส่วนบุคคลที่ DM2find ประมวลผลเมื่อคุณใช้เว็บไซต์ ผู้ช่วยแชต และผู้ช่วยเสียงของเรา ใครเป็นผู้รับข้อมูล และสิทธิของคุณ',
    legal: 'ข้อมูลทางกฎหมาย', updated: 'ปรับปรุงล่าสุด', date: '30 พฤศจิกายน 2026', contents: 'สารบัญ', terms: 'ข้อกำหนดและเงื่อนไข (ภาษาอังกฤษ)',
    notice: 'หน้านี้เป็นฉบับแปล หากมีข้อความแตกต่างจากฉบับภาษาอังกฤษ ให้ถือฉบับภาษาอังกฤษเป็นหลัก', languages: 'ภาษาอื่น' },
  { code: 'vi', tag: 'vi', name: 'Tiếng Việt', title: 'Chính sách quyền riêng tư',
    description: 'DM2find xử lý những dữ liệu cá nhân nào khi bạn sử dụng trang web, trợ lý trò chuyện và trợ lý giọng nói của chúng tôi, ai nhận được dữ liệu đó và bạn có những quyền gì.',
    legal: 'Pháp lý', updated: 'Cập nhật lần cuối', date: '30 tháng 11 năm 2026', contents: 'Mục lục', terms: 'Điều khoản và điều kiện (tiếng Anh)',
    notice: 'Đây là bản dịch. Nếu có khác biệt với bản tiếng Anh, bản tiếng Anh được ưu tiên áp dụng.', languages: 'Ngôn ngữ khác' },
  { code: 'id', tag: 'id', name: 'Bahasa Indonesia', title: 'Kebijakan privasi',
    description: 'Data pribadi apa yang diproses DM2find saat Anda menggunakan situs web, asisten obrolan, dan asisten suara kami, siapa yang menerimanya, dan apa hak Anda.',
    legal: 'Informasi hukum', updated: 'Terakhir diperbarui', date: '30 November 2026', contents: 'Daftar isi', terms: 'Syarat dan ketentuan (bahasa Inggris)',
    notice: 'Ini adalah terjemahan. Jika ada perbedaan dengan versi bahasa Inggris, versi bahasa Inggris yang berlaku.', languages: 'Bahasa lain' },
];

/** og:locale (language_TERRITORY) per version. */
export const PRIVACY_OG: Record<string, string> = {
  en: 'en_GB', nl: 'nl_NL', fr: 'fr_FR', de: 'de_DE', es: 'es_ES', it: 'it_IT', pt: 'pt_PT',
  tr: 'tr_TR', ru: 'ru_RU', zh: 'zh_CN', 'zh-tw': 'zh_TW', ja: 'ja_JP', ko: 'ko_KR',
  th: 'th_TH', vi: 'vi_VN', id: 'id_ID',
};

export function privacyHref(code: string): string {
  return code === 'en' ? '/privacy' : `/${code}/privacy/`;
}

/** hreflang links for every version (plus x-default = English). They use the
 *  canonical form with a trailing slash (/privacy/), like the canonical tag and
 *  the sitemap; /privacy without the slash keeps working for links. */
export function privacyAlternates(site: URL | undefined): { hreflang: string; href: string }[] {
  const abs = (p: string) => { const c = p.endsWith('/') ? p : `${p}/`; return site ? new URL(c, site).href : c; };
  return [
    ...PRIVACY_LANGS.map((l) => ({ hreflang: l.tag, href: abs(privacyHref(l.code)) })),
    { hreflang: 'x-default', href: abs('/privacy') },
  ];
}

/** The site's footer link: the privacy page in the page's language when it exists. */
export function privacyHrefFor(locale: string): string {
  return PRIVACY_LANGS.some((l) => l.code === locale) ? privacyHref(locale) : '/privacy';
}

/** Everything LegalPage needs for one version, apart from the text itself. */
export function privacyPageProps(code: string, site: URL | undefined) {
  const L = PRIVACY_LANGS.find((l) => l.code === code);
  if (!L) throw new Error(`privacy: unknown language ${code}`);
  return {
    title: L.title,
    description: L.description,
    updated: L.date,
    other: { href: '/terms', label: L.terms },
    labels: { legal: L.legal, updated: L.updated, contents: L.contents },
    notice: L.notice || undefined,
    languages: {
      label: L.languages,
      items: PRIVACY_LANGS.map((l) => ({ href: privacyHref(l.code), name: l.name, tag: l.tag, current: l.code === code })),
    },
    lang: L.tag,
    og: PRIVACY_OG[L.code],
    alternates: privacyAlternates(site),
  };
}
