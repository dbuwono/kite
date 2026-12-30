import { Icon } from './icon'
import { Reveal } from './reveal'

export const Rule = () => (
  <section className="wrap" id="rule">
    <Reveal className="head">
      <h2>
        Ghosting is free.
        <br />
        Here it <em>costs $2.</em>
      </h2>
      <p>Kite changes one thing about matching. The only way to lose your $2 is to leave someone waiting.</p>
    </Reveal>

    <div className="feats">
      <Reveal as="article">
        <div className="art a-sky">
          <div className="mini">
            <div className="mini-row">
              <img loading="lazy" src="/people/alex.webp" alt="" />
              You<b className="num">$2</b>
            </div>
            <div className="mini-row">
              <img loading="lazy" src="/people/lin.webp" alt="" />
              Lin<b className="num">$2</b>
            </div>
            <div className="mini-sum">
              Held for this chat<b className="num">$4</b>
            </div>
          </div>
        </div>
        <h3>$2 each, held together</h3>
        <p>Both of you put in the same amount at a match. It stays held until the chat ends.</p>
      </Reveal>
      <Reveal as="article">
        <div className="art a-gold">
          <div className="clock">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" />
              <circle cx="60" cy="60" r="52" pathLength={100} className="run" />
            </svg>
            <div>
              <b className="num">48h</b>
              <span>Your turn</span>
            </div>
          </div>
        </div>
        <h3>48 hours to reply</h3>
        <p>Your reply hands the turn over and starts a new 48 hours for the other person.</p>
      </Reveal>
      <Reveal as="article">
        <div className="art a-ink">
          <div className="blind">
            <img loading="lazy" src="/people/zuri.webp" alt="" />
            <div className="blind-dots">
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
            </div>
          </div>
        </div>
        <h3>Blind mode</h3>
        <p>Turn it on and photos start blurred. They clear a little with every reply.</p>
      </Reveal>
    </div>
  </section>
)
