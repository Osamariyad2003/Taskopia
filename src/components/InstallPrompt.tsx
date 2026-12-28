import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "taskopia:install-dismissed";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS() {
  const ua = navigator.userAgent;
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

/**
 * Shows an "Install Taskopia" banner:
 * - Android / desktop Chrome / Edge: uses the native beforeinstallprompt
 * - iOS Safari: shows "Share → Add to Home Screen" instructions
 */
export default function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIOS] = useState(() => isIOS() && !isStandalone());
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isStandalone()) return;

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

  if (dismissed || (!deferred && !showIOS)) return null;

  return (
    <div className="install-prompt" role="dialog" aria-label="Install Taskopia">
      <img src="/pwa-64x64.png" alt="" className="install-prompt__icon" width={40} height={40} />
      <div className="install-prompt__text">
        <strong>Install Taskopia</strong>
        {deferred ? (
          <span>Add it to your home screen for a full-screen app.</span>
        ) : (
          <span>
            Tap <b>Share</b> <span aria-hidden>⎋</span> then <b>Add to Home Screen</b>.
          </span>
        )}
      </div>
      {deferred && (
        <button type="button" className="install-prompt__btn" onClick={install}>
          Install
        </button>
      )}
      <button type="button" className="install-prompt__close" onClick={dismiss} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
