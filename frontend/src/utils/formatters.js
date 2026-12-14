/**
 * Locale-aware date, time, number, currency & system label formatters.
 * Single setting NUMERAL_SYSTEM ('latn' Western digits by default, or 'deva') controls digits globally.
 */

export const NUMERAL_SYSTEM = 'latn'; // Change to 'deva' for Devanagari digits (०१२३...)

const INTL_LOCALE_MAP = {
  en: 'en-IN',
  mr: `mr-IN-u-nu-${NUMERAL_SYSTEM}`,
  hi: `hi-IN-u-nu-${NUMERAL_SYSTEM}`,
};

export const getIntlLocale = (lang = 'en') => INTL_LOCALE_MAP[lang] || 'en-IN';

export const formatNumber = (value, lang = 'en', options = {}) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return String(value ?? '');
  return new Intl.NumberFormat(getIntlLocale(lang), options).format(num);
};

export const formatCurrencyINR = (value, lang = 'en', minimumFractionDigits = 0) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return `₹${value ?? 0}`;
  return new Intl.NumberFormat(getIntlLocale(lang), {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits,
    maximumFractionDigits: minimumFractionDigits,
  }).format(num);
};

export const formatDate = (value, lang = 'en', options = { day: 'numeric', month: 'short', year: 'numeric' }) => {
  if (!value) return '';
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat(getIntlLocale(lang), options).format(d);
};

export const formatDateTime = (value, lang = 'en') => {
  return formatDate(value, lang, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatTime = (value, lang = 'en') => {
  return formatDate(value, lang, {
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Map system/seeded DB strings (roles, disciplines, cities, categories, statuses) -> i18n keys
const LABEL_SLUG_MAP = {
  // Roles
  artist: 'labels.role_artist',
  producer: 'labels.role_producer',
  teacher: 'labels.role_teacher',
  venue_owner: 'labels.role_venue_owner',
  admin: 'labels.role_admin',

  // Professions / Crafts
  actor: 'labels.prof_actor',
  singer: 'labels.prof_singer',
  dancer: 'labels.prof_dancer',
  cinematographer: 'labels.prof_cinematographer',
  writer: 'labels.prof_writer',
  editor: 'labels.prof_editor',
  'music director': 'labels.prof_music_director',
  'theatre artist': 'labels.prof_theatre_artist',
  'voice artist': 'labels.prof_voice_artist',

  // Cities
  pune: 'labels.city_pune',
  mumbai: 'labels.city_mumbai',
  kolhapur: 'labels.city_kolhapur',
  nashik: 'labels.city_nashik',
  nagpur: 'labels.city_nagpur',
  thane: 'labels.city_thane',
  konkan: 'labels.city_konkan',
  lonavala: 'labels.city_lonavala',

  // Languages
  marathi: 'labels.lang_marathi',
  hindi: 'labels.lang_hindi',
  english: 'labels.lang_english',
  konkani: 'labels.lang_konkani',
  gujarati: 'labels.lang_gujarati',
  sanskrit: 'labels.lang_sanskrit',

  // Modes & Availability & Statuses
  online: 'labels.mode_online',
  offline: 'labels.mode_offline',
  hybrid: 'labels.mode_hybrid',
  'available immediately': 'labels.avail_immediate',
  'available this month': 'labels.avail_month',
  'limited availability': 'labels.avail_limited',
  'booked / busy': 'labels.avail_busy',
  available: 'labels.avail_immediate',
  open: 'labels.status_open',
  closed: 'labels.status_closed',
  pending: 'labels.status_pending',
  active: 'labels.status_active',
  accepted: 'labels.status_accepted',
  confirmed: 'labels.status_confirmed',
  declined: 'labels.status_declined',
  cancelled: 'labels.status_cancelled',
  completed: 'labels.status_completed',
  counter_proposed: 'labels.status_counter_proposed',
  counter_offered: 'labels.status_counter_offered',
  proposed: 'labels.status_proposed',
  verified: 'labels.status_verified',
  rejected: 'labels.status_rejected',
  considering: 'labels.stage_considering',
  shortlisted: 'labels.stage_shortlisted',
  contacted: 'labels.stage_contacted',
  hired: 'labels.stage_hired',
  going: 'labels.rsvp_going',
  maybe: 'labels.rsvp_maybe',
  cant: 'labels.rsvp_cant',

  // Teacher Categories
  dance: 'labels.tcat_dance',
  music: 'labels.tcat_music',
  'acting & theatre': 'labels.tcat_acting',
  'voice & marathi/hindi diction': 'labels.tcat_voice',
  'dialect coaching': 'labels.tcat_dialect',
  'camera & screen acting': 'labels.tcat_camera',
  'stunts & martial arts': 'labels.tcat_stunts',
  fitness: 'labels.tcat_fitness',
  improvisation: 'labels.tcat_improv',
  'script writing': 'labels.tcat_script',
  'directing basics': 'labels.tcat_directing',

  // Venue Categories
  'heritage wadas & forts': 'labels.vcat_heritage',
  bungalows: 'labels.vcat_bungalows',
  'studios & floors': 'labels.vcat_studios',
  'villages & farms': 'labels.vcat_villages',
  beaches: 'labels.vcat_beaches',
  'hills & ghats': 'labels.vcat_hills',
  'theatres & auditoriums': 'labels.vcat_theatres',
  'cafes & restaurants': 'labels.vcat_cafes',
  offices: 'labels.vcat_offices',
  'schools & colleges': 'labels.vcat_schools',
  'temples & ghats': 'labels.vcat_temples',
  'vintage & retro sets': 'labels.vcat_vintage',

  // Plans
  free: 'labels.tier_free',
  pro: 'labels.tier_pro',
  premium: 'labels.tier_premium',
  studio: 'labels.tier_studio',
  featured: 'labels.tier_featured',
};

export const translateLabel = (rawValue, t) => {
  if (rawValue === null || rawValue === undefined) return '';
  const str = String(rawValue).trim();
  const normalized = str.toLowerCase();
  const mappedKey = LABEL_SLUG_MAP[normalized];
  if (mappedKey && typeof t === 'function') {
    const out = t(mappedKey);
    if (out && out !== mappedKey) return out;
  }
  return str;
};
