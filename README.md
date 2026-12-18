# Anas Touil · Portfolio

Data/AI portfolio: React + TypeScript + Three.js (react-three-fiber) + Framer Motion + Lenis + Tailwind.

## Edit the content

Everything you see (projects, experience, skills, awards, links) lives in **`src/data/profile.ts`**.
Images are in `public/img/`, the downloadable CV is `public/Anas_Touil_CV.pdf`.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:5180.

## Publish it

```powershell
npm run build
```

Upload the **`dist/`** folder to any static host. It uses relative paths, so it works on:

- **Netlify** or **Vercel**: drag-and-drop `dist/`, or connect the repo (build command `npm run build`, output `dist`).
- **GitHub Pages**: push `dist/` to a `gh-pages` branch (works under `/<repo>/` too).
- **Cloudflare Pages** or any web server.

## What's inside

| Part | File |
|---|---|
| Background: up to 24,000 GPU particles (raw WebGL) morphing between 5 shapes while you scroll (neural sphere, k-means clusters, NDMI crop fields, pipeline helix, galaxy) | `src/gl/Cosmos.ts`, `formations.ts`, `shaders.ts` |
| Scroll entrances (Web Animations API, off the main thread), scroll-linked effects and the shared frame loop | `src/lib/reveal.ts`, `useScrollTick.ts`, `ticker.ts` |
| Live slime-mold (Physarum) simulation for Ain-Mizu, click to add water sources | `src/components/PhysarumSim.tsx` |
| Procedural 3D smart city for UrbanTech | `src/three/CityScene.tsx` |
| Project galleries with real screenshots and charts (`public/img/projects/`), full-screen viewer, interactive Olist schema and BarchaThon route | `src/components/ProjectGallery.tsx`, `src/components/viz/` |
| Skills sphere, timeline, certificates lightbox, preloader, magnetic buttons, tilt cards | `src/components/` |

Deep links work: `…/#projects` opens the page at that section.
Respects "reduce motion" settings; the page still works if WebGL is unavailable.
