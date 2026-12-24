import { sameNavigation } from '../../../domain/orchestra'
import { navigateTo, useNavigationStore } from '../../../store/navigation-store'
import type { NavigationState } from '../../../domain/orchestra'

export const mapSelection = {
  navigate: navigateTo,
  getSnapshot: () => useNavigationStore.getState().navigation,
  subscribe(listener: (next: NavigationState, previous: NavigationState) => void) {
    return useNavigationStore.subscribe(({ navigation }, previous) => {
      if (!sameNavigation(navigation, previous.navigation)) listener(navigation, previous.navigation)
    })
  },
} as const
