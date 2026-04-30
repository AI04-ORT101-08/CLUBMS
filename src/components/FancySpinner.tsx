import { cn } from "@/lib/utils";

import { FancySpinner } from "@/components/FancySpinner";
interface FancySpinnerProps {
  className?: string;
  /** Pixel size of the spinner (width = height). Default 24 to match Loader2 h-6 w-6. */
  size?: number;
}

/**
 * Animated 4-ring spinner in the MiraiSpace rose/red palette.
 * Drop-in replacement for lucide-react's Loader2.
 * Use the `className` prop with Tailwind sizing (h-4 w-4 etc.) just like Loader2.
 */
export const FancySpinner = ({ className, size }: FancySpinnerProps) => {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn("fancy-spinner inline-block align-middle", className)}
      style={size ? { width: size, height: size } : undefined}
    >
      <svg
        viewBox="0 0 240 240"
        width="100%"
        height="100%"
        className="block"
        aria-hidden="true"
      >
        <circle
          className="fancy-spinner__ring fancy-spinner__ring--a"
          cx="120"
          cy="120"
          r="105"
          fill="none"
          strokeWidth="20"
          strokeDasharray="0 660"
          strokeDashoffset="-330"
          strokeLinecap="round"
        />
        <circle
          className="fancy-spinner__ring fancy-spinner__ring--b"
          cx="120"
          cy="120"
          r="35"
          fill="none"
          strokeWidth="20"
          strokeDasharray="0 220"
          strokeDashoffset="-110"
          strokeLinecap="round"
        />
        <circle
          className="fancy-spinner__ring fancy-spinner__ring--c"
          cx="85"
          cy="120"
          r="70"
          fill="none"
          strokeWidth="20"
          strokeDasharray="0 440"
          strokeLinecap="round"
        />
        <circle
          className="fancy-spinner__ring fancy-spinner__ring--d"
          cx="155"
          cy="120"
          r="70"
          fill="none"
          strokeWidth="20"
          strokeDasharray="0 440"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
};

export default FancySpinner;