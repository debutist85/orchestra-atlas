import type { ProductionRouteView } from '../../modules/orchestra-map'
import { useExperienceStore } from './experience-store'
import { historyMode, navigationPath, parseNavigationPath, type ParsedNavigationPath } from '../../modules/orchestra-map/navigation/navigation-path'
import { sameNavigation, type NavigationState } from '../../domain/orchestra'
import { mapSelection } from '../../modules/orchestra-map'

export function connectNavigationRoute() {
  let applying = false
  const applyLocation = () => {
    applying = true
    let navigation: NavigationState
    try {
      navigation = restoreRoute()
    } finally {
      applying = false
    }
    writeLocation(exploreRoutePath(navigation, useExperienceStore.getState().experienceMode), 'replace')
  }
  const unsubscribeNavigation = mapSelection.subscribe((navigation, previous) => {
    if (applying) return
    applying = true
    useExperienceStore.getState().exitExplore()
    applying = false
    writeLocation(navigationPath(navigation), historyMode(previous, navigation))
  })
  const unsubscribeExperience = useExperienceStore.subscribe((state, previous) => {
    if (applying || state.experienceMode === previous.experienceMode) return
    writeLocation(exploreRoutePath(mapSelection.getSnapshot(), state.experienceMode),
      state.experienceMode === 'explore' ? 'push' : 'replace')
  })
  applyLocation()
  window.addEventListener('popstate', applyLocation)
  return () => {
    unsubscribeNavigation()
    unsubscribeExperience()
    window.removeEventListener('popstate', applyLocation)
  }
}

// Pure so it can be unit-tested without a `window` — see tests/navigation-route.mjs.
export function exploreRoutePath(navigation: NavigationState, experienceMode: 'map' | 'explore') {
  return routedPath({ prefix: navigationPath(navigation), rest: experienceMode === 'explore' ? ['explore'] : [] })
}

function routedPath({ prefix, rest }: Pick<ParsedNavigationPath, 'prefix' | 'rest'>) {
  if (rest.length === 0) return prefix
  if (prefix === '/') return `/${rest.join('/')}`
  return `${prefix}/${rest.join('/')}`
}

function writeLocation(path: string, mode: 'push' | 'replace' | 'none', skipSame = true) {
  if (mode === 'none') return
  const next = path + window.location.search + window.location.hash
  if (skipSame && window.location.pathname + window.location.search + window.location.hash === next) return
  if (mode === 'push') window.history.pushState(null, '', next)
  else window.history.replaceState(null, '', next)
}

// Production initializes after its async scene is ready. The preview
// connector above retains its eager URL normalization.
export function connectProductionRoute(view: ProductionRouteView, canOpen = () => true) {
  let restoring = false
  let changingSelection = false
  const restoreLocation = () => {
    restoring = true
    try {
      restoreRoute(canOpen())
    } finally {
      restoring = false
    }
  }
  restoreLocation()
  view.selection(mapSelection.getSnapshot())

  const unsubscribeNavigation = mapSelection.subscribe((navigation, previous) => {
    view.beforeSelection(navigation, previous)
    changingSelection = true
    try {
      const state = useExperienceStore.getState()
      if (state.experienceMode === 'explore') state.exitExplore()
      else if (view.returning()) view.experience(false, true, false)
    } finally {
      changingSelection = false
    }
    view.selection(navigation)
    if (!restoring) writeLocation(navigationPath(navigation), historyMode(previous, navigation), false)
  })
  const unsubscribeExperience = useExperienceStore.subscribe((state, previous) => {
    if (state.experienceMode === previous.experienceMode) return
    const open = state.experienceMode === 'explore'
    view.experience(open, changingSelection, !changingSelection)
    if (!restoring) {
      writeLocation(exploreRoutePath(mapSelection.getSnapshot(), state.experienceMode),
        open ? 'push' : 'replace', false)
    }
  })
  if (useExperienceStore.getState().experienceMode === 'explore') view.experience(true, true, true)

  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented && !event.repeat
      && useExperienceStore.getState().experienceMode === 'explore') {
      event.preventDefault()
      useExperienceStore.getState().exitExplore()
    }
  }
  window.addEventListener('keydown', escape)
  window.addEventListener('popstate', restoreLocation)
  return () => {
    unsubscribeNavigation()
    unsubscribeExperience()
    window.removeEventListener('keydown', escape)
    window.removeEventListener('popstate', restoreLocation)
  }
}

function restoreRoute(allowExplore = true) {
  const { navigation, rest } = parseNavigationPath(window.location.pathname)
  const sameSelection = sameNavigation(navigation, mapSelection.getSnapshot())
  mapSelection.navigate(navigation)
  const state = useExperienceStore.getState()
  if (!allowExplore || rest[0] !== 'explore') state.exitExplore()
  // A same-URL performance history entry can pop while this Inspector
  // is already presented. Keep its settled caption and renderer alive.
  else if ((!sameSelection || state.experienceMode !== 'explore') && !state.enterExplore()) state.exitExplore()
  return navigation
}
