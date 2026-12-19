// One set of timings and curves for every interface motion on the site (see MOTION.md).
// Interface moves stay under 300 ms, exits are faster than entrances, nothing appears from
// scale 0, and selections settle without bouncing.
export const DUR = { press: 0.11, quick: 0.18, base: 0.24, enter: 0.34, exit: 0.16, reveal: 0.6 };
export const EASE = {
  out: [0.23, 1, 0.32, 1], // things that open or arrive
  travel: [0.77, 0, 0.175, 1], // things that travel
  in: [0.55, 0, 1, 0.45], // things that leave
};
// Near-critically damped: the selection indicator glides and stops, no wobble.
export const SPRING_SELECT = { type: "spring", stiffness: 520, damping: 42, mass: 0.8 };

// Content that swaps in place (a form for another form, one notice for another).
export const swap = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0, transition: { duration: DUR.enter, ease: EASE.out } },
  exit: { opacity: 0, y: -4, transition: { duration: DUR.exit, ease: EASE.in } },
};
// A notice that rises from the bottom edge and drops back.
export const toast = {
  initial: { opacity: 0, y: 16, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, transition: { duration: DUR.enter, ease: EASE.out } },
  exit: { opacity: 0, y: 10, transition: { duration: DUR.exit, ease: EASE.in } },
};
