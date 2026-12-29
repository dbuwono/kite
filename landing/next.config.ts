import type { NextConfig } from 'next'

// One static page, so the build is plain files and hosting needs no Node server.
const config: NextConfig = { output: 'export' }

export default config
