import React from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import BackgroundHelixVideo from '../landing/BackgroundHelixVideo';
import { SolvaneLogoMark } from '../landing/SolvaneLogo';
import { EASE_OUT } from '../landing/constants';
import '../landing/SolvaneHero.css';
import './AuthGlass.css';

export default function AuthGlassLayout({
  mode = 'login',
  wide = false,
  children,
}) {
  const reducedMotion = Boolean(useReducedMotion());

  return (
    <div className="ag-stage">
      {/* Seamless cracking DNA helix background from landing page */}
      <BackgroundHelixVideo started={true} reducedMotion={reducedMotion} />
      <div className="ag-veil" aria-hidden="true" />

      {/* Top-left difference-blend MyDoctor logo */}
      <Link to="/" className="ag-topbar-logo" aria-label="MyDoctor home">
        <SolvaneLogoMark />
        <span>MyDoctor</span>
      </Link>

      {/* Top-right frosted glass Back to Home button */}
      <Link to="/" className="ag-back-pill">
        <span aria-hidden="true">←</span>
        <span>Home</span>
      </Link>

      {/* Centered Frosted Glass Window */}
      <motion.div
        className={`ag-window ${wide ? 'wide' : ''}`.trim()}
        initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.65, ease: EASE_OUT }}
      >
        <div className="ag-tabs" role="tablist" aria-label="Authentication mode">
          <Link
            to="/login"
            role="tab"
            aria-selected={mode === 'login'}
            className={`ag-tab ${mode === 'login' ? 'active' : ''}`.trim()}
          >
            Sign In
          </Link>
          <Link
            to="/register"
            role="tab"
            aria-selected={mode === 'register'}
            className={`ag-tab ${mode === 'register' ? 'active' : ''}`.trim()}
          >
            Sign Up
          </Link>
        </div>

        {children}
      </motion.div>
    </div>
  );
}
