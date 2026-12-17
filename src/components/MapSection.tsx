import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MlMap, Marker as MlMarker, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Compass, LocateFixed, Map as MapIcon, Move3d, RotateCcw, Satellite } from 'lucide-react';
import { CATEGORIES, CATEGORY_IDS, PLACES, PLACE_BY_ID, img } from '../content';
import type { CategoryId, Lang } from '../types';

interface Props {
  lang: Lang;
  t: (key: string) => string;
  onOpen: (id: string) => void;
}

type Filter = 'all' | CategoryId;
type Status = 'idle' | 'loading' | 'ready' | 'error';
type MlModule = typeof import('maplibre-gl');
type MapView = 'sat' | 'vector';

interface RawLayer {
  id: string;
  type: string;
  source?: string;
  'source-layer'?: string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
  [key: string]: unknown;
}

interface RawStyle {
  sources: Record<string, unknown>;
  layers: RawLayer[];
  [key: string]: unknown;
}

const START: [number, number] = [18.929, 72.832];
const START_LNG_LAT: [number, number] = [START[1], START[0]];
const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const VIEW_KEY = 'bm-map-view';
const SATELLITE_TILES = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const IMAGERY_CREDIT = 'Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community';
const HOME = { lat: 18.929, lng: 72.832 };
const NEARBY_RADIUS_KM = 100;

/* Real building heights from OpenStreetMap, with a small floor so the whole street wall rises in 3D. */
const BUILDING_HEIGHT = ['max', 6, ['coalesce', ['get', 'render_height'], 0]];
const BUILDING_BASE = ['coalesce', ['get', 'render_min_height'], 0];

/* Warm hazy horizon so the tilted city fades into a sky, not into a hard edge. */
const SKY_SPEC = {
  'sky-color': '#7fa9d8',
  'sky-horizon-blend': 0.72,
  'horizon-color': '#efd9bb',
  'horizon-fog-blend': 0.62,
  'fog-color': '#e7d3b6',
  'fog-ground-blend': 0.82,
  'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 8, 1, 12, 0.9, 15, 0.62, 17, 0.38, 19, 0.25],
};

function readView(): MapView {
  try {
    return window.localStorage.getItem(VIEW_KEY) === 'vector' ? 'vector' : 'sat';
  } catch {
    return 'sat';
  }
}

function buildingsPaint(satellite: boolean): Record<string, unknown> {
  return {
    'fill-extrusion-base': BUILDING_BASE,
    'fill-extrusion-height': BUILDING_HEIGHT,
    'fill-extrusion-color': satellite
      ? ['interpolate', ['linear'], BUILDING_HEIGHT, 0, '#eadbc2', 12, '#f5e8d2', 32, '#fcf2e0', 80, '#fffaf0']
      : ['interpolate', ['linear'], BUILDING_HEIGHT, 0, '#d9c09a', 12, '#e2cba8', 32, '#ecd7b6', 80, '#f6e7cd'],
    'fill-extrusion-opacity': satellite ? 0.86 : 0.94,
    'fill-extrusion-vertical-gradient': true,
  };
}

/* Build two looks from the same OpenFreeMap base: a photo-real satellite hybrid and a warm drawn map. */
function buildStyle(base: RawStyle, mode: MapView): StyleSpecification {
  const style = JSON.parse(JSON.stringify(base)) as RawStyle;
  const satellite = mode === 'sat';
  style.sky = SKY_SPEC;
  style.light = {
    anchor: 'map',
    color: '#fff1d8',
    intensity: satellite ? 0.42 : 0.52,
    position: [1.15, 200, 36],
  };

  if (!satellite) {
    for (const layer of style.layers) {
      if (layer.id === 'background') layer.paint = { ...(layer.paint ?? {}), 'background-color': '#e9dfcd' };
      if (layer.id === 'water') layer.paint = { ...(layer.paint ?? {}), 'fill-color': 'rgb(150, 180, 177)' };
      if (layer.id === 'waterway') layer.paint = { ...(layer.paint ?? {}), 'line-color': 'rgb(150, 180, 177)' };
      if (layer.id === 'building') {
        layer.paint = { ...(layer.paint ?? {}), 'fill-color': '#e3d5be', 'fill-outline-color': 'rgba(120, 100, 74, 0.32)' };
      }
      if (layer.id === 'building-3d') layer.paint = buildingsPaint(false);
    }
    return style as unknown as StyleSpecification;
  }

  delete style.sources.ne2_shaded;
  style.sources.esri = {
    type: 'raster',
    tiles: [SATELLITE_TILES],
    tileSize: 256,
    maxzoom: 19,
    attribution: IMAGERY_CREDIT,
  };

  const layers: RawLayer[] = [
    {
      id: 'satellite',
      type: 'raster',
      source: 'esri',
      paint: { 'raster-opacity': 1, 'raster-fade-duration': 260, 'raster-contrast': 0.04, 'raster-saturation': 0.08 },
    },
  ];

  for (const layer of style.layers) {
    if (layer.id === 'background' || layer.id === 'natural_earth') continue;
    if (layer.type === 'fill' || layer.id === 'park_outline') continue;
    if (layer.id === 'building-3d') {
      layers.push({ ...layer, paint: buildingsPaint(true) });
      continue;
    }
    if (layer.type === 'line') {
      if (layer['source-layer'] === 'waterway') continue;
      if (layer['source-layer'] === 'transportation') {
        const casing = layer.id.includes('casing') || layer.id.includes('hatching');
        layers.push({ ...layer, paint: { ...(layer.paint ?? {}), 'line-opacity': casing ? 0.3 : 0.64 } });
      } else if (layer['source-layer'] === 'boundary') {
        layers.push({ ...layer, paint: { ...(layer.paint ?? {}), 'line-opacity': 0.36 } });
      } else {
        layers.push(layer);
      }
      continue;
    }
    if (layer.type === 'symbol') {
      const layout = layer.layout ?? {};
      if (Object.prototype.hasOwnProperty.call(layout, 'text-field')) {
        layers.push({
          ...layer,
          paint: {
            ...(layer.paint ?? {}),
            'text-color': '#fffaf0',
            'text-halo-color': 'rgba(15, 13, 10, 0.88)',
            'text-halo-width': 1.35,
            'text-halo-blur': 0.25,
          },
        });
        continue;
      }
    }
    layers.push(layer);
  }
  style.layers = layers;
  return style as unknown as StyleSpecification;
}

function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const la1 = (a.lat * Math.PI) / 180;
  const la2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function localeFor(lang: Lang): string {
  return lang === 'hi' ? 'hi-IN' : lang === 'mr' ? 'mr-IN' : 'en-IN';
}

function formatMetres(km: number, lang: Lang): string {
  const nf = new Intl.NumberFormat(localeFor(lang), { maximumFractionDigits: 1 });
  if (km < 1) return `${nf.format(Math.round(km * 1000))} m`;
  if (km < 10) return `${nf.format(Number(km.toFixed(1)))} km`;
  return `${nf.format(Math.round(km))} km`;
}

export default function MapSection({ lang, t, onOpen }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [view, setView] = useState<MapView>(readView);
  const [selectedId, setSelectedId] = useState('gateway');
  const [status, setStatus] = useState<Status>('idle');
  const [near, setNear] = useState(false);
  const [compassOn, setCompassOn] = useState(false);
  const [heading, setHeading] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [userPos, setUserPos] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const [geoBusy, setGeoBusy] = useState(false);

  const sectionRef = useRef<HTMLElement | null>(null);
  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MlMap | null>(null);
  const mlRef = useRef<MlModule | null>(null);
  const baseStyleRef = useRef<RawStyle | null>(null);
  const viewRef = useRef<MapView>(view);
  const appliedViewRef = useRef<MapView | null>(null);
  const readyRef = useRef(false);
  const markersRef = useRef<MlMarker[]>([]);
  const userMarkerRef = useRef<MlMarker | null>(null);
  const userElRef = useRef<HTMLDivElement | null>(null);
  const userPosRef = useRef<{ lat: number; lng: number; accuracy: number } | null>(null);
  const geoWatchRef = useRef<number | null>(null);
  const geoRequestedRef = useRef(false);
  const flewUserRef = useRef(false);
  const compassWantedRef = useRef(false);
  const compassOnRef = useRef(false);
  const compassTimerRef = useRef<number | null>(null);
  const headingRef = useRef<number | null>(null);
  const orientHandlerRef = useRef<((ev: DeviceOrientationEvent) => void) | null>(null);
  const rafRef = useRef<number>(0);
  const didFit = useRef(false);

  const filtered = useMemo(() => (filter === 'all' ? PLACES : PLACES.filter((p) => p.category === filter)), [filter]);
  const selected = PLACE_BY_ID[selectedId] ?? filtered[0] ?? PLACES[0];
  const nearby = filtered.filter((p) => p.id !== selected.id).slice(0, 5);
  const selectedDistance = userPos ? distanceKm(userPos, selected) : null;

  /* Load the 3D map library only when the section comes close to the screen. */
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          obs.disconnect();
        }
      },
      { rootMargin: '560px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  /* Create the map once. */
  useEffect(() => {
    if (!near || mapRef.current) return;
    let cancelled = false;
    let fallbackTimer = 0;
    setStatus('loading');

    (async () => {
      try {
        const mod = await import('maplibre-gl');
        if (cancelled) return;
        const maplibregl = ((mod as unknown as { default?: MlModule }).default ?? mod) as MlModule;
        maplibregl.setWorkerUrl(maplibreWorkerUrl);
        mlRef.current = maplibregl;
        const el = mapEl.current;
        if (!el) return;

        /* Fetch the base style once so both views can be shaped from it. */
        const res = await fetch(STYLE_URL);
        if (!res.ok) throw new Error('style');
        const base = (await res.json()) as RawStyle;
        if (cancelled) return;
        baseStyleRef.current = base;
        appliedViewRef.current = viewRef.current;

        const narrow = el.clientWidth < 500;
        const map = new maplibregl.Map({
          container: el,
          style: buildStyle(base, viewRef.current),
          center: START_LNG_LAT,
          zoom: narrow ? 14.3 : 15.15,
          pitch: narrow ? 50 : 62,
          bearing: -24,
          minZoom: 11.5,
          maxZoom: 18.5,
          maxPitch: 70,
          attributionControl: { compact: true },
        });
        mapRef.current = map;
        if (import.meta.env.DEV) (window as unknown as { __bmMap?: MlMap }).__bmMap = map;

        map.addControl(new maplibregl.NavigationControl({ visualizePitch: true, showZoom: true, showCompass: true }), 'bottom-right');

        map.once('load', () => {
          if (cancelled) return;
          readyRef.current = true;
          setStatus('ready');
          /* On phones the credit line opens by itself and covers the map. Start it folded; the (i) button opens it. */
          if (el.clientWidth < 500) {
            el.querySelectorAll('.maplibregl-ctrl-attrib.maplibregl-compact-show').forEach((node) => node.classList.remove('maplibregl-compact-show'));
          }
        });

        map.on('rotate', () => {
          const m = mapRef.current;
          if (!m || !userElRef.current) return;
          userElRef.current.style.setProperty('--rot', `${(headingRef.current ?? 0) - m.getBearing()}deg`);
        });

        map.on('error', () => {
          if (cancelled || mapRef.current !== map || readyRef.current) return;
          /* A failed tile should not blank the map. Only a style that never arrives is fatal. */
          window.setTimeout(() => {
            if (!cancelled && mapRef.current === map && !readyRef.current && !map.isStyleLoaded() && !map.loaded()) setStatus('error');
          }, 1800);
        });

        fallbackTimer = window.setTimeout(() => {
          if (!cancelled && mapRef.current === map && !readyRef.current && !map.loaded()) setStatus('error');
        }, 16000);
      } catch {
        if (!cancelled) setStatus('error');
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      userElRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
      mlRef.current = null;
      baseStyleRef.current = null;
      appliedViewRef.current = null;
      readyRef.current = false;
    };
  }, [near]);

  /* Switch between the satellite hybrid and the drawn map. Pins, location and camera stay in place. */
  useEffect(() => {
    viewRef.current = view;
    try {
      window.localStorage.setItem(VIEW_KEY, view);
    } catch {
      /* storage can be blocked */
    }
    const map = mapRef.current;
    const base = baseStyleRef.current;
    if (!map || !base || status !== 'ready' || appliedViewRef.current === view) return;
    appliedViewRef.current = view;
    map.setStyle(buildStyle(base, view));
  }, [view, status]);

  /* Fit the view to the places that match the active filter. */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || status !== 'ready' || filtered.length === 0) return;
    const narrow = map.getContainer().clientWidth < 500;
    if (filtered.length === 1) {
      map.flyTo({
        center: [filtered[0].lng, filtered[0].lat],
        zoom: 16.3,
        pitch: narrow ? 52 : 62,
        bearing: map.getBearing(),
        duration: 900,
        essential: true,
      });
      return;
    }
    const lngs = filtered.map((p) => p.lng);
    const lats = filtered.map((p) => p.lat);
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      {
        padding: narrow ? 18 : 56,
        pitch: narrow ? 44 : 58,
        bearing: didFit.current ? map.getBearing() : -24,
        maxZoom: 15.6,
        duration: 950,
        essential: true,
      },
    );
    didFit.current = true;
  }, [filtered, status]);

  /* Numbered pins for the active filter. */
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl || status !== 'ready') return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    filtered.forEach((p) => {
      const color = CATEGORIES[p.category].color;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `bm-mpin ${p.id === selectedId ? 'is-active' : ''}`;
      el.style.setProperty('--pin', color);
      el.setAttribute('aria-label', p.name[lang]);
      el.title = p.name[lang];
      el.innerHTML = `<span class="bm-mpin__pin">${p.number}</span>`;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        setSelectedId(p.id);
        const m = mapRef.current;
        if (!m) return;
        m.flyTo({
          center: [p.lng, p.lat],
          zoom: Math.max(m.getZoom(), 16.5),
          pitch: Math.min(Math.max(m.getPitch(), 58), 66),
          speed: 0.85,
          curve: 1.35,
          essential: true,
        });
      });
      const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(map);
      markersRef.current.push(marker);
    });
  }, [filtered, selectedId, lang, status]);

  /* -------- Live location + compass -------- */

  const placeUser = useCallback((pos: { lat: number; lng: number }) => {
    const map = mapRef.current;
    const maplibregl = mlRef.current;
    if (!map || !maplibregl) return;
    if (!userElRef.current) {
      const el = document.createElement('div');
      el.className = 'bm-user';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<span class="bm-user__cone"></span><span class="bm-user__pulse"></span><span class="bm-user__dot"></span>';
      userElRef.current = el;
      userMarkerRef.current = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([pos.lng, pos.lat]).addTo(map);
    } else {
      userMarkerRef.current?.setLngLat([pos.lng, pos.lat]);
    }
    userElRef.current.style.setProperty('--rot', `${(headingRef.current ?? 0) - map.getBearing()}deg`);
    userElRef.current.classList.toggle('has-heading', headingRef.current != null);
  }, []);

  useEffect(() => {
    if (status === 'ready' && userPos) placeUser(userPos);
  }, [status, userPos, placeUser]);

  const flyToUser = useCallback((pos: { lat: number; lng: number }, withHeading = true) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: [pos.lng, pos.lat],
      zoom: Math.max(map.getZoom(), 16.15),
      pitch: 64,
      bearing: withHeading && compassWantedRef.current && headingRef.current != null ? headingRef.current : map.getBearing(),
      speed: 0.8,
      curve: 1.35,
      essential: true,
    });
  }, []);

  const startGeo = useCallback(
    (fly: boolean) => {
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
        setMsg('mapGeoError');
        return;
      }
      if (geoWatchRef.current != null) {
        if (fly && userPosRef.current && distanceKm(userPosRef.current, HOME) < NEARBY_RADIUS_KM) flyToUser(userPosRef.current);
        return;
      }
      setGeoBusy(true);
      setMsg('');
      geoWatchRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const next = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy || 0 };
          const first = !userPosRef.current;
          userPosRef.current = next;
          setUserPos(next);
          setGeoBusy(false);
          placeUser(next);
          const close = distanceKm(next, HOME) < NEARBY_RADIUS_KM;
          if (!close) {
            setMsg('mapFar');
            return;
          }
          setMsg('');
          if (geoRequestedRef.current && (first || !flewUserRef.current)) {
            flewUserRef.current = true;
            flyToUser(next);
          }
        },
        (err) => {
          setGeoBusy(false);
          setMsg(err && err.code === 1 ? 'mapGeoDenied' : 'mapGeoError');
        },
        { enableHighAccuracy: true, maximumAge: 8000, timeout: 16000 },
      );
    },
    [flyToUser, placeUser],
  );

  const stopGeo = useCallback(() => {
    if (geoWatchRef.current != null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(geoWatchRef.current);
    }
    geoWatchRef.current = null;
  }, []);

  const onOrient = useCallback((ev: DeviceOrientationEvent) => {
    if (!compassWantedRef.current) return;
    const wk = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
    let raw: number | null = null;
    if (typeof wk === 'number' && !Number.isNaN(wk) && wk >= 0) {
      raw = wk;
    } else if (typeof ev.alpha === 'number' && ev.absolute !== false) {
      raw = (360 - ev.alpha) % 360;
    }
    if (raw == null) return;

    /* Low-pass filter so the city turns smoothly, not in jumps. */
    const prev = headingRef.current;
    let next = raw;
    if (prev != null) {
      const delta = ((raw - prev + 540) % 360) - 180;
      next = prev + delta * 0.38;
    }
    next = ((next % 360) + 360) % 360;
    headingRef.current = next;
    if (!compassOnRef.current) {
      compassOnRef.current = true;
      setCompassOn(true);
      userElRef.current?.classList.add('has-heading');
    }
    if (compassTimerRef.current) {
      window.clearTimeout(compassTimerRef.current);
      compassTimerRef.current = null;
    }
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = 0;
      const map = mapRef.current;
      if (!map || !compassWantedRef.current) return;
      const h = headingRef.current ?? 0;
      setHeading(h);
      map.setBearing(h);
      if (userElRef.current) userElRef.current.style.setProperty('--rot', '0deg');
    });
  }, []);

  const stopCompass = useCallback(() => {
    compassWantedRef.current = false;
    compassOnRef.current = false;
    setCompassOn(false);
    setHeading(null);
    headingRef.current = null;
    if (orientHandlerRef.current) {
      window.removeEventListener('deviceorientationabsolute', orientHandlerRef.current as EventListener);
      window.removeEventListener('deviceorientation', orientHandlerRef.current as EventListener);
      orientHandlerRef.current = null;
    }
    userElRef.current?.classList.remove('has-heading');
    if (compassTimerRef.current) {
      window.clearTimeout(compassTimerRef.current);
      compassTimerRef.current = null;
    }
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const toggleCompass = useCallback(async () => {
    if (compassOn || compassWantedRef.current) {
      stopCompass();
      setMsg('');
      return;
    }
    setMsg('');
    try {
      const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } })
        .DeviceOrientationEvent;
      if (!D) {
        setMsg('mapCompassUnsupported');
        return;
      }
      if (typeof D.requestPermission === 'function') {
        const answer = await D.requestPermission();
        if (answer !== 'granted') {
          setMsg('mapCompassDenied');
          return;
        }
      }
    } catch {
      setMsg('mapCompassDenied');
      return;
    }

    compassWantedRef.current = true;
    orientHandlerRef.current = onOrient;
    window.addEventListener('deviceorientationabsolute', onOrient as EventListener);
    window.addEventListener('deviceorientation', onOrient as EventListener);
    compassTimerRef.current = window.setTimeout(() => {
      if (!compassOnRef.current) {
        stopCompass();
        setMsg('mapCompassUnsupported');
      }
    }, 3000);

    /* One tap turns on the compass, finds the visitor and brings their city into view. */
    geoRequestedRef.current = true;
    startGeo(true);
    const known = userPosRef.current;
    if (known && distanceKm(known, HOME) < NEARBY_RADIUS_KM) flyToUser(known);
  }, [compassOn, flyToUser, onOrient, startGeo, stopCompass]);

  const locateMe = useCallback(() => {
    setMsg('');
    geoRequestedRef.current = true;
    const known = userPosRef.current;
    if (known && geoWatchRef.current != null) {
      if (distanceKm(known, HOME) < NEARBY_RADIUS_KM) flyToUser(known);
      else setMsg('mapFar');
      return;
    }
    startGeo(true);
  }, [flyToUser, startGeo]);

  const resetView = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const narrow = map.getContainer().clientWidth < 500;
    map.flyTo({
      center: START_LNG_LAT,
      zoom: narrow ? 14.3 : 15.15,
      pitch: narrow ? 50 : 62,
      bearing: -24,
      speed: 0.9,
      curve: 1.3,
      essential: true,
    });
  }, []);

  useEffect(
    () => () => {
      stopCompass();
      stopGeo();
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    },
    [stopCompass, stopGeo],
  );

  const chooseFilter = (next: Filter) => {
    setFilter(next);
    if (next !== 'all' && selected.category !== next) {
      const first = PLACES.find((p) => p.category === next);
      if (first) setSelectedId(first.id);
    }
  };

  const choosePlace = (id: string) => {
    const p = PLACE_BY_ID[id];
    if (!p) return;
    setSelectedId(id);
    const map = mapRef.current;
    if (map) {
      map.flyTo({
        center: [p.lng, p.lat],
        zoom: Math.max(map.getZoom(), 16.5),
        pitch: Math.min(Math.max(map.getPitch(), 58), 66),
        speed: 0.85,
        curve: 1.35,
        essential: true,
      });
    }
  };

  const cat = CATEGORIES[selected.category];
  const compassActive = compassOn && heading != null;

  return (
    <section id="map" className="section map-section" aria-labelledby="map-title" ref={sectionRef}>
      <div className="container">
        <div className="section-head">
          <div>
            <span className="kicker">{t('mapKicker')}</span>
            <h2 className="display-title" id="map-title">
              {t('mapTitle')}
            </h2>
          </div>
          <div className="section-head__right">
            <p className="section-lead">{t('mapBody')}</p>
          </div>
        </div>

        <div className="map-toolbar">
          <div className="filter-chips" role="group" aria-label={t('mapSelected')}>
            <button
              type="button"
              className="filter-chip filter-chip--dark"
              aria-pressed={filter === 'all'}
              onClick={() => chooseFilter('all')}
            >
              {t('exploreAll')}
            </button>
            {CATEGORY_IDS.map((id) => (
              <button
                key={id}
                type="button"
                className="filter-chip filter-chip--dark"
                aria-pressed={filter === id}
                onClick={() => chooseFilter(id)}
              >
                <span className="chip-dot" style={{ ['--dot' as string]: CATEGORIES[id].color }} />
                {CATEGORIES[id][lang]}
              </button>
            ))}
          </div>
          <span className="map-hint">
            <Move3d size={15} strokeWidth={2.1} />
            {t('mapCity')}
          </span>
        </div>

        <div className="map-layout">
          <div className="map-frame">
            <div className="map-canvas" ref={mapEl} role="application" aria-label={t('mapBody')} />

            <span className="map-overlay-top">
              <Move3d size={15} strokeWidth={2.1} />
              {t('mapLive')}
            </span>

            <div className="map-view" role="group" aria-label={t('mapView')}>
              <button
                type="button"
                className={`map-view__btn ${view === 'sat' ? 'is-on' : ''}`}
                aria-pressed={view === 'sat'}
                onClick={() => setView('sat')}
              >
                <Satellite size={13} strokeWidth={2.1} />
                <span>{t('mapSat')}</span>
              </button>
              <button
                type="button"
                className={`map-view__btn ${view === 'vector' ? 'is-on' : ''}`}
                aria-pressed={view === 'vector'}
                onClick={() => setView('vector')}
              >
                <MapIcon size={13} strokeWidth={2.1} />
                <span>{t('mapVector')}</span>
              </button>
            </div>

            {compassActive && (
              <div className="map-heading" aria-live="polite" title={t('mapLookAround')}>
                <span className="map-heading__arrow" style={{ transform: `rotate(${Math.round(heading ?? 0)}deg)` }} />
                <b>{String(Math.round(heading ?? 0) % 360).padStart(3, '0')}°</b>
              </div>
            )}

            <div className="map-ctl">
              <button
                type="button"
                className={`map-ctl__btn map-ctl__btn--wide ${compassOn ? 'is-on' : ''}`}
                onClick={toggleCompass}
                aria-pressed={compassOn}
                aria-label={compassOn ? t('mapCompassOn') : t('mapCompass')}
                title={t('mapCompassTip')}
              >
                <Compass size={16} strokeWidth={2.1} />
                <span>{compassOn ? t('mapCompassOn') : t('mapCompass')}</span>
              </button>
              <button
                type="button"
                className="map-ctl__btn"
                onClick={locateMe}
                aria-label={geoBusy ? t('mapLocating') : t('mapLocate')}
                title={t('mapLocate')}
                disabled={geoBusy}
              >
                <LocateFixed size={16} strokeWidth={2.1} />
              </button>
              <button
                type="button"
                className="map-ctl__btn"
                onClick={resetView}
                aria-label={t('mapReset')}
                title={t('mapReset')}
              >
                <RotateCcw size={16} strokeWidth={2.1} />
              </button>
            </div>

            <div className={`map-hintbar ${compassActive ? 'is-live' : ''}`}>
              {compassActive ? (
                <>
                  <Compass size={13} strokeWidth={2.2} />
                  <span>{t('mapLookAround')}</span>
                </>
              ) : (
                <>
                  <Move3d size={13} strokeWidth={2.1} />
                  <span className="map-hint-full">{t('mapHint3d')}</span>
                  <span className="map-hint-short">{t('mapHint')}</span>
                </>
              )}
            </div>

            {msg && (
              <div className="map-msg" role="status">
                {t(msg)}
              </div>
            )}

            {status !== 'ready' && (
              <div className={`map-loading ${status === 'error' ? 'is-error' : ''}`} role="status">
                {status === 'error' ? (
                  <p>{t('mapFallback')}</p>
                ) : (
                  <>
                    <span className="map-loading__ring" aria-hidden="true" />
                    <p>{t('mapLoading')}</p>
                  </>
                )}
              </div>
            )}
          </div>

          <aside className="map-aside" aria-live="polite">
            <div className="map-selected">
              <div className="map-selected__media">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={selected.id}
                    src={img(selected.id, 'now')}
                    alt={selected.name[lang]}
                    initial={{ opacity: 0, scale: 1.04 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    style={{ objectPosition: selected.imgPos.now }}
                  />
                </AnimatePresence>
                <span className="map-selected__num">
                  <b style={{ ['--cat' as string]: cat.color }}>{selected.number}</b>
                  {t('mapSelected')}
                </span>
              </div>

              <div className="map-selected__body">
                <div className="map-selected__tag">
                  {cat[lang]} <span>· {selected.area[lang]}</span>
                </div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={selected.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <h3 className="map-selected__name">{selected.name[lang]}</h3>
                    <p className="map-selected__tagline">{selected.tagline[lang]}</p>
                  </motion.div>
                </AnimatePresence>

                {userPos && selectedDistance != null && (
                  <div className="map-you">
                    <span className="map-you__dot" aria-hidden="true" />
                    <span>{t('mapYou')}</span>
                    <i aria-hidden="true" />
                    <b>
                      {formatMetres(selectedDistance, lang)} {t('mapAway')}
                    </b>
                  </div>
                )}

                <div className="map-selected__actions">
                  <button type="button" className="btn btn--brass btn--sm" onClick={() => onOpen(selected.id)}>
                    {t('mapOpen')}
                    <ArrowUpRight size={16} strokeWidth={2.3} />
                  </button>
                </div>
              </div>
            </div>

            {nearby.length > 0 && (
              <div className="map-nearby">
                <p className="map-nearby__title">{t('mapNearby')}</p>
                <div className="nearby-list">
                  {nearby.map((p) => (
                    <button key={p.id} type="button" className="nearby-item" onClick={() => choosePlace(p.id)}>
                      <img src={img(p.id, 'now')} alt="" loading="lazy" style={{ objectPosition: p.imgPos.now }} />
                      <span className="nearby-item__txt">
                        <strong>{p.name[lang]}</strong>
                        <span>
                          {p.era} · {p.area[lang]}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}

