import uiEn from './ui-en.json';
import uiHi from './ui-hi.json';
import uiMr from './ui-mr.json';
import extrasJson from './extras.json';
import categoriesJson from './categories.json';
import csmt from './places/csmt.json';
import gateway from './places/gateway.json';
import taj from './places/taj.json';
import museum from './places/museum.json';
import rajabai from './places/rajabai.json';
import flora from './places/flora.json';
import crawford from './places/crawford.json';
import thomas from './places/thomas.json';
import horniman from './places/horniman.json';
import afghan from './places/afghan.json';
import sassoonDock from './places/sassoonDock.json';
import sassoonLib from './places/sassoonLib.json';
import type { Category, CategoryId, ExtraPhoto, GalleryItem, Lang, Place, UI as UIType } from '../types';

export const UI: Record<Lang, UIType> = {
  en: uiEn as UIType,
  hi: uiHi as UIType,
  mr: uiMr as UIType,
};

export const CATEGORIES = categoriesJson as Record<CategoryId, Category>;

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

export const PLACES = [
  csmt,
  gateway,
  taj,
  museum,
  rajabai,
  flora,
  crawford,
  thomas,
  horniman,
  afghan,
  sassoonDock,
  sassoonLib,
] as unknown as Place[];

export const PLACE_BY_ID: Record<string, Place> = Object.fromEntries(PLACES.map((p) => [p.id, p]));

export const LANG_NAMES: Record<Lang, string> = {
  en: 'English',
  hi: 'हिंदी',
  mr: 'मराठी',
};

export const LANGS: Lang[] = ['en', 'hi', 'mr'];

/** Short language code for audio/voice labels, e.g. EN / HI / MR. */
export const LANG_CODE: Record<Lang, string> = { en: 'EN', hi: 'HI', mr: 'MR' };

export const PLACEHOLDER_IMAGE = '/images/csmt-now.webp';

export const EXTRAS = extrasJson as Record<string, ExtraPhoto[]>;

export function img(id: string, kind: 'now' | 'old' | 'extra', extraIndex = 1): string {
  if (kind === 'extra') return `/images/${id}-extra-${extraIndex}.webp`;
  return `/images/${id}-${kind}.webp`;
}

/** All photographs for a place: today, the archive, then the extra views. */
export function gallery(id: string): GalleryItem[] {
  const place = PLACE_BY_ID[id];
  if (!place) return [];
  const items: GalleryItem[] = [
    {
      src: img(id, 'now'),
      kind: 'now',
      badge: '2026',
      credit: place.credits.now,
      pos: place.imgPos.now ?? '50% 50%',
    },
    {
      src: img(id, 'old'),
      kind: 'old',
      badge: place.oldDate,
      credit: place.credits.old,
      pos: place.imgPos.old ?? '50% 50%',
    },
  ];
  (EXTRAS[id] ?? []).forEach((extra, i) => {
    items.push({
      src: img(id, 'extra', i + 1),
      kind: 'extra',
      badge: extra.date,
      caption: extra.caption,
      credit: extra.credit,
      pos: extra.pos ?? '50% 50%',
    });
  });
  return items;
}

export function audioFile(id: string, lang: Lang): string {
  return `/audio/${id}-${lang}.mp3`;
}

/** Returns a string or array UI value for the chosen language, falling back to English. */
export function ui(lang: Lang, key: string): string {
  const v = UI[lang]?.[key] ?? UI.en[key] ?? key;
  return typeof v === 'string' ? v : v.join(' · ');
}

export function uiList(lang: Lang, key: string): string[] {
  const v = UI[lang]?.[key] ?? UI.en[key] ?? [];
  return Array.isArray(v) ? v : [String(v)];
}
