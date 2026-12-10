import { useId, useState } from 'react'
import { describeIssue } from '../issueInfo'
import { edcQuery } from '../edcQueries'

// Severity in color, icon and words, so it is clear for color-blind readers too.
const SEVERITY = {
  critical: { icon: '✕', word: 'Critical', text: 'text-chili-600', tag: 'bg-chili-50 text-chili-700 ring-chili-600/20' },
  warning: { icon: '!', word: 'Review', text: 'text-ochre-700', tag: 'bg-ochre-50 text-ochre-700 ring-ochre-700/20' },
}

/** Issues point by point: label, value, tag, and an ⓘ button with the details. */
export default function IssueList({ issues, vitalRanges }) {
  return (
    // @container: the layout follows the width of the list itself (a narrow side panel
    // or a wide card), not the width of the screen.
    <ul className="@container divide-y divide-ink/10">
      {issues.map((issue, index) => (
        <IssueItem key={`${issue.rule}-${index}`} issue={issue} vitalRanges={vitalRanges} />
      ))}
    </ul>
  )
}

function IssueItem({ issue, vitalRanges }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const detailsId = useId()
  const info = describeIssue(issue, vitalRanges)
  const severity = SEVERITY[issue.severity] ?? SEVERITY.critical
  const query = edcQuery(issue, vitalRanges)

  async function copyQuery() {
    await navigator.clipboard.writeText(query)
    setCopied(true)
  }

  // Issues from an older server have no label: show the full message instead.
  if (!issue.label) {
    return <li className="py-3 text-sm">{issue.message}</li>
  }

  return (
    <li className="py-3">
      <div className="grid grid-cols-[1fr_auto] items-start gap-x-3 gap-y-1 @md:grid-cols-[8.5rem_1fr_auto]">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft @md:pt-1">
          {issue.label}
        </p>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={detailsId}
          aria-label={`About ${issue.label.toLowerCase()}`}
          className="row-span-2 grid size-7 place-items-center rounded-full text-sm text-ink-soft ring-1 ring-ink/15
                     hover:bg-matcha-50 hover:text-matcha-800 aria-expanded:bg-matcha-700 aria-expanded:text-butter
                     @md:order-last @md:row-span-1"
        >
          <span aria-hidden="true">i</span>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {issue.value === null || issue.value === undefined
            ? <span className="font-serif text-lg italic text-ink-soft">not recorded</span>
            : <span className="font-mono text-[0.95rem] font-semibold text-ink">{issue.value}</span>}
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${severity.tag}`}>
            {info.tag}
          </span>
          <span className={`text-xs font-semibold ${severity.text}`}>
            <span aria-hidden="true">{severity.icon} </span>{severity.word}
          </span>
          {query && (
            <button
              type="button"
              onClick={copyQuery}
              aria-label={`Copy EDC query for ${issue.label.toLowerCase()}`}
              className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-matcha-800 ring-1 ring-matcha-800/30 hover:bg-matcha-50"
            >
              {copied ? 'Copied ✓' : 'Copy EDC query'}
            </button>
          )}
        </div>
      </div>

      {open && (
        <div id={detailsId} className="mt-2 space-y-1 rounded-lg bg-paper px-3 py-2 text-sm text-ink ring-1 ring-ink/10 @md:ml-[9.25rem]">
          <p>{info.explanation}</p>
          {info.range && <p className="font-mono text-xs text-ink-soft">{info.range}</p>}
          {info.action && (
            <p><span className="font-semibold text-matcha-800">Recommended: </span>{info.action}</p>
          )}
          {query && (
            <p><span className="font-semibold text-matcha-800">EDC query: </span><span className="font-serif text-base">“{query}”</span></p>
          )}
        </div>
      )}
    </li>
  )
}
