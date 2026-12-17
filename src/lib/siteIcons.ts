import {
  Compass,
  Navigation,
  Globe,
  MapPin,
  Home,
  Star,
  Zap,
  Sun,
  Moon,
  Layers,
  Flame,
  Hexagon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export const SITE_ICONS: Record<string, LucideIcon> = {
  Compass,
  Navigation,
  Globe,
  MapPin,
  Home,
  Star,
  Zap,
  Sun,
  Moon,
  Layers,
  Flame,
  Hexagon,
};

export const SITE_ICON_NAMES = Object.keys(SITE_ICONS);

export const DEFAULT_SITE_ICON = "Compass";
