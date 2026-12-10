"use client";

import { MotionConfig } from "motion/react";

// Turns off Motion animations for users who ask the OS for reduced motion.
export function Providers({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
