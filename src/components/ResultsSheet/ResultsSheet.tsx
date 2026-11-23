import type { Project } from '@/content'
import styles from './ResultsSheet.module.css'

type Props = { project: Project; entry: number } & React.ComponentProps<'div'>

// A project's facts and measured results, laid out like an official
// competition results sheet. The measurements table only appears for projects
// that have `metrics` in their content file.
export default function ResultsSheet({ project, entry, className = '', ...rest }: Props) {
  return (
    <div className={`${styles.sheet} ${className}`} {...rest}>
      <header className={styles.band}>
        <strong>Results sheet</strong>
        <span className="mono">Entry {String(entry).padStart(2, '0')} · {project.year} · {project.status}</span>
      </header>
      <dl className={styles.facts}>
        <div><dt className="mono">Role</dt><dd>{project.role}</dd></div>
        <div><dt className="mono">Stack</dt><dd>{project.stack.join(' · ')}</dd></div>
        {project.link && <div><dt className="mono">Live</dt><dd><a href={project.link.href} target="_blank" rel="noreferrer">{project.link.label} ↗</a></dd></div>}
      </dl>
      {project.metrics && (
        <div className={styles.tableWrap}>
          <table className={styles.results}>
            <caption className="mono">Measured results</caption>
            <thead>
              <tr>
                <th scope="col" className="mono">Measure</th>
                <th scope="col" className="mono">Result</th>
                <th scope="col" className="mono">Before</th>
                <th scope="col" className="mono">How it was measured</th>
              </tr>
            </thead>
            <tbody>
              {project.metrics.map(metric => (
                <tr key={metric.label}>
                  <th scope="row">{metric.label}</th>
                  <td className={`timing ${styles.resultValue}`}>{metric.value}</td>
                  <td>{metric.baseline ?? '—'}</td>
                  <td>{metric.method ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ol className={styles.splits} aria-label="Chapters">
        {project.chapters.map((chapter, i) => (
          <li key={chapter.title}><span className="timing">{String(i + 1).padStart(2, '0')}</span>{chapter.title}</li>
        ))}
      </ol>
    </div>
  )
}
