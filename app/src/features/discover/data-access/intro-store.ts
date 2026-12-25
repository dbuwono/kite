import { File, Paths } from 'expo-file-system'

const mark = () => new File(Paths.document, 'swipe-intro-seen')

/** Whether this phone has already been shown how to swipe. */
export const introSeen = () => mark().exists

export const markIntroSeen = () => {
  try {
    mark().writeSync('1')
  } catch {
    // Without space to remember it, the intro shows once more next time.
  }
}
