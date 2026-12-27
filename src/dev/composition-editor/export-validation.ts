// The workspace readers are deliberately forgiving. For a backup, reject
// any authored data those readers would drop or silently replace.
export function assertAuthored(input: unknown, parsed: unknown) {
  if (input === parsed) return
  if (input && parsed && typeof input === 'object' && typeof parsed === 'object'
    && Array.isArray(input) === Array.isArray(parsed)) {
    const actual = input as Record<string, unknown>
    const expected = parsed as Record<string, unknown>
    for (const [key, value] of Object.entries(actual)) {
      if (!Object.hasOwn(expected, key)) throw Error(`${key}: Unrecognized entry or invalid value.`)
      try { assertAuthored(value, expected[key]) }
      catch (error) { throw Error(`${key}: ${(error as Error).message}`) }
    }
    const missing = Object.keys(expected).find(key => !Object.hasOwn(actual, key))
    if (missing !== undefined) throw Error(`${missing}: Required value is missing.`)
    return
  }
  throw Error('Invalid authored value, unknown entry, or unsupported field.')
}
