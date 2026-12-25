export const color = {
  /** The page. */
  ground: '#FFFFFF',
  /** Anything that sits on the page: sheets, bubbles, fields, plain buttons. */
  panel: '#F3F3F1',
  panelPressed: '#E8E8E5',
  /** Lines on a panel, such as the string of the kite. */
  panelShade: '#D3D3CE',
  ink: '#141414',
  muted: '#62625E',
  red: '#DB3D48',
  redPressed: '#C5323D',
  /** Red for small text. */
  redShade: '#9E2130',
  gold: '#FFE27A',
  white: '#FFFFFF',
}

export const font = {
  body: 'BricolageGrotesque_500Medium',
  bold: 'BricolageGrotesque_700Bold',
  heavy: 'BricolageGrotesque_800ExtraBold',
  /** Amounts and times that stand on their own. Numbers inside a sentence keep the font of the sentence. */
  number: 'MonaSans_700Bold',
}

/** The name at the top of a tab. */
export const screenTitle = { color: color.ink, fontFamily: font.heavy, fontSize: 32, letterSpacing: -0.8 }
