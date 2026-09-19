import { useState, useEffect, useRef, useCallback } from 'react';
import { globalToast } from '../context/ToastContext';

export function usePipWidget() {
  const [pipWindow, setPipWindow] = useState<Window | null>(null);
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [isOpen, setIsOpen] = useState<boolean>(false);

  useEffect(() => {
    setIsSupported('documentPictureInPicture' in window);
  }, []);

  const openPip = useCallback(async (width = 380, height = 320) => {
    if (!('documentPictureInPicture' in window)) {
      globalToast.warning('Your browser does not support Document Picture-in-Picture. Updated Google Chrome or Edge is recommended.', 'PiP Not Supported');
      return;
    }

    try {
      const pip = await (window as any).documentPictureInPicture.requestWindow({
        width,
        height,
        disallowReturnToOpener: false
      });

      // Copiar estilos CSS de la app principal a la ventana flotante
      document.querySelectorAll('style, link[rel="stylesheet"]').forEach((style) => {
        pip.document.head.appendChild(style.cloneNode(true));
      });

      // Ajustar body flotante
      pip.document.body.style.margin = '0';
      pip.document.body.style.padding = '0';
      pip.document.body.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      pip.document.body.style.backgroundColor = '#0f172a';
      pip.document.body.style.color = '#f8fafc';
      pip.document.body.style.overflow = 'hidden';

      pip.addEventListener('pagehide', () => {
        setPipWindow(null);
        setIsOpen(false);
      });

      setPipWindow(pip);
      setIsOpen(true);
      return pip;
    } catch (err) {
      console.error('Error al abrir Document PiP:', err);
    }
  }, []);

  const closePip = useCallback(() => {
    if (pipWindow) {
      pipWindow.close();
      setPipWindow(null);
      setIsOpen(false);
    }
  }, [pipWindow]);

  return {
    isSupported,
    isOpen,
    pipWindow,
    openPip,
    closePip
  };
}
