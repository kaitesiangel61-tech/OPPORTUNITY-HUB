import React, { useState } from 'react';
import { Briefcase, Compass, GraduationCap, Sprout } from 'lucide-react';
import type { OpportunityType } from '../types/models';

export type OpportunityMediaSlot = 'hero' | OpportunityType;

interface MediaSlotConfig {
  src: string;
  defaultAlt: string;
  label: string;
}

const MEDIA_SLOTS: Record<OpportunityMediaSlot, MediaSlotConfig> = {
  hero: {
    src: '/src/assets/images/hero_opportunity_hub_1796304004905.jpg',
    defaultAlt:
      'Students and early-career professionals collaborating with laptops and notebooks in a bright sunlit study space',
    label: 'Opportunity Hub',
  },
  education: {
    src: '/src/assets/images/category_education_1796304006618.jpg',
    defaultAlt:
      'University student studying with books and a laptop in a bright campus library',
    label: 'Education',
  },
  work: {
    src: '/src/assets/images/category_work_1796304006574.jpg',
    defaultAlt:
      'Early-career professionals discussing project plans in a daylight office',
    label: 'Work',
  },
  internships: {
    src: '/src/assets/images/category_internships_1796304006430.jpg',
    defaultAlt:
      'Mentor guiding an intern at a bright wooden studio desk with a laptop and notebook',
    label: 'Internships',
  },
};

interface OpportunityMediaImageProps {
  slot: OpportunityMediaSlot;
  alt?: string;
  className?: string;
  imgClassName?: string;
  loading?: 'eager' | 'lazy';
}

export const OpportunityMediaImage: React.FC<OpportunityMediaImageProps> = ({
  slot,
  alt,
  className = '',
  imgClassName = 'w-full h-full object-cover',
  loading = 'lazy',
}) => {
  const [hasError, setHasError] = useState(false);
  const config = MEDIA_SLOTS[slot];

  const renderFallbackIcon = () => {
    switch (slot) {
      case 'education':
        return <GraduationCap className="w-8 h-8 text-[#2E7D4F]" aria-hidden="true" />;
      case 'work':
        return <Briefcase className="w-8 h-8 text-[#2E7D4F]" aria-hidden="true" />;
      case 'internships':
        return <Compass className="w-8 h-8 text-[#2E7D4F]" aria-hidden="true" />;
      default:
        return <Sprout className="w-8 h-8 text-[#2E7D4F]" aria-hidden="true" />;
    }
  };

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt || config.defaultAlt}
        className={`bg-[#F4F9F5] border border-[#14402A]/15 flex flex-col items-center justify-center gap-2 p-4 text-center ${className}`}
      >
        {renderFallbackIcon()}
        <span className="text-xs font-semibold text-[#14402A]/80">{config.label}</span>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden bg-[#F4F9F5] ${className}`}>
      <img
        src={config.src}
        alt={alt || config.defaultAlt}
        loading={loading}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={imgClassName}
      />
    </div>
  );
};
