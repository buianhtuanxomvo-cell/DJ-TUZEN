import { useEffect, useRef } from 'react';

export function HeroLaserCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let rafId: number | null = null;

    const beams = [
      { ox: 0.18, baseAngle: 0.62, amp: 0.28, speed: 0.9, phase: 0.2, width: 90 },
      { ox: 0.35, baseAngle: 0.45, amp: 0.32, speed: 1.15, phase: 1.8, width: 70 },
      { ox: 0.54, baseAngle: 0.3, amp: 0.34, speed: 0.85, phase: 3.1, width: 85 },
      { ox: 0.72, baseAngle: -0.25, amp: 0.3, speed: 1.25, phase: 0.9, width: 75 },
      { ox: 0.88, baseAngle: -0.52, amp: 0.26, speed: 1.0, phase: 2.4, width: 80 },
    ];

    const movingBeams = [
      { ox: 0.1, baseAngle: 0.48, amp: 0.36, speed: 1.35, phase: 0.0, width: 26, halo: 'rgba(0, 210, 255, 0.34)', core: 'rgba(255, 255, 255, 0.85)' },
      { ox: 0.28, baseAngle: 0.22, amp: 0.38, speed: 1.05, phase: 1.5, width: 24, halo: 'rgba(255, 77, 121, 0.34)', core: 'rgba(255, 255, 255, 0.85)' },
      { ox: 0.7, baseAngle: -0.24, amp: 0.38, speed: 1.05, phase: 1.5, width: 24, halo: 'rgba(0, 210, 255, 0.34)', core: 'rgba(255, 255, 255, 0.85)' },
      { ox: 0.9, baseAngle: -0.48, amp: 0.36, speed: 1.35, phase: 0.0, width: 26, halo: 'rgba(255, 184, 0, 0.30)', core: 'rgba(255, 255, 255, 0.80)' },
    ];

    const curtainCols = 26;
    const curtainRows = 5;

    const discoPalette = [
      { core: 'rgba(255, 77, 121, 0.72)', glow: 'rgba(255, 77, 121, 0.24)' },
      { core: 'rgba(0, 210, 255, 0.72)', glow: 'rgba(0, 210, 255, 0.24)' },
      { core: 'rgba(180, 76, 255, 0.72)', glow: 'rgba(180, 76, 255, 0.24)' },
      { core: 'rgba(255, 184, 0, 0.70)', glow: 'rgba(255, 184, 0, 0.22)' },
    ];

    const discoSpots = Array.from({ length: 42 }, (_, i) => ({
      bx: (i * 0.173) % 1,
      by: ((i * 0.291) % 0.92) + 0.04,
      r: 2.5 + (i % 4) * 2.2,
      phase: i * 0.75,
      speed: 0.14 + (i % 3) * 0.05,
      colorIdx: i % 4,
    }));

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: (i * 0.037) % 1,
      y: (i * 0.071) % 1,
      r: 1.2 + (i % 3) * 0.9,
      vx: (i % 2 === 0 ? 1 : -1) * (0.008 + (i % 4) * 0.004),
      vy: -(0.012 + (i % 5) * 0.005),
      color:
        i % 3 === 0
          ? 'rgba(0, 210, 255, 0.55)'
          : i % 3 === 1
          ? 'rgba(255, 77, 121, 0.55)'
          : 'rgba(255, 184, 0, 0.45)',
    }));

    function resize() {
      if (!canvas || !canvas.parentElement || !ctx) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function render(timeMs: number) {
      if (!width || !height || !ctx) return;
      const t = timeMs * 0.001;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      const beat = Math.pow(Math.max(0, Math.sin(t * 7.8)), 3);
      const offBeat = Math.pow(Math.max(0, Math.sin(t * 7.8 + Math.PI * 0.5)), 4);
      const fastFlicker = 0.5 + 0.5 * Math.sin(t * 24.0);
      const discoStep = Math.floor(t * 2.5);

      discoSpots.forEach((sp) => {
        const sx = ((sp.bx + t * sp.speed * 0.15) % 1) * width;
        const sy = (sp.by + Math.sin(t * 1.4 + sp.phase) * 0.04) * height;
        const twinkle = Math.pow(Math.max(0, Math.sin(t * 9.5 + sp.phase)), 2);
        const pal = discoPalette[(sp.colorIdx + discoStep) % discoPalette.length];
        const spotR = sp.r * (0.9 + 0.8 * twinkle);

        const spotGrad = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, spotR * 2.4);
        spotGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.65 * twinkle).toFixed(3)})`);
        spotGrad.addColorStop(0.35, pal.core);
        spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = 0.25 + 0.75 * twinkle;
        ctx.fillStyle = spotGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, spotR * 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      const curtainTop = 10;
      const curtainHeight = Math.min(135, height * 0.34);
      for (let c = 0; c < curtainCols; c++) {
        const cx = ((c + 0.5) / curtainCols) * width;
        const wave = 0.5 + 0.5 * Math.sin(t * 5.2 - c * 0.48);
        const strandAlpha = 0.06 + 0.14 * wave + 0.16 * beat;

        const strandGrad = ctx.createLinearGradient(cx, curtainTop, cx, curtainTop + curtainHeight);
        strandGrad.addColorStop(0, `rgba(255, 184, 0, ${strandAlpha.toFixed(3)})`);
        strandGrad.addColorStop(0.5, `rgba(255, 77, 121, ${(strandAlpha * 0.7).toFixed(3)})`);
        strandGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.strokeStyle = strandGrad;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, curtainTop);
        ctx.lineTo(cx, curtainTop + curtainHeight);
        ctx.stroke();

        for (let r = 0; r < curtainRows; r++) {
          const cy = curtainTop + (r / (curtainRows - 1)) * (curtainHeight * 0.85);
          const cellChase = Math.pow(0.5 + 0.5 * Math.sin(t * 8.0 - c * 0.55 - r * 0.7), 2);
          const nodeAlpha = 0.18 + 0.65 * cellChase + 0.2 * offBeat;
          const nodeColor =
            (c + r) % 3 === 0
              ? `rgba(255, 220, 140, ${Math.min(1, nodeAlpha).toFixed(3)})`
              : (c + r) % 3 === 1
              ? `rgba(255, 77, 121, ${Math.min(1, nodeAlpha).toFixed(3)})`
              : `rgba(0, 210, 255, ${Math.min(1, nodeAlpha).toFixed(3)})`;

          ctx.fillStyle = nodeColor;
          ctx.beginPath();
          ctx.arc(cx, cy, 1.8 + cellChase * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (beat > 0.15) {
        const strobeGrad = ctx.createRadialGradient(width * 0.55, 0, 10, width * 0.55, 0, width * 0.65);
        strobeGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.16 * beat).toFixed(3)})`);
        strobeGrad.addColorStop(0.4, `rgba(0, 210, 255, ${(0.12 * beat).toFixed(3)})`);
        strobeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = strobeGrad;
        ctx.fillRect(0, 0, width, height);
      }

      beams.forEach((b, idx) => {
        const sx = width * b.ox;
        const sy = 6;
        const angle = b.baseAngle + Math.sin(t * b.speed + b.phase) * b.amp;
        const len = height * 1.45;
        const ex = sx + Math.sin(angle) * len;
        const ey = sy + Math.cos(angle) * len;

        const pulse = idx % 2 === 0 ? 0.3 + 0.7 * beat : 0.25 + 0.75 * offBeat;
        const flashAlpha = pulse * (0.75 + 0.25 * fastFlicker);
        const spread = b.width * (0.9 + 0.45 * pulse);

        const dPal = discoPalette[(idx + discoStep) % discoPalette.length];
        const grad = ctx.createLinearGradient(sx, sy, ex, ey);
        grad.addColorStop(0, dPal.core);
        grad.addColorStop(0.45, dPal.glow);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.globalAlpha = flashAlpha;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx - 5, sy);
        ctx.lineTo(sx + 5, sy);
        ctx.lineTo(ex + spread, ey);
        ctx.lineTo(ex - spread, ey);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = dPal.core;
        ctx.lineWidth = 1.8 + pulse * 1.8;
        ctx.globalAlpha = Math.min(1, flashAlpha * 1.15);
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        const flareR = 16 + pulse * 26;
        const flareGrad = ctx.createRadialGradient(sx, sy, 1, sx, sy, flareR);
        flareGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.75 * pulse).toFixed(3)})`);
        flareGrad.addColorStop(0.35, dPal.core);
        flareGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = flareGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, flareR, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalAlpha = 1;
      });

      movingBeams.forEach((mb, idx) => {
        const sx = width * mb.ox;
        const sy = 10;
        const angle = mb.baseAngle + Math.sin(t * mb.speed + mb.phase) * mb.amp;
        const len = height * 1.5;
        const ex = sx + Math.sin(angle) * len;
        const ey = sy + Math.cos(angle) * len;
        const beamPulse = idx % 2 === 0 ? 0.45 + 0.55 * beat : 0.4 + 0.6 * offBeat;

        const beamGrad = ctx.createLinearGradient(sx, sy, ex, ey);
        beamGrad.addColorStop(0, mb.core);
        beamGrad.addColorStop(0.25, mb.halo);
        beamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.globalAlpha = beamPulse;
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(sx - 6, sy);
        ctx.lineTo(sx + 6, sy);
        ctx.lineTo(ex + mb.width, ey);
        ctx.lineTo(ex - mb.width, ey);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = mb.core;
        ctx.lineWidth = 2.6 + beamPulse * 1.4;
        ctx.globalAlpha = 0.55 * beamPulse;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        const lensGrad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 22 + beamPulse * 16);
        lensGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
        lensGrad.addColorStop(0.4, mb.halo);
        lensGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = beamPulse;
        ctx.fillStyle = lensGrad;
        ctx.beginPath();
        ctx.arc(sx, sy, 22 + beamPulse * 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      });

      particles.forEach((p) => {
        if (!prefersReducedMotion) {
          p.x = (p.x + p.vx * 0.016 + 1) % 1;
          p.y = (p.y + p.vy * 0.016 + 1) % 1;
        }
        ctx.globalAlpha = 0.45 + 0.55 * beat;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, p.r * (1 + beat * 0.6), 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    resize();
    window.addEventListener('resize', resize);
    render(1800);

    if (!prefersReducedMotion) {
      const loop = (now: number) => {
        render(now + 1800);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      id="hero-laser-canvas"
      className="absolute inset-0 w-full h-full blur-[3px] opacity-80"
    />
  );
}
