import { Icon } from './icon'

export const Foot = () => (
  <footer className="foot">
    <div className="sky-photo" aria-hidden="true">
      <img className="photo" loading="lazy" src="/clouds.webp" alt="" />
    </div>
    <div className="foot-top">
      <p>
        Say hi.
        <br />
        <em>Someone will answer.</em>
      </p>
      <nav aria-label="Footer">
        <a href="#top">Back to the top</a>
        <a href="#rule">The rule</a>
        <a href="#endings">Where the $2 goes</a>
        <a href="#chain">On the chain</a>
        <a href="#questions">Questions</a>
        <a href="/privacy">Privacy</a>
      </nav>
    </div>
    <div className="foot-bot">
      <span>© 2026 Kite</span>
      <span>Built on Stellar</span>
      <span>The people on this page are made up. Their portraits are generated.</span>
    </div>
    <div className="word" aria-hidden="true">
      Kite
      <Icon name="kite" />
    </div>
  </footer>
)
