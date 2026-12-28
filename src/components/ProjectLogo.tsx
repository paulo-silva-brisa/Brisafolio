import { useState } from 'react';
import { Compass, Rocket, Zap, Layers } from 'lucide-react';

interface ProjectLogoProps {
  logo: string;
  title: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ProjectLogo({ logo, title, size = 'md' }: ProjectLogoProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm' ? 'w-9 h-9 rounded-lg' : size === 'lg' ? 'w-14 h-14 rounded-xl' : 'w-11 h-11 rounded-xl';
  const iconSize = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-6 h-6' : 'w-5 h-5';

  if (failed || !logo || logo.startsWith('svg:')) {
    const icon =
      logo === 'svg:zap' ? (
        <Zap className={`${iconSize} text-[#FF5A00]`} />
      ) : logo === 'svg:compass' ? (
        <Compass className={`${iconSize} text-[#1D549B] dark:text-[#7CB0F0]`} />
      ) : logo === 'svg:rocket' ? (
        <Rocket className={`${iconSize} text-[#FF5A00]`} />
      ) : (
        <Layers className={`${iconSize} text-[#1D549B] dark:text-[#7CB0F0]`} />
      );

    return (
      <div
        className={`${dims} shrink-0 flex items-center justify-center bg-[#EEF4FC] dark:bg-[#132A4F] border border-[#DCE5F2] dark:border-[#294978]`}
        aria-hidden="true"
      >
        {icon}
      </div>
    );
  }

  return (
    <img
      src={logo}
      alt={`Logo do projeto ${title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${dims} shrink-0 object-cover border border-[#E2E8F2] dark:border-[#1F3454] bg-white`}
    />
  );
}
