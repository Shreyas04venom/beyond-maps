import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AudioLines,
  ChevronDown,
  FileText,
  Info,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import { LANGS, LANG_NAMES, PLACES, PLACE_BY_ID, audioFile } from '../content';
import type { Lang } from '../types';
import type { Request } from '../App';

interface Props {
  lang: Lang;
  onLang: (lang: Lang) => void;
  t: (key: string) => string;
  request: Request;
}

const BAR_COUNT = 56;

/** Deterministic, natural-looking waveform heights (percent). */
const WAVE: number[] = Array.from({ length: BAR_COUNT }, (_, i) => {
  const a = 0.5 + 0.5 * Math.sin(i * 0.62 + 1.1);
  const b = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.73 + 0.4));
  const c = 0.75 + 0.25 * Math.sin(i * 0.21 - 0.8);
  return Math.round(16 + 80 * a * b * c);
});

function fmt(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function Stories({ lang, onLang, t, request }: Props) {
  const [placeId, setPlaceId] = useState('csmt');
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [playNonce, setPlayNonce] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveRef = useRef<HTMLDivElement | null>(null);
  const wantPlayRef = useRef(false);
  const reduce = useReducedMotion();

  const place = PLACE_BY_ID[placeId] ?? PLACES[0];
  const index = PLACES.findIndex((p) => p.id === place.id);
  const src = audioFile(place.id, lang);

  const fail = useCallback(() => {
    wantPlayRef.current = false;
    setLoading(false);
    setIsPlaying(false);
    setError(true);
  }, []);

  /* Load the clip for the current place + language, and start it when requested. */
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setError(false);
    setTime(0);
    setDuration(0);
    setLoading(wantPlayRef.current);
    audio.load();
    if (wantPlayRef.current) {
      const p = audio.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          fail();
        });
      }
    }
  }, [src, playNonce, fail]);

  /* A request from another section ("Listen", hero button) starts this story. */
  useEffect(() => {
    if (request.nonce === 0) return;
    wantPlayRef.current = true;
    setTranscriptOpen(false);
    setPlaceId(request.id);
    setPlayNonce((n) => n + 1);
  }, [request]);

  /* Stop audio when this section unmounts. */
  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      wantPlayRef.current = false;
      audio?.pause();
    };
  }, []);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      wantPlayRef.current = false;
      audio.pause();
      setIsPlaying(false);
      return;
    }
    wantPlayRef.current = true;
    setError(false);
    if (error || audio.error) {
      setPlayNonce((n) => n + 1);
      return;
    }
    setLoading(true);
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        fail();
      });
    }
  };

  const choosePlace = (id: string) => {
    wantPlayRef.current = true;
    setPlaceId(id);
    setPlayNonce((n) => n + 1);
  };

  const step = (dir: 1 | -1) => {
    const nextIndex = (index + dir + PLACES.length) % PLACES.length;
    choosePlace(PLACES[nextIndex].id);
  };

  const replay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    wantPlayRef.current = true;
    setError(false);
    try {
      audio.currentTime = 0;
    } catch {
      /* not seekable yet */
    }
    setTime(0);
    if (isPlaying) return;
    setLoading(true);
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        fail();
      });
    }
  };

  const seekTo = (ratio: number) => {
    const audio = audioRef.current;
    const clamped = Math.max(0, Math.min(1, ratio));
    if (!audio || !duration || !Number.isFinite(duration)) return;
    const next = clamped * duration;
    try {
      audio.currentTime = next;
      setTime(next);
    } catch {
      /* ignore seek errors before metadata is ready */
    }
  };

  const onWaveClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = waveRef.current;
    if (!el || !duration) return;
    const rect = el.getBoundingClientRect();
    seekTo((e.clientX - rect.left) / rect.width);
  };

  const onWaveKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!duration) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const delta = (e.key === 'ArrowRight' ? 1 : -1) * Math.max(3, duration * 0.05);
      seekTo((time + delta) / duration);
    } else if (e.key === 'Home') {
      e.preventDefault();
      seekTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      seekTo(1);
    }
  };

  const progress = useMemo(() => (duration > 0 ? Math.min(1, time / duration) : 0), [time, duration]);
  const activeBar = Math.floor(progress * BAR_COUNT);

  return (
    <section id="stories" className="section stories" aria-labelledby="stories-title">
      <div className="container">
        <div className="section-head">
          <div>
            <span className="kicker">{t('storiesKicker')}</span>
            <h2 className="display-title" id="stories-title">
              {t('storiesTitle')}
            </h2>
          </div>
          <div className="section-head__right">
            <p className="section-lead">{t('storiesBody')}</p>
          </div>
        </div>

        <div className="stories-grid">
          <div className="story-picker">
            <div className="story-picker__label">
              <span>{t('heroStat1Label')}</span>
              <span>12</span>
            </div>
            <div className="story-list" role="list">
              {PLACES.map((p) => {
                const active = p.id === place.id;
                const playingThis = active && isPlaying;
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="listitem"
                    className={`story-item ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => choosePlace(p.id)}
                  >
                    <span className="story-item__num">{String(p.number).padStart(2, '0')}</span>
                    <span className="story-item__txt">
                      <strong>{p.name[lang]}</strong>
                      <span>
                        {p.era} · {p.area[lang]}
                      </span>
                    </span>
                    <span className="story-item__icon" aria-hidden="true">
                      {playingThis && !reduce ? (
                        <span className="story-eq">
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : playingThis ? (
                        <Volume2 size={16} />
                      ) : (
                        <Play size={14} />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <motion.div
            className={`player ${isPlaying ? 'is-playing' : ''}`}
            initial={reduce ? false : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.12 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="player-top">
              <span className="player-status">
                <i aria-hidden="true" />
                {isPlaying ? t('storyNowPlaying') : `${t('storyNarrated')} ${LANG_NAMES[lang]}`}
              </span>
              <div className="player-langs" role="group" aria-label={t('storyNarrated')}>
                {LANGS.map((code) => (
                  <button key={code} type="button" aria-pressed={lang === code} onClick={() => onLang(code)}>
                    {LANG_NAMES[code]}
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={place.id}
                initial={reduce ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className="player-head">
                  <h3>{place.name[lang]}</h3>
                  <p>
                    {place.era} · {place.area[lang]} · {LANG_NAMES[lang]}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            <div
              className="wave"
              ref={waveRef}
              role="slider"
              tabIndex={0}
              aria-label={place.name[lang]}
              aria-valuemin={0}
              aria-valuemax={Math.round(duration) || 0}
              aria-valuenow={Math.round(time)}
              aria-valuetext={`${fmt(time)} / ${fmt(duration)}`}
              onClick={onWaveClick}
              onKeyDown={onWaveKey}
            >
              {WAVE.map((h, i) => (
                <span
                  key={i}
                  className={`wave-bar ${i <= activeBar && progress > 0 ? 'is-on' : ''}`}
                  style={{ ['--h' as string]: h, ['--i' as string]: i }}
                />
              ))}
            </div>

            <div className="player-times">
              <span>{fmt(time)}</span>
              <span>{duration > 0 ? fmt(duration) : '--:--'}</span>
            </div>

            {error && (
              <div className="player-error" role="alert">
                {t('storyError')}
              </div>
            )}

            <div className="player-controls">
              <button type="button" className="play-main" onClick={togglePlay} aria-label={isPlaying ? t('storyPause') : t('storyPlay')}>
                {loading ? (
                  <span className="spinner" aria-hidden="true" />
                ) : isPlaying ? (
                  <Pause size={26} strokeWidth={2.2} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={26} strokeWidth={2.2} fill="currentColor" style={{ marginLeft: 3 }} aria-hidden="true" />
                )}
              </button>
              <button type="button" className="ctrl-btn" onClick={() => step(-1)} aria-label={t('storyPrev')} title={t('storyPrev')}>
                <SkipBack size={19} strokeWidth={2.1} />
              </button>
              <button type="button" className="ctrl-btn" onClick={() => step(1)} aria-label={t('storyNext')} title={t('storyNext')}>
                <SkipForward size={19} strokeWidth={2.1} />
              </button>

              <div className="player-extras">
                <button type="button" className="text-btn" onClick={replay} title={t('storyReplay')}>
                  <RotateCcw size={15} strokeWidth={2.1} />
                  {t('storyReplay')}
                </button>
                <button
                  type="button"
                  className="text-btn"
                  aria-expanded={transcriptOpen}
                  onClick={() => setTranscriptOpen((v) => !v)}
                >
                  {transcriptOpen ? <ChevronDown size={16} strokeWidth={2.2} /> : <FileText size={15} strokeWidth={2.1} />}
                  {transcriptOpen ? t('storyHideTranscript') : t('storyTranscript')}
                </button>
              </div>
            </div>

            <AnimatePresence initial={false}>
              {transcriptOpen && (
                <motion.div
                  className="transcript"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="transcript__label">
                    <AudioLines size={13} strokeWidth={2.2} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                    {t('storyTranscript')} · {LANG_NAMES[lang]}
                  </div>
                  <p>{place.audio[lang]}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <p className="player-note">
              <Info size={14} strokeWidth={2} aria-hidden="true" />
              {t('storyNote')}
            </p>

            <audio
              ref={audioRef}
              src={src}
              preload="metadata"
              onPlay={() => {
                setIsPlaying(true);
                setLoading(false);
                setError(false);
              }}
              onPlaying={() => {
                setIsPlaying(true);
                setLoading(false);
              }}
              onWaiting={() => {
                if (wantPlayRef.current) setLoading(true);
              }}
              onCanPlay={() => setLoading(false)}
              onPause={() => {
                setIsPlaying(false);
                setLoading(false);
              }}
              onEnded={() => {
                setIsPlaying(false);
                setLoading(false);
                wantPlayRef.current = false;
              }}
              onTimeUpdate={(e) => setTime(e.currentTarget.currentTime || 0)}
              onLoadedMetadata={(e) => {
                const d = e.currentTarget.duration;
                setDuration(Number.isFinite(d) && d > 0 ? d : 0);
              }}
              onDurationChange={(e) => {
                const d = e.currentTarget.duration;
                if (Number.isFinite(d) && d > 0) setDuration(d);
              }}
              onError={() => {
                if (wantPlayRef.current || isPlaying) fail();
              }}
            />
          </motion.div>
        </div>
      </div>
    </section>
  );
}
