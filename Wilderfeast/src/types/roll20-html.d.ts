// Roll20 HTML attributes Astro doesn't know about
// (name on a <span>, type on a <select>, custom attributes...)
// Astro's own narrower types still win, like a <button>'s roll and action types
declare namespace astroHTML.JSX {
  interface HTMLAttributes {
    name?: string | undefined | null;
    type?: string | undefined | null;
    [attribute: string]: unknown;
  }
}
