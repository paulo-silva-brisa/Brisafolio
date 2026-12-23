import React from 'react';

export const BrisafolioLogo: React.FC<{
  compact?: boolean;
  dark?: boolean;
  onClick?: () => void;
}> = ({ compact = false, dark = false, onClick }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-3 group text-left rounded-2xl focus-visible:outline-[#FF5A00] shrink-0"
    >
      <div
        className={`keep-light-tile ${
          compact ? 'w-9 h-9 rounded-xl p-1' : 'w-11 h-11 rounded-2xl p-1'
        } ${
          dark
            ? 'bg-white border border-white/20 shadow-[0_4px_14px_rgba(0,0,0,0.28)]'
            : 'bg-white border border-[#E2E8F2] shadow-sm'
        } flex items-center justify-center shrink-0 overflow-hidden group-hover:scale-105 transition-transform`}
      >
        <img
          src="/assets/brisafolio-mark.png"
          alt="Logo brisafólio"
          className="w-full h-full object-contain"
        />
      </div>
      <div
        className={`font-display ${
          compact ? 'text-xl' : 'text-[24px]'
        } font-bold leading-none tracking-tight text-[#FF5A00] whitespace-nowrap`}
      >
        brisa<span className={dark ? 'text-white' : 'text-[#0B1E3F]'}>fólio</span>
      </div>
    </button>
  );
};
