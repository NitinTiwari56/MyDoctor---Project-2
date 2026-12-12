import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function ArrowBox({
  as = 'span',
  to,
  ariaLabel,
  stroke = '#fbeee3',
  className = '',
}) {
  const navigate = useNavigate();

  const icon = (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M6 14 14 6M7 6h7v7"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (as === 'a' && to) {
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
      <a
        href={to}
        onClick={handleClick}
        className={`sv-sq ${className}`.trim()}
        aria-label={ariaLabel}
      >
        {icon}
      </a>
    );
  }

  return (
    <span className={`sv-sq ${className}`.trim()} aria-hidden="true">
      {icon}
    </span>
  );
}
