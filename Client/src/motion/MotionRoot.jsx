import React from "react";
import { LazyMotion, MotionConfig, domMax } from "framer-motion";
import { DUR, EASE } from "./tokens";

// framer-motion for the whole app, loaded once. `m.*` components only (strict), and
// reducedMotion="user": when the visitor asks for less motion, transforms and layout moves are
// skipped and only quick opacity changes remain.
export default function MotionRoot({ children }) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: DUR.base, ease: EASE.out }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
