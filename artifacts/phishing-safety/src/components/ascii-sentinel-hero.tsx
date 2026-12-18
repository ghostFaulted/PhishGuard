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
 * styled in monochrome gray tones matching the reference artwork.
 */
function sampleSentinelDensity(nx: number, ny: number): {
  density: number;
  region: 'bg' | 'hood' | 'shoulders' | 'face' | 'eye' | 'nose' | 'mouth';
} {
  const wave =
    Math.sin(nx * 19.3 + ny * 11.7) * 0.026 +
    Math.cos(nx * 31.1 - ny * 23.4) * 0.016;

  // Position the portrait slightly right-of-center so it balances hero copy on the left
  const cx = 0.56;
  const hx = (nx - cx) / 0.21;
  const hy = (ny - 0.34) / 0.26;
  const hoodDist = Math.sqrt(hx * hx + hy * hy) + wave;

  const shoulderTop = 0.52 + Math.abs(nx - cx) * 0.46 + wave * 0.7;
  const shoulderSpread = 0.16 + Math.max(0, ny - 0.46) * 0.72 + wave;
  const inShoulders =
    ny > shoulderTop &&
    ny < 0.96 &&
    Math.abs(nx - cx) < shoulderSpread;

  const fx = (nx - cx) / 0.11;
  const fy = (ny - 0.54) / 0.18;
  const faceDist = Math.sqrt(fx * fx + fy * fy);

  const leftEyeDx = (nx - (cx - 0.042)) / 0.026;
  const leftEyeDy = (ny - 0.545) / 0.015;
  const rightEyeDx = (nx - (cx + 0.042)) / 0.026;
  const rightEyeDy = (ny - 0.545) / 0.015;
  const leftEyeDist = Math.sqrt(leftEyeDx * leftEyeDx + leftEyeDy * leftEyeDy);
  const rightEyeDist = Math.sqrt(rightEyeDx * rightEyeDx + rightEyeDy * rightEyeDy);

  if (leftEyeDist < 1.0 || rightEyeDist < 1.0) {
    const core = 1 - Math.min(leftEyeDist, rightEyeDist);
    return { density: clamp(0.76 + core * 0.24, 0, 1), region: 'eye' };
  }

  const noseDx = (nx - cx) / 0.014;
  const noseDy = (ny - 0.605) / 0.04;
  if (Math.sqrt(noseDx * noseDx + noseDy * noseDy) < 1.0) {
    return { density: 0.55, region: 'nose' };
  }

  const mouthDx = (nx - cx) / 0.036;
  const mouthDy = (ny - 0.665) / 0.012;
  if (Math.sqrt(mouthDx * mouthDx + mouthDy * mouthDy) < 1.0) {
    return { density: 0.45, region: 'mouth' };
  }

  if (faceDist < 0.96 && ny > 0.42) {
    const edgeRim = clamp((faceDist - 0.5) / 0.46, 0, 1);
    return {
      density: 0.14 + edgeRim * 0.22,
      region: 'face',
    };
  }

  if (hoodDist < 1.08 && ny > 0.08 && ny < 0.66) {
    const fold =
      Math.sin((nx - cx) * 30) * 0.12 +
      Math.cos(ny * 22) * 0.08;
    const edgeFalloff = clamp(1 - Math.max(0, hoodDist - 0.72) / 0.36, 0, 1);
    const density = clamp((0.52 + fold) * edgeFalloff + (ny < 0.3 ? 0.14 : 0), 0, 1);
    if (density > 0.12) {
      return { density, region: 'hood' };
    }
  }

  if (inShoulders) {
    const edgeRatio = Math.abs(nx - cx) / Math.max(0.01, shoulderSpread);
    const falloff = clamp(1 - Math.max(0, edgeRatio - 0.66) / 0.34, 0, 1);
    const bottomFalloff = clamp((0.97 - ny) / 0.16, 0, 1);
    const drape = 0.5 + 0.2 * Math.sin(nx * 30 - ny * 10);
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
    x: 0.56,
    y: 0.5,
    active: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const COLS = 92;
    const ROWS = 50;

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

    // Tracking box bounds around the face (shifted to match cx = 0.56)
    const boxLeft = Math.round(COLS * 0.43);
    const boxRight = Math.round(COLS * 0.69);
    const boxTop = Math.round(ROWS * 0.41);
    const boxBottom = Math.round(ROWS * 0.84);

    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(320, rect.width);
      height = Math.max(320, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const handlePointerMove = (event: MouseEvent) => {
      pointerRef.current = {
        x: clamp(event.clientX / Math.max(1, window.innerWidth), 0, 1),
        y: clamp(event.clientY / Math.max(1, window.innerHeight), 0, 1),
        active: true,
      };
    };

    const handlePointerLeave = () => {
      pointerRef.current.active = false;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', handlePointerMove, { passive: true });
    window.addEventListener('mouseleave', handlePointerLeave);

    let animId = 0;
    let lastRender = 0;
    let frameTick = 0;

    const renderFrame = (timeMs: number) => {
      const cellW = width / COLS;
      const cellH = height / ROWS;
      const fontSize = Math.max(8, Math.min(cellW * 1.12, cellH * 0.88));

      // Matte dark charcoal-gray base matching the reference
      ctx.fillStyle = '#111214';
      ctx.fillRect(0, 0, width, height);

      // Subtle micro-dot gray grid
      ctx.fillStyle = 'rgba(215, 220, 226, 0.055)';
      for (let r = 0; r < ROWS; r += 2) {
        for (let c = 0; c < COLS; c += 2) {
          ctx.fillRect(c * cellW + cellW * 0.45, r * cellH + cellH * 0.45, 1, 1);
        }
      }

      const scanProgress = ((timeMs * 0.00038) % 1 + 1) % 1;
      const scanRow = boxTop + scanProgress * (boxBottom - boxTop);

      const eyeOffsetX = pointerRef.current.active ? (pointerRef.current.x - 0.56) * 0.9 : 0;
      const eyeOffsetY = pointerRef.current.active ? (pointerRef.current.y - 0.5) * 0.6 : 0;

      ctx.font = `600 ${fontSize}px 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // Soft monochrome silver-gray scan beam inside tracking frame
      const scanY = scanRow * cellH;
      const beamGrad = ctx.createLinearGradient(0, scanY - 24, 0, scanY + 24);
      beamGrad.addColorStop(0, 'rgba(220, 224, 230, 0)');
      beamGrad.addColorStop(0.5, 'rgba(220, 224, 230, 0.085)');
      beamGrad.addColorStop(1, 'rgba(220, 224, 230, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(boxLeft * cellW, scanY - 24, (boxRight - boxLeft) * cellW, 48);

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
            const scanBoost = distToScan < 3 ? (1 - distToScan / 3) * 0.35 : 0;
            ctx.fillStyle = isCorner
              ? 'rgba(235, 238, 242, 0.78)'
              : `rgba(182, 188, 196, ${0.32 + scanBoost})`;
            ctx.fillText(isCorner ? '+' : ':', (c + 0.5) * cellW, (r + 0.5) * cellH);
            continue;
          }

          if (cell.density <= 0) continue;

          if (!prefersReducedMotion && Math.random() < (cell.region === 'eye' ? 0.14 : 0.032)) {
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
            : Math.sin(timeMs * 0.0026 + cell.seed) * 0.11;

          const insideBox = c > boxLeft && c < boxRight && r > boxTop && r < boxBottom;
          const distToScan = Math.abs(r - scanRow);
          const scanHit = insideBox && distToScan < 2.6 ? 1 - distToScan / 2.6 : 0;

          let drawX = (c + 0.5) * cellW;
          let drawY = (r + 0.5) * cellH;

          if (cell.region === 'eye') {
            drawX += eyeOffsetX * cellW * 0.45;
            drawY += eyeOffsetY * cellH * 0.45;
            ctx.fillStyle = '#f3f5f7';
            ctx.shadowColor = 'rgba(240, 244, 248, 0.65)';
            ctx.shadowBlur = 9;
            ctx.fillText(cell.glyph, drawX, drawY);
            ctx.shadowBlur = 0;
            continue;
          }

          const alpha = clamp(cell.density * 0.78 + shimmer + scanHit * 0.34, 0.08, 0.92);
          if (scanHit > 0.35) {
            ctx.fillStyle = `rgba(232, 236, 240, ${clamp(alpha + 0.18, 0.3, 0.92)})`;
          } else if (cell.region === 'nose' || cell.region === 'mouth') {
            ctx.fillStyle = `rgba(206, 212, 218, ${clamp(alpha, 0.3, 0.78)})`;
          } else if (cell.region === 'face') {
            ctx.fillStyle = `rgba(146, 152, 160, ${clamp(alpha * 0.65, 0.1, 0.42)})`;
          } else {
            ctx.fillStyle = `rgba(168, 174, 182, ${clamp(alpha * 0.62, 0.09, 0.64)})`;
          }

          ctx.fillText(cell.glyph, drawX, drawY);
        }
      }

      // Monochrome TRACE.ID & live numeric telemetry on the top edge of the face box
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(232, 236, 240, 0.85)';
      ctx.font = `700 ${Math.max(10, fontSize * 0.95)}px 'JetBrains Mono', ui-monospace, monospace`;
      ctx.fillText('TRACE.ID', (boxLeft + 1.2) * cellW, (boxTop + 0.5) * cellH);

      const scanCode = prefersReducedMotion
        ? '2026'
        : String(200 + (Math.floor(frameTick / 8) % 99)).padStart(3, '0');
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(196, 202, 210, 0.8)';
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
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, []);

  return (
    <div
      className="ascii-sentinel-bg"
      aria-hidden="true"
      data-testid="ascii-sentinel-hero"
    >
      <canvas ref={canvasRef} className="ascii-sentinel-canvas" />
      <div className="ascii-sentinel-scrim" />
    </div>
  );
}
