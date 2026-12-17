export type Project = {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  image: string;
  code: string;
  sort_order: number;
  published: boolean;
  featured: boolean;
};
export type Settings = {
  bio: string;
  email: string;
  discord: string;
  kick: string;
  twitter: string;
  riot: string;
  rank: string;
  peak: string;
  sensitivity: string;
  dpi: string;
  crosshair: string;
  gear: string;
  notice: string;
  liveOverride: string;
  streamUrl: string;
};
export const baseSettings: Settings = {
  bio: "Bhavya Bhardwaj — gaming creator, voice actor, designer and editor. Welcome to my corner of the internet.",
  email: "ashenoryx@gmail.com",
  discord: "https://discord.gg/hN6ghmxPgs",
  kick: "",
  twitter: "",
  riot: "",
  rank: "",
  peak: "",
  sensitivity: "",
  dpi: "",
  crosshair: "",
  gear: "CPU: Ryzen 5 5600X\nGPU: RTX 3060 12GB\nRAM: 24GB\nMouse: Logitech G Pro X Superlight 1\nMicrophone: Maono condenser",
  notice: "",
  liveOverride: "auto",
  streamUrl: "",
};
export const starterProjects: Project[] = [
  {
    id: "athena",
    name: "Athena Gaming",
    category: "Store",
    description: "Gaming gear and community.",
    url: "https://ashencrm.athenagaming.gg/",
    image: "",
    code: "",
    sort_order: 0,
    published: true,
    featured: true,
  },
  {
    id: "armory",
    name: "The Armory Store",
    category: "Collaboration",
    description: "VCT jersey collaboration.",
    url: "https://thearmory.store/catalog?div=esports",
    image: "",
    code: "ASHEN17",
    sort_order: 1,
    published: true,
    featured: true,
  },
  {
    id: "analytics",
    name: "ASHEN Analytics",
    category: "Project",
    description: "Creator growth and performance dashboard.",
    url: "https://ashenanalytics.vercel.app",
    image: "",
    code: "",
    sort_order: 2,
    published: true,
    featured: true,
  },
  {
    id: "valofps",
    name: "ValoFPS",
    category: "Project",
    description: "A Valorant performance and hardware utility.",
    url: "https://valofps.vercel.app/",
    image: "",
    code: "",
    sort_order: 3,
    published: true,
    featured: false,
  },
];
export type Video = {
  id: string;
  title: string;
  thumbnail: string;
  url: string;
  published: string;
  views: number | null;
};
export type Feed = {
  status: "live" | "offline" | "unknown";
  live: Video | null;
  videos: Video[];
  subscriberCount: number | null;
  instagramFollowers: number | null;
  checkedAt: string | null;
};
export const emptyFeed: Feed = {
  status: "unknown",
  live: null,
  videos: [],
  subscriberCount: null,
  instagramFollowers: null,
  checkedAt: null,
};
export function safeUrl(value: string) {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}
