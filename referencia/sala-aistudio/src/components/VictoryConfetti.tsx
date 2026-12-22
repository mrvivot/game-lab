import { useEffect, useRef } from 'react';
import { Player } from '../game/types';

interface VictoryConfettiProps {
  winner: Player | null;
  active: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vRot: number;
  color: string;
  shape: 'rect' | 'circle' | 'line';
  alpha: number;
  decay: number;
}

export function VictoryConfetti({ winner, active }: VictoryConfettiProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active || !winner) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const palette =
      winner === 'X'
        ? ['#2563EB', '#3B82F6', '#60A5FA', '#0F172A', '#93C5FD']
        : ['#E11D48', '#F43F5E', '#FB7185', '#F59E0B', '#FDA4AF'];

    const particles: Particle[] = [];
    const originX = window.innerWidth / 2;
    const originY = window.innerHeight * 0.42;

    for (let i = 0; i < 68; i++) {
      const angle = (Math.PI * 2 * i) / 68 + (Math.random() - 0.5) * 0.35;
      const speed = 3.2 + Math.random() * 6.8;
      particles.push({
        x: originX + (Math.random() - 0.5) * 60,
        y: originY + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.6,
        size: 5 + Math.random() * 6,
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.18,
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: i % 3 === 0 ? 'circle' : i % 3 === 1 ? 'rect' : 'line',
        alpha: 1,
        decay: 0.008 + Math.random() * 0.006,
      });
    }

    let rafId = 0;
    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = 0;

      for (const p of particles) {
        if (p.alpha <= 0.02) continue;
        alive++;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy += 0.17;
        p.rotation += p.vRot;
        p.alpha -= p.decay;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;

        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'rect') {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        } else {
          ctx.lineWidth = 2.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-p.size / 2, 0);
          ctx.lineTo(p.size / 2, 0);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (alive > 0) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, winner]);

  if (!active || !winner) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
      aria-hidden="true"
    />
  );
}
