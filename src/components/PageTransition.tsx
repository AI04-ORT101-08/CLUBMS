import { ReactNode } from "react";

interface PageTransitionProps {
  children: ReactNode;
}

// Lightweight CSS fade: no exit delay between pages, respects reduced motion.
const PageTransition = ({ children }: PageTransitionProps) => (
  <div className="motion-safe:animate-[fade-in_150ms_ease-out]">{children}</div>
);

export default PageTransition;
