import { YOU, type Chat } from '../../match/util/match-book.ts'

/** `talking`: after both kept going, real people can go on talking. */
export const preview = ({ match, messages }: Chat, name: string, talking = false, sending = false) => {
  if (match.state === 'forfeited') return match.turn === YOU ? 'You went quiet' : 'Went quiet'
  if (match.state === 'ended') return 'A kind goodbye'
  if (match.state === 'returned' && !(talking && messages.length)) return 'You both kept going'
  if (match.state === 'waiting') return `Waiting for ${name} to join`
  const last = messages.at(-1)
  if (!last) return match.turn === YOU ? 'Say hi first' : `Waiting for ${name}`
  if (last.pending && !sending) return `Not confirmed: ${last.text}`
  return last.from === YOU ? `You: ${last.text}` : last.text
}
