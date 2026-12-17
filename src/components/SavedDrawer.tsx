import { useEffect, useMemo, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bookmark, Compass, Trash2, X } from 'lucide-react';
import { PLACES, img } from '../content';
import type { Lang } from '../types';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  saved: string[];
  onClose: () => void;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
  onExplore: () => void;
}

export default function SavedDrawer({ lang, t, saved, onClose, onOpen, onRemove, onExplore }: Props) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const reduce = useReducedMotion();
  const places = useMemo(() => PLACES.filter((p) => saved.includes(p.id)), [saved]);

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

  return (
    <motion.div
      className="drawer-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.aside
        className="saved-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="saved-title"
        initial={{ x: reduce ? 0 : '100%', opacity: reduce ? 0 : 1 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: reduce ? 0 : '100%', opacity: reduce ? 0 : 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="saved-head">
          <div>
            <h3 id="saved-title">{t('savedTitle')}</h3>
            <p>{t('savedBody')}</p>
          </div>
          <button type="button" className="round-close" onClick={onClose} aria-label={t('savedClose')} ref={closeRef}>
            <X size={19} />
          </button>
        </div>

        {places.length === 0 ? (
          <div className="saved-empty">
            <span className="saved-empty__icon" aria-hidden="true">
              <Bookmark size={25} strokeWidth={1.8} />
            </span>
            <h4>{t('savedEmptyTitle')}</h4>
            <p>{t('savedEmptyBody')}</p>
          </div>
        ) : (
          <div className="saved-body">
            <AnimatePresence initial={false}>
              {places.map((p) => (
                <motion.div
                  key={p.id}
                  layout
                  className="saved-item"
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 24, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <button type="button" className="saved-item__main" onClick={() => onOpen(p.id)}>
                    <img src={img(p.id, 'now')} alt="" loading="lazy" style={{ objectPosition: p.imgPos.now }} />
                    <span className="saved-item__txt">
                      <span>
                        {p.era} · {p.area[lang]}
                      </span>
                      <strong>{p.name[lang]}</strong>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="saved-remove"
                    onClick={() => onRemove(p.id)}
                    aria-label={`${t('savedRemove')}: ${p.name[lang]}`}
                    title={t('savedRemove')}
                  >
                    <Trash2 size={16} strokeWidth={2} />
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}

        <div className="saved-foot">
          <button type="button" className="btn btn--brass" onClick={onExplore}>
            <Compass size={17} strokeWidth={2.1} />
            {t('savedExplore')}
          </button>
        </div>
      </motion.aside>
    </motion.div>
  );
}
