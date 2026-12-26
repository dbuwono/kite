'use client'

import { type ReactNode, useEffect, useRef, useState } from 'react'

type Props = { as?: 'div' | 'article' | 'h2'; className?: string; children: ReactNode }

/** Rises into place once, the first time it is seen. */
export const Reveal = ({ as: Tag = 'div', className = '', children }: Props) => {
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)

  useEffect(() => {
    if (!ref.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setSeen(true)
        observer.disconnect()
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  return (
    <Tag
      ref={(element: HTMLElement | null) => {
        ref.current = element
      }}
      className={`${className}${seen ? ' in' : ''}`.trim() || undefined}
      data-r
    >
      {children}
    </Tag>
  )
}
