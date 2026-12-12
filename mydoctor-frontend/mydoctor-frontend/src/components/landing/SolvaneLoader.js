import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { SolvaneLogoMark } from './SolvaneLogo';
import { EASE_IO } from './constants';

export default function SolvaneLoader({
  brandName = 'MyDoctor',
  started = false,
  reducedMotion = false,
}) {
  const [removed, setRemoved] = useState(false);

  if (reducedMotion || removed) {
    return null;
  }

  return (
    <motion.div
      className="sv-loader"
      aria-hidden="true"
      initial={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      animate={
        started
          ? { clipPath: 'inset(100% 0% 0% 0%)' }
          : { clipPath: 'inset(0% 0% 0% 0%)' }
      }
      transition={{
        delay: 1.05,
        duration: 0.6,
        ease: EASE_IO,
      }}
      onAnimationComplete={() => {
        if (started) {
          setRemoved(true);
        }
      }}
    >
      <SolvaneLogoMark className="sv-loader-spinner" />
      <span className="sv-loader-word">{brandName}</span>
    </motion.div>
  );
}
