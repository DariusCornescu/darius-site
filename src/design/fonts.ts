// The one place fonts are chosen. To change a typeface, change it here: the
// rest of the site only knows the four CSS variables.
import { Big_Shoulders, Doto, Instrument_Serif, JetBrains_Mono } from 'next/font/google'

// Headlines and big numbers: a condensed, stadium-signage face. The
// optical-size axis gives large text the tighter Display cut automatically.
const display = Big_Shoulders({ variable: '--font-display', subsets: ['latin', 'latin-ext'], axes: ['opsz'] })

// Reading text: light and narrow, the contrast to the heavy headlines. It
// ships one weight, so nothing set in it should ask for bold.
const body = Instrument_Serif({ variable: '--font-body', subsets: ['latin', 'latin-ext'], weight: '400' })

// Small labels (the `.mono` class).
const mono = JetBrains_Mono({ variable: '--font-mono', subsets: ['latin', 'latin-ext'] })

// Times, distances and measured results (the `.timing` class): a dot-matrix
// face, like a stadium timing board.
const timing = Doto({ variable: '--font-timing', subsets: ['latin'] })

// Goes on <html> so the variables are available everywhere.
export const fontVariables = [display, body, mono, timing].map(font => font.variable).join(' ')
