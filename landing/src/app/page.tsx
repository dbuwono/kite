import { Chatter } from '@/components/chatter'
import { Contract } from '@/components/contract'
import { Defs } from '@/components/defs'
import { Endings } from '@/components/endings'
import { Faq } from '@/components/faq'
import { Foot } from '@/components/foot'
import { Nav } from '@/components/nav'
import { Rule } from '@/components/rule'
import { Story } from '@/components/story'

const Page = () => (
  <>
    <Defs />
    <a className="skip" href="#rule">
      Skip to how it works
    </a>
    <Nav />
    <main id="top">
      <Story />
      <Chatter />
      <Rule />
      <Endings />
      <Contract />
      <Faq />
    </main>
    <Foot />
  </>
)

export default Page
