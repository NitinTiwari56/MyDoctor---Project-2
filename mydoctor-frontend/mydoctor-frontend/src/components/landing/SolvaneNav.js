import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EASE_OUT } from './constants';

export default function SolvaneNav({
  to = '/login',
  label = 'Sign In / Sign Up',
  started = true,
  reducedMotion = false,
  delay = 1.78,
}) {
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
    <motion.nav
      className="sv-nav sv-fade"
      aria-label="Account navigation"
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      animate={
        reducedMotion
          ? { opacity: 1, y: 0 }
          : started
          ? { opacity: 1, y: 0 }
          : { opacity: 0, y: 14 }
      }
      transition={{ delay, duration: 0.8, ease: EASE_OUT }}
    >
      <a href={to} onClick={handleClick} className="sv-nav-auth">
        {label}
      </a>
    </motion.nav>
  );
}
