export type Lang = 'en' | 'hi' | 'mr';

export type CategoryId = 'monument' | 'architecture' | 'museum' | 'public' | 'market' | 'sacred';
export type SourceKind = 'official' | 'reference' | 'archive';

export type Localized = Record<Lang, string>;

export interface Credit {
  author: string;
  license: string;
  url: string;
}

export interface Source {
  org: string;
  title: string;
  url: string;
  kind: SourceKind;
}

export interface TimelineEvent {
  year: string;
  text: Localized;
}

export interface Place {
  id: string;
  number: number;
  category: CategoryId;
  era: string;
  oldDate: string;
  lat: number;
  lng: number;
  area: Localized;
  name: Localized;
  tagline: Localized;
  intro: Localized;
  significance: Localized;
  facts: Record<Lang, string[]>;
  timeline: TimelineEvent[];
  audio: Record<Lang, string>;
  imgPos: { now?: string; old?: string };
  lensNote?: Localized;
  sources: Source[];
  credits: { now: Credit; old: Credit };
}

export interface ExtraPhoto {
  date: string;
  pos: string;
  credit: Credit;
  caption: Localized;
}

export interface GalleryItem {
  src: string;
  kind: 'now' | 'old' | 'extra';
  badge: string;
  caption?: Localized;
  credit: Credit;
  pos: string;
}

export interface Category {
  en: string;
  hi: string;
  mr: string;
  color: string;
}

export type UI = Record<string, string | string[]>;

export type MemoryStatus = 'pending' | 'approved' | 'rejected';

export interface Memory {
  id: string;
  placeId: string;
  name: string;
  anonymous: boolean;
  text: string;
  period: string;
  source: string;
  photo?: string;
  consent: boolean;
  status: MemoryStatus;
  createdAt: number;
  demo?: boolean;
}
