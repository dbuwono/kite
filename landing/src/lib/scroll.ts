import { useEffect, useEffectEvent } from 'react'

export const clamp = (value: number) => Math.min(1, Math.max(0, value))

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** How far the window has gone through an element taller than itself, from 0 to 1. */
export const through = (element: HTMLElement) =>
  clamp(-element.getBoundingClientRect().top / (element.offsetHeight - innerHeight))

/** Draws once at the start, then at most once a frame while the page scrolls or changes size. */
export const useScrollFrame = (draw: () => void) => {
  const onFrame = useEffectEvent(draw)

  useEffect(() => {
    let frame = 0
    const queue = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0
        onFrame()
      })
    }
    onFrame()
    addEventListener('scroll', queue, { passive: true })
    addEventListener('resize', queue)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('scroll', queue)
      removeEventListener('resize', queue)
    }
  }, [])
}
