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
  'First year of the MSc in Artificial Intelligence at the University of Bucharest.',
  'Researching skin-lesion segmentation and classification for DermaLens 2.0, my master’s thesis.',
  'Building clinic software at KlusAI.', // TODO confirm what you want to say publicly
]

// The line between sprinting and software. Opens the About page.
export const bridge =
  'Sprinting taught me that speed is built from details nobody sees: the start, the drive, the last ten metres. I build software the same way. Small, measured, repeated until it is fast.'

// Where I am heading. Shown on the homepage after the projects.
// TODO rewrite in your own words: this is a draft built from the projects on the site.
export const direction = {
  headline: 'Where I’m heading',
  body: [
    'I want to build AI products that people can trust with decisions that matter: in clinics, in operations, anywhere a wrong answer has a cost.',
    'That means the unglamorous parts done properly: clean data, honest evaluation, interfaces that explain themselves, and every detail checked twice.',
  ],
  focus: ['Applied ML in health', 'Evaluation you can audit', 'Products with craft'],
}

// The About page, before the athletics profile. TODO write this in your own words.
export const about = [
  'I grew up on the track. For years my days were measured in hundredths of a second, and the work that mattered was the work nobody saw.',
  'Now I am a master’s student in Artificial Intelligence at the University of Bucharest and a software engineer. The track is behind me, the habits are not.',
]

// Vision and goal, on the About page after education.
// TODO draft written from the projects on the site: rewrite it in your own words.
export const vision = {
  vision: [
    'I believe AI earns its place when people can check it. A model that helps a doctor decide who to see first has to show what it saw, say how sure it is, and stay right when the data changes.',
    'Sport taught me that results come from many small things done properly. I want to build AI the same way: careful data, honest evaluation, and interfaces people understand without a manual.',
  ],
  goal: 'To build AI systems for health care that clinicians trust and use every day, starting with decision support for skin-cancer triage.',
}
