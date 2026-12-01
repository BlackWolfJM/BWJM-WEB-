import React from "react";
import { IconMoon, IconSun } from "../icons.js";
import type { ThemeMode } from "../modules/vista/temas.js";

export interface ThemeToggleProps {
  theme: ThemeMode;
  onToggle: () => void;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ theme, onToggle }) => {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      className="bwjm-ribbon-action bwjm-theme-toggle-btn"
      onClick={onToggle}
      aria-pressed={isDark}
      title={isDark ? "Cambiar a Modo claro" : "Cambiar a Modo oscuro"}
      aria-label={isDark ? "Tema actual: Modo oscuro. Pulsar para Modo claro" : "Tema actual: Modo claro. Pulsar para Modo oscuro"}
    >
      {isDark ? <IconSun size={17} /> : <IconMoon size={17} />}
      <span>{isDark ? "Modo claro" : "Modo oscuro"}</span>
    </button>
  );
};
