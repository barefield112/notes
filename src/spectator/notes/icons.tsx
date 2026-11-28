/* Original line icons drawn to sit naturally beside iOS system glyphs. */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

const base = (size: number, p: SVGProps<SVGSVGElement>) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
});

export const ChevronLeft = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={2.4}>
    <path d="M15.5 4.5 8 12l7.5 7.5" />
  </svg>
);

export const ChevronDown = ({ size = 18, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={2.6}>
    <path d="m5 9 7 7 7-7" />
  </svg>
);

export const ChevronRight = ({ size = 14, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={2.6}>
    <path d="m9 5 7 7-7 7" />
  </svg>
);

export const Ellipsis = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} stroke="none" fill="currentColor">
    <circle cx="5" cy="12" r="1.9" />
    <circle cx="12" cy="12" r="1.9" />
    <circle cx="19" cy="12" r="1.9" />
  </svg>
);

export const Share = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <path d="M12 2.8v12.4" />
    <path d="M8.2 6.4 12 2.6l3.8 3.8" />
    <path d="M8.6 9.2H6.8a1.8 1.8 0 0 0-1.8 1.8v8.6A1.8 1.8 0 0 0 6.8 21.4h10.4a1.8 1.8 0 0 0 1.8-1.8V11a1.8 1.8 0 0 0-1.8-1.8h-1.8" />
  </svg>
);

export const Check = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={2.3}>
    <path d="m4.5 12.6 4.9 5.4L19.6 5.6" />
  </svg>
);

export const Compose = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.8}>
    <path d="M11.2 4.4H6.4A2.4 2.4 0 0 0 4 6.8v10.8A2.4 2.4 0 0 0 6.4 20h10.8a2.4 2.4 0 0 0 2.4-2.4v-4.8" />
    <path d="M19.9 2.9a1.5 1.5 0 0 1 2.1 2.1l-9.2 9.2-3 .9.9-3z" />
  </svg>
);

export const Search = ({ size = 22, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={2.2}>
    <circle cx="10.4" cy="10.4" r="6.6" />
    <path d="m15.4 15.4 5.2 5.2" />
  </svg>
);

export const Mic = ({ size = 22, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.8}>
    <rect x="8.6" y="2.6" width="6.8" height="12" rx="3.4" />
    <path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0" />
    <path d="M12 17.8v3.4M8.6 21.4h6.8" />
  </svg>
);

export const Checklist = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <circle cx="5.6" cy="7" r="3" fill="currentColor" stroke="none" />
    <path d="m4.2 7 1.1 1.1 1.8-2" stroke="var(--check-cut, #000)" strokeWidth={1.3} />
    <circle cx="5.6" cy="16.6" r="2.6" />
    <path d="M11.4 7h9.4M11.4 16.6h9.4" strokeWidth={1.9} />
  </svg>
);

export const Paperclip = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <path d="m19.4 11.1-7.9 7.9a4.6 4.6 0 0 1-6.5-6.5l8.4-8.4a3.1 3.1 0 0 1 4.4 4.4l-8.2 8.2a1.5 1.5 0 0 1-2.2-2.2l7.4-7.4" />
  </svg>
);

export const Markup = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <circle cx="12" cy="12" r="9.2" />
    <path d="M8.4 19.9 11.2 9.6c.2-.8 1.4-.8 1.6 0l2.8 10.3" />
    <path d="M9.6 15.6h4.8" />
    <path d="M11.2 9.6 12 6.2l.8 3.4" fill="currentColor" />
  </svg>
);

export const Table = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <rect x="2.8" y="4.4" width="18.4" height="15.2" rx="2.2" />
    <path d="M2.8 9.4h18.4M2.8 14.5h18.4M9.8 9.4v10.2" />
  </svg>
);

export const Folder = ({ size = 16, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.6}>
    <path d="M2.8 7.2V6a1.8 1.8 0 0 1 1.8-1.8h4.3l2 2.2h8.5a1.8 1.8 0 0 1 1.8 1.8v9.6a1.8 1.8 0 0 1-1.8 1.8H4.6a1.8 1.8 0 0 1-1.8-1.8z" />
    <path d="M2.8 9.2h18.4" />
  </svg>
);

export const FolderFilled = ({ size = 26, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.8}>
    <path d="M2.6 7V5.9a1.9 1.9 0 0 1 1.9-1.9h4.5l2.1 2.3h8.4a1.9 1.9 0 0 1 1.9 1.9v9.9a1.9 1.9 0 0 1-1.9 1.9H4.5a1.9 1.9 0 0 1-1.9-1.9z" />
    <path d="M2.6 9.3h18.8" />
  </svg>
);

export const Trash = ({ size = 26, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <path d="M3.8 6.2h16.4M9.4 6V4.4a1.2 1.2 0 0 1 1.2-1.2h2.8a1.2 1.2 0 0 1 1.2 1.2V6" />
    <path d="M5.8 6.4 6.9 19.6a1.8 1.8 0 0 0 1.8 1.6h6.6a1.8 1.8 0 0 0 1.8-1.6l1.1-13.2" />
    <path d="M10 10.4v6.8M14 10.4v6.8" />
  </svg>
);

export const NewFolder = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.7}>
    <path d="M12.4 19.6H4.6a1.8 1.8 0 0 1-1.8-1.8V6a1.8 1.8 0 0 1 1.8-1.8h4.3l2 2.2h8.5a1.8 1.8 0 0 1 1.8 1.8v3.4" />
    <path d="M2.8 9.2h18.4" />
    <path d="M18.2 14.2v6.4M15 17.4h6.4" />
  </svg>
);

export const Close = ({ size = 22, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={2.2}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const Undo = ({ size = 24, ...p }: P) => (
  <svg {...base(size, p)} strokeWidth={1.8}>
    <path d="M8.6 5.2 4.4 9.4l4.2 4.2" />
    <path d="M4.6 9.4h9.6a5.6 5.6 0 0 1 0 11.2H11" />
  </svg>
);
