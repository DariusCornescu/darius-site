export { site } from './site'
export { ui } from './ui'
export { person, capabilities, skillGroups } from './person'
export type { Capability } from './person'
export { projects, builtInProjects, milestones, getProjectBySlug } from './projects'
export type {
  DemoId,
  MediaFrame,
  Milestone,
  Project,
  ProjectCategory,
  ProjectChapter,
  ProjectContribution,
  ProjectMediaItem,
  ProjectMetric,
} from './projects'
export { roadmapTracks } from './roadmap'
export type { RoadmapStage, RoadmapStep, RoadmapTrack } from './roadmap'
export { activities, athletics, bio, education, personalInterests } from './about'
export type { ActivityCategory, ActivityEntry, Degree, HonourScope, PersonalInterest, PersonalPhoto } from './about'
export { journey } from './journey'
export type { JourneyChapter } from './journey'
export { reelCards, homeSentence, homeStats } from './reel'
export type { ReelArtName, ReelCard, ReelEntry, ReelGroup, ReelProjectEntry, ReelSlotEntry, SentencePart } from './reel'
