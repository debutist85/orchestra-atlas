export const navigationTiming = {
  duration: 0.85, travelStart: 0.05, travelDuration: 0.76, travelEase: 'power2.inOut',
  swap: 0.81, incomingResolve: 0.36, incomingDuration: 0.4,
  controlsResolve: 0.83,
  parallaxFraction: 0.012,
} as const
// How far a departing caption's letter spacing opens (em of its font size)
// as it fades; an arriving caption contracts from the same amount.
export const identityTrackingExpansionEm = 0.18
