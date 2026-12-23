# Anas Touil · Portfolio

Data/AI portfolio: React + TypeScript + Three.js + Framer Motion + Lenis + Tailwind.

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

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`):
https://anastouill.github.io/portfolio/

To host it elsewhere, run `npm run build` and upload the **`dist/`** folder to Netlify, Vercel, Cloudflare Pages or
any web server (it uses relative paths). Then update the link-preview addresses in `index.html`.

## What's inside

| Part | File |
|---|---|
| Background: up to 24,000 GPU particles (raw WebGL) morphing between 5 shapes while you scroll (neural sphere, k-means clusters, NDMI crop fields, pipeline helix, galaxy) | `src/gl/Cosmos.ts`, `formations.ts`, `shaders.ts` |
| Scroll entrances (Web Animations API, off the main thread), scroll-linked effects and the shared frame loop | `src/lib/reveal.ts`, `useScrollTick.ts`, `ticker.ts` |
| Live slime-mold (Physarum) simulation for Ain-Mizu, click to add water sources | `src/components/PhysarumSim.tsx` |
| Procedural 3D smart city for UrbanTech | `src/three/CityScene.tsx` |
| Project cards that open into a window (gallery, tabs, previous/next), with real screenshots and charts (`public/img/projects/`), full-screen viewer and interactive demos | `src/components/Projects.tsx`, `ProjectWindow.tsx`, `ProjectGallery.tsx`, `projectDemos.tsx`, `viz/` |
| Skills sphere, timeline, certificates lightbox, preloader, magnetic buttons, tilt cards | `src/components/` |

Deep links work: `…/#projects` opens the page at that section, `…/#project-olist` opens that project's window.
Respects "reduce motion" settings; the page still works if WebGL is unavailable.
