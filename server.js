import { existsSync } from 'node:fs'
import { register } from 'tsx/esm/api'

register()

// Hosts that skip the build step (Hostinger Git deploys) start without dist/, so build it once on boot.
const frontendReady = existsSync('dist/index.html')
  ? Promise.resolve()
  : import('vite').then(({ build }) => build({ logLevel: 'warn' }))

frontendReady
  .then(() => import('./server/index.ts'))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
