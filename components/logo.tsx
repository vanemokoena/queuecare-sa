import { Plus } from "lucide-react";

export const APP_NAME = "QueueCare SA";

/** The one app icon, used on every screen (app/icon.svg is the browser-tab copy). */
export function LogoMark({ size = 35, inverted = false }: { size?: number | string; inverted?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-[28%] ${inverted ? "bg-white text-brand" : "bg-brand text-white"}`} style={{ width: size, height: size }}>
      <Plus style={{ width: "58%", height: "58%" }} strokeWidth={3} />
    </span>
  );
}
