import type { CSSProperties } from "react";

export default function BrandMark({
  size = 32,
  style,
}: {
  size?: number;
  style?: CSSProperties;
}) {
  const iconSize = Math.round(size * 0.56);
  return (
    <div
      className="brand-mark"
      style={{ width: size, height: size, ...style }}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M12 2.5 20.5 7.25v9.5L12 21.5l-8.5-4.75v-9.5L12 2.5Z" />
        <path d="M9 9.5 6.5 12 9 14.5" />
        <path d="M15 9.5 17.5 12 15 14.5" />
        <path d="M13 8.5 11 15.5" />
      </svg>
    </div>
  );
}
