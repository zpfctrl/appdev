import React from 'react';

interface AppLogoProps {
  size?: number;
  className?: string;
}

export const AppLogo: React.FC<AppLogoProps> = ({ size = 64, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="拾光小窝标志"
    >
      <defs>
        <linearGradient id="agl-bg" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FCFDFF" />
          <stop offset="100%" stopColor="#EAF0FA" />
        </linearGradient>
        <radialGradient id="agl-glow-b" cx="18%" cy="20%" r="55%">
          <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="agl-glow-r" cx="82%" cy="82%" r="55%">
          <stop offset="0%" stopColor="#FB7185" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#FB7185" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="agl-left" x1="25%" y1="35%" x2="60%" y2="78%">
          <stop offset="0%" stopColor="#38C4FA" />
          <stop offset="52%" stopColor="#3B8AF6" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
        <linearGradient id="agl-right" x1="75%" y1="35%" x2="40%" y2="78%">
          <stop offset="0%" stopColor="#FD9A66" />
          <stop offset="50%" stopColor="#FB6C86" />
          <stop offset="100%" stopColor="#E12D5C" />
        </linearGradient>
        <linearGradient id="agl-star" x1="50%" y1="0%" x2="50%" y2="100%">
          <stop offset="0%" stopColor="#FFE08A" />
          <stop offset="55%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#FB7185" />
        </linearGradient>
      </defs>

      <rect width="512" height="512" rx="116" fill="url(#agl-bg)" />
      <rect width="512" height="512" rx="116" fill="url(#agl-glow-b)" />
      <rect width="512" height="512" rx="116" fill="url(#agl-glow-r)" />

      <line
        x1="162"
        y1="234"
        x2="256"
        y2="346"
        stroke="url(#agl-left)"
        strokeWidth="116"
        strokeLinecap="round"
      />
      <line
        x1="350"
        y1="234"
        x2="256"
        y2="346"
        stroke="url(#agl-right)"
        strokeWidth="116"
        strokeLinecap="round"
        opacity="0.9"
      />

      <path
        d="M256 88 C261 124 276 139 312 144 C276 149 261 164 256 200 C251 164 236 149 200 144 C236 139 251 124 256 88 Z"
        fill="url(#agl-star)"
      />
      <circle cx="256" cy="144" r="14" fill="#FFFDF9" opacity="0.82" />
    </svg>
  );
};
