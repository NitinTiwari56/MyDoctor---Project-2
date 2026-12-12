import React from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT, SOLVANE_ASSETS } from './constants';

export default function DuoPhotoCard({
  photoSheetUrl = SOLVANE_ASSETS.photoSheetUrl,
  ariaLabel = 'Smiling couple',
  started = true,
  reducedMotion = false,
  delay = 1.94,
}) {
  return (
    <motion.div
      className="sv-duo-card sv-fade"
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
      <div
        className="sv-ph duo"
        role="img"
        aria-label={ariaLabel}
        style={{ backgroundImage: `url("${photoSheetUrl}")` }}
      />
    </motion.div>
  );
}
