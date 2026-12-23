import React from 'react';
import { Compass, Dog, Rocket, Sparkles, Zap } from 'lucide-react';
import { inferProjectLogo } from '../utils/brisafolio';

interface ProjectLogoBadgeProps {
  logo?: string;
  title: string;
  tags?: string[];
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProjectLogoBadgeProps['size']>, { box: string; icon: string }> = {
  xs: { box: 'w-7 h-7 rounded-xl', icon: 'w-3.5 h-3.5' },
  sm: { box: 'w-10 h-10 rounded-2xl', icon: 'w-5 h-5' },
  md: { box: 'w-14 h-14 rounded-[20px]', icon: 'w-7 h-7' },
  lg: { box: 'w-16 h-16 rounded-[24px]', icon: 'w-8 h-8' },
};

export const ProjectLogoBadge: React.FC<ProjectLogoBadgeProps> = ({
  logo,
  title,
  tags = [],
  size = 'md',
  className = '',
}) => {
  const resolved = logo || inferProjectLogo(title, tags);
  const sz = SIZE_CLASSES[size];

  if (resolved.startsWith('svg:')) {
    const key = resolved.slice(4);
    let bg = 'bg-gradient-to-br from-[#0B1E3F] to-[#1D549B]';
    let Icon = Sparkles;

    if (key === 'zap') {
      bg = 'bg-gradient-to-br from-[#FF7A2F] to-[#E64D00]';
      Icon = Zap;
    } else if (key === 'rocket') {
      bg = 'bg-gradient-to-br from-[#0B1E3F] via-[#132F63] to-[#1D549B]';
      Icon = Rocket;
    } else if (key === 'compass') {
      bg = 'bg-gradient-to-br from-[#1D549B] to-[#3B76BF]';
      Icon = Compass;
    } else if (key === 'dog') {
      bg = 'bg-gradient-to-br from-[#FF7A2F] to-[#FF5A00]';
      Icon = Dog;
    }

    return (
      <div
        className={`${sz.box} ${bg} text-white flex items-center justify-center shadow-sm border border-white/60 shrink-0 ${className}`}
        aria-label={`Logo do projeto ${title}`}
      >
        <Icon className={sz.icon} />
      </div>
    );
  }

  return (
    <div
      className={`${sz.box} overflow-hidden bg-white border border-[#DCE5F2] shadow-sm shrink-0 ${className}`}
    >
      <img
        src={resolved}
        alt={`Logo do projeto ${title}`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover"
      />
    </div>
  );
};
