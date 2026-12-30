'use client'

import { type CSSProperties, type MouseEvent, useEffect, useRef, useState } from 'react'

import { type Cloud, clouds, people, type Person } from '@/lib/data'
import { clamp, reducedMotion, through, useScrollFrame } from '@/lib/scroll'

import { Icon } from './icon'
import { Phone } from './phone'
import { StellarLogo } from './stellar-logo'

const steps = [
  {
    title: 'Swipe right on someone who replies',
    text: 'Every card shows how often that person answers, so you know before you like them.',
  },
  { title: 'You both put in $2', text: 'It is held while you talk. Kite takes none of it.' },
  { title: 'Keep the kite up', text: 'You take turns. Every reply gives the other person a fresh 48 hours.' },
  { title: 'No spark? Say so', text: 'Pick a kind line and send it. The chat ends and you both get your $2 back.' },
  {
    title: 'If they go quiet, you get both',
    text: 'After 48 hours of silence, your $2 comes back with theirs on top.',
  },
]
// How far through the story each step gives way to the next.
const stops = [0.32, 0.48, 0.64, 0.82]

const unit = (px: number) => `calc(${px / 20.48} * var(--u))`

const cloudStyle = ({ x, y, w, h, to: [fx, fy, turn] }: Cloud, i: number): CSSProperties => {
  const across =
    x < 0 ? { left: unit(x) } : x + w > 2048 ? { right: unit(2048 - x - w) } : { left: `calc(50% + ${unit(x - 1024)})` }
  const down = y < 576 && y + h < 900 ? { top: unit(y) } : { bottom: unit(1152 - y - h) }
  return { '--n': i, '--fx': fx, '--fy': fy, '--fr': turn, '--w': w / 20.48, ...across, ...down }
}

const floatStyle = ({ x, y, size }: Person, i: number): CSSProperties => ({
  '--n': i,
  '--x': `${x}%`,
  '--y': `${y}%`,
  '--s': `${size}px`,
  '--d': `${-i * 0.9}s`,
  '--t': `${5 + (i % 3)}s`,
})

/** The hero. As you scroll its words leave, the clouds come loose, and the phone plays five steps in the same sky. */
export const Story = () => {
  const story = useRef<HTMLDivElement>(null)
  const cloudBox = useRef<HTMLDivElement>(null)
  const string = useRef<SVGSVGElement>(null)
  const lilt = useRef<HTMLDivElement>(null)
  const floats = useRef<HTMLDivElement>(null)
  const copy = useRef<HTMLDivElement>(null)
  const stepList = useRef<HTMLOListElement>(null)
  const phone = useRef<HTMLDivElement>(null)
  const dots = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const [intro, setIntro] = useState(false)

  // The entrance waits for the paper to load, but never longer than a second.
  useEffect(() => {
    let left = false
    const paper = [...(cloudBox.current?.querySelectorAll('img') ?? [])]
    Promise.race([
      Promise.allSettled(paper.map((img) => img.decode())),
      new Promise((done) => setTimeout(done, 1000)),
    ]).then(() => {
      if (!left) setIntro(true)
    })
    return () => {
      left = true
    }
  }, [])

  // Runs on every frame of a scroll, so it writes to the elements and leaves React only the step.
  useScrollFrame(() => {
    if (
      !story.current ||
      !cloudBox.current ||
      !string.current ||
      !lilt.current ||
      !floats.current ||
      !copy.current ||
      !stepList.current ||
      !phone.current ||
      !dots.current
    )
      return
    const reduce = reducedMotion()
    const p = through(story.current)
    const away = clamp(p / 0.1)
    const enter = 1 - (1 - clamp(p / 0.16)) ** 3
    copy.current.style.opacity = `${1 - away}`
    copy.current.style.visibility = away === 1 ? 'hidden' : ''
    // The string goes first, then everything it held together comes loose.
    string.current.style.opacity = `${1 - clamp(p / 0.025)}`
    floats.current.style.opacity = `${reduce ? 1 - away : 1}`
    floats.current.style.visibility = p > (reduce ? 0.1 : 0.24) ? 'hidden' : ''
    lilt.current.style.opacity = `${1 - away}`
    phone.current.style.opacity = `${reduce ? Number(away === 1) : 1}`
    if (!reduce) {
      copy.current.style.transform = `translateY(${-away * 60}px)`
      const sheets = cloudBox.current.children as HTMLCollectionOf<HTMLElement>
      clouds.forEach(({ at, to: [x, y, turn] }, i) => {
        // Slow to lift, then quick to leave.
        const gone = clamp((p - at * 0.8) / 0.17) ** 1.7
        sheets[i].style.transform =
          `translate(${x * gone}cqw, ${y * gone * 1.25}cqh) rotate(${turn * gone}deg) scale(${1 + gone * 0.18})`
        sheets[i].style.visibility = gone === 1 ? 'hidden' : ''
      })
      const faces = floats.current.children as HTMLCollectionOf<HTMLElement>
      people.forEach(({ x, y }, i) => {
        const gone = clamp((p - ((i * 3) % 7) * 0.012) / 0.14) ** 1.6
        const side = x > 50 ? 1 : -1
        faces[i].style.transform =
          `translate(${side * gone * 42}vw, ${(y - 50) * gone * 1.1}vh) rotate(${side * gone * 50}deg)`
      })
      lilt.current.style.transform = `translate(${away * 120}px, ${-away * 220}px) rotate(${away * 14}deg)`
      phone.current.style.transform = `translateY(${(1 - enter) * 100}vh) scale(${0.9 + enter * 0.1})`
    }
    stepList.current.style.opacity = dots.current.style.opacity = `${clamp((p - 0.1) / 0.08)}`
    const next = stops.findIndex((stop) => p < stop)
    setStep(next < 0 ? 4 : next)
  })

  const play = (event: MouseEvent) => {
    if (!story.current) return
    event.preventDefault()
    const { offsetTop, offsetHeight } = story.current
    scrollTo({
      top: offsetTop + (offsetHeight - innerHeight) * 0.22,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    })
  }

  return (
    <div className={intro ? 'story intro' : 'story'} id="story" data-s={step} ref={story}>
      <section className="sky" aria-label="Kite">
        <div className="clouds" ref={cloudBox} aria-hidden="true">
          {clouds.map((cloud, i) => (
            <img key={cloud.id} src={`/clouds/${cloud.id}.webp`} alt="" style={cloudStyle(cloud, i)} />
          ))}
        </div>

        <svg className="string" ref={string} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M28.5 16.5Q56 23 84 26" />
        </svg>
        <div className="lilt" ref={lilt} aria-hidden="true">
          <Icon name="kite" />
        </div>

        <div className="floats" ref={floats}>
          {people.map((person, i) => (
            <div key={person.id} className={person.x > 50 ? 'fl r' : 'fl'} style={floatStyle(person, i)}>
              <img loading="lazy" src={`/people/${person.id}.webp`} alt="" />
              <div className="fc">
                <b>{`${person.name}, ${person.age}`}</b>
                <span>{`${person.away} away`}</span>
                <p>{person.bio}</p>
                <i>{`Replies to ${person.rate}`}</i>
              </div>
            </div>
          ))}
        </div>

        <div className="copy" ref={copy}>
          <p className="pill">A match holds $2 from each of you</p>
          <h1>
            Someone is always <em>on the other end</em>
          </h1>
          <p className="sub">
            Kite is a dating app where nobody disappears. Reply or say a kind goodbye, and you both get your $2 back.
          </p>
          <div className="ctas">
            <a className="cta cta-main" href="#story" onClick={play}>
              See how it works
              <Icon name="arrow" width={18} height={18} aria-hidden="true" />
            </a>
            <a className="cta cta-glass" href="#endings">
              Where the $2 goes
            </a>
          </div>
          <p className="built">
            Built on <StellarLogo />
          </p>
        </div>

        <div className="stage">
          <ol className="steps" ref={stepList}>
            {steps.map(({ title, text }, i) => (
              <li key={title} className={i === step ? 'on' : undefined}>
                <h2>{title}</h2>
                <p>{text}</p>
              </li>
            ))}
          </ol>

          <div className="phone" ref={phone} aria-hidden="true">
            {/* Out of sight until a scroll, so its fonts and photos wait for the hero. */}
            {intro && <Phone />}
          </div>
          <div className="prog" ref={dots} aria-hidden="true">
            {steps.map(({ title }, i) => (
              <i key={title} className={i <= step ? 'on' : undefined} />
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
