import type { Rule } from '@kite/sdk'

import { holdsStake, YOU, usdc, type Book } from './match-book.ts'

const HOUR = 3600
const LEADS = [24 * HOUR, 2 * HOUR]

export type Reminder = { id: string; personId: string; at: number; title: string; body: string }

/**
 * What the phone should say, and when, if you do not come back before a turn runs out.
 * While the other side has the turn, or has yet to join, their answer can come with the app closed, and your clock then starts at once.
 * Your new deadline is never before theirs, so the same moment is early enough for both.
 */
export const reminders = (
  chats: Book['chats'],
  rule: Rule,
  now: number,
  nameOf: (personId: string) => string,
): Reminder[] =>
  chats
    .filter(({ match }) => holdsStake(match))
    .flatMap(({ id, match, personId }) =>
      LEADS.filter((lead) => lead < rule.window && match.deadline - lead > now).map((lead) => {
        const name = nameOf(personId)
        const hours = `${lead / HOUR} hours`
        return {
          id: `${id}-${match.deadline}-${lead}`,
          personId,
          at: match.deadline - lead,
          ...(match.state === 'waiting'
            ? {
                title: `Your match with ${name}`,
                body: `${name} may have joined. Look within ${hours} to keep your $${usdc(rule.stake)}.`,
              }
            : match.turn === YOU
              ? {
                  title: `${name} is waiting for you`,
                  body: `Reply within ${hours}, or ${name} gets your $${usdc(rule.stake)}.`,
                }
              : {
                  title: `Your chat with ${name}`,
                  body: `It may be your turn. Look within ${hours} to keep your $${usdc(rule.stake)}.`,
                }),
        }
      }),
    )
