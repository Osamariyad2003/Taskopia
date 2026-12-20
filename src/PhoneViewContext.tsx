import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from "react";

const PHONE_KEY = "taskopia_phone_preview";

export interface PhoneViewState {
  isSmallScreen: boolean;
  phonePreview: boolean;
  isPhoneView: boolean;
  togglePhonePreview: () => void;
  setPhonePreview: (val: boolean) => void;
}

const PhoneViewContext = createContext<PhoneViewState | null>(null);

export function PhoneViewProvider({ children }: { children: ReactNode }) {
  const [isSmallScreen, setIsSmallScreen] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 820px)").matches : false,
  );
  const [phonePreview, setPhonePreviewState] = useState(() => {
    try {
      return localStorage.getItem(PHONE_KEY) === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 820px)");
    const onChange = (e: MediaQueryListEvent) => setIsSmallScreen(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const isPhoneView = isSmallScreen || phonePreview;
  const activeFrame = phonePreview && !isSmallScreen;

  useEffect(() => {
    document.documentElement.classList.toggle("phone-view-active", isPhoneView);
    document.documentElement.classList.toggle("phone-preview-frame", activeFrame);
    // Notify Three.js / responsive observers when switching frame size
    const id = requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
    });
    return () => cancelAnimationFrame(id);
  }, [isPhoneView, activeFrame]);

  const setPhonePreview = useCallback((val: boolean) => {
    setPhonePreviewState(val);
    try {
      localStorage.setItem(PHONE_KEY, val ? "1" : "0");
    } catch { /* ignore */ }
  }, []);

  const togglePhonePreview = useCallback(() => {
    setPhonePreviewState((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PHONE_KEY, next ? "1" : "0");
      } catch { /* ignore */ }
      return next;
    });
  }, []);

  return (
    <PhoneViewContext.Provider
      value={{ isSmallScreen, phonePreview, isPhoneView, togglePhonePreview, setPhonePreview }}
    >
      {children}
    </PhoneViewContext.Provider>
  );
}

export function usePhoneView(): PhoneViewState {
  const ctx = useContext(PhoneViewContext);
  if (!ctx) {
    throw new Error("usePhoneView must be used within PhoneViewProvider");
  }
  return ctx;
}
