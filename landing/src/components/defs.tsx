/** The drawings every Icon points at. Lilt, the mascot, is the same drawing as app/src/ui/ui-kite.tsx. */
export const Defs = () => (
  <svg width={0} height={0} className="defs" aria-hidden="true">
    <symbol id="kite" viewBox="0 0 100 100">
      <path
        d="M38 72C30 78 34 86 26 89C18 92 16 97 8 96"
        fill="none"
        style={{ stroke: 'var(--kite, #db3d48)' }}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <use href="#kite-body" />
    </symbol>
    <symbol id="kite-bare" viewBox="19 2 76 76">
      <use href="#kite-body" />
    </symbol>
    <g id="kite-body">
      <path
        d="M34 12L82 8C87 8 90 12 89 17L80 62C79 66 76 68 72 68L38 73C34 73 31 71 30 67L25 22C25 16 28 12 34 12Z"
        style={{ fill: 'var(--kite, #db3d48)' }}
      />
      <circle cx="47" cy="38" r="4" style={{ fill: 'var(--face, #fff)' }} />
      <circle cx="68" cy="35" r="4" style={{ fill: 'var(--face, #fff)' }} />
      <path
        d="M50 49Q59 57 67 47"
        fill="none"
        style={{ stroke: 'var(--face, #fff)' }}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </g>
    <symbol id="arrow" viewBox="0 0 24 24">
      <path
        d="M5 12h14M13 6l6 6-6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </symbol>
    <symbol id="up" viewBox="0 0 24 24">
      <path
        d="M12 19V5M6 11l6-6 6 6"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </symbol>
    <symbol id="heart" viewBox="0 0 24 24">
      <path
        d="M12 20.5C5 15.7 2.5 12.3 2.5 8.7 2.5 5.9 4.7 4 7.2 4c1.9 0 3.6 1 4.8 2.8C13.2 5 14.9 4 16.8 4c2.5 0 4.7 1.9 4.7 4.7 0 3.6-2.5 7-9.5 11.8z"
        fill="currentColor"
      />
    </symbol>
    <symbol id="pin" viewBox="0 0 24 24">
      <path
        d="M12 2a7.5 7.5 0 0 0-7.5 7.5C4.5 15 12 22 12 22s7.5-7 7.5-12.5A7.5 7.5 0 0 0 12 2zm0 10.2a2.7 2.7 0 1 1 0-5.4 2.7 2.7 0 0 1 0 5.4z"
        fill="currentColor"
      />
    </symbol>
  </svg>
)
