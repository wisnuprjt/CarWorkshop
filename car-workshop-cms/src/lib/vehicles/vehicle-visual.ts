/**
 * Display-only vehicle visuals. Every portal resolves illustrations through this module so the
 * same vehicle always looks the same. The result is a pure function of the vehicle's own API
 * fields (brand, model, color); nothing here is stored in the database.
 */

export type VehicleVisualInput = {
  brand?: string | null;
  model?: string | null;
  color?: string | null;
};

export type BodyStyle = "sedan" | "hatchback" | "mpv" | "suv" | "pickup" | "van" | "generic";

export type Paint = {
  key: string;
  /** Normalised colour name used for accessible labels; the UI still shows the database text. */
  label: string;
  body: string;
  shade: string;
  stroke: string;
  window: string;
};

export type VehicleVisual = {
  bodyStyle: BodyStyle;
  /** null when the recorded colour is empty or not recognised; the illustration is then neutral. */
  paint: Paint | null;
  /** Short accessible description, e.g. "Illustration of a white MPV". */
  description: string;
};

const DARK_WINDOW = "#334155";
const LIGHT_WINDOW = "#94a3b8";

const PAINTS: Record<string, Omit<Paint, "key">> = {
  white: { label: "white", body: "#f8fafc", shade: "#e2e8f0", stroke: "#94a3b8", window: DARK_WINDOW },
  black: { label: "black", body: "#1e293b", shade: "#0f172a", stroke: "#020617", window: LIGHT_WINDOW },
  silver: { label: "silver", body: "#cbd5e1", shade: "#94a3b8", stroke: "#64748b", window: DARK_WINDOW },
  grey: { label: "grey", body: "#6b7280", shade: "#4b5563", stroke: "#374151", window: "#1f2937" },
  red: { label: "red", body: "#dc2626", shade: "#991b1b", stroke: "#7f1d1d", window: DARK_WINDOW },
  maroon: { label: "maroon", body: "#881337", shade: "#4c0519", stroke: "#4c0519", window: LIGHT_WINDOW },
  blue: { label: "blue", body: "#2563eb", shade: "#1e40af", stroke: "#1e3a8a", window: DARK_WINDOW },
  navy: { label: "navy blue", body: "#1e3a8a", shade: "#172554", stroke: "#172554", window: LIGHT_WINDOW },
  green: { label: "green", body: "#16a34a", shade: "#166534", stroke: "#14532d", window: DARK_WINDOW },
  brown: { label: "brown", body: "#92400e", shade: "#78350f", stroke: "#451a03", window: DARK_WINDOW },
  beige: { label: "beige", body: "#e7d8b5", shade: "#cbb88d", stroke: "#a8946a", window: DARK_WINDOW },
  gold: { label: "gold", body: "#d4a72c", shade: "#a77f12", stroke: "#7c5e0a", window: DARK_WINDOW },
  yellow: { label: "yellow", body: "#facc15", shade: "#ca8a04", stroke: "#a16207", window: DARK_WINDOW },
  orange: { label: "orange", body: "#f97316", shade: "#c2410c", stroke: "#9a3412", window: DARK_WINDOW },
  purple: { label: "purple", body: "#7c3aed", shade: "#5b21b6", stroke: "#4c1d95", window: LIGHT_WINDOW },
};

/** Colour words (English and Indonesian) mapped to a paint key. Matched per word, in order. */
const COLOR_WORDS: Record<string, string> = {
  white: "white", putih: "white", pearl: "white",
  black: "black", hitam: "black",
  silver: "silver", perak: "silver",
  grey: "grey", gray: "grey", abu: "grey", abuabu: "grey", gunmetal: "grey", titanium: "grey",
  red: "red", merah: "red",
  maroon: "maroon", burgundy: "maroon",
  blue: "blue", biru: "blue",
  navy: "navy",
  green: "green", hijau: "green",
  brown: "brown", coklat: "brown", cokelat: "brown", bronze: "brown",
  beige: "beige", krem: "beige", cream: "beige", champagne: "beige",
  gold: "gold", emas: "gold",
  yellow: "yellow", kuning: "yellow",
  orange: "orange", oranye: "orange", jingga: "orange",
  purple: "purple", ungu: "purple", violet: "purple",
};

/** Known models (normalised: lowercase, letters and digits only) mapped to a body style. */
const MODEL_STYLES: Record<string, BodyStyle> = {
  // MPV
  avanza: "mpv", veloz: "mpv", xenia: "mpv", ertiga: "mpv", xpander: "mpv", innova: "mpv", kijang: "mpv",
  livina: "mpv", mobilio: "mpv", calya: "mpv", sigra: "mpv", alphard: "mpv", vellfire: "mpv", voxy: "mpv",
  serena: "mpv", stargazer: "mpv", confero: "mpv", odyssey: "mpv", freed: "mpv", cortez: "mpv", zenix: "mpv",
  // SUV / crossover
  rush: "suv", terios: "suv", hrv: "suv", crv: "suv", brv: "suv", wrv: "suv", fortuner: "suv", pajero: "suv",
  xl7: "suv", creta: "suv", raize: "suv", rocky: "suv", xtrail: "suv", tucson: "suv", santafe: "suv",
  cx5: "suv", cx3: "suv", almaz: "suv", corollacross: "suv", yariscross: "suv", kona: "suv", jimny: "suv",
  // Hatchback
  brio: "hatchback", jazz: "hatchback", agya: "hatchback", ayla: "hatchback", yaris: "hatchback",
  swift: "hatchback", ignis: "hatchback", baleno: "hatchback", mirage: "hatchback", march: "hatchback",
  sirion: "hatchback", celerio: "hatchback", karimun: "hatchback", wagonr: "hatchback", picanto: "hatchback",
  // Sedan
  civic: "sedan", city: "sedan", vios: "sedan", camry: "sedan", corolla: "sedan", altis: "sedan",
  accord: "sedan", lancer: "sedan", almera: "sedan", elantra: "sedan", mazda3: "sedan", mazda6: "sedan",
  // Pick-up
  hilux: "pickup", triton: "pickup", dmax: "pickup", ranger: "pickup", navara: "pickup", carry: "pickup",
  // Van
  hiace: "van", granmax: "van", apv: "van", l300: "van", luxio: "van", elf: "van",
};

const STYLE_LABELS: Record<BodyStyle, string> = {
  sedan: "sedan", hatchback: "hatchback", mpv: "MPV", suv: "SUV", pickup: "pick-up", van: "van", generic: "car",
};

function words(value: string): string[] {
  return value.toLowerCase().normalize("NFKD").replace(/[^a-z0-9\s-]/g, "").split(/[\s-]+/).filter(Boolean);
}

/** Maps a free-text database colour (e.g. "Black Opium", "Abu-abu", "gray") to a paint, or null. */
export function normalizeColor(color?: string | null): Paint | null {
  if (!color?.trim()) return null;
  const tokens = words(color);
  const joined = tokens.join("");
  for (const token of [...tokens, joined]) {
    const key = COLOR_WORDS[token];
    if (key) return { key, ...PAINTS[key] };
  }
  return null;
}

/** Body style from the model name ("HRV RS" -> hrv -> SUV); unknown models get a neutral body. */
export function resolveBodyStyle(model?: string | null): BodyStyle {
  if (!model?.trim()) return "generic";
  const tokens = words(model);
  const candidates = [tokens.join(""), tokens.slice(0, 2).join(""), ...tokens];
  for (const candidate of candidates) {
    const style = MODEL_STYLES[candidate];
    if (style) return style;
  }
  return "generic";
}

export function resolveVehicleVisual(vehicle: VehicleVisualInput): VehicleVisual {
  const bodyStyle = resolveBodyStyle(vehicle.model);
  const paint = normalizeColor(vehicle.color);
  const description = `Illustration of a ${paint ? `${paint.label} ` : ""}${STYLE_LABELS[bodyStyle]}`;
  return { bodyStyle, paint, description };
}
