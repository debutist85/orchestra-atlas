import { useExperienceStore } from './experience-store'
import { historyMode, navigationPath, parseNavigationPath, type ParsedNavigationPath } from '../features/orchestra-map/utils/navigation-path'
import { sameNavigation, type NavigationState } from '../features/orchestra-map/utils/navigation'
import { navigateTo, useNavigationStore } from './navigation-store'

export function connectNavigationRoute() {
  let applying = false
  const applyLocation = () => {
    const parsed = parseNavigationPath(window.location.pathname)
    applying = true
    navigateTo(parsed.navigation)
    const experience = useExperienceStore.getState()
    if (parsed.rest[0] !== 'explore' || !experience.enterExplore()) experience.exitExplore()
    applying = false
    writeLocation(exploreRoutePath(parsed.navigation, useExperienceStore.getState().experienceMode), 'replace')
  }
  const unsubscribeNavigation = useNavigationStore.subscribe((state, previous) => {
    if (applying || sameNavigation(state.navigation, previous.navigation)) return
    applying = true
    useExperienceStore.getState().exitExplore()
    applying = false
    writeLocation(navigationPath(state.navigation), historyMode(previous.navigation, state.navigation))
  })
  const unsubscribeExperience = useExperienceStore.subscribe((state, previous) => {
    if (applying || state.experienceMode === previous.experienceMode) return
    writeLocation(exploreRoutePath(useNavigationStore.getState().navigation, state.experienceMode),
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

function writeLocation(path: string, mode: 'push' | 'replace' | 'none') {
  if (mode === 'none') return
  const next = path + window.location.search + window.location.hash
  if (window.location.pathname + window.location.search + window.location.hash === next) return
  if (mode === 'push') window.history.pushState(null, '', next)
  else window.history.replaceState(null, '', next)
}
