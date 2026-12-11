import { Building2 } from 'lucide-react';
import { useState } from 'react';

interface HallImageProps {
  src: string;
  alt: string;
  hallName: string;
  className?: string;
}

export function HallImage({ src, alt, hallName, className = '' }: HallImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-slate-200 p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="h-8 w-8 text-blue-300/80 mb-2" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-200/90 max-w-[18ch] truncate">
          {hallName}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
