// One file per project. To add a project: create a file here, then add it to
// this list. The order of the list is the order on the site.
import { asmmMimesiss } from './asmm-mimesiss'
import { medos } from './medos'
import { intentQualification } from './intent-qualification'
import { listmanager } from './listmanager'
import { dermalens } from './dermalens'
import { studioFactory } from './studio-factory'
import type { Project } from './types'

export type { Project, ProjectChapter, ProjectMetric, Media, PlacedMedia, ProjectWithMedia, Frame, Medium } from './types'

export const projects: Project[] = [asmmMimesiss, medos, intentQualification, listmanager, dermalens, studioFactory]
export { frameFor } from './frame'
