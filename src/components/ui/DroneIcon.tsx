import type { SVGProps } from 'react';

export interface DroneIconProps extends SVGProps<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number | string;
}

export default function DroneIcon({
  size = 24,
  strokeWidth = 2,
  className,
  ...props
}: DroneIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      {/* Four rotors */}
      <circle cx="5.5" cy="5.5" r="2.75" />
      <circle cx="18.5" cy="5.5" r="2.75" />
      <circle cx="5.5" cy="18.5" r="2.75" />
      <circle cx="18.5" cy="18.5" r="2.75" />
      {/* Arms */}
      <path d="M7.5 7.5 10 10" />
      <path d="M16.5 7.5 14 10" />
      <path d="M7.5 16.5 10 14" />
      <path d="M16.5 16.5 14 14" />
      {/* Central fuselage */}
      <rect x="9.5" y="9.5" width="5" height="5" rx="1.2" />
    </svg>
  );
}
