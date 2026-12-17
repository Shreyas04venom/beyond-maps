import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Camera, ChevronsLeftRight, Info, Maximize2, MoveHorizontal, X } from 'lucide-react';
import { PLACES, PLACE_BY_ID, img } from '../content';
import type { Lang, Place } from '../types';
import type { Request } from '../App';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  request: Request;
}

interface LensProps {
  place: Place;
  lang: Lang;
  t: (key: string) => string;
}

function LensView({ place, lang, t }: LensProps) {
  const [pos, setPos] = useState(55);
  const [dragging, setDragging] = useState(false);
  const [animating, setAnimating] = useState(false);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const reduce = useReducedMotion();

  /* Sweep the divider once each time a new place is chosen. */
  useEffect(() => {
    if (reduce) {
      setPos(50);
      return;
    }
    setAnimating(false);
    setPos(88);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setAnimating(true);
        setPos(54);
      });
    });
    const timer = window.setTimeout(() => setAnimating(false), 1150);
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [place.id, reduce]);

  const updateFromX = useCallback((clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const next = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.max(0, Math.min(100, next)));
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    setAnimating(false);
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromX(e.clientX);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromX(e.clientX);
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      /* pointer capture may already be released */
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let handled = true;
    if (e.key === 'ArrowLeft') {
      setAnimating(false);
      setPos((p) => Math.max(0, p - 4));
    } else if (e.key === 'ArrowRight') {
      setAnimating(false);
      setPos((p) => Math.min(100, p + 4));
    } else if (e.key === 'Home') {
      setAnimating(false);
      setPos(0);
    } else if (e.key === 'End') {
      setAnimating(false);
      setPos(100);
    } else {
      handled = false;
    }
    if (handled) e.preventDefault();
  };

  return (
    <div
      ref={frameRef}
      className={`tl-frame ${dragging ? 'is-dragging' : ''} ${animating ? 'is-animating' : ''}`}
      role="slider"
      tabIndex={0}
      aria-label={`${t('lensDrag')} — ${place.name[lang]}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pos)}
      aria-valuetext={`${t('lensThen')} ${Math.round(pos)}% · ${t('lensNow')} ${100 - Math.round(pos)}%`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
    >
      <div className="tl-layer tl-layer--now">
        <img
          className="tl-img"
          src={img(place.id, 'now')}
          alt={`${place.name[lang]} — ${t('lensPresent')}`}
          style={{ objectPosition: place.imgPos.now }}
          draggable={false}
        />
        <span className="tl-badge tl-badge--now">
          {t('lensNow')} <b>2026</b>
        </span>
      </div>

      <div className="tl-layer tl-layer--old" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <img
          className="tl-img tl-img--old"
          src={img(place.id, 'old')}
          alt={`${place.name[lang]} — ${t('lensArchival')} ${place.oldDate}`}
          style={{ objectPosition: place.imgPos.old }}
          draggable={false}
        />
        <span className="tl-badge tl-badge--then">
          {t('lensThen')} <b>{place.oldDate}</b>
        </span>
      </div>

      <div className="tl-handle" style={{ left: `${pos}%` }} aria-hidden="true">
        <span className="tl-handle__line" />
        <span className="tl-handle__knob">
          <ChevronsLeftRight size={23} strokeWidth={2.2} />
        </span>
      </div>

      <span className="tl-hintbar" aria-hidden="true">
        <MoveHorizontal size={13} strokeWidth={2.2} />
        {t('lensDrag')}
      </span>
    </div>
  );
}

function LensCredits({ place, t }: { place: Place; t: (key: string) => string }) {
  return (
    <div className="tl-credits">
      <span className="tl-credit-group">
        <Camera size={13} strokeWidth={2} aria-hidden="true" />
        <span>
          {t('lensArchival')} ({place.oldDate}):{' '}
          <a href={place.credits.old.url} target="_blank" rel="noreferrer">
            {place.credits.old.author}
          </a>{' '}
          · {place.credits.old.license}
        </span>
      </span>
      <span className="tl-credit-group">
        <Camera size={13} strokeWidth={2} aria-hidden="true" />
        <span>
          {t('lensPresent')}:{' '}
          <a href={place.credits.now.url} target="_blank" rel="noreferrer">
            {place.credits.now.author}
          </a>{' '}
          · {place.credits.now.license}
        </span>
      </span>
    </div>
  );
}

export default function TimeLensSection({ lang, t, request }: Props) {
  const [placeId, setPlaceId] = useState('gateway');
  const [fullscreen, setFullscreen] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const place = PLACE_BY_ID[placeId] ?? PLACES[1];

  useEffect(() => {
    if (request.nonce === 0) return;
    if (PLACE_BY_ID[request.id]) setPlaceId(request.id);
  }, [request]);

  useEffect(() => {
    if (!fullscreen) return;
    document.body.classList.add('is-locked');
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('is-locked');
      window.removeEventListener('keydown', onKey);
    };
  }, [fullscreen]);

  return (
    <section id="timelens" className="section timelens" aria-labelledby="lens-title" ref={sectionRef}>
      <div className="container">
        <div className="section-head">
          <div>
            <span className="kicker">{t('lensKicker')}</span>
            <h2 className="display-title" id="lens-title">
              {t('lensTitle')}
            </h2>
          </div>
          <div className="tl-head-hint">
            <p className="section-lead">{t('lensBody')}</p>
            <span className="tl-drag-pill">
              <MoveHorizontal size={16} strokeWidth={2.2} />
              {t('lensDrag')}
            </span>
          </div>
        </div>

        <div className="tl-place-chips" role="group" aria-label={t('lensChoose')}>
          {PLACES.map((p) => (
            <button
              key={p.id}
              type="button"
              className="tl-place-chip"
              aria-pressed={p.id === placeId}
              onClick={() => setPlaceId(p.id)}
              title={p.name[lang]}
            >
              <b>{String(p.number).padStart(2, '0')}</b>
              <span>{p.name[lang]}</span>
            </button>
          ))}
        </div>

        <div className="tl-layout">
          <div className="tl-viewer">
            <LensView place={place} lang={lang} t={t} />
            <LensCredits place={place} t={t} />
          </div>

          <motion.div
            key={place.id}
            className="tl-info"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="tl-years">
              <span className="tl-year">
                <small>{t('lensThen')}</small>
                <b>{place.oldDate}</b>
              </span>
              <ArrowRight size={20} strokeWidth={1.8} aria-hidden="true" />
              <span className="tl-year tl-year--now">
                <small>{t('lensNow')}</small>
                <b>2026</b>
              </span>
            </div>
            <h3>{place.name[lang]}</h3>
            <p className="tl-info__tagline">{place.tagline[lang]}</p>
            <p className="tl-info__note">{place.lensNote?.[lang] ?? t('lensNote')}</p>
            <div className="tl-info__actions">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setFullscreen(true)}>
                <Maximize2 size={15} strokeWidth={2.1} />
                {t('lensFull')}
              </button>
            </div>
          </motion.div>
        </div>

        <p className="tl-footnote">
          <Info size={15} strokeWidth={2} aria-hidden="true" />
          {t('lensNote')}
        </p>
      </div>

      <AnimatePresence>
        {fullscreen && (
          <motion.div
            key="lens-full"
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setFullscreen(false);
            }}
          >
            <motion.div
              className="lens-modal"
              role="dialog"
              aria-modal="true"
              aria-label={`${t('lensFull')} — ${place.name[lang]}`}
              initial={{ opacity: 0, y: 26, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="lens-modal__bar">
                <div>
                  <small>{t('lensKicker')}</small>
                  <h3>{place.name[lang]}</h3>
                </div>
                <button type="button" className="round-close" onClick={() => setFullscreen(false)} aria-label={t('lensClose')} ref={closeRef}>
                  <X size={20} />
                </button>
              </div>
              <LensView place={place} lang={lang} t={t} />
              <LensCredits place={place} t={t} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
