import { tr } from "../lib/i18n";
import { useEffect, useRef } from 'react';

const GLYPHS_SPARSE = '.:·';
const GLYPHS_MID = '01:-=+*';
const GLYPHS_DENSE = '01#@%&$=+*';
const GLYPHS_EYES = '01=#*';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Procedural density map (0..1) of a hooded cyber-sentinel portrait,
 * inspired by the ASCII TRACE.ID cybersecurity reference artwork.
 */
function sampleSentinelDensity(nx: number, ny: number): {
  density: number;
  region: 'bg' | 'hood' | 'shoulders' | 'face' | 'eye' | 'nose' | 'mouth';
} {
  const wave =
    Math.sin(nx * 19.3 + ny * 11.7) * 0.028 +
    Math.cos(nx * 31.1 - ny * 23.4) * 0.018;

  const hx = (nx - 0.5) / 0.255;
  const hy = (ny - 0.36) / 0.27;
  const hoodDist = Math.sqrt(hx * hx + hy * hy) + wave;

  const shoulderTop = 0.54 + Math.abs(nx - 0.5) * 0.42 + wave * 0.7;
  const shoulderSpread = 0.19 + Math.max(0, ny - 0.48) * 0.88 + wave;
  const inShoulders =
    ny > shoulderTop &&
    ny < 0.94 &&
    Math.abs(nx - 0.5) < shoulderSpread;

  const fx = (nx - 0.5) / 0.135;
  const fy = (ny - 0.56) / 0.185;
  const faceDist = Math.sqrt(fx * fx + fy * fy);

  const leftEyeDx = (nx - 0.448) / 0.032;
  const leftEyeDy = (ny - 0.565) / 0.016;
  const rightEyeDx = (nx - 0.552) / 0.032;
  const rightEyeDy = (ny - 0.565) / 0.016;
  const leftEyeDist = Math.sqrt(leftEyeDx * leftEyeDx + leftEyeDy * leftEyeDy);
  const rightEyeDist = Math.sqrt(rightEyeDx * rightEyeDx + rightEyeDy * rightEyeDy);

  if (leftEyeDist < 1.0 || rightEyeDist < 1.0) {
    const core = 1 - Math.min(leftEyeDist, rightEyeDist);
    return { density: clamp(0.75 + core * 0.25, 0, 1), region: 'eye' };
  }

  const noseDx = (nx - 0.5) / 0.018;
  const noseDy = (ny - 0.625) / 0.042;
  if (Math.sqrt(noseDx * noseDx + noseDy * noseDy) < 1.0) {
    return { density: 0.55, region: 'nose' };
  }

  const mouthDx = (nx - 0.5) / 0.045;
  const mouthDy = (ny - 0.685) / 0.013;
  if (Math.sqrt(mouthDx * mouthDx + mouthDy * mouthDy) < 1.0) {
    return { density: 0.45, region: 'mouth' };
  }

  if (faceDist < 0.96 && ny > 0.44) {
    const edgeRim = clamp((faceDist - 0.52) / 0.44, 0, 1);
    return {
      density: 0.14 + edgeRim * 0.22,
      region: 'face',
    };
  }

  if (hoodDist < 1.08 && ny > 0.1 && ny < 0.68) {
    const fold =
      Math.sin((nx - 0.5) * 26) * 0.12 +
      Math.cos(ny * 22) * 0.08;
    const edgeFalloff = clamp(1 - Math.max(0, hoodDist - 0.72) / 0.36, 0, 1);
    const density = clamp((0.52 + fold) * edgeFalloff + (ny < 0.32 ? 0.14 : 0), 0, 1);
    if (density > 0.12) {
      return { density, region: 'hood' };
    }
  }

  if (inShoulders) {
    const edgeRatio = Math.abs(nx - 0.5) / Math.max(0.01, shoulderSpread);
    const falloff = clamp(1 - Math.max(0, edgeRatio - 0.68) / 0.32, 0, 1);
    const bottomFalloff = clamp((0.95 - ny) / 0.16, 0, 1);
    const drape = 0.5 + 0.2 * Math.sin(nx * 28 - ny * 10);
    const density = clamp(drape * falloff * bottomFalloff, 0, 1);
    if (density > 0.1) {
      return { density, region: 'shoulders' };
    }
  }

  return { density: 0, region: 'bg' };
}

export function AsciiSentinelHero() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0.5,
    y: 0.5,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const COLS = 68;
    const ROWS = 46;

    const cells = Array.from({ length: ROWS }, (_, row) =>
      Array.from({ length: COLS }, (_, col) => {
        const nx = (col + 0.5) / COLS;
        const ny = (row + 0.5) / ROWS;
        const sampled = sampleSentinelDensity(nx, ny);
        return {
          row,
          col,
          nx,
          ny,
          ...sampled,
          seed: Math.random() * 1000,
          glyph:
            sampled.region === 'eye'
              ? GLYPHS_EYES[Math.floor(Math.random() * GLYPHS_EYES.length)]
              : sampled.density > 0.55
                ? GLYPHS_DENSE[Math.floor(Math.random() * GLYPHS_DENSE.length)]
                : sampled.density > 0.25
                  ? GLYPHS_MID[Math.floor(Math.random() * GLYPHS_MID.length)]
                  : GLYPHS_SPARSE[Math.floor(Math.random() * GLYPHS_SPARSE.length)],
        };
      }),
    );

    const boxLeft = Math.round(COLS * 0.34);
    const boxRight = Math.round(COLS * 0.66);
    const boxTop = Math.round(ROWS * 0.43);
    const boxBottom = Math.round(ROWS * 0.85);

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(300, rect.width);
      height = Math.max(260, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    let animId = 0;
    let lastRender = 0;
    let frameTick = 0;
    let isLightMode = document.documentElement.classList.contains('light');

    const themeObserver = new MutationObserver(() => {
      isLightMode = document.documentElement.classList.contains('light');
      if (prefersReducedMotion) {
        renderFrame(0);
      }
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    const renderFrame = (timeMs: number) => {
      const cellW = width / COLS;
      const cellH = height / ROWS;
      const fontSize = Math.max(8, Math.min(cellW * 1.15, cellH * 0.92));

      ctx.clearRect(0, 0, width, height);

      if (!isLightMode) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
        for (let r = 0; r < ROWS; r += 2) {
          for (let c = 0; c < COLS; c += 2) {
            ctx.fillRect(c * cellW + cellW * 0.45, r * cellH + cellH * 0.45, 1, 1);
          }
        }
      }

      const scanProgress = ((timeMs * 0.00042) % 1 + 1) % 1;
      const scanRow = boxTop + scanProgress * (boxBottom - boxTop);

      const eyeOffsetX = pointerRef.current.active ? (pointerRef.current.x - 0.5) * 0.9 : 0;
      const eyeOffsetY = pointerRef.current.active ? (pointerRef.current.y - 0.5) * 0.6 : 0;

      ctx.font = `600 ${fontSize}px 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const scanY = scanRow * cellH;
      const beamGrad = ctx.createLinearGradient(0, scanY - 22, 0, scanY + 22);
      if (isLightMode) {
        beamGrad.addColorStop(0, 'rgba(124, 45, 255, 0)');
        beamGrad.addColorStop(0.5, 'rgba(124, 45, 255, 0.22)');
        beamGrad.addColorStop(1, 'rgba(124, 45, 255, 0)');
      } else {
        beamGrad.addColorStop(0, 'rgba(45, 255, 114, 0)');
        beamGrad.addColorStop(0.5, 'rgba(45, 255, 114, 0.14)');
        beamGrad.addColorStop(1, 'rgba(45, 255, 114, 0)');
      }
      ctx.fillStyle = beamGrad;
      ctx.fillRect(boxLeft * cellW, scanY - 22, (boxRight - boxLeft) * cellW, 44);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cell = cells[r][c];

          const onBoxTopOrBottom =
            (r === boxTop || r === boxBottom) && c >= boxLeft && c <= boxRight;
          const onBoxSides =
            (c === boxLeft || c === boxRight) && r >= boxTop && r <= boxBottom;

          if (onBoxTopOrBottom || onBoxSides) {
            const isCorner =
              (r === boxTop || r === boxBottom) && (c === boxLeft || c === boxRight);
            const inHeaderLabel =
              r === boxTop &&
              ((c >= boxLeft + 1 && c <= boxLeft + 9) || (c >= boxRight - 5 && c <= boxRight - 1));
            if (inHeaderLabel) continue;

            const distToScan = Math.abs(r - scanRow);
            const scanBoost = distToScan < 3 ? (1 - distToScan / 3) * 0.45 : 0;
            if (isLightMode) {
              ctx.fillStyle = isCorner
                ? '#7c2dff'
                : `rgba(0, 0, 0, ${clamp(0.75 + scanBoost, 0.75, 1)})`;
            } else {
              ctx.fillStyle = isCorner
                ? '#2dff72'
                : `rgba(210, 232, 218, ${0.38 + scanBoost})`;
            }
            ctx.fillText(isCorner ? '+' : ':', (c + 0.5) * cellW, (r + 0.5) * cellH);
            continue;
          }

          if (cell.density <= 0) continue;

          if (!prefersReducedMotion && Math.random() < (cell.region === 'eye' ? 0.14 : 0.035)) {
            const pool =
              cell.region === 'eye'
                ? GLYPHS_EYES
                : cell.density > 0.55
                  ? GLYPHS_DENSE
                  : cell.density > 0.25
                    ? GLYPHS_MID
                    : GLYPHS_SPARSE;
            cell.glyph = pool[Math.floor(Math.random() * pool.length)];
          }

          const shimmer = prefersReducedMotion
            ? 0
            : Math.sin(timeMs * 0.0028 + cell.seed) * 0.12;

          const insideBox = c > boxLeft && c < boxRight && r > boxTop && r < boxBottom;
          const distToScan = Math.abs(r - scanRow);
          const scanHit = insideBox && distToScan < 2.6 ? 1 - distToScan / 2.6 : 0;

          let drawX = (c + 0.5) * cellW;
          let drawY = (r + 0.5) * cellH;

          if (cell.region === 'eye') {
            drawX += eyeOffsetX * cellW * 0.45;
            drawY += eyeOffsetY * cellH * 0.45;
            if (isLightMode) {
              ctx.fillStyle = scanHit > 0.35 ? '#7c2dff' : '#000000';
              ctx.shadowColor = 'rgba(124, 45, 255, 0.55)';
              ctx.shadowBlur = 9;
            } else {
              ctx.fillStyle = scanHit > 0.35 ? '#2dff72' : '#ffffff';
              ctx.shadowColor = 'rgba(45, 255, 114, 0.75)';
              ctx.shadowBlur = 10;
            }
            ctx.fillText(cell.glyph, drawX, drawY);
            ctx.shadowBlur = 0;
            continue;
          }

          const alpha = clamp(cell.density * 0.85 + shimmer + scanHit * 0.38, 0.08, 0.98);
          if (isLightMode) {
            if (scanHit > 0.35) {
              ctx.fillStyle = `rgba(124, 45, 255, ${clamp(alpha + 0.25, 0.65, 1)})`;
            } else if (cell.region === 'nose' || cell.region === 'mouth') {
              ctx.fillStyle = `rgba(0, 0, 0, ${clamp(alpha + 0.25, 0.78, 1)})`;
            } else if (cell.region === 'face') {
              ctx.fillStyle = `rgba(0, 0, 0, ${clamp(alpha * 0.9 + 0.2, 0.42, 0.82)})`;
            } else {
              ctx.fillStyle = `rgba(0, 0, 0, ${clamp(alpha + 0.28, 0.55, 1)})`;
            }
          } else if (scanHit > 0.35) {
            ctx.fillStyle = `rgba(45, 255, 114, ${clamp(alpha + 0.2, 0.35, 1)})`;
          } else if (cell.region === 'nose' || cell.region === 'mouth') {
            ctx.fillStyle = `rgba(220, 240, 228, ${clamp(alpha, 0.35, 0.88)})`;
          } else if (cell.region === 'face') {
            ctx.fillStyle = `rgba(148, 172, 158, ${clamp(alpha * 0.7, 0.12, 0.48)})`;
          } else {
            const greenGlint = !prefersReducedMotion && Math.sin(timeMs * 0.0016 + cell.seed * 1.7) > 0.94;
            ctx.fillStyle = greenGlint
              ? `rgba(45, 255, 114, ${clamp(alpha * 0.9, 0.25, 0.82)})`
              : `rgba(182, 194, 188, ${clamp(alpha * 0.68, 0.1, 0.72)})`;
          }

          ctx.fillText(cell.glyph, drawX, drawY);
        }
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = isLightMode ? '#000000' : '#e8f5ee';
      ctx.font = `700 ${Math.max(10, fontSize * 0.95)}px 'JetBrains Mono', ui-monospace, monospace`;
      ctx.fillText('TRACE.ID', (boxLeft + 1.2) * cellW, (boxTop + 0.5) * cellH);

      const scanCode = prefersReducedMotion ? '2026' : String(200 + (Math.floor(frameTick / 8) % 99)).padStart(3, '0');
      ctx.textAlign = 'right';
      ctx.fillStyle = isLightMode ? '#7c2dff' : '#2dff72';
      ctx.fillText(scanCode, (boxRight - 1.1) * cellW, (boxTop + 0.5) * cellH);
    };

    const loop = (timestamp: number) => {
      if (prefersReducedMotion) {
        renderFrame(0);
        return;
      }
      animId = requestAnimationFrame(loop);
      if (timestamp - lastRender < 55) return;
      lastRender = timestamp;
      frameTick += 1;
      renderFrame(timestamp);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      themeObserver.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className="ascii-sentinel-stage"
      aria-hidden="true"
      data-testid="ascii-sentinel-hero"
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: clamp((event.clientX - rect.left) / rect.width, 0, 1),
          y: clamp((event.clientY - rect.top) / rect.height, 0, 1),
          active: true,
        };
      }}
      onMouseLeave={() => {
        pointerRef.current.active = false;
      }}
    >
      <canvas ref={canvasRef} className="ascii-sentinel-canvas" />
      <div className="ascii-sentinel-meta">
        <span>{tr("CYBERBEZPIECZEŃSTWO · 2026")}</span>
        <span className="ascii-sentinel-live">
          <i /> {tr("SKANOWANIE NA ŻYWO")}
        </span>
      </div>
    </div>
  );
}
