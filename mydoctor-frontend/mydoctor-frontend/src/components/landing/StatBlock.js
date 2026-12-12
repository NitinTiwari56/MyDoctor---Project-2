import React from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT } from './constants';

export default function StatBlock({
  variant = 's1',
  value,
  label,
  line1,
  line2,
  started = true,
  reducedMotion = false,
  delay = 2.02,
}) {
  return (
    <motion.div
      className={`sv-stat ${variant} sv-fade`.trim()}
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
      <b>{value}</b>
      <small>{label}</small>
      <p>
        {line1}
        <br />
        {line2}
      </p>
    </motion.div>
  );
}
