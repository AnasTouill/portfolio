import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ProjectWindow from './ProjectWindow';

/** 1280 x 720, a flat grey at 1% opacity: treated like a real screenshot, but there is nothing to see */
const CLEAR =
  'data:image/webp;base64,UklGRk4AAABXRUJQVlA4TEEAAAAv/8SzEAdQwAIWsAIBBW3bMOUPvzuO6H+G//znP//5z3/+85///Oc///nPf/7zn//85z//+c9//vOf//znP/+rAQA=';

/** the ways a rounded picture frame is drawn while the window flies: alone or under captions, solid or fading */
const FRAMES = [
  { over: false, fades: false },
  { over: true, fades: false },
  { over: false, fades: true },
  { over: true, fades: true },
];
const SHEER = 'linear-gradient(rgba(255,255,255,0.006), rgba(0,0,0,0.02))';

/**
 * The graphics driver compiles a small program for every new combination of rounded clip, scaling
 * and transparency. The see-through window can't stand in for the picture frame (anything inside a
 * faded parent is drawn differently), so these near-invisible frames make the same flight.
 */
function Frames({ onDone }: { onDone: () => void }) {
  const host = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useLayoutEffect(() => {
    const el = host.current;
    if (!el) return;
    const run = Array.from(el.querySelectorAll('[data-fades]'), (n) => n.animate([{ opacity: 0.2 }, { opacity: 0.9 }], { duration: 1100 }));
    run.push(el.animate([{ transform: 'translate(12.3px, 40.7px) scale(0.82)' }, { transform: 'none' }], { duration: 640 }));
    Promise.all(run.map((a) => a.finished)).then(
      () => done.current(),
      () => {}, // cancelled: the visitor opened a project first
    );
    return () => run.forEach((a) => a.cancel());
  }, []);
  return createPortal(
    <div ref={host} className="pointer-events-none fixed left-[5vw] top-16 z-[150] w-[min(90vw,722px)] origin-top-left" aria-hidden data-rehearsal="">
      {FRAMES.map(({ over, fades }, k) => (
        <div key={k} data-fades={fades ? '' : undefined} className="absolute aspect-video w-full overflow-hidden rounded-[1rem]" style={{ left: k * 14, top: k * 14 }}>
          <img src={CLEAR} alt="" className="ken-burns h-full w-full object-cover" />
          {over && <div className="absolute inset-x-0 bottom-0 h-2/5 will-change-transform" style={{ background: SHEER }} />}
        </div>
      ))}
      <div data-fades="" className="absolute left-0 top-0 h-10 w-10 overflow-hidden rounded-xl will-change-transform" style={{ background: SHEER }}>
        <div className="absolute inset-0 will-change-transform" style={{ background: SHEER }} />
      </div>
    </div>,
    document.body,
  );
}

/** Plays the first opening of a project window once, unseen, so the real one doesn't stutter (see lib/useRehearsal). */
export default function Rehearsal({ onDone }: { onDone: () => void }) {
  const [frames, setFrames] = useState(false);
  if (frames) return <Frames onDone={onDone} />;
  const nothing = () => {};
  return <ProjectWindow index={0} closing={false} rehearsal coverOf={() => null} onIndex={nothing} onClose={nothing} onClosed={() => setFrames(true)} />;
}
