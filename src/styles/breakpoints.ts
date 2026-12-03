/** Responsive breakpoints shared with layout.css (T20, world). */
export const BREAKPOINTS = {
  /** mobile: width < tablet */
  tablet: 768,
  /** desktop: width >= desktop */
  desktop: 1200,
  /** narrowest supported width (no horizontal overflow) */
  minWidth: 360,
} as const;

export const MEDIA = {
  mobile: `(max-width: ${BREAKPOINTS.tablet - 0.02}px)`,
  tablet: `(min-width: ${BREAKPOINTS.tablet}px) and (max-width: ${BREAKPOINTS.desktop - 0.02}px)`,
  desktop: `(min-width: ${BREAKPOINTS.desktop}px)`,
  reducedMotion: '(prefers-reduced-motion: reduce)',
} as const;
