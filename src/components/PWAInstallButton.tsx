import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`flex items-center gap-1.5 rounded-lg bg-[#00A8FF] font-semibold text-slate-950 hover:bg-[#38BDF8] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 ${
          compact ? 'px-2 py-1 text-[10px] h-7' : 'px-3.5 py-2 text-xs min-h-[40px]'
        }`}
      >
        <Download className={compact ? 'w-3 h-3 shrink-0' : 'w-4 h-4 shrink-0'} />
        <span>Instalar</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`flex items-center gap-1 rounded-lg border border-[#2A2F3D] bg-[#161922] font-medium text-slate-200 hover:border-[#00A8FF]/60 hover:text-white transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2 py-1 text-[10px] h-7' : 'px-3 py-2 text-xs min-h-[40px]'
        }`}
      >
        <Smartphone className="w-3 h-3 text-[#00A8FF] shrink-0" />
        <span>Android</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[#262A36] bg-[#13151B] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-xl font-bold tracking-wide text-white">
                Instalar en Android / Móvil
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-300">
                <li>1. Toca el botón <strong className="text-white">Compartir</strong> en la barra inferior de Safari.</li>
                <li>2. Desliza y selecciona <strong className="text-white">Agregar a pantalla de inicio</strong>.</li>
                <li>3. Ábrela desde tu pantalla principal en modo pantalla completa sin barras del navegador.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-300">
                <li>
                  1. En <strong className="text-white">{isAndroid ? 'Chrome para Android' : 'Chrome / Edge'}</strong>, abre el menú (<strong className="text-white">⋮</strong>) en la esquina superior derecha.
                </li>
                <li>2. Toca <strong className="text-white">Instalar aplicación</strong> o <strong className="text-white">Agregar a pantalla principal</strong>.</li>
                <li>3. Úsala en horizontal o vertical con soporte offline y audio local desde tu dispositivo.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-xl bg-[#00A8FF] py-2.5 text-sm font-semibold text-slate-950 hover:bg-[#38BDF8] transition-colors"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#1A140B]/95 px-3 py-2 text-xs font-medium text-amber-300 shadow-lg backdrop-blur-md">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo Offline activo — Audio local listo</span>
    </div>
  );
};
