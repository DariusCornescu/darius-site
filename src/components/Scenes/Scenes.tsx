'use client'

import type { ReelArtName } from '@/content'
import styles from './Scenes.module.css'

// Drawn motifs for project cards, in the site's own palette.

const QR_SIZE = 13
const FINDERS = [[0, 0], [QR_SIZE - 5, 0], [0, QR_SIZE - 5]]

// A QR-looking pattern: three finder squares and a fixed scatter of cells.
// It is decoration and does not encode anything.
function qrCell(x: number, y: number) {
  for (const [cx, cy] of FINDERS) {
    const dx = x - cx
    const dy = y - cy
    if (dx < -1 || dy < -1 || dx > 5 || dy > 5) continue
    if (dx < 0 || dy < 0 || dx > 4 || dy > 4) return false
    return dx === 0 || dy === 0 || dx === 4 || dy === 4 || (dx === 2 && dy === 2)
  }
  return (((x * 73856093) ^ (y * 19349663)) >>> 0) % 3 === 0
}

function Qr({ className }: { className?: string }) {
  const cells = []
  for (let y = 0; y < QR_SIZE; y++) {
    for (let x = 0; x < QR_SIZE; x++) {
      if (qrCell(x, y)) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" />)
    }
  }
  return (
    <svg className={className} viewBox={`0 0 ${QR_SIZE} ${QR_SIZE}`} fill="currentColor" shapeRendering="crispEdges">
      {cells}
    </svg>
  )
}

const WAVE = [34, 62, 90, 48, 76, 100, 58, 84, 40, 70, 94, 52, 30]

// The motif on a project card of the homepage ring and on the smaller Work cards.
export function ReelArt({ name }: { name: ReelArtName }) {
  if (name === 'asmm') return <Qr className={styles.artQr} />
  if (name === 'listmanager') {
    return (
      <svg viewBox="0 0 234 230" aria-hidden="true">
        {WAVE.map((height, i) => (
          <rect
            key={i}
            x={10 + i * 17}
            y={115 - height * 0.95}
            width="10"
            height={height * 1.9}
            rx="5"
            fill={i % 3 === 2 ? 'var(--signal)' : 'var(--line-strong)'}
          />
        ))}
      </svg>
    )
  }
  if (name === 'dermalens') {
    return (
      <svg viewBox="0 0 234 230" aria-hidden="true">
        <path d="M52 118c-10-48 30-86 82-82s86 30 78 82-48 76-94 72-56-26-66-72z" fill="var(--signal-dim)" />
        <path
          d="M76 118c-8-34 20-60 58-58s62 20 56 58-34 56-68 52-40-20-46-52z"
          fill="none"
          stroke="var(--signal)"
          strokeWidth="4"
          strokeDasharray="9 8"
        />
      </svg>
    )
  }
  if (name === 'intent') {
    return (
      <svg viewBox="0 0 234 230" aria-hidden="true">
        <g fill="var(--line-strong)">
          <rect x="10" y="30" width="214" height="26" rx="6" />
          <rect x="42" y="74" width="150" height="26" rx="6" />
          <rect x="72" y="118" width="90" height="26" rx="6" />
        </g>
        <rect x="98" y="162" width="38" height="26" rx="6" fill="var(--signal)" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 234 230" aria-hidden="true">
      <rect x="22" y="6" width="150" height="200" rx="10" fill="none" stroke="var(--line-strong)" strokeWidth="2" />
      <path d="M42 38h88M42 62h110M42 86h66M42 110h100" stroke="var(--line-strong)" strokeWidth="7" strokeLinecap="round" />
      <path
        d="M42 172c14-30 22-32 26-8s10 16 20-8 16-10 18 6 12 8 24-10"
        fill="none"
        stroke="var(--signal)"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="188" cy="182" r="28" fill="var(--signal)" />
      <path d="M175 182l10 10 17-19" stroke="var(--on-signal)" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
