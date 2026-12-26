import type { SVGProps } from 'react'

type Name = 'kite' | 'kite-bare' | 'arrow' | 'up' | 'heart' | 'pin'

/** One of the drawings in Defs. */
export const Icon = ({ name, ...props }: SVGProps<SVGSVGElement> & { name: Name }) => (
  <svg {...props}>
    <use href={`#${name}`} />
  </svg>
)
