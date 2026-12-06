import type { SVGProps } from "react";

type ShapeProps = SVGProps<SVGSVGElement> & { size?: number | string };

const SPARKLE =
  "M50 0 C54 34 66 46 100 50 C66 54 54 66 50 100 C46 66 34 54 0 50 C34 46 46 34 50 0Z";

/** Atomic-age twinkle. `rays={8}` layers a smaller rotated sparkle behind. */
export function Starburst({ size = 16, rays = 4, ...props }: ShapeProps & { rays?: 4 | 8 }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} fill="currentColor" aria-hidden="true" {...props}>
      {rays === 8 && (
        <path d={SPARKLE} transform="rotate(45 50 50) translate(22 22) scale(0.56)" />
      )}
      <path d={SPARKLE} />
    </svg>
  );
}

export function Boomerang({ size, ...props }: ShapeProps) {
  return (
    <svg viewBox="0 0 120 80" width={size} fill="currentColor" aria-hidden="true" {...props}>
      <path d="M6 58 C16 28 32 8 50 8 C76 8 104 40 116 66 C118 72 110 76 106 71 C92 50 72 32 52 32 C38 32 26 46 17 64 C13 71 3 67 6 58 Z" />
    </svg>
  );
}

export function Amoeba({ size, ...props }: ShapeProps) {
  return (
    <svg viewBox="0 0 120 120" width={size} fill="currentColor" aria-hidden="true" {...props}>
      <path d="M62 6 C88 4 112 22 110 48 C108 70 90 74 84 92 C76 114 44 118 26 102 C8 86 2 62 12 42 C22 22 38 8 62 6 Z" />
    </svg>
  );
}

/** Space-age orbit motif. */
export function Atom({ size, ...props }: ShapeProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      aria-hidden="true"
      {...props}
    >
      <ellipse cx="50" cy="50" rx="46" ry="16" />
      <ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(60 50 50)" />
      <ellipse cx="50" cy="50" rx="46" ry="16" transform="rotate(120 50 50)" />
      <circle cx="50" cy="50" r="7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Loose hand-drawn underline. */
export function Squiggle(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 120 12"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.5}
      strokeLinecap="round"
      aria-hidden="true"
      {...props}
    >
      <path d="M3 7 C13 1 21 1 31 7 S49 13 59 7 S77 1 87 7 S105 13 117 6" />
    </svg>
  );
}
