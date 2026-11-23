// Who Darius is, how to reach him and what he is doing now.
// Items marked TODO need a fact or a choice only Darius can give.

export const person = {
  name: 'Darius Cornescu',
  handle: 'darius@track', // shown as the terminal user in the prompt and the status bar
  fullName: 'Darius Constantin Cornescu',
  born: '2004-09-27',
  tagline: 'Sprinter turned software builder.',
  intro:
    'I spent years learning to be fast for 60 metres. Now I build products: medical platforms, AI pipelines and event systems. Same habits, different track.',
  location: 'Cluj-Napoca, Romania', // TODO confirm
  nationality: 'ROU',
  availability: '', // TODO e.g. 'Available for freelance work from Q1 2027'. Hidden while empty.
  cv: '', // TODO path to the CV, e.g. '/darius-cornescu-cv.pdf' (file goes in public/). Hidden while empty.
  email: 'hello@example.com', // TODO real contact address
  links: [
    { label: 'World Athletics', href: 'https://worldathletics.org/athletes/romania/darius-constantin-cornescu-14988725' },
    { label: 'GitHub', href: 'https://github.com/' }, // TODO your GitHub handle
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' }, // TODO your LinkedIn
  ],
}

// What I'm doing right now. Shown next to the contact details.
export const now = [
  'Researching skin-lesion segmentation and classification for DermaLens 2.0.', // TODO confirm
  'Building clinic software at KlusAI.', // TODO confirm what you want to say publicly
]

// The line between the athletics half and the software half of the homepage.
export const bridge =
  'Sprinting taught me that speed is built from details nobody sees: the start, the drive, the last ten metres. I build software the same way. Small, measured, repeated until it is fast.'
