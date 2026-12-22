import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="no-print inline-flex items-center gap-2 rounded-lg border border-[#C9A23F]/45 bg-[#FFFDF8] dark:bg-[#10231B] px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#E8D08B] hover:bg-[#F3ECDA] dark:hover:bg-[#163026] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        title="Installer Sunu Poids Mystique sur cet appareil"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Installer</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="no-print inline-flex items-center gap-2 rounded-lg border border-[#C9A23F]/45 bg-[#FFFDF8] dark:bg-[#10231B] px-3 py-2 text-xs font-medium text-[#073521] dark:text-[#E8D08B] hover:bg-[#F3ECDA] dark:hover:bg-[#163026] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Installer</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-sm rounded-xl border border-[#C9A23F]/30 bg-[#FFFDF8] dark:bg-[#0F1F18] p-6 text-[#14201A] dark:text-[#F0EDE4]">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-semibold">Installer sur iPhone / iPad</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-[#5B6860] hover:text-[#14201A] dark:text-[#A3B0A8] dark:hover:text-[#F0EDE4] cursor-pointer"
                  aria-label="Fermer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2 text-sm text-[#3F4E46] dark:text-[#C4CFC8] list-decimal list-inside">
                <li>Appuyez sur le bouton Partager dans la barre de Safari.</li>
                <li>Faites défiler puis choisissez « Sur l’écran d’accueil ».</li>
                <li>Validez pour accéder à l’application hors connexion.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#073521] px-4 py-2.5 text-sm font-medium text-[#F8F5EE] hover:bg-[#0A462C] transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="no-print fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-[#B45309]/40 bg-[#FFF8EB] dark:bg-[#2A1D0B] px-3.5 py-2 text-xs font-medium text-[#92400E] dark:text-[#FCD34D]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Mode hors connexion — Le moteur Abjad reste disponible en local.</span>
    </div>
  );
};
