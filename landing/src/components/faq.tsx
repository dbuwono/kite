import { Reveal } from './reveal'

const questions = [
  {
    ask: 'Is the $2 a fee?',
    answer:
      'No. You get it back when you both reply ten times, or when either of you says goodbye. You lose it only if you leave the other person waiting for 48 hours.',
  },
  {
    ask: 'What if they never join the match?',
    answer: "They have 48 hours to put in their $2. If they don't, yours comes back.",
  },
  {
    ask: 'Can I send more than one message in a row?',
    answer: 'Yes, as many as you like. The first one on your turn is the reply that counts and restarts the clock.',
  },
  {
    ask: 'Do I need to know crypto?',
    answer:
      'No. You sign in with email or Google and a wallet is made for you. Your balance is in USDC, a digital dollar, and Kite pays the network fee.',
  },
  {
    ask: 'Can I use Kite today?',
    answer:
      'Not yet. The contract is live on Stellar mainnet with real USDC, but the people in the app are still sample people. It was built for the Stellar Hacks: Full Orbit hackathon.',
  },
]

export const Faq = () => (
  <section className="wrap faq" id="questions">
    <Reveal as="h2">
      Fair <em>questions</em>
    </Reveal>
    <Reveal className="qs">
      {questions.map(({ ask, answer }, i) => (
        <details key={ask} open={i === 0}>
          <summary>{ask}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </Reveal>
  </section>
)
