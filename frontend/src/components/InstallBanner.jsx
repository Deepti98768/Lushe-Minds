import React, { useState, useEffect } from 'react';

export default function InstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showBanner, setShowBanner] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosHelp, setShowIosHelp] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) { setIsInstalled(true); return; }
    const dismissed = localStorage.getItem('lm_install_dismissed');
    if (dismissed === 'true') return;

    const ua = navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;
    setIsIos(ios);

    if (ios) {
      const timer = setTimeout(() => setShowBanner(true), 2000);
      return () => clearTimeout(timer);
    }

    const handler = (e) => { e.preventDefault(); setDeferredPrompt(e); setTimeout(() => setShowBanner(true), 2000); };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isInstalled || !showBanner) return null;

  const install = async () => {
    if (deferredPrompt) { deferredPrompt.prompt(); const { outcome } = await deferredPrompt.userChoice; if (outcome === 'accepted') setShowBanner(false); }
  };

  const dismiss = () => { setShowBanner(false); localStorage.setItem('lm_install_dismissed', 'true'); };

  if (isIos) {
    return (
      <div className="bg-lavender-base/90 backdrop-blur-md px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-ink" data-testid="install-banner">
        <span>🌸 Install LUSHE MINDS · Get the full experience</span>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowIosHelp(!showIosHelp)} className="px-3 py-1 bg-white rounded-full font-bold hover:bg-lavender-wash" data-testid="install-ios-help">How?</button>
          <button onClick={dismiss} className="text-mist hover:text-ink" data-testid="install-dismiss">Later</button>
        </div>
        {showIosHelp && (
          <div className="absolute top-full left-0 right-0 bg-white shadow-lg border-b border-lavender-border p-4 text-sm anim-fade-up z-50">
            <p className="font-bold mb-1">Install on iOS Safari:</p>
            <p>1. Tap the <strong>Share</strong> button (square with arrow)</p>
            <p>2. Scroll down and tap <strong>"Add to Home Screen"</strong></p>
            <p>3. Tap <strong>"Add"</strong></p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-lavender-base/90 backdrop-blur-md px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-ink" data-testid="install-banner">
      <span>🌸 Install LUSHE MINDS · Get the full experience</span>
      <div className="flex items-center gap-2">
        <button onClick={install} className="px-3 py-1 bg-white rounded-full font-bold hover:bg-lavender-wash" data-testid="install-btn">Install</button>
        <button onClick={dismiss} className="text-mist hover:text-ink" data-testid="install-dismiss">Later</button>
      </div>
    </div>
  );
}
