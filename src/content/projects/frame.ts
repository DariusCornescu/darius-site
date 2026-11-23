import type { Frame, Media, Medium } from './types'

const byMedium: Record<Medium, Frame> = { web: 'browser', mobile: 'phone', research: 'figure' }

// The frame an image is shown in: its own, or the default for the project's medium.
export const frameFor = (media: Media, medium: Medium): Frame => media.frame ?? byMedium[medium]
