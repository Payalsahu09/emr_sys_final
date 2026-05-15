"use client";

import * as React from "react";

type Theme = "light" | "dark" | "system";

type ThemeContextValue = {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: "light" | "dark";
  systemTheme: "light" | "dark";
};

const ThemeContext = React.createContext<ThemeContextValue | undefined>(undefined);

type ThemeProviderProps = React.PropsWithChildren<{
  attribute?: "class" | "data-theme";
  defaultTheme?: Theme;
  enableSystem?: boolean;
  disableTransitionOnChange?: boolean;
}>;

function getSystemTheme(): "light" | "dark" {
  if (typeof window === "undefined") {
    return "light";
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(attribute: "class" | "data-theme", theme: "light" | "dark") {
  const root = document.documentElement;

  if (attribute === "class") {
    root.classList.remove("light", "dark");
    root.classList.add(theme);
  } else {
    root.setAttribute("data-theme", theme);
  }

  root.style.colorScheme = theme;
}

export function ThemeProvider({
  children,
  attribute = "class",
  defaultTheme = "light",
  enableSystem = true,
  disableTransitionOnChange = false,
}: ThemeProviderProps) {
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = React.useState<"light" | "dark">("light");

  React.useEffect(() => {
    const storedTheme = window.localStorage.getItem("theme") as Theme | null;
    const nextTheme = storedTheme ?? defaultTheme;
    setThemeState(nextTheme);
    setSystemTheme(getSystemTheme());
  }, [defaultTheme]);

  React.useEffect(() => {
    if (!enableSystem) {
      if (theme === "light" || theme === "dark") {
        applyTheme(attribute, theme);
      }
      return;
    }

    const resolvedTheme = theme === "system" ? systemTheme : theme;

    if (disableTransitionOnChange) {
      const style = document.createElement("style");
      style.setAttribute("data-theme-transition", "true");
      style.appendChild(
        document.createTextNode("*,*::before,*::after{transition:none !important;}")
      );
      document.head.appendChild(style);
      requestAnimationFrame(() => {
        document.head.removeChild(style);
      });
    }

    applyTheme(attribute, resolvedTheme);
  }, [attribute, disableTransitionOnChange, enableSystem, systemTheme, theme]);

  React.useEffect(() => {
    if (!enableSystem) {
      return;
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? "dark" : "light");
    };

    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [enableSystem]);

  const contextValue = React.useMemo<ThemeContextValue>(
    () => ({
      theme,
      setTheme: (nextTheme: Theme) => {
        setThemeState(nextTheme);
        window.localStorage.setItem("theme", nextTheme);
      },
      resolvedTheme: theme === "system" ? systemTheme : theme,
      systemTheme,
    }),
    [systemTheme, theme],
  );

  return <ThemeContext.Provider value={contextValue}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = React.useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }

  return context;
}