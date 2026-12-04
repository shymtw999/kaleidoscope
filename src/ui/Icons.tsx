import type { ReactNode, SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 16, children, ...rest }: P & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const Icon = {
  Logo: (p: P) => (
    <Svg {...p} strokeWidth={1.4}>
      <path d="M12 2.5 20.5 17H3.5Z" />
      <path d="M12 21.5 3.5 7h17Z" opacity=".55" />
      <circle cx="12" cy="12" r="2.6" />
    </Svg>
  ),
  Dice: (p: P) => (
    <Svg {...p}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <circle cx="8.5" cy="8.5" r="1" fill="currentColor" />
      <circle cx="15.5" cy="15.5" r="1" fill="currentColor" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" />
      <circle cx="8.5" cy="15.5" r="1" fill="currentColor" />
    </Svg>
  ),
  Reset: (p: P) => (
    <Svg {...p}>
      <path d="M4 12a8 8 0 1 0 2.4-5.7" />
      <path d="M4 4v4.5h4.5" />
    </Svg>
  ),
  Undo: (p: P) => (
    <Svg {...p}>
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </Svg>
  ),
  Play: (p: P) => (
    <Svg {...p}>
      <path d="M7 4.8v14.4a.8.8 0 0 0 1.2.7l11.3-7.2a.8.8 0 0 0 0-1.4L8.2 4.1A.8.8 0 0 0 7 4.8Z" />
    </Svg>
  ),
  Pause: (p: P) => (
    <Svg {...p}>
      <rect x="6" y="4.5" width="3.8" height="15" rx="1" />
      <rect x="14.2" y="4.5" width="3.8" height="15" rx="1" />
    </Svg>
  ),
  Expand: (p: P) => (
    <Svg {...p}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
    </Svg>
  ),
  Shrink: (p: P) => (
    <Svg {...p}>
      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
    </Svg>
  ),
  Download: (p: P) => (
    <Svg {...p}>
      <path d="M12 4v11" />
      <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
      <path d="M4.5 19.5h15" />
    </Svg>
  ),
  Bookmark: (p: P) => (
    <Svg {...p}>
      <path d="M6.5 3.5h11v17l-5.5-4-5.5 4Z" />
    </Svg>
  ),
  Share: (p: P) => (
    <Svg {...p}>
      <circle cx="18" cy="5.5" r="2.5" />
      <circle cx="6" cy="12" r="2.5" />
      <circle cx="18" cy="18.5" r="2.5" />
      <path d="m8.2 10.8 7.6-4.1M8.2 13.2l7.6 4.1" />
    </Svg>
  ),
  Eye: (p: P) => (
    <Svg {...p}>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="3" />
    </Svg>
  ),
  EyeOff: (p: P) => (
    <Svg {...p}>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.4 6.4C3.9 8.1 2.5 12 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4-.9" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </Svg>
  ),
  Help: (p: P) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1.1 1-1.1 1.7v.4" />
      <circle cx="12" cy="17" r=".6" fill="currentColor" />
    </Svg>
  ),
  Close: (p: P) => (
    <Svg {...p}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Svg>
  ),
  Upload: (p: P) => (
    <Svg {...p}>
      <path d="M12 16V4" />
      <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
      <path d="M4.5 14.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" />
    </Svg>
  ),
  Trash: (p: P) => (
    <Svg {...p}>
      <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 12.5h9l1-12.5" />
    </Svg>
  ),
  Copy: (p: P) => (
    <Svg {...p}>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
    </Svg>
  ),
  Sparkle: (p: P) => (
    <Svg {...p}>
      <path d="M12 3.5c.6 4.2 2.3 5.9 6.5 6.5-4.2.6-5.9 2.3-6.5 6.5-.6-4.2-2.3-5.9-6.5-6.5 4.2-.6 5.9-2.3 6.5-6.5Z" />
      <path d="M18.5 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5Z" />
    </Svg>
  ),
  Chevron: (p: P) => (
    <Svg {...p}>
      <path d="m8 10 4 4 4-4" />
    </Svg>
  ),
  Shuffle: (p: P) => (
    <Svg {...p}>
      <path d="M3.5 7h3.2c2 0 3.3 1 4.3 2.6l2 3.8c1 1.6 2.3 2.6 4.3 2.6h3.2" />
      <path d="M3.5 17h3.2c1.4 0 2.4-.5 3.2-1.3M14.8 8.3c.8-.8 1.8-1.3 3.2-1.3h2.5" />
      <path d="m18 4.5 2.5 2.5L18 9.5M18 14.5l2.5 2.5-2.5 2.5" />
    </Svg>
  ),
  Code: (p: P) => (
    <Svg {...p}>
      <path d="m8.5 7.5-5 4.5 5 4.5M15.5 7.5l5 4.5-5 4.5" />
    </Svg>
  ),
  Link: (p: P) => (
    <Svg {...p}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </Svg>
  ),
  Image: (p: P) => (
    <Svg {...p}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="m20.5 15.5-4.5-4.5-8.5 8.5" />
    </Svg>
  ),
  Mirror: (p: P) => (
    <Svg {...p}>
      <path d="M12 3v18" />
      <path d="M9 7 4 12l5 5Z" />
      <path d="m15 7 5 5-5 5Z" opacity=".5" />
    </Svg>
  ),
  Layers: (p: P) => (
    <Svg {...p}>
      <path d="m12 3.5 8.5 4.5L12 12.5 3.5 8Z" />
      <path d="m3.5 12 8.5 4.5 8.5-4.5" />
      <path d="m3.5 16 8.5 4.5 8.5-4.5" />
    </Svg>
  ),
  Sun: (p: P) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
    </Svg>
  ),
  Wave: (p: P) => (
    <Svg {...p}>
      <path d="M2.5 9c2.4 0 2.4-3 4.8-3s2.4 3 4.7 3 2.4-3 4.8-3 2.4 3 4.7 3" />
      <path d="M2.5 15c2.4 0 2.4-3 4.8-3s2.4 3 4.7 3 2.4-3 4.8-3 2.4 3 4.7 3" />
      <path d="M2.5 21c2.4 0 2.4-3 4.8-3s2.4 3 4.7 3 2.4-3 4.8-3 2.4 3 4.7 3" opacity=".5" />
    </Svg>
  ),
  Shapes: (p: P) => (
    <Svg {...p}>
      <circle cx="7.5" cy="7.5" r="4" />
      <rect x="13" y="13" width="7.5" height="7.5" rx="1" />
      <path d="M17 3.5 21 10h-8Z" />
      <path d="M7.5 13.5 11 20H4Z" />
    </Svg>
  ),
  Palette: (p: P) => (
    <Svg {...p}>
      <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.2-1-1.4-1-2.5 0-.9.7-1.6 1.6-1.6H17a3.5 3.5 0 0 0 3.5-3.5c0-4.2-3.8-7.7-8.5-7.7Z" />
      <circle cx="7.8" cy="11" r="1.1" fill="currentColor" />
      <circle cx="10.5" cy="7.3" r="1.1" fill="currentColor" />
      <circle cx="15" cy="7.8" r="1.1" fill="currentColor" />
    </Svg>
  ),
  Gem: (p: P) => (
    <Svg {...p}>
      <path d="M6.5 4h11l3.5 5-9 11L3 9Z" />
      <path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5" />
    </Svg>
  ),
  Grid: (p: P) => (
    <Svg {...p}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </Svg>
  ),
  Keyboard: (p: P) => (
    <Svg {...p}>
      <rect x="2.5" y="6" width="19" height="12" rx="2" />
      <path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14h10" />
    </Svg>
  ),
};

/** Small glyphs for the geometric shape picker. */
export function ShapeGlyph({ type, size = 22 }: { type: string; size?: number }) {
  const s = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' as const };
  const poly = (n: number, r = 8, rot = -Math.PI / 2) =>
    Array.from({ length: n }, (_, i) => {
      const a = rot + (i * Math.PI * 2) / n;
      return `${12 + Math.cos(a) * r},${12 + Math.sin(a) * r}`;
    }).join(' ');
  const star = (n: number) =>
    Array.from({ length: n * 2 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / n;
      const r = i % 2 ? 3.6 : 8.5;
      return `${12 + Math.cos(a) * r},${12 + Math.sin(a) * r}`;
    }).join(' ');
  let el: ReactNode;
  switch (type) {
    case 'circle': el = <circle cx="12" cy="12" r="8" {...s} />; break;
    case 'triangle': el = <polygon points={poly(3, 8.5)} {...s} />; break;
    case 'square': el = <rect x="5" y="5" width="14" height="14" rx="1" {...s} />; break;
    case 'rectangle': el = <rect x="3.5" y="8" width="17" height="8" rx="1" {...s} />; break;
    case 'diamond': el = <polygon points="12,3.5 18,12 12,20.5 6,12" {...s} />; break;
    case 'hexagon': el = <polygon points={poly(6, 8.5, 0)} {...s} />; break;
    case 'pentagon': el = <polygon points={poly(5, 8.5)} {...s} />; break;
    case 'star': el = <polygon points={star(5)} {...s} />; break;
    case 'polygon': el = <polygon points={poly(8, 8.5)} {...s} />; break;
    case 'spiral':
      el = <path d="M12 12c0-1 1-1.6 1.8-1.2 1.2.6 1.2 2.4 0 3.2-1.8 1.2-4.2 0-4.6-2-.6-2.8 1.6-5.2 4.4-5.2 3.4 0 5.8 3 5.4 6.2-.4 3.8-4 6.4-7.8 5.8" {...s} />;
      break;
    case 'organic':
      el = <path d="M12.5 3.8c3.6 0 7.4 2.6 6.9 6.6-.4 3-3.4 3.6-3.6 6.2-.2 2.4-2.6 4-5 3.4-3.2-.8-6.8-3.6-6.6-7.6.2-4.4 4.4-8.6 8.3-8.6Z" {...s} />;
      break;
    default: el = <polygon points="5,9 13,3.8 19.5,9.5 16.5,19 7,17.5" {...s} />;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {el}
    </svg>
  );
}
