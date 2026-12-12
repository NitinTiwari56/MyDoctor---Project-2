import React, { useId } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EASE_OUT } from './constants';

export function SolvaneLogoMark({
  className = 'sv-logo-mark',
  fill = '#fbeee3',
  style,
}) {
  const rawId = useId();
  const maskId = `md-cross-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <mask id={maskId}>
          {/* Medical + cross silhouette */}
          <path
            d="M25 4H39A5 5 0 0 1 44 9V20H55A5 5 0 0 1 60 25V39A5 5 0 0 1 55 44H44V55A5 5 0 0 1 39 60H25A5 5 0 0 1 20 55V44H9A5 5 0 0 1 4 39V25A5 5 0 0 1 9 20H20V9A5 5 0 0 1 25 4Z"
            fill="#ffffff"
          />
          {/* Knocked-out 'M' inside left half of + horizontal bar */}
          <path
            d="M12.2 39.5V24.5L21.2 34.2L30.2 24.5V39.5"
            fill="none"
            stroke="#000000"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Knocked-out 'D' inside right half of + horizontal bar */}
          <path
            d="M37.5 24.5V39.5H44A7.5 7.5 0 0 0 44 24.5Z"
            fill="none"
            stroke="#000000"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
      </defs>

      <rect
        width="64"
        height="64"
        fill={fill}
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}

export default function SolvaneLogo({
  to = '/',
  brandName = 'MyDoctor',
  started = true,
  reducedMotion = false,
  delay = 1.7,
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
    <motion.a
      href={to}
      onClick={handleClick}
      className="sv-logo sv-fade"
      aria-label={`${brandName} home`}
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
      <SolvaneLogoMark />
      <span>{brandName}</span>
    </motion.a>
  );
}
