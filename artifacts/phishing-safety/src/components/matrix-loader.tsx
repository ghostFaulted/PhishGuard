import { tr } from "../lib/i18n";
import { useEffect, useRef, useState } from 'react';
import { Eye, ShieldCheck } from 'lucide-react';

const MATRIX_CHARS = '01';
let hasShownForCurrentReload = false;

function shouldPlayOnReload(): boolean {
  if (typeof window === 'undefined' || hasShownForCurrentReload) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  if (typeof performance === 'undefined') return false;

  const navEntries = performance.getEntriesByType?.('navigation') ?? [];
  if (navEntries.length > 0 && 'type' in navEntries[0]) {
    return (navEntries[0] as PerformanceNavigationTiming).type === 'reload';
  }
  const legacyNav = (performance as unknown as { navigation?: { type?: number } }).navigation;
  return legacyNav?.type === 1;
}

export function MatrixLoader() {
  const [phase, setPhase] = useState<'loading' | 'fading' | 'done'>(() => {
    if (shouldPlayOnReload()) {
      hasShownForCurrentReload = true;
      return 'loading';
    }
    return 'done';
  });
  const [progress, setProgress] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (phase === 'done') return;

    const startTime = performance.now();
    const durationMs = 1900;
    let progressFrame = 0;

    const tickProgress = (now: number) => {
      const elapsed = now - startTime;
      const pct = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setProgress(pct);
      if (elapsed < durationMs) {
        progressFrame = requestAnimationFrame(tickProgress);
      } else {
        setPhase('fading');
      }
    };
    progressFrame = requestAnimationFrame(tickProgress);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, durationMs + 520);

    return () => {
      cancelAnimationFrame(progressFrame);
      window.clearTimeout(doneTimer);
    };
  }, []);

  useEffect(() => {
    if (phase === 'done') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fontSize = 16;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let columns = Math.ceil(width / fontSize);
    let rows = Math.ceil(height / fontSize);
    let drops: number[] = Array.from({ length: columns }, () => Math.floor(Math.random() * rows));

    const isLightMode =
      document.documentElement.classList.contains('light') ||
      window.localStorage.getItem('phishguard-theme') === 'light';

    const drawStep = () => {
      ctx.fillStyle = isLightMode ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.14)';
      ctx.fillRect(0, 0, width, height);
      ctx.font = `600 ${fontSize}px 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

      for (let i = 0; i < columns; i++) {
        const char = MATRIX_CHARS[Math.floor(Math.random() * MATRIX_CHARS.length)];
        const x = i * fontSize;
        const y = drops[i] * fontSize;

        if (y > 0) {
          if (isLightMode) {
            ctx.fillStyle = Math.random() > 0.84 ? '#7c2dff' : '#4c1d95';
          } else {
            ctx.fillStyle = Math.random() > 0.86 ? '#d9ffe6' : '#00ff41';
          }
          ctx.fillText(char, x, y);
        }

        if (y > height && Math.random() > 0.96) {
          drops[i] = 0;
        }
        drops[i] += 1;
      }
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      columns = Math.ceil(width / fontSize);
      rows = Math.ceil(height / fontSize);
      drops = Array.from({ length: columns }, (_, i) => drops[i] ?? Math.floor(Math.random() * rows));
      ctx.fillStyle = isLightMode ? '#ffffff' : '#000000';
      ctx.fillRect(0, 0, width, height);
      for (let step = 0; step < 12; step++) {
        drawStep();
      }
    };

    resize();
    window.addEventListener('resize', resize);

    let animId = 0;
    let lastDraw = 0;

    const draw = (timestamp: number) => {
      animId = requestAnimationFrame(draw);
      if (timestamp - lastDraw < 42) return;
      lastDraw = timestamp;
      drawStep();
    };

    animId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [phase]);

  if (phase === 'done') return null;

  return (
    <div
      className={`matrix-loader${phase === 'fading' ? ' is-fading' : ''}`}
      role="status"
      aria-live="polite"
      aria-label={tr("Ładowanie strony PhishGuard")}
      data-testid="matrix-loader"
    >
      <canvas ref={canvasRef} className="matrix-loader-canvas" aria-hidden="true" />
      <div className="matrix-loader-vignette" aria-hidden="true" />
      <div className="matrix-loader-card">
        <div className="matrix-loader-brand">
          <span className="matrix-loader-icon" aria-hidden="true">
            <Eye size={24} strokeWidth={2.2} />
          </span>
          <div>
            <strong>PhishGuard</strong>
            <span>{tr("CYBERBEZPIECZEŃSTWO POCZTY")}</span>
          </div>
        </div>

        <div className="matrix-loader-status">
          <ShieldCheck size={17} aria-hidden="true" />
          <span>{tr("Inicjalizacja środowiska ochrony... ")}{progress}%</span>
        </div>

        <div className="matrix-loader-bar" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>

        <button
          type="button"
          className="matrix-loader-skip"
          onClick={() => setPhase('done')}
          data-testid="button-skip-loader"
        >{tr("Pomiń animację")}</button>
      </div>
    </div>
  );
}
