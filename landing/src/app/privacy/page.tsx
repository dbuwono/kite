import type { Metadata } from 'next'
import Link from 'next/link'

import { Defs } from '@/components/defs'
import { Icon } from '@/components/icon'

export const metadata: Metadata = {
  title: 'Privacy | Kite',
  description: 'What Kite knows about you, where it is kept, and how to delete it.',
}

const Privacy = () => (
  <main className="legal">
    <Defs />
    <Link className="logo" href="/">
      <Icon name="kite" width={38} height={38} aria-hidden="true" />
      Kite
    </Link>
    <h1>Privacy</h1>
    <p>Last changed on 31 December 2026. This covers the Kite app and this website.</p>

    <h2>What stays on your phone</h2>
    <p>
      Your name, age, bio and photo, who you want to see, and every message you write. Kite does not send them to its
      servers, so we cannot read them. If your phone makes backups, they can be in those too.
    </p>

    <p>
      If you allow it, Kite reads your rough location to show how far away people are. It is worked out on your phone,
      never saved and never sent to us. Reminders about your turn are also made on your phone.
    </p>

    <h2>What we keep</h2>
    <ul>
      <li>
        <strong>Your sign-in.</strong> Your email address, or the name and email address that Google or Apple share when
        you sign in with them. Privy, the service that runs our sign-in and your wallet, keeps this for us.
      </li>
      <li>
        <strong>Your wallet address</strong> and an account number that ties it to your sign-in.
      </li>
      <li>
        <strong>Your matches and payments.</strong> Which matches your wallet is in and which transactions we sent for
        it.
      </li>
      <li>
        <strong>How often you use Kite in a day,</strong> as a count, to stop abuse.
      </li>
    </ul>
    <p>
      The companies that host our servers and this website also see your IP address, as with any website. Server logs
      can hold your wallet address, and Privy records technical events from your sign-in and wallet. We use all of this
      only to run Kite. There are no ads and no trackers, and we do not sell your data.
    </p>

    <h2>What everyone can see</h2>
    <p>
      Kite runs on Stellar, a public network. Anyone can see your wallet address, its balance and its transactions,
      which wallets were matched with each other, and how each match went: the replies, a goodbye, or who went quiet.
      Your name, photo and messages are never written there.
    </p>

    <h2>Who we share it with</h2>
    <p>
      Only the services that make Kite work: Privy for sign-in and wallets, our hosting providers, and the Stellar
      network. We also hand over data when the law requires it.
    </p>

    <h2>Deleting your account</h2>
    <p>
      In the app, open You and choose Delete account. This deletes your sign-in, takes your profile and chats off your
      phone, and removes the link between you and your wallet address from our servers.
    </p>
    <p>
      You lose access to that wallet, so Kite asks you to withdraw your money and finish your open chats first. Privy
      archives the wallet, but do not count on getting it back. Transactions on Stellar are permanent and nobody can
      delete them, and we keep our copy of them.
    </p>

    <h2>Age</h2>
    <p>Kite is for people who are 18 or older.</p>

    <h2>Questions and changes</h2>
    <p>
      Ask us on <a href="https://github.com/dbuwono/kite/issues">GitHub</a>. Questions there are public, so leave out
      anything private. If this policy changes, the new one appears on this page with a new date.
    </p>
  </main>
)

export default Privacy
