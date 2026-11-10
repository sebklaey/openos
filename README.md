# EDNA Demo Site — source

This is the source of the EDNA overview page served at
[sebklaey.github.io/EDNA](https://sebklaey.github.io/EDNA/) (Vite + React + Tailwind).

The other demo pages (`verify/`, `sensor/`, `chain/`, `field-test/`) are hand-written
and live directly in `docs/`; the global demo menu is `docs/nav.js`.

## Develop

```bash
npm install
npm run dev
```

## Build & deploy

```bash
npm run build          # tsc -b && vite build → dist/
```

Then sync into the GitHub Pages directory (from the repository root):

```bash
cp dist/index.html docs/index.html
cp dist/assets/* docs/assets/          # remove stale hashed assets
# re-inject the global menu into the built page:
#   <body> → <body>\n<script src="/EDNA/nav.js"></script>
```

Do **not** copy `dist/verify/` or `dist/field-test/` over `docs/verify/` and
`docs/field-test/` — the checked-in versions in `docs/` are the maintained ones.

`dist/edna.js`, manifests and machine-readable files are copies of the engine
artifacts; keep them identical with `../src/` when releasing.

Copyright (c) 2026 Sebastian Kläy (@sebklaey). All Rights Reserved.
License: see the repository root `LICENSE` (EPCAL-1.0) — production use requires a commercial license; accounts and usage are managed via https://openos.space.
