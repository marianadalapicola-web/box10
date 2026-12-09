// Monta o site com os dois apps:  /garagem/  /futebol/  e uma página inicial na raiz que leva a cada um.
import { execSync } from 'node:child_process'
import { cpSync, rmSync, mkdirSync } from 'node:fs'

const run = (cmd, env = {}) => execSync(cmd, { stdio: 'inherit', env: { ...process.env, ...env } })

rmSync('dist-site', { recursive: true, force: true })
run('npx tsc -b')
for (const app of ['garagem', 'futebol']) {
  run(`npx vite build --outDir dist-site/${app} --emptyOutDir`, { VITE_APP: app })
  // ícone próprio de cada app (G10 / F10)
  cpSync(`icones/${app}/web`, `dist-site/${app}/icons`, { recursive: true })
}
mkdirSync('dist-site/icons', { recursive: true })
cpSync('public/icons', 'dist-site/icons', { recursive: true })
cpSync('public/config.js', 'dist-site/config.js')
cpSync('site/index.html', 'dist-site/index.html')
cpSync('site/sw.js', 'dist-site/sw.js')
console.log('Site pronto em dist-site/')
