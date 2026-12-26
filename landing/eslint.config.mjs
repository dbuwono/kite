import next from 'eslint-config-next/core-web-vitals'

const config = [
  { ignores: ['.next/**', 'next-env.d.ts'] },
  ...next,
  // The pictures are already cut to size, and the clouds need plain images to move one by one.
  { rules: { '@next/next/no-img-element': 'off' } },
]

export default config
