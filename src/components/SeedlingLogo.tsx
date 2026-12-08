import React from 'react';

interface SeedlingLogoProps {
  className?: string;
}

/**
 * Simple Opportunity Hub seedling emblem: one stem and two leaves.
 */
export const SeedlingLogo: React.FC<SeedlingLogoProps> = ({ className = 'w-7 h-7' }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Soil ground arc */}
      <path
        d="M8 28C10.5 26 21.5 26 24 28"
        stroke="#8B5E34"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Stem */}
      <path
        d="M16 27V12"
        stroke="#4A3222"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Left leaf */}
      <path
        d="M16 17C11 17 7 13.5 7 9C11.5 9 15 12 16 17Z"
        fill="#5FAE6E"
        stroke="#3B2818"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Right leaf */}
      <path
        d="M16 14C21 14 25 10.5 25 6C20.5 6 17 9 16 14Z"
        fill="#2E7D4F"
        stroke="#3B2818"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
};
