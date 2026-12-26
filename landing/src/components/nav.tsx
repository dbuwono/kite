import { Icon } from './icon'

export const Nav = () => (
  <header className="nav">
    <a className="logo" href="#top">
      <Icon name="kite" width={38} height={38} aria-hidden="true" />
      Kite
    </a>
    <nav aria-label="Main">
      <a href="#rule">The rule</a>
      <a href="#endings">Where the $2 goes</a>
      <a href="#questions">Questions</a>
    </nav>
  </header>
)
