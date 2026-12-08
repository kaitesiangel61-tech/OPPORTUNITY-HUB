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
      {/* Stem */}
      <path
        d="M16 28V12"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Left leaf */}
      <path
        d="M16 17C11 17 7 13.5 7 9C11.5 9 15 12 16 17Z"
        fill="#5FAE6E"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Right leaf */}
      <path
        d="M16 14C21 14 25 10.5 25 6C20.5 6 17 9 16 14Z"
        fill="#2E7D4F"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
};
