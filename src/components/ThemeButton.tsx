import { LuMoon, LuSun } from "react-icons/lu";

export function ThemeButton({ theme, onClick }: { theme: "light" | "dark"; onClick: () => void }) {
  const label = theme === "light" ? "Activar modo oscuro" : "Activar modo claro";
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={onClick}>
      {theme === "light" ? <LuMoon /> : <LuSun />}
    </button>
  );
}
