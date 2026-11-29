import {
  User, Users, Phone, MapPin, Briefcase, GraduationCap, Wrench, Languages, Check, Mic, MicOff, Square,
  Keyboard, LoaderCircle, Globe, CircleHelp, X, CircleAlert, TriangleAlert, Info, Pencil, FileText, Search,
  Download, Share2, Volume2, RefreshCw, Trash2, Clock, Map, Lightbulb, ChevronDown, ChevronUp, ShieldCheck,
  ExternalLink, FileJson, type LucideProps,
} from "lucide-react";

// Icons are referenced by name from config (lib/fields.ts), so map names to components here.
const ICONS = {
  user: User, users: Users, phone: Phone, "map-pin": MapPin, briefcase: Briefcase, "graduation-cap": GraduationCap,
  wrench: Wrench, languages: Languages, check: Check, mic: Mic, "mic-off": MicOff, stop: Square, keyboard: Keyboard,
  loader: LoaderCircle, globe: Globe, help: CircleHelp, x: X, alert: CircleAlert, warn: TriangleAlert, info: Info,
  edit: Pencil, file: FileText, search: Search, download: Download, share: Share2, volume: Volume2,
  refresh: RefreshCw, trash: Trash2, clock: Clock, map: Map, bulb: Lightbulb, "chev-down": ChevronDown,
  "chev-up": ChevronUp, shield: ShieldCheck, external: ExternalLink, json: FileJson,
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, ...rest }: { name: string; size?: number } & LucideProps) {
  const C = ICONS[name as IconName] ?? Info;
  return <C size={size} aria-hidden="true" style={{ flex: "none" }} {...rest} />;
}
