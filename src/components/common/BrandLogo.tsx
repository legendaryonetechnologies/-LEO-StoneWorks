import React, { useState } from 'react';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  compact?: boolean;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, className }) => {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      {!imgFailed ? (
        <img
          src="/logo.png"
          alt="Legendary One"
          onError={() => setImgFailed(true)}
          className="h-8 w-8 shrink-0 rounded-md object-contain bg-sandstone-50 p-0.5 ring-1 ring-bronze-400/30"
        />
      ) : (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-bronze-600 text-xs font-bold tracking-wider text-white">
          LO
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div className="truncate font-display text-[15px] font-semibold tracking-tight text-sandstone-50">
            LEO StoneWorks
          </div>
          <div className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-bronze-300">
            Slab &amp; Cut-Job Ops
          </div>
        </div>
      )}
    </div>
  );
};
