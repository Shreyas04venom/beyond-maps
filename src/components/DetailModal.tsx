import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Headphones,
  MapPin,
  Pause,
  PenLine,
  Play,
  SplitSquareHorizontal,
  Users,
  X,
} from 'lucide-react';
import { CATEGORIES, LANG_NAMES, gallery } from '../content';
import type { GalleryItem, Lang, Memory, Place } from '../types';

interface Props {
  place: Place;
  nextPlace: Place | null;
  lang: Lang;
  t: (key: string) => string;
  saved: boolean;
  onToggleSave: () => void;
  onClose: () => void;
  onOpenLens: () => void;
  onPlayAudio: () => void;
  onContribute: () => void;
  onNext: () => void;
  memories: Memory[];
}

const EASE = [0.22, 1, 0.36, 1] as const;
const SLIDE_MS = 4800;

function kindLabel(t: (key: string) => string, kind: string): string {
  if (kind === 'official') return t('sourceOfficial');
  if (kind === 'archive') return t('sourceArchive');
  return t('sourceReference');
}

export default function DetailModal({
  place,
  nextPlace,
  lang,
  t,
  saved,
  onToggleSave,
  onClose,
  onOpenLens,
  onPlayAudio,
  onContribute,
  onNext,
  memories,
}: Props) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [shot, setShot] = useState(0);
  const [playing, setPlaying] = useState(true);
  const reduce = useReducedMotion();
  const cat = CATEGORIES[place.category];
  const facts = place.facts[lang] ?? place.facts.en;
  const shots = useMemo(() => gallery(place.id), [place.id]);
  const count = shots.length;
  const idx = count > 0 ? ((shot % count) + count) % count : 0;
  const current = shots[idx];

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 });
    setScrolled(false);
    setShot(0);
    setPlaying(true);
  }, [place.id]);

  /* Advance the hero reel while the reader is watching. Any manual pick resets the clock. */
  useEffect(() => {
    if (!playing || reduce || count < 2) return;
    const timer = window.setTimeout(() => setShot((v) => (v + 1) % count), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, reduce, count, idx, place.id]);

  const step = (dir: number) => {
    if (count < 2) return;
    setShot((v) => (v + dir + count) % count);
  };

  const pick = (i: number) => {
    setShot(i);
  };

  const badgeText = (item: GalleryItem) => {
    if (item.kind === 'now') return `${t('lensPresent')} · ${item.badge}`;
    if (item.kind === 'old') return `${t('lensArchival')} · ${item.badge}`;
    return item.badge;
  };

  const captionText = (item: GalleryItem) => {
    if (item.caption) return item.caption[lang] ?? item.caption.en;
    if (item.kind === 'old') return `${place.name[lang]} — ${t('detailArchival')}, ${place.oldDate}`;
    return `${place.name[lang]} — ${t('detailPresent')}`;
  };

  const nextImg = nextPlace ? gallery(nextPlace.id)[0]?.src ?? '' : '';
  const nextPos = nextPlace ? nextPlace.imgPos.now : undefined;
  const heroAlt = `${place.name[lang]} — ${badgeText(current)}`;

  return (
    <motion.div
      className="overlay detail-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        className="detail-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        ref={panelRef}
        onScroll={(e) => {
          const next = e.currentTarget.scrollTop > 60;
          if (next !== scrolled) setScrolled(next);
        }}
        initial={reduce ? { opacity: 0 } : { opacity: 0, y: 36, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.98 }}
        transition={{ duration: 0.42, ease: EASE }}
      >
        <div className={`detail-topbar ${scrolled ? 'is-scrolled' : ''}`}>
          <span className="detail-topbar__label">
            BEYOND MAPS · {t('detailLabel')} {String(place.number).padStart(2, '0')} / 12
          </span>
          <button type="button" className="round-close" onClick={onClose} aria-label={t('detailClose')} ref={closeRef}>
            <X size={20} />
          </button>
        </div>

        <div className="detail-hero">
          <AnimatePresence initial={false}>
            <motion.img
              key={`${place.id}-${current.src}`}
              className="detail-hero__bg"
              src={current.src}
              alt={heroAlt}
              style={{ objectPosition: current.pos }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.09 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={
                reduce
                  ? { duration: 0.3 }
                  : { opacity: { duration: 0.85, ease: 'easeOut' }, scale: { duration: 7.5, ease: 'linear' } }
              }
            />
          </AnimatePresence>
          <div className="detail-hero__shade" aria-hidden="true" />

          <div className="hero-progress" aria-hidden="true">
            {shots.map((s, i) => (
              <span
                key={s.src}
                className={`hero-progress__seg ${i < idx ? 'is-done' : ''} ${i === idx ? 'is-now' : ''}`}
              >
                {i === idx && (
                  <motion.i
                    key={`${place.id}-${idx}-${playing}-${reduce ? 'r' : 'm'}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: playing && !reduce ? SLIDE_MS / 1000 : 0, ease: 'linear' }}
                  />
                )}
              </span>
            ))}
          </div>

          <div className="hero-reel" role="group" aria-label={t('detailGallery')}>
            <button type="button" onClick={() => step(-1)} aria-label={t('galleryPrev')} disabled={count < 2}>
              <ChevronLeft size={17} strokeWidth={2.2} />
            </button>
            <button
              type="button"
              className="hero-reel__play"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? t('galleryPause') : t('galleryPlay')}
              aria-pressed={playing}
              disabled={count < 2}
            >
              {playing ? <Pause size={13} strokeWidth={0} fill="currentColor" /> : <Play size={13} strokeWidth={0} fill="currentColor" />}
            </button>
            <span className="hero-reel__count" aria-live="polite">
              <b>{String(idx + 1).padStart(2, '0')}</b> / {String(count).padStart(2, '0')}
            </span>
            <button type="button" onClick={() => step(1)} aria-label={t('galleryNext')} disabled={count < 2}>
              <ChevronRight size={17} strokeWidth={2.2} />
            </button>
          </div>

          <motion.div
            key={place.id}
            className="detail-hero__content"
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: EASE }}
          >
            <div className="detail-hero__meta">
              <span className="meta-pill">
                <span className="chip-dot" style={{ ['--dot' as string]: cat.color }} />
                {cat[lang]}
              </span>
              <span className="meta-pill">{place.era}</span>
              <span className="meta-pill">
                <MapPin size={12} strokeWidth={2.3} />
                {place.area[lang]}
              </span>
            </div>
            <h1 className="detail-hero__title" id="detail-title">
              {place.name[lang]}
            </h1>
            <p className="detail-hero__tagline">{place.tagline[lang]}</p>
            <p className="detail-hero__credit">
              {t('detailCredit')}:{' '}
              <a href={current.credit.url} target="_blank" rel="noreferrer">
                {current.credit.author}
              </a>{' '}
              · {current.credit.license} · {badgeText(current)}
            </p>
          </motion.div>
        </div>

        <div className="detail-body">
          <div className="detail-inner">
            <div className="detail-trust-row">
              <div className="trust-pills">
                <span className="trust-pill">
                  <BadgeCheck size={14} strokeWidth={2.2} />
                  {t('trustVerified')}
                </span>
                <span className="trust-pill">
                  <Camera size={13} strokeWidth={2.1} />
                  {t('trustArchival')}
                </span>
                <span className="trust-pill">
                  <Users size={13} strokeWidth={2.1} />
                  {t('trustCommunity')}
                </span>
              </div>
              <button
                type="button"
                className={`detail-save-btn ${saved ? 'is-saved' : ''}`}
                aria-pressed={saved}
                onClick={onToggleSave}
              >
                <Bookmark size={15} strokeWidth={2.2} />
                {saved ? t('cardUnsave') : t('cardSave')}
              </button>
            </div>

            <div className="glance-row" aria-label={t('detailAtGlance')}>
              <div className="glance">
                <small>{t('detailEra')}</small>
                <strong>{place.era}</strong>
              </div>
              <div className="glance">
                <small>{t('detailWhere')}</small>
                <strong>{place.area[lang]}</strong>
              </div>
              <div className="glance">
                <small>{t('detailPhotos')}</small>
                <strong>{String(count).padStart(2, '0')}</strong>
              </div>
            </div>

            {/* The story */}
            <div className="detail-block detail-block--first">
              <div className="detail-block__head">
                <span aria-hidden="true" />
                <h3>{t('detailStoryTitle')}</h3>
              </div>
              <p className="detail-lead">{place.intro[lang]}</p>
              <p className="detail-text">{place.significance[lang]}</p>
            </div>

            {/* Key facts */}
            <div className="detail-block">
              <div className="detail-block__head">
                <span aria-hidden="true" />
                <h3>{t('detailFacts')}</h3>
              </div>
              <div className="facts-grid">
                {facts.map((fact, i) => (
                  <motion.div
                    className="fact-card"
                    key={`${place.id}-${i}`}
                    initial={reduce ? false : { opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.3 }}
                    transition={{ duration: 0.5, delay: i * 0.07, ease: EASE }}
                  >
                    <span className="fact-card__num" aria-hidden="true">
                      {i + 1}
                    </span>
                    <p>{fact}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Timeline */}
            <div className="detail-block">
              <div className="detail-block__head">
                <span aria-hidden="true" />
                <h3>{t('detailTimeline')}</h3>
              </div>
              <div className="timeline">
                {place.timeline.map((ev, i) => (
                  <motion.div
                    className="timeline-item"
                    key={`${place.id}-${ev.year}-${i}`}
                    initial={reduce ? false : { opacity: 0, x: -16 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.4 }}
                    transition={{ duration: 0.5, delay: i * 0.08, ease: EASE }}
                  >
                    <div className="timeline-year">{ev.year}</div>
                    <div className="timeline-rail" aria-hidden="true">
                      <span className="timeline-dot" />
                    </div>
                    <div className="timeline-text">{ev.text[lang]}</div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Photo story */}
            <div className="detail-block">
              <div className="detail-block__head">
                <span aria-hidden="true" />
                <h3>{t('detailGallery')}</h3>
              </div>
              <div className="photo-story">
                <div className="photo-story__stage">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.figure
                      key={`${place.id}-${current.src}`}
                      className="photo-story__fig"
                      initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.42, ease: EASE }}
                    >
                      <img
                        src={current.src}
                        alt={`${place.name[lang]} — ${badgeText(current)}`}
                        loading="lazy"
                        style={{ objectPosition: current.pos }}
                      />
                      <span className="gallery-fig__label">{badgeText(current)}</span>
                    </motion.figure>
                  </AnimatePresence>
                  <button
                    type="button"
                    className="photo-story__nav is-prev"
                    onClick={() => step(-1)}
                    aria-label={t('galleryPrev')}
                    disabled={count < 2}
                  >
                    <ChevronLeft size={20} strokeWidth={2.1} />
                  </button>
                  <button
                    type="button"
                    className="photo-story__nav is-next"
                    onClick={() => step(1)}
                    aria-label={t('galleryNext')}
                    disabled={count < 2}
                  >
                    <ChevronRight size={20} strokeWidth={2.1} />
                  </button>
                  <span className="photo-story__count" aria-hidden="true">
                    {String(idx + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                  </span>
                </div>

                <div className="photo-story__thumbs" role="group" aria-label={t('detailPhotos')}>
                  {shots.map((s, i) => (
                    <button
                      key={s.src}
                      type="button"
                      className={`photo-story__thumb ${i === idx ? 'is-on' : ''}`}
                      onClick={() => pick(i)}
                      aria-label={`${t('galleryPhoto')} ${i + 1}: ${s.credit.author}`}
                      aria-pressed={i === idx}
                    >
                      <img src={s.src} alt="" loading="lazy" style={{ objectPosition: s.pos }} />
                      <span>{s.badge}</span>
                    </button>
                  ))}
                </div>

                <div className="photo-story__meta" aria-live="polite">
                  <p>{captionText(current)}</p>
                  <figcaption>
                    {t('detailCredit')}:{' '}
                    <a href={current.credit.url} target="_blank" rel="noreferrer">
                      {current.credit.author}
                    </a>{' '}
                    · {current.credit.license}
                  </figcaption>
                </div>

                <div className="gallery-foot">
                  <p>{t('detailGalleryBody')}</p>
                  <div className="gallery-foot__actions">
                    <button
                      type="button"
                      className="btn btn--outline-dark btn--sm"
                      onClick={() => setPlaying((v) => !v)}
                      disabled={count < 2}
                    >
                      {playing ? <Pause size={14} strokeWidth={2.2} /> : <Play size={14} strokeWidth={2.2} />}
                      {playing ? t('galleryPause') : t('galleryPlay')}
                    </button>
                    <button type="button" className="btn btn--dark btn--sm" onClick={onOpenLens}>
                      <SplitSquareHorizontal size={15} strokeWidth={2.1} />
                      {t('detailLensCta')}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Listen */}
            <div className="detail-block">
              <div className="detail-listen">
                <div className="detail-listen__txt">
                  <span className="detail-listen__icon" aria-hidden="true">
                    <Headphones size={22} strokeWidth={1.9} />
                  </span>
                  <div>
                    <h4>{t('detailListen')}</h4>
                    <p>
                      {t('storyNarrated')} {LANG_NAMES[lang]} · {place.era} · {place.area[lang]}
                    </p>
                  </div>
                </div>
                <button type="button" className="btn btn--brass btn--sm" onClick={onPlayAudio}>
                  <Play size={15} strokeWidth={2.3} fill="currentColor" />
                  {t('cardAudio')}
                </button>
              </div>
            </div>

            {/* Sources */}
            <div className="detail-block">
              <div className="detail-block__head">
                <span aria-hidden="true" />
                <h3>{t('detailSources')}</h3>
              </div>
              <div className="source-list">
                {place.sources.map((s, i) => (
                  <a key={i} className="source-item" href={s.url} target="_blank" rel="noreferrer">
                    <span className="source-item__txt">
                      <small>{s.org}</small>
                      <strong>{s.title}</strong>
                    </span>
                    <span className="source-kind">{kindLabel(t, s.kind)}</span>
                    <ExternalLink size={15} strokeWidth={2} aria-hidden="true" />
                  </a>
                ))}
              </div>
              <p className="detail-sources-note">{t('detailSourcesNote')}</p>
            </div>

            {/* Community memories */}
            <div className="detail-block">
              <div className="detail-block__head">
                <span aria-hidden="true" />
                <h3>{t('detailCommunity')}</h3>
              </div>
              {memories.length > 0 ? (
                <div className="detail-memory-list">
                  {memories.map((m) => (
                    <div className="detail-memory" key={m.id}>
                      <p>{m.text}</p>
                      <small>
                        — {m.anonymous || !m.name.trim() ? t('commAnonymousName') : m.name.trim()}
                        {m.period ? ` · ${m.period}` : ''}
                      </small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="detail-community-empty">{t('detailCommunityEmpty')}</p>
              )}
              <button type="button" className="btn btn--dark btn--sm" onClick={onContribute}>
                <PenLine size={15} strokeWidth={2.1} />
                {t('detailContribute')}
              </button>
            </div>

            {/* Next place */}
            {nextPlace && (
              <div className="detail-next">
                <button type="button" className="detail-next-btn" onClick={onNext}>
                  <img src={nextImg} alt="" loading="lazy" style={{ objectPosition: nextPos }} />
                  <span>
                    <small>{t('detailNextLabel')}</small>
                    <strong>{nextPlace.name[lang]}</strong>
                  </span>
                  <ArrowRight size={19} strokeWidth={2.1} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
