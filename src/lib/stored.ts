// small things kept on this device, outside the database (a draft, a choice): storage can be missing or
// refused (private modes, a full disk), and then nothing is kept and nothing breaks

export function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

// null forgets it
export function keep(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // not kept: it lives only while the app is open
  }
}
