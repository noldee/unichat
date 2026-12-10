import { useEffect } from "react";
import { useAppStore, writePreference } from "./state/appStore";

export function useTheme() {
  const theme = useAppStore((state) => state.theme);
  const toggleTheme = useAppStore((state) => state.toggleTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    writePreference("unichat.theme", theme);
  }, [theme]);

  return { theme, toggleTheme };
}
