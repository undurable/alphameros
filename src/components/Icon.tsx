const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
  delete: 'M8 5h12v14H8l-6-7zM11 9l6 6M17 9l-6 6',
  sound: 'M4 9.5h3l5-4v13l-5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11',
  muted: 'M4 9.5h3l5-4v13l-5-4H4zM16 9.5l5 5M21 9.5l-5 5',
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
