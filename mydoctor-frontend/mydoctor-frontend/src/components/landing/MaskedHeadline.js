import React from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT, WORD_DELAYS } from './constants';

const DEFAULT_LINES = [
  { className: 'sv-ln sv-ln1', words: ['Intelligent'] },
  { className: 'sv-ln sv-ln2', words: ['Medical', 'Care', 'Built', 'For'] },
  { className: 'sv-ln sv-ln3', words: ['Every', 'Life.'] },
];

export default function MaskedHeadline({
  lines = DEFAULT_LINES,
  ariaLabel = 'Intelligent Medical Care Built For Every Life.',
  started = true,
  reducedMotion = false,
}) {
  let wordIndex = 0;

  return (
    <h1 className="sv-head" aria-label={ariaLabel}>
      {lines.map((line, lineIdx) => (
        <span key={lineIdx} className={line.className} aria-hidden="true">
          {line.words.map((word, wIdx) => {
            const currentWordIdx = wordIndex++;
            const delay =
              WORD_DELAYS[currentWordIdx] !== undefined
                ? WORD_DELAYS[currentWordIdx]
                : 1.45 + currentWordIdx * 0.18;

            return (
              <React.Fragment key={word}>
                {wIdx > 0 && <span className="sv-sp" />}
                <span className="sv-w">
                  <motion.span
                    className="sv-w-inner"
                    initial={reducedMotion ? false : { y: '112%' }}
                    animate={
                      reducedMotion
                        ? { y: '0%' }
                        : started
                        ? { y: '0%' }
                        : { y: '112%' }
                    }
                    transition={{
                      delay,
                      duration: 0.7,
                      ease: EASE_OUT,
                    }}
                  >
                    {word}
                  </motion.span>
                </span>
              </React.Fragment>
            );
          })}
        </span>
      ))}
    </h1>
  );
}
