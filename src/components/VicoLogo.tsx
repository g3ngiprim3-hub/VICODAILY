import React from 'react';

interface VicoLogoProps {
  size?: number;
  className?: string;
}

export const VicoLogo: React.FC<VicoLogoProps> = ({ size = 34, className = '' }) => (
  <span className={`vico-logo-interactive shrink-0 ${className}`}>
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="vicoBg" x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="55%" stopColor="#1e3a8a" />
          <stop offset="100%" stopColor="#0891b2" />
        </linearGradient>
        <linearGradient id="vicoTop" x1="16" y1="12" x2="48" y2="28" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a5f3fc" />
          <stop offset="100%" stopColor="#818cf8" />
        </linearGradient>
        <linearGradient id="vicoLeft" x1="14" y1="26" x2="32" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#4f46e5" />
        </linearGradient>
        <linearGradient id="vicoRight" x1="32" y1="26" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#312e81" />
        </linearGradient>
        <linearGradient id="vicoShimmer" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="45%" stopColor="#ffffff" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          <animateTransform
            attributeName="gradientTransform"
            type="translate"
            from="-1 0"
            to="2 0"
            dur="3.6s"
            repeatCount="indefinite"
          />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#vicoBg)" />
      <rect x="2" y="2" width="60" height="60" rx="14" stroke="#67e8f9" strokeOpacity="0.34" strokeWidth="1.2" />
      <polygon points="32,10 51,25 32,29 13,25" fill="url(#vicoTop)" />
      <polygon points="13,25 32,29 32,54" fill="url(#vicoLeft)" />
      <polygon points="51,25 32,29 32,54" fill="url(#vicoRight)" />
      <polygon points="32,10 51,25 32,54 13,25" fill="url(#vicoShimmer)" opacity="0.55" />
      <polygon points="32,14 44,24 32,27 20,24" fill="#ffffff" fillOpacity="0.34" />
      <rect x="24" y="32" width="16" height="11" rx="2.5" fill="#0f172a" fillOpacity="0.64" stroke="#cffafe" strokeWidth="1.2" />
      <line x1="24" y1="35.8" x2="40" y2="35.8" stroke="#cffafe" strokeWidth="1" />
      <circle cx="28" cy="39.2" r="1.35" fill="#34d399" className="vico-dot-load" style={{ animationDelay: '0s' }} />
      <circle cx="32" cy="39.2" r="1.35" fill="#facc15" className="vico-dot-load" style={{ animationDelay: '0.24s' }} />
      <circle cx="36" cy="39.2" r="1.35" fill="#c084fc" className="vico-dot-load" style={{ animationDelay: '0.48s' }} />
    </svg>
  </span>
);

interface DiamondCrystalSvgProps {
  size?: number;
  listening?: boolean;
  className?: string;
}

export const DiamondCrystalSvg: React.FC<DiamondCrystalSvgProps> = ({
  size = 96,
  listening = false,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="dmCrownL" x1="18" y1="22" x2="60" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={listening ? '#fbcfe8' : '#ecfeff'} />
        <stop offset="100%" stopColor={listening ? '#f43f8e' : '#38bdf8'} />
      </linearGradient>
      <linearGradient id="dmCrownC" x1="40" y1="18" x2="80" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffffff" />
        <stop offset="100%" stopColor={listening ? '#f472b6' : '#67e8f9'} />
      </linearGradient>
      <linearGradient id="dmCrownR" x1="60" y1="22" x2="104" y2="48" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={listening ? '#e879f9' : '#a5b4fc'} />
        <stop offset="100%" stopColor={listening ? '#be185d' : '#4f46e5'} />
      </linearGradient>
      <linearGradient id="dmPavL" x1="14" y1="48" x2="60" y2="108" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={listening ? '#fb7185' : '#06b6d4'} />
        <stop offset="100%" stopColor={listening ? '#881337' : '#1e3a8a'} />
      </linearGradient>
      <linearGradient id="dmPavC" x1="42" y1="48" x2="60" y2="108" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={listening ? '#f43f8e' : '#38bdf8'} />
        <stop offset="100%" stopColor={listening ? '#701a75' : '#4338ca'} />
      </linearGradient>
      <linearGradient id="dmPavR" x1="60" y1="48" x2="106" y2="108" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor={listening ? '#c026d3' : '#6366f1'} />
        <stop offset="100%" stopColor={listening ? '#4a044e' : '#1e1b4b'} />
      </linearGradient>
      <filter id="dmGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow
          dx="0"
          dy="8"
          stdDeviation="8"
          floodColor={listening ? '#f43f8e' : '#0ea5e9'}
          floodOpacity="0.45"
        />
      </filter>
    </defs>
    <g filter="url(#dmGlow)">
      {/* Table */}
      <polygon points="36,20 84,20 74,46 46,46" fill="url(#dmCrownC)" />
      {/* Crown Left & Right */}
      <polygon points="36,20 46,46 14,46" fill="url(#dmCrownL)" />
      <polygon points="84,20 106,46 74,46" fill="url(#dmCrownR)" />
      {/* Pavilion facets */}
      <polygon points="14,46 46,46 60,104" fill="url(#dmPavL)" />
      <polygon points="46,46 74,46 60,104" fill="url(#dmPavC)" />
      <polygon points="74,46 106,46 60,104" fill="url(#dmPavR)" />
      {/* Specular highlights */}
      <polygon points="36,20 64,20 56,36 41,36" fill="#ffffff" fillOpacity="0.52" />
      <line x1="14" y1="46" x2="106" y2="46" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.2" />
      <polygon
        points="36,20 84,20 106,46 60,104 14,46"
        stroke="#ffffff"
        strokeOpacity="0.55"
        strokeWidth="1.4"
        fill="none"
      />
    </g>
  </svg>
);
