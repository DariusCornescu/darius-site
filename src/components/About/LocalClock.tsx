'use client'

import { useSyncExternalStore } from 'react'

const time = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Bucharest',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const MINUTE = 60_000

// Wakes once a minute, on the minute, and never in a hidden tab.
function subscribe(onChange: () => void) {
  let timer = 0
  const schedule = () => {
    clearTimeout(timer)
    if (document.hidden) return
    timer = window.setTimeout(() => {
      onChange()
      schedule()
    }, MINUTE - (Date.now() % MINUTE) + 20)
  }
  const onVisibility = () => {
    if (!document.hidden) onChange()
    schedule()
  }
  schedule()
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisibility)
  }
}

const getTime = () => time.format(new Date())
// Same text on the server and while hydrating; the real time follows right after.
const getServerTime = () => '--:--'

export default function LocalClock() {
  return <span className="num">{useSyncExternalStore(subscribe, getTime, getServerTime)}</span>
}
