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
  sensitivity: string;
  dpi: string;
  crosshair: string;
  gear: string;
  notice: string;
  featuredUrl: string;
  featuredTitle: string;
};
export const baseSettings: Settings = {
  bio: "Bhavya Bhardwaj — gaming creator, voice actor, designer and editor. Welcome to my corner of the internet.",
  email: "ashenoryx@gmail.com",
  discord: "https://discord.gg/hN6ghmxPgs",
  kick: "https://kick.com/ashencrm",
  twitter: "https://x.com/ashencrm",
  riot: "imissher#Ashen",
  sensitivity: "0.135",
  dpi: "1600",
  crosshair: "",
  gear: "CPU: Ryzen 5 5600X\nGPU: RTX 3060 12GB\nRAM: 24GB\nMouse: Logitech G Pro X Superlight 1\nMicrophone: Maono condenser",
  notice: "",
  featuredUrl: "https://www.youtube.com/watch?v=RepUNLq9PE8",
  featuredTitle:
    "I DRESSED UP IN A SAREE TO PLAY VALORANT (as a guy) 😍 - VOICE TROLLING VALORANT",
};
export function readSettings(value: unknown): Settings {
  const out = { ...baseSettings };
  if (value && typeof value === "object")
    for (const k of Object.keys(out) as (keyof Settings)[]) {
      const v = (value as Record<string, unknown>)[k];
      if (typeof v === "string") out[k] = v;
    }
  return out;
}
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
    url: "https://ashensocial.vercel.app/?analytics=full",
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
  cachedAt?: string;
  videos: Video[];
  subscriberCount: number | null;
  instagramFollowers: number | null;
};
export const emptyFeed: Feed = {
  videos: [],
  subscriberCount: null,
  instagramFollowers: null,
};
export function safeUrl(value: string) {
  try {
    const u = new URL(value);
    return ["https:", "http:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}
