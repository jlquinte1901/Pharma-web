import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import {
  ENGAGEMENT_EVENT,
  MEANINGFUL_ENGAGEMENT,
  getEngagementCount,
} from '@/shared/lib/engagement'
import { Button } from '@/shared/ui/button'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function PwaPrompts() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true })
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null)
  const [engagement, setEngagement] = useState(() => getEngagementCount())
  const [installDismissed, setInstallDismissed] = useState(false)

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setInstallEvent(event as InstallPromptEvent)
    }
    const onEngagement = (event: Event) => {
      const detail = (event as CustomEvent<number>).detail
      setEngagement(typeof detail === 'number' ? detail : getEngagementCount())
    }
    const onFocus = () => setEngagement(getEngagementCount())

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener(ENGAGEMENT_EVENT, onEngagement)
    window.addEventListener('focus', onFocus)

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener(ENGAGEMENT_EVENT, onEngagement)
      window.removeEventListener('focus', onFocus)
    }
  }, [])

  const showInstall =
    installEvent !== null && engagement >= MEANINGFUL_ENGAGEMENT && !installDismissed

  if (!needRefresh && !showInstall) {
    return null
  }

  async function install() {
    if (!installEvent) {
      return
    }

    await installEvent.prompt()
    const choice = await installEvent.userChoice

    if (choice.outcome === 'accepted') {
      setInstallEvent(null)
    } else {
      setInstallDismissed(true)
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-md space-y-2 rounded-xl border bg-card p-3 text-sm shadow-lg"
    >
      {needRefresh ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>A new version of PharmaSpot is available.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" onClick={() => void updateServiceWorker(true)}>
              Reload to update
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
              Later
            </Button>
          </div>
        </div>
      ) : null}

      {showInstall ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>Install PharmaSpot for quicker access to nearby pharmacy search.</p>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => void install()}>
              Install app
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setInstallDismissed(true)}
            >
              Not now
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
