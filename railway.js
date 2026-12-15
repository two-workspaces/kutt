// Run migrations and reserve the owner before the first public request.
const { spawn } = require('node:child_process')
const http = require('node:http')
const { setTimeout: sleep } = require('node:timers/promises')
const env = process.env
let child, notice

process.on('SIGTERM', () => {
  if (child) child.kill()
  process.exit(0)
})

function explain(message) {
  console.error(message)
  notice = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Connection':'close'})
    res.end('<!doctype html><title>Kutt setup</title><main style="font:18px system-ui;margin:10% auto;max-width:36em"><h1>Kutt setup</h1><p>'+message+'</p><p>Check Variables and deploy logs in Railway, then redeploy.</p></main>')
  }).listen(Number(env.PORT) || 3000)
}
function run(...args) {
  return new Promise(resolve => {
    child = spawn(process.execPath, args, {stdio:'inherit'})
    child.on('exit', code => { child = null; resolve(code === 0) })
  })
}
async function seed() {
  const db = require('./server/knex')
  try {
    await db.transaction(async trx => {
      await trx.raw('LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE')
      if (await trx('users').first()) return
      const {ADMIN_EMAIL: email, ADMIN_PASSWORD: pass} = env
      if (!require('validator').isEmail(email || '') || !pass || pass.length < 12 ||
          pass.length > 64 || Buffer.byteLength(pass) > 72) {
        console.error('First boot requires ADMIN_EMAIL and a password of 12–64 characters (at most 72 bytes).')
        process.exitCode = 2
        return
      }
      const password = await require('bcryptjs').hash(pass, 12)
      await trx('users').insert({email, password, verified:true, role:'ADMIN'})
    })
  } finally { await db.destroy() }
}
async function main() {
  if (!env.JWT_SECRET || env.JWT_SECRET.length < 32)
    return explain('JWT_SECRET needs at least 32 characters.')
  if (!/^[a-z0-9.-]+$/i.test(env.DEFAULT_DOMAIN || ''))
    return explain('Set DEFAULT_DOMAIN to the hostname without https:// or a path.')
  if (!env.DB_HOST || !env.DB_USER || !env.DB_PASSWORD || !env.DB_NAME || env.DB_CLIENT !== 'pg')
    return explain('Restore the Postgres connection variables.')
  for (;;) {
    for (let attempt = 0; attempt < 20; attempt++) {
      const client = new (require('pg').Client)({host:env.DB_HOST, user:env.DB_USER,
        database:env.DB_NAME, password:env.DB_PASSWORD, port:env.DB_PORT || 5432, connectionTimeoutMillis:3000})
      try { await client.connect(); break }
      catch (err) {
        if (err.code === '28P01') return explain('Postgres rejected the database credentials.')
        if (attempt === 19) return explain('Postgres is unavailable. Check DB_HOST and the database service.')
        await sleep(2500)
      } finally { await client.end() }
    }
    if (!await run('node_modules/knex/bin/cli.js','migrate:latest'))
      return explain('Database migration failed. Check Postgres and the database variables.')
    if (!await run('railway.js','seed'))
      return explain('Owner setup failed. Check ADMIN_EMAIL and ADMIN_PASSWORD (12–64 characters).')
    if (notice) await new Promise(resolve => notice.close(resolve))
    await run('railway.js','serve','--production')
    explain('Kutt stopped. Retrying in 30 seconds.')
    await sleep(30000)
  }
}
if (process.argv[2] === 'serve') {
  // Even if the last user deletes their account, never reopen public setup.
  const auth = require('./server/handlers/auth.handler')
  auth.createAdminUser = async (_, res) => res.status(403).json({error:'Owner setup is private.'})
  require('./server/server')
} else if (process.argv[2] === 'seed') seed().catch(e => { console.error(e.code || 'Seed failed'); process.exitCode=1 })
else main().catch(() => explain('Could not start Kutt. Check the service settings.'))
