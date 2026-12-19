import React from "react";
import { m } from "framer-motion";
import { DUR, EASE } from "./tokens";

// A section that rises 18 px into place the first time it scrolls into view. Transform and
// opacity only, so nothing around it moves.
export default function Reveal({ as = "div", delay = 0, y = 18, children, ...rest }) {
  const C = m[as] || m.div;
  return (
    <C
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: DUR.reveal, ease: EASE.out, delay }}
      {...rest}
    >
      {children}
    </C>
  );
}
