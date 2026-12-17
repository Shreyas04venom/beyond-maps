# BEYOND MAPS

A heritage web app for 12 places in South Mumbai. It shows real photos, stories, audio guides and a live 3D map. The app works in English, Hindi and Marathi.

Live app: https://beyond-maps-it9ov7.freebuff.site

## Places

Afghan Church, Crawford Market, CSMT, Flora Fountain, Gateway of India, Horniman Circle, Chhatrapati Shivaji Maharaj Vastu Sangrahalaya (Museum), Rajabai Clock Tower, Sassoon Dock, Sassoon Library, Taj Mahal Palace Hotel, Thomas Cathedral.

## Run it on your computer

```bash
npm ci
npm run dev
```

Open http://localhost:3000 in your browser.

To make a production build:

```bash
npm run build
```

The output goes to `dist/`.

## Main files

- `src/components/MapSection.tsx`: live MapLibre map. It has a real satellite view and a drawn map view, 3D buildings, compass and "find me".
- `src/components/DetailModal.tsx`: place details, photo reel and audio player.
- `src/components/Explore.tsx` and `src/components/Hero.tsx`: main page sections.
- `src/content/`: place data, photo credits and text in EN, HI and MR (`ui-en.json`, `ui-hi.json`, `ui-mr.json`, `extras.json`).
- `src/styles/`: styles for desktop and mobile.
- `public/images/`, `public/audio/`: photos and audio guides.

## Photos and credits

Photos come from Wikimedia Commons and other free sources. Each photo keeps its credit and licence in `src/content/`. Map data comes from OpenFreeMap (OpenMapTiles, OpenStreetMap). Satellite imagery comes from Esri World Imagery. Photo credits: see the Credits link in the app.

## Map keys

No API key is needed. The map uses OpenFreeMap for vector tiles and Esri World Imagery for satellite tiles.
