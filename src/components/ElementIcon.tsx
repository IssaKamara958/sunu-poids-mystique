import React from 'react';
import { Droplets, Flame, Leaf, Wind } from 'lucide-react';
import type { ElementCode } from '../../shared/types.ts';

interface Props {
  code: ElementCode;
  className?: string;
}

export const ElementIcon: React.FC<Props> = ({ code, className = 'w-4 h-4' }) => {
  switch (code) {
    case 'FEU':
      return <Flame className={className} />;
    case 'EAU':
      return <Droplets className={className} />;
    case 'TERRE':
      return <Leaf className={className} />;
    case 'AIR':
      return <Wind className={className} />;
  }
};
