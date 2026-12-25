import { Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Room for the tab bar. Android already lays the page out above it. */
export const useTabBarInset = () => {
  const { bottom } = useSafeAreaInsets()
  return Platform.OS === 'ios' ? bottom : 0
}
