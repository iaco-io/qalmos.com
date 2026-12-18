// a backup's file: plain json, or sealed with a password (AES-GCM, with a key PBKDF2 draws from the password)

const ROUNDS = 310_000 // PBKDF2-SHA256 rounds: slow to guess, about half a second on a phone
const bytes = (base64: string) => Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
function base64(data: ArrayBuffer | Uint8Array) {
  let text = '' // a byte at a time: a large backup has too many to pass at once
  for (const byte of new Uint8Array(data)) text += String.fromCharCode(byte)
  return btoa(text)
}

async function keyOf(password: string, salt: Uint8Array<ArrayBuffer>, rounds: number) {
  const secret = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, [
    'deriveKey'
  ])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds },
    secret,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  )
}

// the file's text: the data as it is, or (with a password) sealed
export async function seal(data: object, password = '') {
  const text = JSON.stringify(data)
  if (!password) return text
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const key = await keyOf(password, salt, ROUNDS)
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text))
  return JSON.stringify({
    app: 'qalmos',
    sealed: { rounds: ROUNDS, salt: base64(salt), iv: base64(iv), data: base64(sealed) }
  })
}

type Sealed = { rounds: number; salt: string; iv: string; data: string }

// whether the file's text needs a password to open
export function isSealed(text: string) {
  try {
    return typeof JSON.parse(text)?.sealed?.data === 'string'
  } catch {
    return false
  }
}

// the file's text opened: its data, or null when it isn't json, or the password is wrong
export async function open(text: string, password = ''): Promise<unknown> {
  try {
    const file = JSON.parse(text)
    if (!file?.sealed) return file
    const { rounds, salt, iv, data } = file.sealed as Sealed
    const key = await keyOf(password, bytes(salt), rounds)
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, key, bytes(data))
    return JSON.parse(new TextDecoder().decode(plain))
  } catch {
    return null
  }
}
