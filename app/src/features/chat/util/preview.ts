import { YOU, type Chat } from '../../match/util/match-book.ts'

/** The one line under a name in the list of chats. */
export const preview = ({ match, messages }: Chat, name: string) => {
  if (match.state === 'forfeited') return match.turn === YOU ? 'You went quiet' : 'Went quiet'
  if (match.state === 'ended') return 'Ended with a kind goodbye'
  if (match.state === 'returned') return 'You both kept going'
  const last = messages.at(-1)
  if (!last) return match.turn === YOU ? 'Say hi first' : `Waiting for ${name}`
  return last.from === YOU ? `You: ${last.text}` : last.text
}
