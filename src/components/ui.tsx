import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';

export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="22" stroke="currentColor" strokeOpacity="0.34" strokeWidth="1.2" />
      <circle cx="24" cy="24" r="16.5" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M24 7.5 34 24 24 40.5 14 24Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M24 14.5 29.4 24 24 33.5 18.6 24Z" fill="currentColor" fillOpacity="0.92" />
      <circle cx="24" cy="24" r="2.5" fill="#d9a441" />
    </svg>
  );
}

const RINGS = [
  'M64 402 C88 282 196 180 330 176 C460 172 584 242 650 352 C710 452 668 584 544 648 C424 710 268 680 166 590 C108 540 70 478 64 402 Z',
  'M118 400 C138 306 228 226 334 222 C440 218 536 278 588 362 C636 440 600 544 504 594 C410 642 286 618 206 548 C154 504 124 456 118 400 Z',
  'M172 398 C188 326 262 264 342 262 C420 260 494 306 532 370 C566 428 538 506 464 544 C390 582 300 562 240 510 C198 476 176 440 172 398 Z',
  'M228 396 C240 344 292 302 350 300 C404 298 456 332 482 378 C504 420 482 472 428 498 C374 524 308 512 268 474 C242 450 226 424 228 396 Z',
  'M282 394 C290 360 322 336 356 334 C390 332 420 352 434 380 C446 406 432 438 400 452 C368 466 330 458 306 436 C292 422 280 408 282 394 Z',
  'M340 388 C346 372 364 360 382 362 C398 364 410 376 408 392 C406 408 392 418 376 416 C360 414 346 402 340 388 Z',
];

export function Contours({ className = '', animated = true }: { className?: string; animated?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <svg className={className} viewBox="0 0 760 800" fill="none" aria-hidden="true">
      {RINGS.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          stroke="currentColor"
          strokeWidth={i === 0 ? 1.4 : 1}
          strokeOpacity={0.9 - i * 0.09}
          initial={animated && !reduce ? { pathLength: 0, opacity: 0 } : false}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 2.4, delay: 0.15 + i * 0.14, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </svg>
  );
}

export function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });
  return <motion.div className="scroll-progress" style={{ scaleX }} aria-hidden="true" />;
}

