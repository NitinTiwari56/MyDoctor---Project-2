import React, { useEffect, useRef, useState } from 'react';
import { animate } from 'framer-motion';
import { SOLVANE_ASSETS } from './constants';

const FADE_SECONDS = 1.2;

export default function BackgroundHelixVideo({
  started = false,
  reducedMotion = false,
  videoUrl = SOLVANE_ASSETS.videoUrl,
  posterUrl = SOLVANE_ASSETS.posterUrl,
}) {
  const vid1Ref = useRef(null);
  const vid2Ref = useRef(null);
  const [vid1Loaded, setVid1Loaded] = useState(false);

  useEffect(() => {
    if (reducedMotion || !started) return undefined;

    let mounted = true;
    let rafId = null;
    let fadeControls = null;

    const startCrossfadeLoop = (firstVid, secondVid) => {
      let cur = firstVid;
      let nxt = secondVid;
      let busy = false;

      const tick = () => {
        if (!mounted) return;

        if (
          !busy &&
          cur &&
          nxt &&
          cur.duration &&
          Number.isFinite(cur.duration) &&
          cur.currentTime >= cur.duration - FADE_SECONDS
        ) {
          busy = true;

          if (fadeControls) {
            fadeControls.stop();
            fadeControls = null;
          }

          // Disable CSS transition during programmatic crossfade swaps
          nxt.style.transition = 'none';
          cur.style.transition = 'none';
          nxt.style.opacity = '0';
          nxt.currentTime = 0;
          nxt.style.zIndex = '2';
          cur.style.zIndex = '1';

          const playPromise = nxt.play();
          const runFade = () => {
            if (!mounted) return;
            fadeControls = animate(
              nxt,
              { opacity: [0, 1] },
              {
                duration: FADE_SECONDS,
                ease: 'easeInOut',
                onComplete: () => {
                  if (!mounted) return;
                  nxt.style.opacity = '1';
                  cur.pause();
                  const prev = cur;
                  cur = nxt;
                  nxt = prev;
                  busy = false;
                },
              }
            );
          };

          if (playPromise && typeof playPromise.then === 'function') {
            playPromise.then(runFade).catch(() => {
              busy = false;
            });
          } else {
            runFade();
          }
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    };

    const timerId = setTimeout(() => {
      if (!mounted) return;
      const vid1 = vid1Ref.current;
      const vid2 = vid2Ref.current;
      if (!vid1 || !vid2) return;

      const p = vid1.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (!mounted) return;
          setVid1Loaded(true);
          startCrossfadeLoop(vid1, vid2);
        }).catch(() => {
          // Autoplay blocked fallback: poster plate remains seamlessly visible
        });
      } else {
        setVid1Loaded(true);
        startCrossfadeLoop(vid1, vid2);
      }
    }, 1050);

    return () => {
      mounted = false;
      clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
      if (fadeControls) fadeControls.stop();
    };
  }, [started, reducedMotion]);

  return (
    <>
      <div
        className="sv-bg"
        style={{ backgroundImage: `url("${posterUrl}")` }}
      >
        <video
          ref={vid1Ref}
          id="vid"
          className={`sv-vid ${!reducedMotion && vid1Loaded ? 'on' : ''}`.trim()}
          src={videoUrl}
          crossOrigin="anonymous"
          muted
          playsInline
          preload="auto"
          onLoadedData={() => {
            if (!reducedMotion) setVid1Loaded(true);
          }}
        />
        <video
          ref={vid2Ref}
          id="vid2"
          className="sv-vid sv-vid2"
          src={videoUrl}
          crossOrigin="anonymous"
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          style={{ transition: 'none' }}
        />
      </div>
      <div className="sv-shade" aria-hidden="true" />
    </>
  );
}
