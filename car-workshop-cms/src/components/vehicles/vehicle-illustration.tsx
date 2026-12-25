import { resolveVehicleVisual, type BodyStyle, type VehicleVisualInput } from "@/lib/vehicles/vehicle-visual";

/** Side-view silhouettes in a 240x112 box: body outline, glass, wheel centres and ground line. */
type Shape = { body: string; windows: string; wheels: [number, number]; ground: number; radius: number; ends: [number, number]; extra?: string };

const SEDAN: Shape = {
  body: "M18,86 L16,70 Q16,60 26,58 L72,54 L94,36 Q100,31 110,31 L150,31 Q160,31 168,37 L188,53 L214,57 Q226,59 226,70 L226,86",
  windows: "M78,53 L97,38 Q102,34 110,34 L127,34 L127,53 Z M131,53 L131,34 L150,34 Q158,34 164,39 L180,53 Z",
  wheels: [62, 182], ground: 86, ends: [18, 226], radius: 15,
};

const SHAPES: Record<BodyStyle, Shape> = {
  sedan: SEDAN,
  generic: SEDAN,
  hatchback: {
    body: "M28,86 L26,66 Q26,56 34,50 L56,34 Q62,29 72,29 L146,29 Q156,29 164,36 L182,52 L208,56 Q220,58 220,70 L220,86",
    windows: "M40,52 L58,37 Q63,33 72,33 L112,33 L112,52 Z M116,52 L116,33 L146,33 Q153,33 159,38 L174,52 Z",
    wheels: [64, 180], ground: 86, ends: [28, 220], radius: 15,
  },
  mpv: {
    body: "M18,86 L16,60 Q16,44 26,40 L38,27 Q43,22 52,22 L152,22 Q162,22 170,30 L192,50 L214,55 Q226,58 226,70 L226,86",
    windows: "M28,48 L40,30 Q44,26 52,26 L92,26 L92,48 Z M96,48 L96,26 L134,26 L134,48 Z M138,48 L138,26 L152,26 Q159,26 165,32 L182,48 Z",
    wheels: [60, 184], ground: 86, ends: [18, 226], radius: 15,
  },
  suv: {
    body: "M18,84 L16,56 Q16,46 24,44 L38,26 Q42,21 52,21 L150,21 Q159,21 166,27 L186,45 L214,49 Q226,51 226,64 L226,84",
    windows: "M26,44 L40,28 Q44,25 52,25 L96,25 L96,44 Z M100,44 L100,25 L148,25 Q155,25 161,30 L177,44 Z",
    wheels: [60, 184], ground: 84, ends: [18, 226], radius: 17,
  },
  pickup: {
    body: "M14,84 L14,52 L106,52 L106,30 Q106,24 114,24 L150,24 Q158,24 164,30 L184,48 L214,52 Q226,54 226,66 L226,84",
    windows: "M112,47 L112,28 L150,28 Q156,28 161,33 L175,47 Z",
    wheels: [56, 186], ground: 84, ends: [14, 226], radius: 17,
    extra: "M16,59 L104,59",
  },
  van: {
    body: "M16,86 L16,32 Q16,20 30,20 L168,20 Q178,20 186,30 L206,52 L218,56 Q226,60 226,70 L226,86",
    windows: "M26,46 L26,26 L74,26 L74,46 Z M80,46 L80,26 L128,26 L128,46 Z M134,46 L134,26 L166,26 Q173,26 178,32 L194,46 Z",
    wheels: [58, 186], ground: 86, ends: [16, 226], radius: 15,
  },
};

/** Closes a silhouette along the ground line, cutting wheel arches around both wheels. */
function closedBody({ body, wheels: [rear, front], ground, radius }: Shape): string {
  const arch = radius + 4;
  return `${body} L${front + arch},${ground} A${arch},${arch} 0 0 0 ${front - arch},${ground} L${rear + arch},${ground} A${arch},${arch} 0 0 0 ${rear - arch},${ground} Z`;
}

/** Unknown colour: pale body with a dashed outline so it does not read as a silver car. */
/** Outline geometry for a body style, shared with decorative drawings such as the login blueprint. */
export function vehicleOutline(style: BodyStyle) {
  const shape = SHAPES[style];
  return { outline: closedBody(shape), windows: shape.windows, wheels: shape.wheels, ground: shape.ground, radius: shape.radius };
}

const NEUTRAL = { body: "#f1f5f9", shade: "#e2e8f0", stroke: "#94a3b8", window: "#cbd5e1" };

const SIZES = {
  sm: "h-11 w-[4.5rem] p-1",
  md: "h-20 w-36 p-2",
  lg: "aspect-[240/112] w-full p-3",
} as const;

/**
 * Illustrative vehicle drawing coloured from the recorded vehicle colour. It is not a photo of
 * the customer's vehicle; unknown colours render neutral grey rather than a guessed colour.
 */
export function VehicleIllustration({ vehicle, size = "md", className = "" }: { vehicle: VehicleVisualInput; size?: keyof typeof SIZES; className?: string }) {
  const visual = resolveVehicleVisual(vehicle);
  // Same style and paint always produce identical geometry, so a deterministic id is safe to repeat.
  const clipId = `cw-body-${visual.bodyStyle}-${visual.paint?.key ?? "neutral"}`;
  const shape = SHAPES[visual.bodyStyle];
  const paint = visual.paint ?? NEUTRAL;
  const outline = closedBody(shape);
  const [rear, front] = shape.wheels;
  const [rearEnd, frontEnd] = shape.ends;

  return (
    <div className={`shrink-0 overflow-hidden rounded-xl bg-gradient-to-b from-[var(--vehicle-stage-from)] to-[var(--vehicle-stage-to)] ${SIZES[size]} ${className}`}>
      <svg viewBox="0 0 240 112" role="img" aria-label={visual.description} className="h-full w-full">
        <title>{visual.description}</title>
        <defs>
          <clipPath id={clipId}><path d={outline} /></clipPath>
        </defs>
        <ellipse cx="121" cy={shape.ground + shape.radius + 2} rx="104" ry="5" fill="#0f172a" opacity="0.12" />
        <path d={outline} fill={paint.body} />
        <rect x="0" y={shape.ground - 15} width="240" height="20" fill={paint.shade} clipPath={`url(#${clipId})`} />
        <path d={shape.windows} fill={paint.window} opacity="0.9" />
        {shape.extra && <path d={shape.extra} stroke={paint.stroke} strokeWidth="2" fill="none" />}
        <path d={outline} fill="none" stroke={paint.stroke} strokeWidth="2" strokeLinejoin="round" strokeDasharray={visual.paint ? undefined : "5 4"} />
        <rect x={frontEnd - 9} y={shape.ground - 27} width="8" height="5" rx="2" fill="#fef9c3" stroke="#a16207" strokeWidth="0.8" />
        <rect x={rearEnd} y={shape.ground - 26} width="5" height="6" rx="1.5" fill="#ef4444" />
        {[rear, front].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy={shape.ground} r={shape.radius} fill="#1f2937" />
            <circle cx={cx} cy={shape.ground} r={shape.radius * 0.5} fill="#cbd5e1" />
            <circle cx={cx} cy={shape.ground} r={shape.radius * 0.16} fill="#475569" />
          </g>
        ))}
      </svg>
    </div>
  );
}
