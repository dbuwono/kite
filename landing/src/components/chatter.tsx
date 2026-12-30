import { said } from '@/lib/data'

// Four looks take turns.
const looks = ['ink', 'gold', 'red', 'soft']

const Row = ({ lines, shift }: { lines: typeof said; shift: number }) => (
  <div className="chatter-in">
    {/* Twice over, so the loop has no seam. */}
    {[0, 1].map((copy) =>
      lines.map(([id, text], i) => (
        <span key={`${copy} ${text}`} className={`b-${looks[(i + shift) % 4]}`}>
          <img loading="lazy" src={`/people/${id}.webp`} alt="" />
          <b>{text}</b>
        </span>
      )),
    )}
  </div>
)

/** Two rows of chat, drifting opposite ways. */
export const Chatter = () => (
  <div className="chatter" aria-hidden="true">
    <Row lines={said} shift={0} />
    <Row lines={[...said.slice(4), ...said.slice(0, 4)]} shift={2} />
  </div>
)
