// items in rows of `most` at most, as even as can be, the fuller rows first (4: 2 + 2, 7: 3 + 2 + 2)
export function inRows<T>(items: readonly T[], most = 3) {
  const count = Math.ceil(items.length / most)
  let from = 0
  return Array.from({ length: count }, (_, row) =>
    items.slice(from, (from += Math.floor(items.length / count) + (row < items.length % count ? 1 : 0)))
  )
}
