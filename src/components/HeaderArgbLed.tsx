import { useEffect, useRef } from 'react';

interface HeaderArgbLedProps {
  active: boolean;
  className?: string;
}

export function HeaderArgbLed({
  active,
  className = 'pointer-events-none absolute inset-x-0 top-full -mt-[4px] h-8 overflow-hidden z-40',
}: HeaderArgbLedProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const intensityRef = useRef(active ? 1 : 0);
  const startLoopRef = useRef<(() => void) | null>(null);

  activeRef.current = active;

  useEffect(() => {
    startLoopRef.current?.();
  }, [active]);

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
    let lastNow = performance.now();

    const resize = () => {
      if (!canvas.parentElement) return;
      const rect = canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const renderFrame = (now: number) => {
      if (!width || !height) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const targetIntensity = activeRef.current ? 1 : 0;
      if (prefersReducedMotion) {
        intensityRef.current = targetIntensity;
      } else {
        const speed = targetIntensity > intensityRef.current ? 10 : 5.5;
        intensityRef.current += (targetIntensity - intensityRef.current) * Math.min(1, dt * speed);
      }

      if (intensityRef.current < 0.005 && !activeRef.current) {
        intensityRef.current = 0;
        ctx.clearRect(0, 0, width, height);
        rafId = null;
        return;
      }

      const master = intensityRef.current;
      const t = (now + 1200) * 0.001;
      ctx.clearRect(0, 0, width, height);

      // True 140 BPM 4-on-the-floor kick transient (sharp flash on beat, fast decay)
      const beatsPerSec = 140 / 60;
      const beatPhase = (t * beatsPerSec) % 1;
      const kick = prefersReducedMotion ? 0.65 : Math.exp(-beatPhase * 5.8);
      const offPhase = (beatPhase + 0.5) % 1;
      const offBeat = prefersReducedMotion ? 0.2 : Math.exp(-offPhase * 8.0) * 0.38;

      const stripH = 4;
      const glowH = Math.max(0, height - stripH);

      // Continuous flowing ARGB rainbow spectrum (zero gaps, seamless across entire width)
      const hueOffset = prefersReducedMotion ? 0 : (-t * 145 + kick * 28) % 360;
      const buildSpectrumGrad = (alpha: number, lightness: number) => {
        const g = ctx.createLinearGradient(0, 0, width, 0);
        const stops = 10;
        for (let i = 0; i <= stops; i++) {
          const p = i / stops;
          let h = (p * 360 + hueOffset) % 360;
          if (h < 0) h += 360;
          g.addColorStop(p, `hsla(${h.toFixed(1)}, 100%, ${lightness}%, ${alpha.toFixed(3)})`);
        }
        return g;
      };

      const pulseLevel = Math.min(1, 0.22 + 0.78 * kick + 0.24 * offBeat);

      // Layer 1: Continuous solid ARGB neon bar along header bottom edge
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = buildSpectrumGrad(master * (0.45 + 0.55 * pulseLevel), Math.round(50 + pulseLevel * 22));
      ctx.fillRect(0, 0, width, stripH);

      // Layer 2: Continuous additive bright bloom & center-to-edges kick surge
      ctx.globalCompositeOperation = 'lighter';
      const centerBurst = ctx.createRadialGradient(
        width * 0.5,
        stripH * 0.5,
        0,
        width * 0.5,
        stripH * 0.5,
        width * (0.28 + 0.42 * kick)
      );
      centerBurst.addColorStop(0, `rgba(255, 255, 255, ${(master * (0.25 + 0.75 * kick)).toFixed(3)})`);
      centerBurst.addColorStop(0.5, `rgba(0, 210, 255, ${(master * 0.35 * kick).toFixed(3)})`);
      centerBurst.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = centerBurst;
      ctx.fillRect(0, 0, width, stripH);

      // Continuous white-hot filament core along the entire strip when kick hits
      if (kick > 0.24) {
        const coreAlpha = master * Math.min(0.95, (kick - 0.24) * 1.35);
        ctx.fillStyle = `rgba(255, 255, 255, ${coreAlpha.toFixed(3)})`;
        ctx.fillRect(0, 1, width, 1.8);
      }

      // Layer 3: Continuous seamless downward ambient ARGB glow
      if (glowH > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, stripH, width, glowH);
        ctx.clip();

        const glowAlpha = master * Math.min(0.85, 0.16 + 0.68 * kick + 0.18 * offBeat);
        ctx.fillStyle = buildSpectrumGrad(glowAlpha, 60);
        ctx.fillRect(0, stripH, width, glowH);

        // Soft vertical fade mask using destination-in so glow fades smoothly downward with zero banding
        ctx.globalCompositeOperation = 'destination-in';
        const fadeMask = ctx.createLinearGradient(0, stripH, 0, stripH + glowH);
        fadeMask.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
        fadeMask.addColorStop(0.35, 'rgba(0, 0, 0, 0.42)');
        fadeMask.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = fadeMask;
        ctx.fillRect(0, stripH, width, glowH);
        ctx.restore();
      }

      ctx.globalCompositeOperation = 'source-over';

      if (!prefersReducedMotion && (activeRef.current || intensityRef.current > 0.005)) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        rafId = null;
      }
    };

    const ensureRunning = () => {
      if (rafId !== null) return;
      lastNow = performance.now();
      if (prefersReducedMotion) {
        renderFrame(lastNow);
      } else {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    startLoopRef.current = ensureRunning;

    resize();
    const handleResize = () => {
      resize();
      if (activeRef.current || intensityRef.current > 0.005) {
        renderFrame(performance.now());
      }
    };
    window.addEventListener('resize', handleResize);

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && canvas.parentElement
        ? new ResizeObserver(() => handleResize())
        : null;
    if (resizeObserver && canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    if (activeRef.current) {
      ensureRunning();
    } else {
      ctx.clearRect(0, 0, width, height);
    }

    return () => {
      startLoopRef.current = null;
      window.removeEventListener('resize', handleResize);
      resizeObserver?.disconnect();
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div aria-hidden="true" className={className}>
      <canvas ref={canvasRef} className="w-full h-full block" />
    </div>
  );
}
