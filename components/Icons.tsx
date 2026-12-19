import { SiDiscord, SiInstagram, SiValorant, SiYoutube } from "react-icons/si";
import { Handshake, Settings } from "lucide-react";

export const gridApps = [
  "YouTube",
  "Instagram",
  "Discord",
  "Valorant",
  "Collabs",
  "Projects",
] as const;
export const dockApps = [
  "About",
  "Analytics",
  "Gear",
  "Contact",
  "Settings",
] as const;
export type AppName = (typeof gridApps)[number] | (typeof dockApps)[number];
export const labels: Record<AppName, string> = {
  About: "Profile",
  Analytics: "Analytics",
  Gear: "My setup",
  Contact: "Contact",
  Settings: "Settings",
  YouTube: "YouTube",
  Instagram: "Instagram",
  Discord: "Discord",
  Valorant: "Valorant",
  Collabs: "Collabs",
  Projects: "Projects",
};
export function Icon({
  name,
  live = false,
}: {
  name: AppName;
  live?: boolean;
}) {
  const logo = {
    YouTube: <SiYoutube />,
    Instagram: <SiInstagram />,
    Discord: <SiDiscord />,
    Valorant: <SiValorant />,
    Collabs: <Handshake strokeWidth={2.28} />,
    Projects: (
      <span className="folder">
        <i />
        <i />
        <i />
      </span>
    ),
    About: (
      <img className="character" src="/mascot.webp" alt="" draggable={false} />
    ),
    Analytics: (
      <span className="bars">
        <i />
        <i />
        <i />
      </span>
    ),
    Gear: (
      <span className="hardware">
        <i />
      </span>
    ),
    Contact: (
      <span className="envelope">
        <i />
        <i />
      </span>
    ),
    Settings: (
      <span className="cog">
        <Settings strokeWidth={2.3} />
      </span>
    ),
  }[name];
  return (
    <span className={"tile t-" + name} aria-hidden="true">
      <span className="art">{logo}</span>
      {live && name === "YouTube" && <span className="red-dot" />}
    </span>
  );
}
