import React from "react";
import { m } from "framer-motion";
import { DUR, EASE } from "./tokens";

// A tick that draws itself: the finish of an action (a proposal sent, a job posted).
export default function DoneCheck({ size = 18, stroke = 2.4, delay = 0.05, className }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <m.path
        d="M4.5 10.5l3.6 3.6L15.8 6"
        stroke="currentColor"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: DUR.base + 0.06, ease: EASE.out, delay }}
      />
    </svg>
  );
}
