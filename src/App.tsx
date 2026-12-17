import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { UI, PLACE_BY_ID, PLACES, ui } from './content';
import type { Lang, Memory } from './types';
import Splash from './components/Splash';
import Header from './components/Header';
import Hero from './components/Hero';
import Explore from './components/Explore';
import MapSection from './components/MapSection';
import Manifesto from './components/Manifesto';
import TimeLensSection from './components/TimeLens';
import Stories from './components/Stories';
import Community from './components/Community';
import Footer from './components/Footer';
import DetailModal from './components/DetailModal';
import SavedDrawer from './components/SavedDrawer';

const LANG_KEY = 'beyond-maps-lang-v1';
const SAVED_KEY = 'beyond-maps-saved-v1';
const MEMORY_KEY = 'beyond-maps-memories-v1';

function readLang(): Lang {
  try {
    const stored = localStorage.getItem(LANG_KEY);
    if (stored && ['en', 'hi', 'mr'].includes(stored)) return stored as Lang;
  } catch {
    /* storage may be unavailable */
  }
  return 'en';
}

function readSaved(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) return parsed.filter((id) => typeof id === 'string' && PLACE_BY_ID[id]);
  } catch {
    /* ignore corrupt storage */
  }
  return [];
}

function readMemories(): Memory[] {
  try {
    const raw = localStorage.getItem(MEMORY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) return parsed.filter((m) => m && typeof m.text === 'string' && PLACE_BY_ID[m.placeId]);
  } catch {
    /* ignore corrupt storage */
  }
  return [];
}

export interface Request {
  id: string;
  nonce: number;
}

export default function App() {
  const [lang, setLangState] = useState<Lang>(readLang);
  const [showSplash, setShowSplash] = useState(true);
  const [saved, setSaved] = useState<string[]>(readSaved);
  const [memories, setMemories] = useState<Memory[]>(readMemories);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [savedOpen, setSavedOpen] = useState(false);
  const [lensRequest, setLensRequest] = useState<Request>({ id: 'gateway', nonce: 0 });
  const [storyRequest, setStoryRequest] = useState<Request>({ id: 'csmt', nonce: 0 });
  const [memoryRequest, setMemoryRequest] = useState<Request>({ id: 'gateway', nonce: 0 });
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const t = useCallback((key: string) => ui(lang, key), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* ignore */
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(saved));
    } catch {
      /* ignore */
    }
  }, [saved]);

  useEffect(() => {
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify(memories));
    } catch {
      /* storage may be full because of demo photos */
    }
  }, [memories]);

  const locked = showSplash || !!detailId || savedOpen || !!(typeof document !== 'undefined' && document.body.dataset.modal === '1');
  useEffect(() => {
    document.body.classList.toggle('is-locked', showSplash || !!detailId || savedOpen);
  }, [showSplash, detailId, savedOpen, locked]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const notify = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2300);
  }, []);

  const toggleSave = useCallback(
    (id: string) => {
      setSaved((prev) => {
        const has = prev.includes(id);
        notify(ui(lang, has ? 'toastRemoved' : 'toastSaved'));
        return has ? prev.filter((x) => x !== id) : [...prev, id];
      });
    },
    [lang, notify],
  );

  const openStory = useCallback((id: string) => {
    if (!PLACE_BY_ID[id]) return;
    setSavedOpen(false);
    setDetailId(id);
  }, []);

  const scrollToSection = useCallback((id: string) => {
    window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 90);
  }, []);

  const openLens = useCallback(
    (id: string) => {
      setDetailId(null);
      setLensRequest({ id, nonce: Date.now() });
      scrollToSection('timelens');
    },
    [scrollToSection],
  );

  const playStory = useCallback(
    (id: string) => {
      setDetailId(null);
      setStoryRequest({ id, nonce: Date.now() });
      scrollToSection('stories');
    },
    [scrollToSection],
  );

  const shareMemory = useCallback(
    (id: string) => {
      setDetailId(null);
      setMemoryRequest({ id, nonce: Date.now() });
      scrollToSection('community');
    },
    [scrollToSection],
  );

  const detailPlace = detailId ? PLACE_BY_ID[detailId] : null;
  const nextDetail = useMemo(() => {
    if (!detailPlace) return null;
    return PLACES[detailPlace.number % PLACES.length];
  }, [detailPlace]);

  const approvedForPlace = useMemo(
    () => (detailId ? memories.filter((m) => m.placeId === detailId && m.status === 'approved') : []),
    [memories, detailId],
  );

  return (
    <>
      <AnimatePresence>
        {showSplash && <Splash key="splash" lang={lang} onDone={() => setShowSplash(false)} />}
      </AnimatePresence>

      <Header
        lang={lang}
        onLang={setLangState}
        savedCount={saved.length}
        onOpenSaved={() => setSavedOpen(true)}
        t={t}
      />

      <main id="top">
        <Hero lang={lang} t={t} onExplore={() => scrollToSection('explore')} onStories={() => scrollToSection('stories')} />
        <Explore lang={lang} t={t} saved={saved} onToggleSave={toggleSave} onOpen={openStory} onOpenLens={openLens} />
        <MapSection lang={lang} t={t} onOpen={openStory} />
        <Manifesto lang={lang} t={t} />
        <TimeLensSection lang={lang} t={t} request={lensRequest} />
        <Stories lang={lang} onLang={setLangState} t={t} request={storyRequest} />
        <Community
          lang={lang}
          t={t}
          memories={memories}
          setMemories={setMemories}
          request={memoryRequest}
          notify={notify}
        />
      </main>

      <Footer lang={lang} t={t} onOpen={openStory} />

      <AnimatePresence>
        {detailPlace && (
          <DetailModal
            key="detail"
            place={detailPlace}
            nextPlace={nextDetail}
            lang={lang}
            t={t}
            saved={saved.includes(detailPlace.id)}
            onToggleSave={() => toggleSave(detailPlace.id)}
            onClose={() => setDetailId(null)}
            onOpenLens={() => openLens(detailPlace.id)}
            onPlayAudio={() => playStory(detailPlace.id)}
            onContribute={() => shareMemory(detailPlace.id)}
            onNext={() => nextDetail && setDetailId(nextDetail.id)}
            memories={approvedForPlace}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {savedOpen && (
          <SavedDrawer
            key="saved"
            lang={lang}
            t={t}
            saved={saved}
            onClose={() => setSavedOpen(false)}
            onOpen={(id) => {
              setSavedOpen(false);
              openStory(id);
            }}
            onRemove={toggleSave}
            onExplore={() => {
              setSavedOpen(false);
              scrollToSection('explore');
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            className="toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.97 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <span className="toast-dot" />
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Keep UI object referenced so language files are bundled together. */}
      <span hidden>{Object.keys(UI).length}</span>
    </>
  );
}
