import '../server/env.mjs'
import {
  closeDb,
  createUser,
  findUserByEmail,
  grantOwnerAccount,
  ownerAccounts,
  setUserPassword,
  setUserRole,
} from '../server/db.mjs'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const email = String(process.env.ANIORA_OWNER_EMAIL || '').trim().toLowerCase()
const password = String(process.env.ANIORA_OWNER_PASSWORD || '')
const name = String(process.env.ANIORA_OWNER_NAME || 'ANIORA Owner').trim().slice(0, 80)

function fail(message) {
  console.error(`\n[aniora] owner setup refused\n${message}\n`)
  closeDb()
  process.exitCode = 1
}

if (!email || !password) {
  fail(
    'Set ANIORA_OWNER_EMAIL and ANIORA_OWNER_PASSWORD for this command only.\n' +
      'Example (bash): ANIORA_OWNER_EMAIL=owner@example.com ANIORA_OWNER_PASSWORD="long unique password" npm run owner:create\n' +
      'The password is never written to source code or printed.',
  )
} else if (!EMAIL_RE.test(email)) {
  fail('ANIORA_OWNER_EMAIL must be a valid email address.')
} else if (password.length < 12 || password.length > 200) {
  fail('ANIORA_OWNER_PASSWORD must be 12–200 characters.')
} else {
  const owners = ownerAccounts()
  const existingOwner = owners[0]
  if (existingOwner && existingOwner.email.toLowerCase() !== email) {
    fail(
      `An owner already exists (${existingOwner.email}). This command will not create a second owner.\n` +
        'Use the existing owner account, or remove the owner entitlement through a reviewed database change.',
    )
  } else {
    let user = findUserByEmail(email)
    if (!user) {
      user = createUser({ email, password, name, role: 'admin' })
      console.log(`[aniora] created account ${user.email}`)
    } else {
      setUserRole(user.id, 'admin')
      setUserPassword(user.id, password)
      console.log(`[aniora] promoted existing account ${user.email}`)
    }
    grantOwnerAccount(user.id, 'Created by scripts/create-owner.mjs')
    console.log('[aniora] OWNER entitlement granted.')
    console.log('[aniora] Sign in at /login with that account, then open /admin → Media control.')
    console.log('[aniora] Remove ANIORA_OWNER_PASSWORD from your environment and .env now.')
  }
  closeDb()
}