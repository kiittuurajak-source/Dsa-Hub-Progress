// Cursor designs for desktop (mouse) — chosen in Settings → Cursor style. Only runs while "Animation Effects" is ON
// (the page stops it the moment animations are turned OFF or the device asks for reduced motion). The normal system
// cursor always stays visible; these are light decorations drawn with a few fixed-position elements, one rAF per frame.
export type CursorStyle = 'classic' | 'comet' | 'orbit' | 'sparkle' | 'none';
export const CURSOR_STYLES: { id: CursorStyle; name: string; desc: string }[] = [
  { id: 'classic', name: 'Classic Ring', desc: 'Dot + soft trailing ring, ripple on click' },
  { id: 'comet', name: 'Comet Trail', desc: 'Glowing head with a fading tail' },
  { id: 'orbit', name: 'Neon Orbit', desc: 'A tiny satellite circling your pointer' },
  { id: 'sparkle', name: 'Sparkle', desc: 'Twinkling stars drift off the pointer' },
  { id: 'none', name: 'Plain', desc: 'Just the normal system cursor' },
];
export const isCursorStyle = (v: any): v is CursorStyle => CURSOR_STYLES.some((c) => c.id === v);

const INTERACTIVE = 'a,button,[role="button"],input,select,textarea,label,summary,.heat,.nav-button,.notes-btn,.row-arrow,.status,.jn-cat,.jl-card';
const el = (cls: string) => { const d = document.createElement('div'); d.className = cls; return d; };

export function startCursorFx(style: CursorStyle): (() => void) | undefined {
  if (style === 'none' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return undefined;       // phones / tablets: no pointer to decorate
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
  const made: HTMLElement[] = []; const add = (d: HTMLElement) => { document.body.appendChild(d); made.push(d); return d; };
  let x = -100, y = -100, raf = 0, shown = false, target: Element | null = null, dirty = false;
  const handlers: [string, any, any?][] = []; const on = (t: string, f: any, o?: any) => { (t === 'mouseleave' ? document : window).addEventListener(t, f, o); handlers.push([t, f, o]); };
  let loop: () => boolean = () => false; const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
  const frame = () => { raf = 0; if (loop()) raf = requestAnimationFrame(frame); };
  let onShow: (v: boolean) => void = () => {}; let onHot: (hot: boolean) => void = () => {}; let onClickDown: () => void = () => {}; let onClickUp: () => void = () => {}; let onStep: (nx: number, ny: number) => void = () => {};
  on('mousemove', (e: MouseEvent) => { const first = !shown; x = e.clientX; y = e.clientY; target = e.target as Element | null; dirty = true; if (first) { shown = true; onShow(true); } onStep(x, y); kick(); }, { passive: true });
  on('mousedown', () => onClickDown()); on('mouseup', () => onClickUp()); on('mouseleave', () => { shown = false; onShow(false); });
  const checkHot = () => { if (dirty) { dirty = false; onHot(!!target?.closest?.(INTERACTIVE)); } };

  if (style === 'classic') {
    const dot = add(el('cfx-dot')), ring = add(el('cfx-ring')); let rx = -100, ry = -100, lastStar = 0, stars = 0;
    onShow = (v) => { if (v) { rx = x; ry = y; } ring.classList.toggle('on', v); dot.classList.toggle('on', v); };
    onHot = (h) => { ring.classList.toggle('hot', h); dot.classList.toggle('hot', h); };
    onClickDown = () => { ring.classList.add('down'); const r = el('cfx-ripple'); r.style.left = x + 'px'; r.style.top = y + 'px'; r.addEventListener('animationend', () => r.remove()); document.body.appendChild(r); };
    onClickUp = () => ring.classList.remove('down');
    onStep = () => { const th = document.documentElement.dataset.theme; if ((th === 'space' || th === 'universe') && stars < 10) { const now = performance.now(); if (now - lastStar > 100) { lastStar = now; stars++; const st = el('cfx-star'); st.style.left = x + 'px'; st.style.top = y + 'px'; st.style.setProperty('--dx', (Math.random() * 36 - 18) + 'px'); st.style.setProperty('--dy', (Math.random() * 36 - 6) + 'px'); st.addEventListener('animationend', () => { st.remove(); stars--; }); document.body.appendChild(st); } } };
    loop = () => { rx += (x - rx) * 0.22; ry += (y - ry) * 0.22; dot.style.transform = `translate3d(${x}px,${y}px,0)`; ring.style.transform = `translate3d(${rx}px,${ry}px,0)`; checkHot(); return dirty || Math.abs(x - rx) > 0.2 || Math.abs(y - ry) > 0.2; };
  }

  if (style === 'comet') {
    const N = 14; const head = add(el('cfx-comet-head')); const tail = Array.from({ length: N }, () => add(el('cfx-comet-dot')));
    const pos = Array.from({ length: N }, () => ({ x: -100, y: -100 }));
    onShow = (v) => { if (v) pos.forEach((p) => { p.x = x; p.y = y; }); head.classList.toggle('on', v); tail.forEach((t) => t.classList.toggle('on', v)); };
    onHot = (h) => head.classList.toggle('hot', h); onClickDown = () => head.classList.add('down'); onClickUp = () => head.classList.remove('down');
    loop = () => {
      let moving = false; let px = x, py = y;
      for (let i = 0; i < N; i++) { const p = pos[i]; const k = i === 0 ? 0.55 : 0.4; p.x += (px - p.x) * k; p.y += (py - p.y) * k; if (Math.abs(px - p.x) > 0.3 || Math.abs(py - p.y) > 0.3) moving = true; px = p.x; py = p.y;
        const s = 1 - i / (N + 2); tail[i].style.transform = `translate3d(${p.x}px,${p.y}px,0) scale(${s.toFixed(3)})`; tail[i].style.opacity = String(((1 - i / N) * 0.75).toFixed(3)); }
      head.style.transform = `translate3d(${x}px,${y}px,0)`; checkHot(); return dirty || moving;
    };
  }

  if (style === 'orbit') {
    const dot = add(el('cfx-dot small')); const wrap = add(el('cfx-orbit')); const body = el('cfx-orbit-body'); const spin = el('cfx-orbit-spin'); body.appendChild(spin); wrap.appendChild(body); let rx = -100, ry = -100;
    onShow = (v) => { if (v) { rx = x; ry = y; } wrap.classList.toggle('on', v); dot.classList.toggle('on', v); };
    onHot = (h) => body.classList.toggle('hot', h); onClickDown = () => body.classList.add('down'); onClickUp = () => body.classList.remove('down');
    loop = () => { rx += (x - rx) * 0.3; ry += (y - ry) * 0.3; dot.style.transform = `translate3d(${x}px,${y}px,0)`; wrap.style.transform = `translate3d(${rx}px,${ry}px,0)`; checkHot(); return dirty || Math.abs(x - rx) > 0.2 || Math.abs(y - ry) > 0.2; };
  }

  if (style === 'sparkle') {
    const dot = add(el('cfx-dot small')); let alive = 0, last = 0, lx = -100, ly = -100;
    const spark = (burst = false) => { if (alive >= 22) return; alive++; const s = el(`cfx-spark c${Math.floor(Math.random() * 3)}`); const sz = 7 + Math.random() * 8; s.style.width = s.style.height = sz + 'px'; s.style.margin = `${-sz / 2}px 0 0 ${-sz / 2}px`; s.style.left = x + 'px'; s.style.top = y + 'px';
      const a = Math.random() * Math.PI * 2, d = burst ? 28 + Math.random() * 34 : 8 + Math.random() * 20; s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', Math.sin(a) * d + (burst ? 0 : 14) + 'px'); s.style.setProperty('--rot', (Math.random() * 180 - 90) + 'deg');
      s.addEventListener('animationend', () => { s.remove(); alive--; }); document.body.appendChild(s); };
    onShow = (v) => dot.classList.toggle('on', v);
    onHot = (h) => dot.classList.toggle('hot', h);
    onStep = () => { const now = performance.now(); if (now - last > 55 && Math.hypot(x - lx, y - ly) > 7) { last = now; lx = x; ly = y; spark(); } };
    onClickDown = () => { for (let i = 0; i < 8; i++) spark(true); };
    loop = () => { dot.style.transform = `translate3d(${x}px,${y}px,0)`; checkHot(); return false; };
  }

  return () => { handlers.forEach(([t, f, o]) => (t === 'mouseleave' ? document : window).removeEventListener(t, f, o)); if (raf) cancelAnimationFrame(raf); made.forEach((m) => m.remove()); document.querySelectorAll('.cfx-ripple,.cfx-star,.cfx-spark').forEach((n) => n.remove()); };
}
