'use client'

import { useRef } from 'react'

import { clamp, reducedMotion, useScrollFrame } from '@/lib/scroll'

import { Icon } from './icon'
import { Reveal } from './reveal'

/** What the contract holds. The slip swings in, then clouds rise over everything the chain never sees. */
export const Contract = () => {
  const vault = useRef<HTMLDivElement>(null)
  const slip = useRef<HTMLDivElement>(null)
  const leftIn = useRef<HTMLDivElement>(null)
  const leftCloud = useRef<HTMLDivElement>(null)
  const rightIn = useRef<HTMLDivElement>(null)
  const rightCloud = useRef<HTMLDivElement>(null)

  useScrollFrame(() => {
    if (!vault.current || !slip.current || reducedMotion()) return
    const { top, height } = vault.current.getBoundingClientRect()
    if (top > innerHeight || top + height < 0) return
    // 0 as the panel enters, 1 once its middle reaches the middle of the window
    const seen = clamp((innerHeight - top) / (innerHeight / 2 + height / 2))
    const drop = 1 - (1 - clamp(seen / 0.6)) ** 3
    slip.current.style.transform = `translateY(${(1 - drop) * -260}px) rotate(${(1 - clamp((seen - 0.2) / 0.8)) * -7 - 1.5}deg)`
    // On a phone the panel is taller than the screen, so each cloud waits until it is in view
    const tall = height > innerHeight
    const veils = [
      [leftIn, leftCloud],
      [rightIn, rightCloud],
    ]
    veils.forEach(([inside, cloud], i) => {
      if (!inside.current || !cloud.current) return
      const start = tall ? 0.6 + i * 0.2 : 0.4 + i * 0.1
      const rise = 1 - (1 - clamp((seen - start) / (tall ? 0.2 : 0.5))) ** 2
      cloud.current.style.transform = `translateY(${(1 - rise) * 380}px)`
      inside.current.style.transform = `translateY(${(1 - rise) * -50 + rise * 26}px)`
    })
  })

  return (
    <section className="wrap chain" id="chain">
      <Reveal className="head">
        <h2>
          The rule runs <em>on its own</em>
        </h2>
        <p>
          A contract on Stellar holds both stakes and pays them out. It has no owner, so nobody at Kite can take the
          money or change who gets it.
        </p>
      </Reveal>
      <div className="vault" id="vault" ref={vault}>
        <img loading="lazy" className="v-back v-1" src="/clouds/top-1.webp" alt="" />
        <img loading="lazy" className="v-back v-2" src="/clouds/top-2.webp" alt="" />
        <img loading="lazy" className="v-back v-3" src="/clouds/low-2.webp" alt="" />

        <div className="slip" ref={slip}>
          <Icon name="kite-bare" className="slip-kite" aria-hidden="true" />
          <div className="slip-paper">
            <h3>What the chain sees</h3>
            <dl>
              <div>
                <dt>GBK2…9QXA</dt>
                <dd>$2</dd>
              </div>
              <div>
                <dt>GDT7…W4LM</dt>
                <dd>$2</dd>
              </div>
              <div className="slip-sum">
                <dt>Held</dt>
                <dd>$4</dd>
              </div>
              <div>
                <dt>Turn</dt>
                <dd>GBK2…9QXA</dd>
              </div>
              <div>
                <dt>Replies</dt>
                <dd>6 and 7 of 10</dd>
              </div>
              <div>
                <dt>Chat</dt>
                <dd>Open</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="veil veil-l">
          <div className="veil-in" ref={leftIn} aria-hidden="true">
            <span className="say say-1">Did you get lost again?</span>
            <span className="say say-2">Best view of the trip.</span>
          </div>
          <div className="veil-cloud" ref={leftCloud}>
            <img loading="lazy" src="/clouds/corner-3.webp" alt="" />
            <div className="veil-text">
              <h3>Your words stay off it</h3>
              <p>Nothing you write goes on the chain.</p>
            </div>
          </div>
        </div>

        <div className="veil veil-r">
          <div className="veil-in" ref={rightIn} aria-hidden="true">
            <figure className="snap">
              <img loading="lazy" src="/people/lin.webp" alt="" />
              <figcaption>Lin, 30</figcaption>
            </figure>
          </div>
          <div className="veil-cloud" ref={rightCloud}>
            <img loading="lazy" src="/clouds/corner-4.webp" alt="" />
            <div className="veil-text">
              <h3>So does who you are</h3>
              <p>No photo, no name, no age. Just two addresses.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
