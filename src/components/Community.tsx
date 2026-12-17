import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  Info,
  MapPin,
  MessageSquareQuote,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { PLACES, PLACE_BY_ID, uiList } from '../content';
import type { Lang, Memory, MemoryStatus } from '../types';
import type { Request } from '../App';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  memories: Memory[];
  setMemories: React.Dispatch<React.SetStateAction<Memory[]>>;
  request: Request;
  notify: (text: string) => void;
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const DATE_LOCALE: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

function formatDate(ts: number, lang: Lang): string {
  try {
    return new Date(ts).toLocaleDateString(DATE_LOCALE[lang], { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return '';
  }
}

function StatusIcon({ status }: { status: MemoryStatus }) {
  if (status === 'approved') return <CheckCircle2 size={12} strokeWidth={2.4} aria-hidden="true" />;
  if (status === 'rejected') return <XCircle size={12} strokeWidth={2.4} aria-hidden="true" />;
  return <Clock size={12} strokeWidth={2.4} aria-hidden="true" />;
}

function statusLabel(t: (key: string) => string, status: MemoryStatus): string {
  return t(status === 'approved' ? 'commApproved' : status === 'rejected' ? 'commRejected' : 'commPending');
}

function authorName(m: Memory, t: (key: string) => string): string {
  return m.anonymous || !m.name.trim() ? t('commAnonymousName') : m.name.trim();
}

export default function Community({ lang, t, memories, setMemories, request, notify }: Props) {
  const periods = uiList(lang, 'commPeriods');
  const [placeId, setPlaceId] = useState('');
  const [name, setName] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [text, setText] = useState('');
  const [periodIdx, setPeriodIdx] = useState(3);
  const [source, setSource] = useState('');
  const [photo, setPhoto] = useState<string | undefined>(undefined);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [tab, setTab] = useState<'wall' | 'mine'>('wall');
  const [curatorOpen, setCuratorOpen] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const curatorBtnRef = useRef<HTMLButtonElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const reduce = useReducedMotion();

  const approved = useMemo(() => memories.filter((m) => m.status === 'approved'), [memories]);
  const pending = useMemo(() => memories.filter((m) => m.status === 'pending'), [memories]);
  const decided = useMemo(() => memories.filter((m) => m.status !== 'pending').slice(0, 8), [memories]);
  const list = tab === 'wall' ? approved : memories;

  /* A request from a story reader pre-selects this place in the form. */
  useEffect(() => {
    if (request.nonce === 0) return;
    if (PLACE_BY_ID[request.id]) {
      setPlaceId(request.id);
      setSuccess(false);
      setError(null);
    }
  }, [request]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  /* Curator desk: lock scroll, close on Escape, focus the close button. */
  useEffect(() => {
    if (!curatorOpen) return;
    document.body.classList.add('is-locked');
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCuratorOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.classList.remove('is-locked');
      window.removeEventListener('keydown', onKey);
    };
  }, [curatorOpen]);

  const closeCurator = () => {
    setCuratorOpen(false);
    curatorBtnRef.current?.focus();
  };

  const onPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type) || file.size > MAX_PHOTO_BYTES) {
      setError(t('commErrorPhoto'));
      notify(t('toastImageTooBig'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const imgEl = new Image();
      imgEl.onload = () => {
        try {
          const maxSide = 900;
          const scale = Math.min(1, maxSide / Math.max(imgEl.width, imgEl.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(imgEl.width * scale));
          canvas.height = Math.max(1, Math.round(imgEl.height * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setError(t('commErrorPhoto'));
            return;
          }
          ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
          setPhoto(canvas.toDataURL('image/jpeg', 0.78));
          setError(null);
        } catch {
          setError(t('commErrorPhoto'));
        }
      };
      imgEl.onerror = () => setError(t('commErrorPhoto'));
      imgEl.src = String(reader.result);
    };
    reader.onerror = () => setError(t('commErrorPhoto'));
    reader.readAsDataURL(file);
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting) return;
    if (!placeId || !text.trim()) {
      setError(t('commErrorRequired'));
      return;
    }
    if (!consent) {
      setError(t('commErrorConsent'));
      return;
    }
    setError(null);
    setSubmitting(true);
    const trimmedName = anonymous ? '' : name.trim();
    const memory: Memory = {
      id: `m-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      placeId,
      name: trimmedName,
      anonymous,
      text: text.trim(),
      period: periods[periodIdx] ?? '',
      source: source.trim(),
      photo,
      consent,
      status: 'pending',
      createdAt: Date.now(),
      demo: true,
    };
    timerRef.current = window.setTimeout(() => {
      setMemories((prev) => [memory, ...prev]);
      setSubmitting(false);
      setSuccess(true);
      setTab('mine');
      notify(t('commPending'));
      setName('');
      setAnonymous(false);
      setText('');
      setPeriodIdx(3);
      setSource('');
      setPhoto(undefined);
      setConsent(false);
    }, 700);
  };

  const updateStatus = (id: string, status: MemoryStatus) => {
    setMemories((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    notify(t(status === 'approved' ? 'commApproved' : 'commRejected'));
  };

  return (
    <section id="community" className="section community" aria-labelledby="community-title">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="kicker">{t('commKicker')}</span>
            <h2 className="display-title" id="community-title">
              {t('commTitle')}
            </h2>
          </div>
          <div className="section-head__right">
            <p className="section-lead">{t('commBody')}</p>
          </div>
        </div>

        <div className="comm-grid">
          {/* ------------------------------ Form ------------------------------ */}
          <div className="comm-form">
            <AnimatePresence mode="wait" initial={false}>
              {success ? (
                <motion.div
                  key="success"
                  className="comm-success"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                >
                  <motion.span
                    className="success-ring"
                    initial={reduce ? false : { scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 16 }}
                  >
                    <Check size={38} strokeWidth={2.4} />
                  </motion.span>
                  <h3>{t('commSuccessTitle')}</h3>
                  <p>{t('commSuccessBody')}</p>
                  <button
                    type="button"
                    className="btn btn--dark"
                    onClick={() => {
                      setSuccess(false);
                      setError(null);
                    }}
                  >
                    <Sparkles size={16} strokeWidth={2.1} />
                    {t('commAnother')}
                  </button>
                </motion.div>
              ) : (
                <motion.div
                  key="form"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                >
                  <div className="comm-form__head">
                    <div>
                      <h3>{t('commFormTitle')}</h3>
                    </div>
                    <span className="comm-form__badge" aria-hidden="true">
                      <MessageSquareQuote size={20} strokeWidth={1.9} />
                    </span>
                  </div>

                  <form onSubmit={submit} noValidate>
                    <div className="form-grid">
                      <div className="field span-2">
                        <label className="field-label" htmlFor="comm-place">
                          {t('commPlace')}
                        </label>
                        <select
                          id="comm-place"
                          className="input"
                          value={placeId}
                          onChange={(e) => setPlaceId(e.target.value)}
                          required
                        >
                          <option value="">{t('commPlace')}</option>
                          {PLACES.map((p) => (
                            <option key={p.id} value={p.id}>
                              {String(p.number).padStart(2, '0')} · {p.name[lang]}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field">
                        <label className="field-label" htmlFor="comm-name">
                          {t('commName')} <em>{t('commOptional')}</em>
                        </label>
                        <input
                          id="comm-name"
                          className="input"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t('commAnonymousName')}
                          maxLength={60}
                          disabled={anonymous}
                          autoComplete="name"
                        />
                      </div>

                      <div className="field">
                        <label className="field-label" htmlFor="comm-period">
                          {t('commPeriod')}
                        </label>
                        <select
                          id="comm-period"
                          className="input"
                          value={periodIdx}
                          onChange={(e) => setPeriodIdx(Number(e.target.value))}
                        >
                          {periods.map((label, idx) => (
                            <option key={label} value={idx}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="field span-2">
                        <label className="field-label" htmlFor="comm-memory">
                          {t('commMemory')} <em>*</em>
                        </label>
                        <textarea
                          id="comm-memory"
                          className="input"
                          rows={5}
                          value={text}
                          onChange={(e) => setText(e.target.value)}
                          placeholder={t('commMemoryPlaceholder')}
                          maxLength={1400}
                          required
                        />
                      </div>

                      <div className="field span-2">
                        <label className="field-label" htmlFor="comm-source">
                          {t('commSource')} <em>{t('commOptional')}</em>
                        </label>
                        <textarea
                          id="comm-source"
                          className="input"
                          rows={2}
                          value={source}
                          onChange={(e) => setSource(e.target.value)}
                          placeholder={t('commSourcePlaceholder')}
                          maxLength={300}
                        />
                      </div>

                      <div className="field span-2">
                        <span className="field-label">
                          {t('commPhoto')} <em>{t('commOptional')}</em>
                        </span>
                        <input
                          ref={fileRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={onPhotoChange}
                          tabIndex={-1}
                          aria-hidden="true"
                          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
                        />
                        <div className="upload-row">
                          {photo && (
                            <div className="upload-preview">
                              <img src={photo} alt="" />
                              <button
                                type="button"
                                onClick={() => {
                                  setPhoto(undefined);
                                  setError(null);
                                }}
                                aria-label={t('commPhotoRemove')}
                              >
                                <X size={13} strokeWidth={2.6} />
                              </button>
                            </div>
                          )}
                          <button type="button" className="upload-btn" onClick={() => fileRef.current?.click()}>
                            <ImagePlus size={16} strokeWidth={2} />
                            {photo ? t('commPhotoChange') : t('commPhoto')}
                          </button>
                          <span className="upload-hint">{t('commPhotoHint')}</span>
                        </div>
                      </div>
                    </div>

                    <div className="form-foot">
                      <label className="check-row">
                        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
                        <span className="check-box" aria-hidden="true">
                          <Check size={13} strokeWidth={3.2} />
                        </span>
                        <span>{t('commAnonymous')}</span>
                      </label>

                      <label className="check-row">
                        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                        <span className="check-box" aria-hidden="true">
                          <Check size={13} strokeWidth={3.2} />
                        </span>
                        <span>{t('commConsent')}</span>
                      </label>

                      {error && (
                        <div className="form-error" role="alert">
                          {error}
                        </div>
                      )}

                      <button type="submit" className="btn btn--dark" disabled={submitting} style={{ width: '100%' }} aria-busy={submitting}>
                        {submitting ? (
                          <>
                            <span className="spinner" style={{ width: 16, height: 16 }} aria-hidden="true" />
                            {t('commSubmitting')}
                          </>
                        ) : (
                          <>
                            <Send size={16} strokeWidth={2.1} />
                            {t('commSubmit')}
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ------------------------------ Wall ------------------------------ */}
          <div className="comm-wall">
            <div className="comm-wall__head">
              <div className="comm-tabs" role="tablist" aria-label={t('commWallTitle')}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'wall'}
                  aria-pressed={tab === 'wall'}
                  onClick={() => setTab('wall')}
                >
                  {t('commWallTab')} <em>{approved.length}</em>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === 'mine'}
                  aria-pressed={tab === 'mine'}
                  onClick={() => setTab('mine')}
                >
                  {t('commYourSubs')} <em>{memories.length}</em>
                </button>
              </div>
              <button
                type="button"
                className="curator-btn"
                ref={curatorBtnRef}
                onClick={() => setCuratorOpen(true)}
              >
                <ShieldCheck size={16} strokeWidth={2.1} />
                {t('commCurator')}
                {pending.length > 0 && <span className="curator-badge">{pending.length}</span>}
              </button>
            </div>

            {list.length === 0 ? (
              <div className="wall-empty">
                <span className="wall-empty__icon" aria-hidden="true">
                  <MessageSquareQuote size={26} strokeWidth={1.8} />
                </span>
                <h3>{t('commWallEmptyTitle')}</h3>
                <p>{t('commWallEmptyBody')}</p>
              </div>
            ) : (
              <div className="memory-list" role="tabpanel">
                <AnimatePresence initial={false}>
                  {list.map((m) => (
                    <motion.article
                      key={m.id}
                      layout
                      className="memory-card"
                      initial={reduce ? false : { opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <div className="memory-card__top">
                        <span className="memory-place">
                          <MapPin size={12} strokeWidth={2.3} />
                          {PLACE_BY_ID[m.placeId]?.name[lang] ?? m.placeId}
                        </span>
                        <span className={`memory-status status--${m.status}`}>
                          <StatusIcon status={m.status} />
                          {statusLabel(t, m.status)}
                        </span>
                      </div>
                      <p className="memory-text">{m.text}</p>
                      {m.photo && (
                        <div className="memory-photo">
                          <img src={m.photo} alt={t('commPhoto')} loading="lazy" />
                        </div>
                      )}
                      <div className="memory-foot">
                        <span>
                          <strong>{authorName(m, t)}</strong>
                          {m.period ? ` · ${m.period}` : ''}
                        </span>
                        <span>{formatDate(m.createdAt, lang)}</span>
                      </div>
                    </motion.article>
                  ))}
                </AnimatePresence>
              </div>
            )}

            <p className="comm-note">
              <Info size={14} strokeWidth={2} aria-hidden="true" />
              {t('commCuratorNote')}
            </p>
          </div>
        </div>
      </div>

      {/* ------------------------------ Curator desk ------------------------------ */}
      <AnimatePresence>
        {curatorOpen && (
          <motion.div
            key="curator"
            className="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) closeCurator();
            }}
          >
            <motion.div
              className="modal-card"
              role="dialog"
              aria-modal="true"
              aria-labelledby="curator-title"
              initial={{ opacity: 0, y: 24, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="modal-head">
                <div>
                  <h3 id="curator-title">{t('commCuratorTitle')}</h3>
                  <p className="modal-head__sub">{t('commCuratorNote')}</p>
                </div>
                <button type="button" className="round-close" onClick={closeCurator} aria-label={t('commClose')} ref={closeRef}>
                  <X size={19} />
                </button>
              </div>

              {pending.length === 0 ? (
                <div className="curator-empty">
                  <ShieldCheck size={38} strokeWidth={1.5} />
                  <p>{t('commCuratorEmpty')}</p>
                </div>
              ) : (
                <>
                  <p className="curator-section-title">
                    {t('commPending')} · {pending.length}
                  </p>
                  <div className="curator-list">
                    {pending.map((m) => (
                      <div key={m.id} className="curator-card">
                        <div className="curator-card__top">
                          <span>{PLACE_BY_ID[m.placeId]?.name[lang] ?? m.placeId}</span>
                          <span>{formatDate(m.createdAt, lang)}</span>
                        </div>
                        <p>{m.text}</p>
                        {m.photo && <img src={m.photo} alt={t('commPhoto')} />}
                        <small>
                          {authorName(m, t)}
                          {m.period ? ` · ${m.period}` : ''}
                          {m.source ? ` · ${t('commSource')}: ${m.source}` : ''}
                        </small>
                        <div className="curator-card__actions">
                          <button type="button" className="btn--approve" onClick={() => updateStatus(m.id, 'approved')}>
                            <Check size={15} strokeWidth={2.6} />
                            {t('commApprove')}
                          </button>
                          <button type="button" className="btn--decline" onClick={() => updateStatus(m.id, 'rejected')}>
                            <X size={15} strokeWidth={2.6} />
                            {t('commReject')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {decided.length > 0 && (
                <>
                  <p className="curator-section-title">{t('commHistory')}</p>
                  <div className="curator-list">
                    {decided.map((m) => (
                      <div key={m.id} className="curator-card">
                        <div className="curator-card__top">
                          <span>{PLACE_BY_ID[m.placeId]?.name[lang] ?? m.placeId}</span>
                          <span className={`memory-status status--${m.status}`}>
                            <StatusIcon status={m.status} />
                            {statusLabel(t, m.status)}
                          </span>
                        </div>
                        <p>{m.text}</p>
                        <small>
                          {authorName(m, t)} · {formatDate(m.createdAt, lang)}
                        </small>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
