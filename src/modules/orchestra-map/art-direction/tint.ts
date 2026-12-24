export function tintCoefficients(hex: string, strength: number) {
  const channels = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  return channels.map((channel, i) =>
    [.2126, .7152, .0722].map((luma, j) => luma * (.6 + .4 * channel) * strength + (i === j ? 1 - strength : 0)))
}

export function tintMatrix(hex: string, strength: number) {
  return [...tintCoefficients(hex, strength).map(row => [...row, 0, 0].join(' ')), '0 0 0 1 0'].join(' ')
}
