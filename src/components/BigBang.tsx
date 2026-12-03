import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { DETONATE } from '../lib/sceneState';
import { useIntroDone } from '../lib/useSceneState';

const SHOW_MS = 2700;
const COLS = ['255,255,255', '134,239,211', '177,140,255', '122,162,255', '255,236,200'];

/**
 * A starburst of radial light streaks, drawn once. Scaling it up reads as warp streaks flying
 * outward; scaling it down reads as light falling into the singularity. Only CSS moves it.
 */
function Burst({ className, inward = false, count = 260 }: { className: string; inward?: boolean; count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext('2d');
    if (!g) return;
    const S = 1536;
    const c = S / 2;
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const head = c * (0.08 + Math.random() * 0.9);
      const len = c * (0.03 + Math.random() * 0.14);
      const tail = inward ? head + len : Math.max(0, head - len);
      const col = COLS[(Math.random() * COLS.length) | 0];
      const [hx, hy, tx, ty] = [c + Math.cos(a) * head, c + Math.sin(a) * head, c + Math.cos(a) * tail, c + Math.sin(a) * tail];
      const gr = g.createLinearGradient(tx, ty, hx, hy);
      gr.addColorStop(0, `rgba(${col},0)`);
      gr.addColorStop(1, `rgba(${col},${0.55 + Math.random() * 0.45})`);
      g.strokeStyle = gr;
      g.lineWidth = 0.8 + Math.random() ** 3 * 3;
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(hx, hy);
      g.stroke();
    }
  }, [inward, count]);
  return <canvas ref={ref} width={1536} height={1536} className={`bb-c ${className}`} />;
}

/**
 * Big Bang on the first load, timed with the particle explosion in the WebGL background:
 * light falls into a singularity, which detonates in a white flash with an anamorphic streak,
 * warp streaks, nebula clouds and shockwaves while the screen shakes. Pure CSS keyframes
 * (transform + opacity), so it stays smooth while the page is still busy loading. Runs once.
 */
export default function BigBang() {
  const introDone = useIntroDone();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!introDone || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setShow(true);
    const id = window.setTimeout(() => setShow(false), SHOW_MS);
    return () => window.clearTimeout(id);
  }, [introDone]);

  if (!show) return null;
  const v = (vars: Record<string, string>) => vars as CSSProperties;

  return (
    <div className="bb" style={v({ '--d': `${DETONATE}s` })} aria-hidden>
      <div className="bb-shake">
        <i className="bb-full bb-veil" />
        <i className="bb-c bb-neb" style={v({ '--c': '134,239,211', '--r': '-20deg', left: 'calc(50% - 18vmax)', top: 'calc(50% - 6vmax)' })} />
        <i className="bb-c bb-neb" style={v({ '--c': '177,140,255', '--r': '24deg', left: 'calc(50% + 16vmax)', top: 'calc(50% + 8vmax)' })} />
        <Burst className="bb-implode" inward count={110} />
        <i className="bb-c bb-ring-in" />
        <Burst className="bb-warp" />
        <Burst className="bb-warp slow" count={160} />
        <i className="bb-c bb-core" />
        <i className="bb-full bb-bloom" />
        <i className="bb-full bb-flash" />
        <i className="bb-c bb-streak" />
        <i className="bb-c bb-wave" style={v({ '--c': '134,239,211' })} />
        <i className="bb-c bb-wave flat" style={v({ '--c': '255,255,255', animationDelay: `${DETONATE + 0.05}s` })} />
        <i className="bb-c bb-wave" style={v({ '--c': '177,140,255', animationDelay: `${DETONATE + 0.14}s` })} />
        <i className="bb-c bb-wave" style={v({ '--c': '122,162,255', animationDelay: `${DETONATE + 0.3}s` })} />
      </div>
    </div>
  );
}
