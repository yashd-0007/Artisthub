import React, { useEffect, useRef, useState } from 'react';

// Seeded license-safe portrait stills for the 35mm film strip (credited in /docs/IMAGE_CREDITS.md)
const FILM_STRIP_PHOTOS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=75',
  'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=400&q=75',
];

const SPROCKET_SLOTS = [0, 1, 2, 3];

export const HeroCinematicBackground = () => {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);

  // Respect prefers-reduced-motion accessibility preference
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mediaQuery.matches);
    const handler = (e) => setReducedMotion(e.matches);
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  // Track hero visibility + document tab visibility to pause CSS & canvas animations off-screen
  useEffect(() => {
    let isIntersecting = true;
    const syncState = () => {
      setHeroVisible(isIntersecting && document.visibilityState === 'visible');
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isIntersecting = entry.isIntersecting;
        syncState();
      },
      { threshold: 0.02 }
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    document.addEventListener('visibilitychange', syncState);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncState);
    };
  }, []);

  // Smooth damped parallax on mouse move for ambient props (desktop)
  useEffect(() => {
    if (reducedMotion || !heroVisible) return;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;
    let animId;

    const handleMouseMove = (e) => {
      const { innerWidth, innerHeight } = window;
      targetX = (e.clientX / innerWidth - 0.5) * 16;
      targetY = (e.clientY / innerHeight - 0.5) * 12;
    };

    const updateParallax = () => {
      currentX += (targetX - currentX) * 0.05;
      currentY += (targetY - currentY) * 0.05;
      setMouseOffset({ x: currentX, y: currentY });
      animId = requestAnimationFrame(updateParallax);
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    animId = requestAnimationFrame(updateParallax);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animId);
    };
  }, [reducedMotion, heroVisible]);

  // Canvas floating golden dust motes inside projector beam
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reducedMotion) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId;
    const isMobile = window.innerWidth < 768;
    const particleCount = isMobile ? 10 : 28;

    const resize = () => {
      if (!canvas || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      canvas.width = rect.width || window.innerWidth;
      canvas.height = rect.height || 760;
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: particleCount }).map(() => ({
      x: Math.random() * (canvas.width || 1200),
      y: Math.random() * (canvas.height || 760),
      radius: Math.random() * 1.5 + 0.6,
      alpha: Math.random() * 0.4 + 0.18,
      speedY: -(Math.random() * 0.25 + 0.08),
      speedX: (Math.random() - 0.45) * 0.18,
      pulse: Math.random() * Math.PI * 2,
    }));

    const render = () => {
      if (heroVisible) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const p of particles) {
          p.y += p.speedY;
          p.x += p.speedX;
          p.pulse += 0.025;

          if (p.y < 0) {
            p.y = canvas.height;
            p.x = Math.random() * canvas.width;
          }
          if (p.x < 0) p.x = canvas.width;
          if (p.x > canvas.width) p.x = 0;

          const currentAlpha = p.alpha * (0.7 + 0.3 * Math.sin(p.pulse));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(232, 163, 61, ${currentAlpha})`;
          ctx.fill();
        }
      }
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animId);
    };
  }, [reducedMotion, heroVisible]);

  const animPlayState = !reducedMotion && heroVisible ? 'running' : 'paused';

  const renderFilmTrack = (trackKey) => (
    <div className="flex items-stretch shrink-0" key={trackKey}>
      {FILM_STRIP_PHOTOS.map((url, idx) => (
        <div
          key={`${trackKey}-${idx}`}
          className="shrink-0 w-[108px] md:w-[164px] h-[94px] md:h-[156px] px-[6px] md:px-[10px] py-[4px] md:py-[6px] grid grid-rows-[12px_1fr_14px] md:grid-rows-[20px_1fr_22px] items-center border-r border-[#5E3A24]/50"
        >
          {/* Top Sprocket Rail — identical spacing, zero tilt */}
          <div className="flex items-center justify-between px-1">
            {SPROCKET_SLOTS.map((s) => (
              <span
                key={`t-${s}`}
                className="w-[7px] md:w-[11px] h-[5px] md:h-[8px] rounded-[1.5px] bg-[#FAF6EE]/90 border border-[#5E3A24]/40"
              />
            ))}
          </div>

          {/* Uniform 35mm Portrait Cell */}
          <div className="w-full h-[60px] md:h-[102px] bg-[#1F120D] rounded-[3px] overflow-hidden border border-[#C69B59]/45 relative">
            <img
              src={url}
              alt=""
              loading="lazy"
              className="w-full h-full object-cover"
              style={{
                objectPosition: 'center top',
                filter: 'sepia(0.82) saturate(0.88) contrast(1.06)',
              }}
            />
            <div className="absolute inset-0 bg-[#E8A33D]/12 mix-blend-color pointer-events-none" />
          </div>

          {/* Bottom Sprocket Rail + Even Frame Code */}
          <div className="flex items-center justify-between px-1 gap-1">
            <span className="w-[7px] md:w-[11px] h-[5px] md:h-[8px] rounded-[1.5px] bg-[#FAF6EE]/90" />
            <span className="text-[6px] md:text-[8px] font-mono font-semibold tracking-wider text-[#F5EBDD]/90 whitespace-nowrap leading-none">
              35MM · {String(11 + idx).padStart(2, '0')}A
            </span>
            <span className="w-[7px] md:w-[11px] h-[5px] md:h-[8px] rounded-[1.5px] bg-[#FAF6EE]/90" />
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none w-full h-full bg-[#FAF6EE]"
      aria-hidden="true"
    >
      {/* =====================================================================
          DEPTH LAYER 1 (FAR): WARM SAFFRON PROJECTOR BEAMS & RADIAL GLOW
          ===================================================================== */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className={`absolute -top-12 -right-16 w-[640px] sm:w-[920px] lg:w-[1200px] h-[780px] sm:h-[920px] origin-top-right ${
            reducedMotion ? 'opacity-75' : 'animate-projector-flicker'
          }`}
          style={{
            background:
              'conic-gradient(from 225deg at 96% 0%, rgba(232, 163, 61, 0.20) 0deg, rgba(245, 235, 221, 0.14) 24deg, rgba(232, 163, 61, 0.04) 48deg, transparent 62deg)',
            filter: 'blur(28px)',
            animationPlayState: animPlayState,
            transform: reducedMotion ? 'none' : `translate3d(${-mouseOffset.x * 0.08}px, ${mouseOffset.y * 0.06}px, 0)`,
          }}
        />

        <div
          className={`absolute -top-16 -left-12 w-[520px] sm:w-[740px] h-[680px] origin-top-left ${
            reducedMotion ? 'opacity-60' : 'animate-spotlight-left'
          }`}
          style={{
            background:
              'conic-gradient(from 125deg at 4% 0%, rgba(232, 163, 61, 0.13) 0deg, rgba(227, 211, 174, 0.07) 22deg, transparent 48deg)',
            filter: 'blur(34px)',
            animationPlayState: animPlayState,
            transform: reducedMotion ? 'none' : `translate3d(${mouseOffset.x * 0.08}px, ${mouseOffset.y * 0.06}px, 0)`,
          }}
        />

        <div
          className="absolute top-[24%] left-1/2 -translate-x-1/2 w-[680px] sm:w-[960px] h-[460px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(232, 163, 61, 0.14) 0%, rgba(232, 163, 61, 0.04) 52%, rgba(250, 246, 238, 0) 74%)',
            filter: 'blur(36px)',
          }}
        />
      </div>

      {/* Floating Dust Particles */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none opacity-85" />

      {/* =====================================================================
          DEPTH LAYER 2 (MIDDLE): STRAIGHT HORIZONTAL CONTINUOUS 35MM FILM STRIP
          - Top clearance: 24px below navbar (top-6)
          - Fixed height: 94px (<768px mobile, ~40% smaller), 156px (>=768px)
          - Perfectly straight (0 deg), continuous dark-sepia band, smooth edges
          ===================================================================== */}
      <div
        className={`absolute top-6 left-0 right-0 h-[94px] md:h-[156px] overflow-hidden pointer-events-none ${
          reducedMotion ? 'opacity-40' : 'animate-film-flicker'
        }`}
        style={{
          animationPlayState: animPlayState,
          maskImage:
            'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 2%, rgba(0,0,0,1) 16%, rgba(0,0,0,1) 84%, rgba(0,0,0,0) 98%, rgba(0,0,0,0) 100%)',
          WebkitMaskImage:
            'linear-gradient(to right, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 2%, rgba(0,0,0,1) 16%, rgba(0,0,0,1) 84%, rgba(0,0,0,0) 98%, rgba(0,0,0,0) 100%)',
        }}
      >
        <div className="w-full h-full bg-[#3A2218] border-y border-[#8C6239]/55 flex items-stretch overflow-hidden">
          <div
            className={`flex items-stretch w-max ${reducedMotion ? '' : 'animate-film-marquee'}`}
            style={{ animationPlayState: animPlayState }}
          >
            {renderFilmTrack('track-a')}
            {renderFilmTrack('track-b')}
          </div>
        </div>
      </div>

      {/* =====================================================================
          DEPTH LAYER 3 (NEAR): CLEAR MARGIN PROPS (XL+ SCREENS ONLY SO ZERO OVERLAP)
          At xl (1280px+), max-w-4xl search card leaves 192px+ margins on left & right.
          Every prop sits completely clear of strip (top >= 224px), card, and bottom edge.
          ===================================================================== */}
      {/* (A) Theatre Masks — Upper Left Margin, Below Horizontal Film Strip */}
      <div
        className="hidden xl:block absolute left-8 2xl:left-12 top-[210px] w-32 2xl:w-40 h-28 2xl:h-36 pointer-events-none transition-transform duration-700 ease-out"
        style={{
          opacity: 0.48,
          filter: 'drop-shadow(0 8px 18px rgba(91, 26, 36, 0.12))',
          transform: reducedMotion
            ? 'none'
            : `translate3d(${mouseOffset.x * 0.28}px, ${mouseOffset.y * 0.18}px, 0)`,
        }}
      >
        <svg viewBox="0 0 140 110" fill="none" stroke="#5B1A24" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
          <path d="M25 30 C25 12 65 12 65 30 C65 60 55 78 45 78 C35 78 25 60 25 30 Z" fill="#FFFBF3" stroke="#5B1A24" strokeWidth="2.6" />
          <path d="M34 32 Q40 27 44 32 M47 32 Q51 27 57 32" stroke="#B45F0A" strokeWidth="2" />
          <circle cx="39" cy="38" r="2.8" fill="#5B1A24" />
          <circle cx="52" cy="38" r="2.8" fill="#5B1A24" />
          <path d="M34 52 Q45 68 56 52" stroke="#B45F0A" strokeWidth="2.4" />

          <path d="M72 40 C72 22 112 22 112 40 C112 70 102 88 92 88 C82 88 72 70 72 40 Z" fill="#FFFBF3" stroke="#5B1A24" strokeWidth="2.6" />
          <path d="M81 42 Q86 37 90 42 M94 42 Q98 37 103 42" stroke="#B45F0A" strokeWidth="2" />
          <circle cx="85" cy="48" r="2.8" fill="#5B1A24" />
          <circle cx="99" cy="48" r="2.8" fill="#5B1A24" />
          <path d="M82 70 Q92 56 102 70" stroke="#B45F0A" strokeWidth="2.4" />
        </svg>
      </div>

      {/* (B) Vintage 35mm Camera on Tripod — Left Margin Next to Card, Uncropped Above Fold */}
      <div
        className={`hidden xl:block absolute left-6 2xl:left-12 top-[450px] w-40 2xl:w-48 h-48 2xl:h-60 pointer-events-none transition-transform duration-700 ease-out ${
          reducedMotion ? '' : 'animate-camera-breathing'
        }`}
        style={{
          opacity: 0.56,
          animationPlayState: animPlayState,
          filter: 'drop-shadow(0 12px 24px rgba(91, 26, 36, 0.14))',
          transform: reducedMotion
            ? 'none'
            : `translate3d(${mouseOffset.x * 0.34}px, ${mouseOffset.y * 0.22}px, 0)`,
        }}
      >
        <svg viewBox="0 0 240 280" fill="none" stroke="#5B1A24" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full overflow-visible">
          <g transform="translate(68, 50)">
            <g className={reducedMotion ? '' : 'animate-film-reel'} style={{ animationPlayState: animPlayState, transformBox: 'fill-box', transformOrigin: 'center center' }}>
              <circle cx="0" cy="0" r="28" stroke="#5B1A24" strokeWidth="2.8" fill="#FFFBF3" />
              <circle cx="0" cy="0" r="8" stroke="#B45F0A" strokeWidth="2" fill="rgba(232, 163, 61, 0.28)" />
              <line x1="-28" y1="0" x2="28" y2="0" stroke="#B45F0A" strokeWidth="1.8" />
              <line x1="0" y1="-28" x2="0" y2="28" stroke="#B45F0A" strokeWidth="1.8" />
              <circle cx="-14" cy="-14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
              <circle cx="14" cy="-14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
              <circle cx="-14" cy="14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
              <circle cx="14" cy="14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
            </g>
          </g>

          <g transform="translate(126, 50)">
            <g className={reducedMotion ? '' : 'animate-film-reel'} style={{ animationPlayState: animPlayState, transformBox: 'fill-box', transformOrigin: 'center center' }}>
              <circle cx="0" cy="0" r="28" stroke="#5B1A24" strokeWidth="2.8" fill="#FFFBF3" />
              <circle cx="0" cy="0" r="8" stroke="#B45F0A" strokeWidth="2" fill="rgba(232, 163, 61, 0.28)" />
              <line x1="-28" y1="0" x2="28" y2="0" stroke="#B45F0A" strokeWidth="1.8" />
              <line x1="0" y1="-28" x2="0" y2="28" stroke="#B45F0A" strokeWidth="1.8" />
              <circle cx="-14" cy="-14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
              <circle cx="14" cy="-14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
              <circle cx="-14" cy="14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
              <circle cx="14" cy="14" r="4.5" stroke="#5B1A24" strokeWidth="1.6" fill="#FAF6EE" />
            </g>
          </g>

          <path d="M40 76 Q93 68 146 76 L146 92 L40 92 Z" fill="#5B1A24" stroke="#5B1A24" strokeWidth="2.5" />
          <rect x="42" y="92" width="102" height="64" rx="6" fill="#FFFBF3" stroke="#5B1A24" strokeWidth="2.8" />
          <rect x="52" y="102" width="40" height="42" rx="4" stroke="#B45F0A" strokeWidth="1.8" fill="rgba(232, 163, 61, 0.1)" />
          <circle cx="72" cy="123" r="5" stroke="#5B1A24" strokeWidth="1.8" fill="#FFFBF3" />
          <line x1="104" y1="104" x2="134" y2="104" stroke="#B45F0A" strokeWidth="2" />
          <line x1="104" y1="114" x2="128" y2="114" stroke="#B45F0A" strokeWidth="2" />
          <path d="M144 116 L154 116 L154 132 L160 132" stroke="#5B1A24" strokeWidth="2.5" />
          <circle cx="160" cy="132" r="3" fill="#B45F0A" />
          <path d="M42 108 L18 96 L18 144 L42 136 Z" fill="rgba(232, 163, 61, 0.22)" stroke="#5B1A24" strokeWidth="2.8" />
          <path d="M120 92 L124 78 L148 78 L148 88" stroke="#5B1A24" strokeWidth="2" fill="#FAF6EE" />
          <circle cx="152" cy="83" r="4.5" stroke="#5B1A24" strokeWidth="2" fill="#B45F0A" />
          <circle cx="34" cy="98" r="4.5" fill="#EF4444" stroke="#991B1B" strokeWidth="1" className={reducedMotion ? '' : 'animate-tally-blink'} style={{ animationPlayState: animPlayState }} />
          <rect x="78" y="156" width="32" height="14" rx="3" fill="#5B1A24" stroke="#5B1A24" />
          <line x1="110" y1="162" x2="138" y2="174" stroke="#B45F0A" strokeWidth="2.8" />
          <circle cx="140" cy="175" r="3.5" fill="#B45F0A" />
          <line x1="94" y1="170" x2="94" y2="255" stroke="#5B1A24" strokeWidth="2.8" />
          <line x1="88" y1="170" x2="46" y2="255" stroke="#5B1A24" strokeWidth="3" />
          <line x1="100" y1="170" x2="142" y2="255" stroke="#5B1A24" strokeWidth="3" />
          <line x1="62" y1="222" x2="126" y2="222" stroke="#B45F0A" strokeWidth="2" />
        </svg>
      </div>

      {/* (C) Crisp Cream & Black Clapperboard — Right Margin, >=32px Clearance, Clear of Halo */}
      <div
        className="hidden xl:block absolute right-8 2xl:right-12 top-[202px] w-36 2xl:w-44 h-36 2xl:h-44 pointer-events-none transition-transform duration-700 ease-out"
        style={{
          opacity: 0.90,
          filter: 'drop-shadow(0 12px 24px rgba(28, 25, 23, 0.14))',
          transform: reducedMotion
            ? 'none'
            : `translate3d(${-mouseOffset.x * 0.30}px, ${mouseOffset.y * 0.20}px, 0)`,
        }}
      >
        <svg viewBox="0 0 160 160" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full overflow-visible">
          {/* Crisp Black Slate Body with Cream/Gold Border */}
          <rect x="14" y="44" width="132" height="98" rx="6" fill="#1C1917" stroke="#FAF6EE" strokeWidth="2.4" />
          <rect x="17" y="47" width="126" height="92" rx="4" fill="none" stroke="#E8A33D" strokeWidth="1" opacity="0.6" />

          {/* Clean Slate Grid */}
          <line x1="16" y1="80" x2="144" y2="80" stroke="#FAF6EE" strokeWidth="1.2" opacity="0.5" />
          <line x1="66" y1="80" x2="66" y2="140" stroke="#FAF6EE" strokeWidth="1.2" opacity="0.5" />
          <line x1="106" y1="80" x2="106" y2="140" stroke="#FAF6EE" strokeWidth="1.2" opacity="0.5" />

          {/* Sharp Chalk Text Inside Safe Padding */}
          <text x="22" y="61" fill="#FAF6EE" fontSize="10.5" fontFamily="Fraunces, Georgia, serif" fontWeight="bold" letterSpacing="0.5">
            ARTISTHUB
          </text>
          <text x="22" y="73" fill="#E8A33D" fontSize="6.6" fontFamily="monospace" fontWeight="bold" letterSpacing="0.7">
            ROLL CAMERA... ACTION
          </text>

          <text x="24" y="95" fill="#FAF6EE" fontSize="7.5" fontFamily="monospace" opacity="0.85">SCENE</text>
          <text x="34" y="124" fill="#E8A33D" fontSize="22" fontFamily="Fraunces, Georgia, serif" fontWeight="bold">1</text>

          <text x="74" y="95" fill="#FAF6EE" fontSize="7.5" fontFamily="monospace" opacity="0.85">TAKE</text>
          <text x="82" y="124" fill="#FAF6EE" fontSize="22" fontFamily="Fraunces, Georgia, serif" fontWeight="bold">4</text>

          <text x="113" y="95" fill="#FAF6EE" fontSize="7.5" fontFamily="monospace" opacity="0.85">SYNC</text>
          <text x="113" y="122" fill="#FAF6EE" fontSize="11.5" fontFamily="sans-serif" fontWeight="bold">MOS</text>

          {/* Cream & Black Striped Clapper Arm (Clap every 8s) */}
          <g className={reducedMotion ? '' : 'animate-clapper-clap'} style={{ animationPlayState: animPlayState }}>
            <rect x="12" y="18" width="136" height="22" rx="3" fill="#1C1917" stroke="#FAF6EE" strokeWidth="2.2" />
            <path d="M26 19 L40 39 M50 19 L64 39 M74 19 L88 39 M98 19 L112 39 M122 19 L136 39" stroke="#FAF6EE" strokeWidth="4.2" />
            <circle cx="18" cy="29" r="3.5" fill="#E8A33D" stroke="#1C1917" strokeWidth="1.5" />
          </g>
        </svg>
      </div>

      {/* (D) Director's Megaphone — Right Margin Next to Card, Uncropped */}
      <div
        className="hidden xl:block absolute right-8 2xl:right-12 top-[490px] w-32 2xl:w-36 h-32 2xl:h-36 pointer-events-none transition-transform duration-700 ease-out"
        style={{
          opacity: 0.48,
          filter: 'drop-shadow(0 10px 20px rgba(91, 26, 36, 0.12))',
          transform: reducedMotion
            ? 'none'
            : `translate3d(${-mouseOffset.x * 0.28}px, ${-mouseOffset.y * 0.18}px, 0)`,
        }}
      >
        <svg viewBox="0 0 120 120" fill="none" stroke="#5B1A24" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
          <path d="M40 50 L95 24 L95 96 L40 70 Z" fill="rgba(232, 163, 61, 0.16)" />
          <ellipse cx="95" cy="60" rx="6.5" ry="36" stroke="#B45F0A" strokeWidth="2.8" fill="#FFFBF3" />
          <ellipse cx="40" cy="60" rx="4" ry="10" stroke="#5B1A24" strokeWidth="2.4" fill="#FAF6EE" />
          <path d="M36 55 L24 55 L24 65 L36 65" stroke="#5B1A24" strokeWidth="2" />
          <path d="M54 65 C54 84 72 84 72 65" stroke="#B45F0A" strokeWidth="2.8" />
        </svg>
      </div>

      {/* Faint Warm Sepia Paper Grain Overlay (~0.03 opacity) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none mix-blend-overlay" style={{ opacity: 0.03 }}>
        <filter id="polishedFilmGrain">
          <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
          <feColorMatrix type="matrix" values="0.9 0 0 0 0.1  0 0.85 0 0 0.08  0 0 0.7 0 0.05  0 0 0 1 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#polishedFilmGrain)" />
      </svg>
    </div>
  );
};
