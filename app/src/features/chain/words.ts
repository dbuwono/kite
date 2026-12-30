/** The backend understood the request and said no, so nothing was sent. */
export class Refused extends Error {}

const SORRY = 'Something went wrong on our side. Please try again.'

// The backend speaks to developers. Only what is listed here reaches a person, in words of their own.
const KNOWN: [part: string, said: string][] = [
  ['could not be reached', 'No connection. Check your internet and try again.'],
  ['sign in first', 'Please sign out and sign in again.'],
  ['that is all for today', 'That was a lot for one day. Try again tomorrow.'],
  ['not starting new matches', 'Kite is taking a break from new matches. Your open chats still work.'],
  ['not starting new accounts', 'Kite is full for now. Try again later.'],
  ['still has a chat open', 'You still have a chat open with money in it. Finish it or say goodbye first.'],
  ['still holds money', 'You still have money in Kite. Withdraw all of it first.'],
  ['still on its way', 'Something is still on its way. Try again in a minute.'],
  ['deleting an account is off', 'Accounts cannot be deleted right now. Please try again later.'],
  ['not your account', 'Kite knows you by another account. Sign out and sign in again.'],
  ['sign-in could not be checked', 'Kite is busy right now. Try again in a moment.'],
  ['no more new accounts', 'Kite is full for today. Try again tomorrow.'],
  ['too many requests', 'That was a lot at once. Try again in a minute.'],
  ['a match is already on its way', 'You two are saying hi at the same moment. Give it a few seconds.'],
  ['already have a match together', 'They said hi first. Look in Chats.'],
  ['not both said yes', 'You can no longer match with this person.'],
  ['no longer here', 'This person is no longer on Kite.'],
  [
    'not yours to read',
    'You can no longer write to this person. If your money is in this chat, say goodbye to get it back.',
  ],
  ['not what the chat is waiting for', 'This turn is already answered.'],
  ['photo', 'That photo did not work. Please pick another one.'],
  ['busy', 'Kite is busy right now. Try again in a moment.'],
  ['cannot cover a stake', 'You do not have enough money for that.'],
  ['more than this account holds', 'You do not have enough money for that.'],
  ['cannot hold USDC', 'That wallet cannot receive USDC yet. Check the address.'],
  ['transfer was refused', 'That address cannot receive this money. Check it and try again.'],
  ['already on the way', 'Still working on your last match. Give it a moment.'],
  ['already has test money', 'You already have your test money.'],
  ['all the test money for today', 'That is all the test money for today.'],
  ['test money has run out', 'The test money has run out for now.'],
]

export const plainWords = (e: unknown) => {
  const raw = e instanceof Error ? e.message : String(e)
  return KNOWN.find(([part]) => raw.includes(part))?.[1] ?? SORRY
}

/** True when the backend said no, so nothing was sent. Anything else may still have gone through. */
export const saidNo = (e: unknown) => e instanceof Refused

const TURN: [part: string, said: string][] = [
  ['Contract, #2)', 'This chat is already closed.'],
  ['Contract, #3)', 'This turn is already answered.'],
  ['Contract, #4)', 'Time ran out on this chat.'],
  ['Contract, #10)', 'This turn is already answered.'],
]

/** For a reply or a goodbye only: where money moves in, the token's own errors use the same numbers. */
export const turnWords = (e: unknown) => {
  const raw = e instanceof Error ? e.message : String(e)
  return TURN.find(([part]) => raw.includes(part))?.[1] ?? plainWords(e)
}
