import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";

export type SystemLanguage = "vi" | "en" | "ja";

interface LanguageContextType {
  language: SystemLanguage;
  setLanguage: (lang: SystemLanguage) => void;
}

const LanguageContext = createContext<LanguageContextType>({
  language: "vi",
  setLanguage: () => {},
});

export const useLanguage = () => useContext(LanguageContext);

const STORAGE_KEY = "mirai-user-language";

const detectBrowserLanguage = (): SystemLanguage => {
  try {
    const browserLang = navigator.language || (navigator as any).userLanguage || "";
    const lang = browserLang.toLowerCase().split("-")[0];
    if (lang === "ja") return "ja";
    if (lang === "en") return "en";
    // Default to Vietnamese for vi and all other languages
    return "vi";
  } catch {
    return "vi";
  }
};

export const LanguageProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLangState] = useState<SystemLanguage>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "vi" || stored === "en" || stored === "ja") return stored;
    } catch {}
    return detectBrowserLanguage();
  });

  const setLanguage = useCallback((lang: SystemLanguage) => {
    setLangState(lang);
    try { localStorage.setItem(STORAGE_KEY, lang); } catch {}
  }, []);

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
};
