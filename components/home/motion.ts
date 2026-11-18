/*
 * The home page's entrances on the site's one curve and three durations
 * (docs/design-system.md "Gloss"): the globals' animate-rise and animate-pop
 * run at their own older lengths, so the home page calls the same keyframes
 * at --dur-slow. Under reduced motion the global rule ends them at once, in
 * their final, visible state.
 */

/** Fades and rises 14px into place. */
export const RISE = "animate-[rise_var(--dur-slow)_var(--ease)_both]";
/** Pops in from slightly small, with a small overshoot. */
export const POP = "animate-[pop_var(--dur-slow)_var(--ease)_both]";
