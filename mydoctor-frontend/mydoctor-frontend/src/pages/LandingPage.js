import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import BackgroundHelixVideo from '../components/landing/BackgroundHelixVideo';
import SolvaneLoader from '../components/landing/SolvaneLoader';
import SolvaneLogo from '../components/landing/SolvaneLogo';
import SolvaneNav from '../components/landing/SolvaneNav';
import MaskedHeadline from '../components/landing/MaskedHeadline';
import DuoPhotoCard from '../components/landing/DuoPhotoCard';
import StatBlock from '../components/landing/StatBlock';
import CtaButton from '../components/landing/CtaButton';
import {
  EASE_IO,
  EASE_OUT,
  getStaggerDelay,
} from '../components/landing/constants';
import '../components/landing/SolvaneHero.css';

function getInitialReducedMotion() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export default function LandingPage() {
  const framerReducedMotion = useReducedMotion();
  const reducedMotion = Boolean(framerReducedMotion || getInitialReducedMotion());

  const [started, setStarted] = useState(reducedMotion);

  // Scope body overflow:hidden & stage background strictly while hero is mounted
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevBg = document.body.style.backgroundColor;
    document.body.style.overflow = 'hidden';
    document.body.style.backgroundColor = '#150a05';

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.backgroundColor = prevBg;
    };
  }, []);

  // Wait for document.fonts.ready raced against 1200ms, with a 2500ms failsafe
  useEffect(() => {
    if (reducedMotion) {
      setStarted(true);
      return undefined;
    }

    let didStart = false;
    const triggerStart = () => {
      if (!didStart) {
        didStart = true;
        setStarted(true);
      }
    };

    const raceTimeout = new Promise((resolve) => setTimeout(resolve, 1200));
    const fontsReady =
      typeof document !== 'undefined' &&
      document.fonts &&
      document.fonts.ready
        ? document.fonts.ready
        : Promise.resolve();

    Promise.race([fontsReady, raceTimeout]).then(triggerStart);
    const failsafeId = setTimeout(triggerStart, 2500);

    return () => {
      didStart = true;
      clearTimeout(failsafeId);
    };
  }, [reducedMotion]);

  return (
    <>
      <main className="sv-hero">
        {/* Layer 0 & 1: Poster plate, dual crossfading helix videos, and bottom vignette shade */}
        <BackgroundHelixVideo
          started={started}
          reducedMotion={reducedMotion}
        />

        {/* Layer 5: Top-left difference-blended MyDoctor logo (stagger index 0 -> 1700ms) */}
        <SolvaneLogo
          to="/"
          brandName="MyDoctor"
          started={started}
          reducedMotion={reducedMotion}
          delay={getStaggerDelay(0)}
        />

        {/* Layer 5: Top-right Sign In / Sign Up pill -> /login (stagger index 1 -> 1780ms) */}
        <SolvaneNav
          to="/login"
          label="Sign In / Sign Up"
          started={started}
          reducedMotion={reducedMotion}
          delay={getStaggerDelay(1)}
        />

        {/* Layer 3: Difference-blended 3-line MyDoctor headline with rising word masks */}
        <MaskedHeadline
          started={started}
          reducedMotion={reducedMotion}
        />

        {/* Layer 3: Hairline divider drawing left-to-right (delay 2050ms, duration 900ms) */}
        <motion.div
          className="sv-rule"
          aria-hidden="true"
          initial={reducedMotion ? false : { scaleX: 0 }}
          animate={
            reducedMotion
              ? { scaleX: 1 }
              : started
              ? { scaleX: 1 }
              : { scaleX: 0 }
          }
          transition={{
            delay: 2.05,
            duration: 0.9,
            ease: EASE_IO,
          }}
        />

        {/* Layer 4: Bottom row — Patient photo card (stagger index 2) */}
        <DuoPhotoCard
          ariaLabel="Healthy MyDoctor patients"
          started={started}
          reducedMotion={reducedMotion}
          delay={getStaggerDelay(2)}
        />

        {/* Layer 4: Stat block 1 — 24/7 AI CLINICAL TRIAGE (stagger index 3) */}
        <StatBlock
          variant="s1"
          value="24/7"
          label="AI CLINICAL TRIAGE"
          line1="Smart symptom checks,"
          line2="matched specialists."
          started={started}
          reducedMotion={reducedMotion}
          delay={getStaggerDelay(3)}
        />

        {/* Layer 4: Vertical separator (stagger index 4) */}
        <motion.div
          className="sv-vsep sv-fade"
          aria-hidden="true"
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={
            reducedMotion
              ? { opacity: 1, y: 0 }
              : started
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 14 }
          }
          transition={{
            delay: getStaggerDelay(4),
            duration: 0.8,
            ease: EASE_OUT,
          }}
        />

        {/* Layer 4: Stat block 2 — 100% VERIFIED DOCTORS (stagger index 5) */}
        <StatBlock
          variant="s2"
          value="100%"
          label="VERIFIED DOCTORS"
          line1="Clinic appointments &"
          line2="doorstep home visits."
          started={started}
          reducedMotion={reducedMotion}
          delay={getStaggerDelay(5)}
        />

        {/* Layer 4: Body copy (stagger index 6) */}
        <motion.p
          className="sv-copy sv-fade"
          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
          animate={
            reducedMotion
              ? { opacity: 1, y: 0 }
              : started
              ? { opacity: 1, y: 0 }
              : { opacity: 0, y: 14 }
          }
          transition={{
            delay: getStaggerDelay(6),
            duration: 0.8,
            ease: EASE_OUT,
          }}
        >
          <u>Book verified doctors and home visits</u> with AI-guided triage and
          instant slot scheduling.
        </motion.p>

        {/* Layer 4: Cream Book Appointment CTA -> /login (stagger index 7) */}
        <CtaButton
          to="/login"
          label="Book Appointment"
          started={started}
          reducedMotion={reducedMotion}
          delay={getStaggerDelay(7)}
        />
      </main>

      {/* Layer 20: Fixed Intro Loader outside .sv-hero */}
      <SolvaneLoader
        brandName="MyDoctor"
        started={started}
        reducedMotion={reducedMotion}
      />
    </>
  );
}
