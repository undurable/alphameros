const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
} as const;

interface Props {
  name: keyof typeof PATHS;
  /** Accessible label; omit for decorative icons. */
  label?: string;
  size?: number;
}

/** Inline stroke icon. Decorative unless a label is given. */
export function Icon({ name, label, size = 20 }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
