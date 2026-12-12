import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import ArrowBox from './ArrowBox';
import { EASE_OUT } from './constants';

export default function CtaButton({
  to = '/login',
  label = 'Book Appointment',
  started = true,
  reducedMotion = false,
  delay = 2.34,
}) {
  const [introFinished, setIntroFinished] = useState(false);
  const navigate = useNavigate();

  const handleClick = (e) => {
    if (
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey &&
      e.button === 0
    ) {
      e.preventDefault();
      navigate(to);
    }
  };

  return (
    <motion.a
      href={to}
      onClick={handleClick}
      className="sv-cta sv-fade"
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      animate={
        reducedMotion
          ? { opacity: 1, y: 0 }
          : started
          ? { opacity: 1, y: 0 }
          : { opacity: 0, y: 14 }
      }
      transition={
        introFinished || reducedMotion
          ? { duration: 0.5, ease: EASE_OUT }
          : { delay, duration: 0.8, ease: EASE_OUT }
      }
      onAnimationComplete={() => {
        if (started && !introFinished) {
          setIntroFinished(true);
        }
      }}
      whileHover={
        reducedMotion
          ? undefined
          : {
              y: -2,
              transition: { duration: 0.5, ease: EASE_OUT },
            }
      }
    >
      <span>{label}</span>
      <ArrowBox stroke="#1d110a" />
    </motion.a>
  );
}
