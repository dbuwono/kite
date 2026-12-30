'use client'

import { useRef, useState } from 'react'

import { reducedMotion, through, useScrollFrame } from '@/lib/scroll'

// Where each stake goes, by the way the chat ended.
const endings = [
  {
    title: 'You both keep going',
    text: 'Ten replies each and both stakes come back. By then you probably have plans.',
    you: 2,
    them: 2,
  },
  {
    title: 'One of you says goodbye',
    text: 'Any time before your clock runs out, in one kind line. Both stakes come back right away.',
    you: 2,
    them: 2,
  },
  {
    title: 'One of you goes quiet',
    text: 'After 48 hours of silence, both stakes go to the person who was left waiting.',
    you: 4,
    them: 0,
  },
]

/** On a wide screen the section pins and scrolling picks the ending. Elsewhere a tap does. */
const isPinned = (section: HTMLElement) => getComputedStyle(section.firstElementChild!).position === 'sticky'

export const Endings = () => {
  const section = useRef<HTMLElement>(null)
  const [ending, setEnding] = useState(0)

  useScrollFrame(() => {
    if (section.current && isPinned(section.current)) setEnding(Math.min(2, Math.floor(through(section.current) * 3)))
  })

  const choose = (i: number) => {
    if (!section.current || !isPinned(section.current)) return setEnding(i)
    const { offsetTop, offsetHeight } = section.current
    scrollTo({
      top: offsetTop + ((offsetHeight - innerHeight) * (i + 0.5)) / 3,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    })
  }

  return (
    <section className="ends" id="endings" ref={section}>
      <div className="ends-pin wrap">
        <div className="ends-l">
          <h2>
            Three ways a chat <em>can end</em>
          </h2>
          <ul>
            {endings.map(({ title, text }, i) => (
              <li key={title} className={i === ending ? 'on' : undefined}>
                <button type="button" aria-pressed={i === ending} onClick={() => choose(i)}>
                  {title}
                </button>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <div className="ends-r" id="ends-r" data-s={ending}>
          <div className="ends-sky">
            <img className="photo" loading="lazy" src="/clouds.webp" alt="" />
            <svg className="ends-air" viewBox="0 0 400 260" aria-hidden="true">
              <g className="tether">
                <path d="M143 131C150 180 92 190 92 290" />
                <path d="M143 131C150 180 308 180 308 290" />
              </g>
              <g className="ends-kite">
                <use href="#kite" x="132" width={136} height={136} />
              </g>
            </svg>
            <div className="purse p-you">
              <img loading="lazy" src="/people/alex.webp" alt="" />
              <span>You get</span>
              <b className="num">{`$${endings[ending].you}`}</b>
            </div>
            <div className="purse p-lin">
              <img loading="lazy" src="/people/lin.webp" alt="" />
              <span>Lin gets</span>
              <b className="num">{`$${endings[ending].them}`}</b>
            </div>
            <p className="ends-line">
              <span>Kite keeps</span>
              <b className="num">$0</b>
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
