import { Icon } from './icon'

/** The app on a phone. Which screen shows is decided by data-s on the story around it. */
export const Phone = () => (
  <div className="screen">
    <div className="bar">
      <b>9:41</b>
      <i className="island"></i>
      <span className="bar-r">
        <svg viewBox="0 0 20 14" className="i-sig">
          <path d="M1 10h2.6v3H1zM5.8 7.5h2.6V13H5.8zM10.6 4.5h2.6V13h-2.6zM15.4 1H18v12h-2.6z" fill="currentColor" />
        </svg>
        <i className="batt"></i>
      </span>
    </div>

    <div className="scr s-disc">
      <div className="top">
        <Icon name="kite" className="tl" />
        <b>Kite</b>
        <span className="num">$8</span>
        <img loading="lazy" src="/people/alex.webp" alt="" />
      </div>
      <div className="card under">
        <img loading="lazy" src="/people/nadia.webp" alt="" />
      </div>
      <div className="card lead">
        <img loading="lazy" src="/people/lin-large.webp" alt="" />
        <span className="tag t1">
          <Icon name="kite" />
          Replies to 96%
        </span>
        <div className="card-b">
          <span className="tag">
            <Icon name="pin" />2 km away
          </span>
          <div className="who">
            <b>Lin</b>
            <span className="num">30</span>
          </div>
          <p>Product designer. I get lost on hikes, mostly on purpose.</p>
          <div className="swipe">
            <span>
              Pass
              <svg viewBox="0 0 90 30">
                <path d="M88 26C60 30 26 24 3 4M3 14V3h11" />
              </svg>
            </span>
            <i>
              <Icon name="heart" />
            </i>
            <span>
              Like
              <svg viewBox="0 0 90 30">
                <path d="M2 26C30 30 64 24 87 4M87 14V3H76" />
              </svg>
            </span>
          </div>
        </div>
      </div>
      <div className="tabs">
        <span className="on">Discover</span>
        <span>Chats</span>
        <span>You</span>
      </div>
    </div>

    <div className="scr s-match">
      <div className="pair">
        <img loading="lazy" src="/people/lin-large.webp" alt="" />
        <img loading="lazy" src="/people/alex.webp" alt="" />
        <span>
          <Icon name="kite-bare" />
        </span>
      </div>
      <h3>You matched!</h3>
      <p>You both put in $2. Reply within 48 hours or Lin gets yours.</p>
      <div className="btn">Put in $2</div>
    </div>

    <div className="scr s-chat">
      <div className="top">
        <span className="back">
          <svg viewBox="0 0 24 24">
            <path d="M14.5 6l-6 6 6 6" />
          </svg>
        </span>
        <b>Lin</b>
        <span className="bye">Goodbye</span>
      </div>
      <div className="fly">
        <img loading="lazy" src="/people/alex.webp" alt="" />
        <svg viewBox="0 0 220 40" className="dots">
          <path d="M4 8Q110 40 216 8" />
        </svg>
        <Icon name="kite" className="flyer" />
        <img loading="lazy" src="/people/lin.webp" alt="" />
      </div>
      <p className="left">16 more replies and you both get $2 back</p>
      <div className="msgs">
        <span className="me">Hi Lin! Nice day for a hike?</span>
        <span>Hi! You picked a good day to match.</span>
        <span className="me">Did you get lost again?</span>
        <span>Ha, I took a wrong turn once. Best view of the trip.</span>
      </div>
      <div className="turn">
        <b>Your turn</b>
        <b>48 hours left</b>
      </div>
      <div className="field">
        Reply to Lin
        <i>
          <Icon name="up" />
        </i>
      </div>
    </div>

    <div className="dim"></div>
    <div className="sheet">
      <i className="grab"></i>
      <div className="face">
        <img loading="lazy" src="/people/lin.webp" alt="" />
        <Icon name="kite" />
      </div>
      <h3>Let go kindly</h3>
      <p>You both get $2 back.</p>
      <span className="line on">No spark for me, but take care!</span>
      <span className="line">I met someone. Thank you, truly.</span>
      <span className="line">I need a break from dating.</span>
      <div className="btn">Send goodbye</div>
    </div>

    <div className="scr s-quiet">
      <div className="pair">
        <img loading="lazy" src="/people/alex.webp" alt="" />
        <img loading="lazy" className="gone" src="/people/maya-large.webp" alt="" />
        <span>
          <Icon name="kite-bare" />
        </span>
      </div>
      <h3>Maya went quiet</h3>
      <strong className="num">+$4</strong>
      <p>Your $2 came back, plus the $2 Maya left behind.</p>
      <div className="btn">Meet someone new</div>
    </div>
  </div>
)
