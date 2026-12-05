import { useEffect, useRef } from 'react';

interface VictoryCelebrationProps {
  active: boolean;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rotation: number;
  rotSpeed: number;
  tilt: number;
  tiltSpeed: number;
  shape: 'ribbon' | 'diamond';
  life: number;
  maxLife: number;
}

const PALETTE = ['#DC2626', '#FACC15', '#10B981', '#3B82F6', '#F97316', '#FFFFFF'];

/**
 * Lightweight 60fps Canvas confetti celebration overlay.
 * Fires a burst of geometric ribbons & diamond sparks on victory, then
 * stops its rAF loop automatically (0 idle CPU cost) and respects prefers-reduced-motion.
 */
export function VictoryCelebration({ active }: VictoryCelebrationProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    const shouldFire = active && !wasActiveRef.current;
    wasActiveRef.current = active;
    if (!shouldFire) return;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || 640;
    const height = canvas.clientHeight || 480;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles: ConfettiParticle[] = [];
    const total = 84;
    for (let i = 0; i < total; i++) {
      const origin = i % 3;
      const startX =
        origin === 0
          ? width * 0.14
          : origin === 1
          ? width * 0.86
          : width * (0.25 + Math.random() * 0.5);
      const startY = origin === 2 ? -10 : height * 0.62;
      const spreadAngle =
        origin === 0
          ? -Math.PI / 2 + 0.18 + Math.random() * 0.58
          : origin === 1
          ? -Math.PI / 2 - 0.18 - Math.random() * 0.58
          : Math.PI / 2 + (Math.random() - 0.5) * 0.7;
      const speed = origin === 2 ? 120 + Math.random() * 140 : 320 + Math.random() * 290;

      particles.push({
        x: startX,
        y: startY,
        vx: Math.cos(spreadAngle) * speed,
        vy: Math.sin(spreadAngle) * speed,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        color: PALETTE[i % PALETTE.length],
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 9,
        tilt: Math.random() * Math.PI * 2,
        tiltSpeed: 4 + Math.random() * 6,
        shape: i % 4 === 0 ? 'diamond' : 'ribbon',
        life: 0,
        maxLife: 2.4 + Math.random() * 1.15,
      });
    }

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      let aliveCount = 0;
      for (const p of particles) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;
        aliveCount++;

        p.vy += 460 * dt; // gravity
        p.vx *= 1 - 1.1 * dt; // air drag
        p.vy *= 1 - 0.35 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rotation += p.rotSpeed * dt;
        p.tilt += p.tiltSpeed * dt;

        const fadeStart = p.maxLife * 0.65;
        const alpha =
          p.life > fadeStart
            ? Math.max(0, 1 - (p.life - fadeStart) / (p.maxLife - fadeStart))
            : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;

        const flutter = Math.cos(p.tilt);
        if (p.shape === 'diamond') {
          const s = p.w * 0.65;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * Math.max(0.25, Math.abs(flutter)), 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * Math.max(0.25, Math.abs(flutter)), 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, (-p.h * flutter) / 2, p.w, Math.max(1.5, Math.abs(p.h * flutter)));
        }
        ctx.restore();
      }

      if (aliveCount > 0) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, width, height);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30 h-full w-full"
    />
  );
}
