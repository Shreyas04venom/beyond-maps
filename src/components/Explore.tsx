import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Bookmark, Camera, Search, SearchX, SplitSquareHorizontal, X } from 'lucide-react';
import { CATEGORIES, CATEGORY_IDS, PLACES, gallery, img } from '../content';
import type { CategoryId, Lang, Place } from '../types';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  saved: string[];
  onToggleSave: (id: string) => void;
  onOpen: (id: string) => void;
  onOpenLens: (id: string) => void;
}

type Filter = 'all' | CategoryId;

export default function Explore({ lang, t, saved, onToggleSave, onOpen, onOpenLens }: Props) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const deferredQuery = useDeferredValue(query);

  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return PLACES.filter((p) => {
      if (filter !== 'all' && p.category !== filter) return false;
      if (!q) return true;
      const haystack = [
        p.name.en,
        p.name.hi,
        p.name.mr,
        p.area.en,
        p.area.hi,
        p.area.mr,
        p.tagline.en,
        p.tagline.hi,
        p.tagline.mr,
        p.intro.en,
        p.intro.hi,
        p.intro.mr,
        p.era,
        CATEGORIES[p.category].en,
        CATEGORIES[p.category].hi,
        CATEGORIES[p.category].mr,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [deferredQuery, filter]);

  const clearFilters = () => {
    setQuery('');
    setFilter('all');
  };

  return (
    <section id="explore" className="section explore" aria-labelledby="explore-title">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="kicker">{t('exploreKicker')}</span>
            <h2 className="display-title" id="explore-title">
              {t('exploreTitle')}
            </h2>
          </div>
          <div className="section-head__right">
            <p className="section-lead">{t('exploreBody')}</p>
          </div>
        </div>

        <div className="explore-toolbar">
          <div className="toolbar-top">
            <div className="search-box">
              <Search className="search-box__icon" size={18} strokeWidth={2} aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('exploreSearch')}
                aria-label={t('exploreSearch')}
              />
              {query && (
                <button type="button" className="search-box__clear" onClick={() => setQuery('')} aria-label={t('exploreClear')}>
                  <X size={16} />
                </button>
              )}
            </div>
            <div className="explore-count" aria-live="polite">
              <b>{String(filtered.length).padStart(2, '0')}</b>
              {t('exploreCount')}
            </div>
          </div>

          <div className="filter-chips" role="group" aria-label={t('exploreAll')}>
            <button
              type="button"
              className="filter-chip"
              aria-pressed={filter === 'all'}
              onClick={() => setFilter('all')}
            >
              {t('exploreAll')}
            </button>
            {CATEGORY_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className="filter-chip"
                aria-pressed={filter === id}
                onClick={() => setFilter(id)}
              >
                <span className="chip-dot" style={{ ['--dot' as string]: CATEGORIES[id].color }} />
                {CATEGORIES[id][lang]}
              </button>
            ))}
          </div>
        </div>

        <div className="cards-grid">
          <AnimatePresence mode="popLayout" initial={false}>
            {filtered.map((place, idx) => (
              <PlaceCard
                key={place.id}
                place={place}
                lang={lang}
                t={t}
                idx={idx}
                isSaved={saved.includes(place.id)}
                onToggleSave={onToggleSave}
                onOpen={onOpen}
                onOpenLens={onOpenLens}
              />
            ))}
            {filtered.length === 0 && (
              <motion.div
                key="empty"
                className="empty-state"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                <span className="empty-state__icon">
                  <SearchX size={25} strokeWidth={1.9} />
                </span>
                <h3>{t('exploreNoneTitle')}</h3>
                <p>{t('exploreNoneBody')}</p>
                <button type="button" className="btn btn--dark btn--sm" onClick={clearFilters}>
                  {t('exploreClear')}
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

interface CardProps {
  place: Place;
  lang: Lang;
  t: (key: string) => string;
  idx: number;
  isSaved: boolean;
  onToggleSave: (id: string) => void;
  onOpen: (id: string) => void;
  onOpenLens: (id: string) => void;
}

function PlaceCard({ place, lang, t, idx, isSaved, onToggleSave, onOpen, onOpenLens }: CardProps) {
  const cat = CATEGORIES[place.category];
  const reduce = useReducedMotion();
  const shots = useMemo(() => gallery(place.id), [place.id]);
  const [shot, setShot] = useState(0);
  const [armed, setArmed] = useState(false);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    if (!hover || reduce) {
      setShot(0);
      return;
    }
    setArmed(true);
    const timer = window.setInterval(() => setShot((v) => (v + 1) % shots.length), 1700);
    return () => window.clearInterval(timer);
  }, [hover, reduce, shots.length]);

  return (
    <motion.article
      layout
      className="place-card"
      initial={{ opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.45, delay: Math.min(idx, 5) * 0.045, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className="card-media">
        {(armed ? shots : shots.slice(0, 1)).map((s, i) => (
          <img
            key={s.src}
            className={`card-shot ${i === shot ? 'is-on' : ''}`}
            src={s.src}
            alt={i === 0 ? place.name[lang] : ''}
            aria-hidden={i === 0 ? undefined : true}
            loading={i === 0 ? 'lazy' : 'eager'}
            style={{ objectPosition: s.pos }}
          />
        ))}
        <button
          type="button"
          className="card-media__hit"
          onClick={() => onOpen(place.id)}
          aria-label={`${t('cardOpen')}: ${place.name[lang]}`}
        />
        <span className="card-number" aria-hidden="true">
          {String(place.number).padStart(2, '0')}
        </span>
        <span className="card-photo-count" aria-hidden="true">
          <Camera size={12} strokeWidth={2.2} />
          {shots.length} {t('cardPhotos')}
        </span>
        <motion.button
          type="button"
          className={`card-save ${isSaved ? 'is-saved' : ''}`}
          whileTap={{ scale: 0.82 }}
          onClick={() => onToggleSave(place.id)}
          aria-pressed={isSaved}
          aria-label={`${isSaved ? t('cardUnsave') : t('cardSave')}: ${place.name[lang]}`}
          title={isSaved ? t('cardUnsave') : t('cardSave')}
        >
          <motion.span
            key={isSaved ? 'on' : 'off'}
            initial={{ scale: 0.6 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 16 }}
            style={{ display: 'grid', placeItems: 'center' }}
          >
            <Bookmark size={17} strokeWidth={2.1} />
          </motion.span>
        </motion.button>
        <span className="era-tag card-era">{place.era}</span>
        <span className="card-cat-flag">
          <span className="chip-dot" style={{ ['--dot' as string]: cat.color }} />
          {cat[lang]}
        </span>
      </div>

      <div className="card-body">
        <div className="card-meta">
          <span>{place.area[lang]}</span>
          <i aria-hidden="true" />
          <span>{cat[lang]}</span>
        </div>
        <h3 className="card-title">{place.name[lang]}</h3>
        <p className="card-tagline">{place.tagline[lang]}</p>
        <div className="card-foot">
          <button type="button" className="card-open" onClick={() => onOpen(place.id)}>
            {t('cardOpen')}
            <ArrowRight size={15} strokeWidth={2.3} />
          </button>
          <button
            type="button"
            className="card-lens-btn"
            onClick={() => onOpenLens(place.id)}
            aria-label={`${t('cardLens')}: ${place.name[lang]}`}
          >
            <SplitSquareHorizontal size={13} strokeWidth={2.1} />
            {t('cardLens')}
          </button>
        </div>
      </div>
    </motion.article>
  );
}
