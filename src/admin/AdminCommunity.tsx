import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../lib/adminApi'
import { cn } from '../lib/cn'
import { timeAgo } from '../lib/format'
import {
  communityApi,
  type CommunityRequest,
  type FeedbackItem,
} from '../lib/communityApi'
import { usePageTitle } from '../lib/usePageTitle'
import { AdminButton, AdminCard, ErrorNote, Field, Input, Select, Stat, SuccessNote, Textarea } from './ui'

type Tab = 'reports' | 'polls' | 'requests' | 'feedback'
type Report = Awaited<ReturnType<typeof communityApi.admin.reports>>['reports'][number]

const REQUEST_STATUSES = ['submitted', 'review', 'planned', 'in_progress', 'completed', 'declined', 'merged']
const FEEDBACK_STATUSES = ['open', 'triaged', 'planned', 'resolved', 'declined']
const PRIORITIES = ['low', 'normal', 'high', 'critical']

function ReportCard({ report, onResolve }: { report: Report; onResolve: (action: 'resolve' | 'hide' | 'delete') => void }) {
  const resolved = report.status === 'resolved'
  return (
    <div className={cn('rounded-sm border border-white/[0.08] p-4', resolved && 'opacity-80')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[8px] uppercase tracking-[0.16em] text-label">
          {report.reason} · reported {timeAgo(Date.parse(report.createdAt))}
        </p>
        <span className="text-[8px] uppercase tracking-[0.14em] text-label">{report.status}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap rounded-sm border-l-2 border-white/12 bg-white/[0.02] px-3 py-2 text-[11.5px] leading-relaxed text-secondary">
        {report.comment}
      </p>
      <p className="mt-2 text-[9px] uppercase tracking-[0.12em] text-label">
        Author {report.author.name} · reporter {report.reporter} · comment {report.commentStatus}
        {report.animeId ? ` · title ${report.animeId}` : ''}
        {report.debateId ? ` · debate ${report.debateId}` : ''}
      </p>
      {!resolved && (
        <div className="mt-3 flex flex-wrap gap-2">
          <AdminButton size="sm" variant="outline" onClick={() => onResolve('resolve')}>
            Mark reviewed
          </AdminButton>
          <AdminButton size="sm" variant="danger" onClick={() => onResolve('hide')}>
            Hide comment
          </AdminButton>
          <AdminButton size="sm" variant="danger" onClick={() => onResolve('delete')}>
            Delete comment
          </AdminButton>
        </div>
      )}
    </div>
  )
}

function RequestRow({
  request,
  onSaved,
}: {
  request: CommunityRequest
  onSaved: () => void
}) {
  const [status, setStatus] = useState(request.status === 'merged' ? 'completed' : request.status)
  const [response, setResponse] = useState(request.adminResponse)
  const [mergeInto, setMergeInto] = useState(request.mergedInto || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const save = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await communityApi.admin.patchRequest(request.id, {
        status,
        adminResponse: response,
        ...(mergeInto ? { mergedInto: mergeInto.trim() } : {}),
      })
      setNotice('Saved.')
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-sm border border-white/[0.08] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[8px] uppercase tracking-[0.15em] text-label">
            {request.category} · {request.user.name} · {timeAgo(Date.parse(request.createdAt))} · {request.votes} votes
          </p>
          <p className="mt-1.5 text-[12px] font-semibold text-bone">{request.title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-tertiary">{request.description}</p>
          {request.mergedInto && (
            <p className="mt-1.5 text-[9px] uppercase tracking-[0.12em] text-lav">
              merged into {request.mergedInto}
            </p>
          )}
        </div>
        <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-tertiary">
          {request.statusLabel}
        </span>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[160px_1fr]">
        <Field label="Status">
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            {REQUEST_STATUSES.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Merge into request ID (optional)">
          <Input value={mergeInto} onChange={(event) => setMergeInto(event.target.value)} placeholder="req_…" />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Public response">
            <Textarea
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder="What happened to this request, in plain language."
              className="min-h-[70px]"
            />
          </Field>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AdminButton size="sm" disabled={busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save request'}
        </AdminButton>
        <ErrorNote>{error}</ErrorNote>
        <SuccessNote>{notice}</SuccessNote>
      </div>
    </div>
  )
}

function FeedbackRow({ item, onSaved }: { item: FeedbackItem; onSaved: () => void }) {
  const [status, setStatus] = useState(item.status)
  const [priority, setPriority] = useState(item.priority || 'normal')
  const [assignee, setAssignee] = useState(item.assignee || '')
  const [response, setResponse] = useState(item.adminResponse)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const save = async () => {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await communityApi.admin.patchFeedback(item.id, { status, priority, assignee, adminResponse: response })
      setNotice('Saved.')
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the report.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-sm border border-white/[0.08] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[8px] uppercase tracking-[0.15em] text-label">
            {item.type} · {item.user?.name || 'unknown'} · {timeAgo(Date.parse(item.createdAt))}
            {item.rating ? ` · rated ${item.rating}/5` : ''}
          </p>
          <p className="mt-1.5 text-[12px] font-semibold text-bone">{item.title}</p>
          <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-tertiary">{item.body}</p>
        </div>
        <div className="flex gap-1.5">
          <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-tertiary">
            {item.status}
          </span>
          <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-tertiary">
            {item.priority}
          </span>
        </div>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        <Field label="Status">
          <Select value={status} onChange={(event) => setStatus(event.target.value)}>
            {FEEDBACK_STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Priority">
          <Select value={priority} onChange={(event) => setPriority(event.target.value)}>
            {PRIORITIES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Assigned to">
          <Input value={assignee} onChange={(event) => setAssignee(event.target.value)} placeholder="name or email" />
        </Field>
        <div className="sm:col-span-3">
          <Field label="Response to the reporter">
            <Textarea
              value={response}
              onChange={(event) => setResponse(event.target.value)}
              placeholder="What changed, what was fixed, or why it is declined."
              className="min-h-[70px]"
            />
          </Field>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AdminButton size="sm" disabled={busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save report'}
        </AdminButton>
        <ErrorNote>{error}</ErrorNote>
        <SuccessNote>{notice}</SuccessNote>
      </div>
    </div>
  )
}

type AdminPoll = Awaited<ReturnType<typeof communityApi.admin.polls>>['polls'][number]

function parseOptionLines(text: string) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name = '', role = '', image = ''] = line.split('|').map((part) => part.trim())
      return { name, role, image }
    })
    .filter((option) => option.name)
}

function PollCard({ poll, onChanged }: { poll: AdminPoll; onChanged: () => void }) {
  const [question, setQuestion] = useState(poll.question)
  const [closed, setClosed] = useState(poll.closed)
  const [optionsText, setOptionsText] = useState(
    poll.options
      .map((option) => [option.name, option.role, option.image].filter(Boolean).join(' | '))
      .join('\n'),
  )
  const [optionsDirty, setOptionsDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const save = async () => {
    setError('')
    setNotice('')
    const options = optionsDirty ? parseOptionLines(optionsText) : undefined
    if (options && options.length < 2) {
      setError('A poll needs at least two options.')
      return
    }
    if (
      options &&
      poll.totalVotes > 0 &&
      !window.confirm(
        `Replacing the options deletes ${poll.totalVotes} recorded vote(s) for this poll. Continue?`,
      )
    ) {
      return
    }
    setBusy(true)
    try {
      await communityApi.admin.updatePoll(poll.id, {
        question,
        closed,
        ...(options ? { options } : {}),
      })
      setOptionsDirty(false)
      setNotice('Poll saved to SQLite.')
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the poll.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!window.confirm(`Delete the ${poll.animeTitle} poll and all its votes? This cannot be undone.`)) return
    setBusy(true)
    setError('')
    try {
      await communityApi.admin.deletePoll(poll.id)
      onChanged()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the poll.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rounded-sm border border-white/[0.08] p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[8px] uppercase tracking-[0.15em] text-label">
            AniList {poll.animeId} · {poll.totalVotes} votes · {poll.closed ? 'closed' : 'open'}
          </p>
          <p className="mt-1 truncate text-[13px] font-semibold text-bone">{poll.animeTitle}</p>
        </div>
        <AdminButton size="sm" variant="danger" disabled={busy} onClick={() => void remove()}>
          Delete poll
        </AdminButton>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_150px]">
        <Field label="Question">
          <Input value={question} onChange={(event) => setQuestion(event.target.value)} />
        </Field>
        <Field label="Voting">
          <Select value={closed ? 'closed' : 'open'} onChange={(event) => setClosed(event.target.value === 'closed')}>
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </Select>
        </Field>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div>
          <p className="text-[8px] uppercase tracking-[0.16em] text-label">Results</p>
          <ul className="mt-1.5 space-y-1.5">
            {poll.options.map((option) => (
              <li key={option.id}>
                <div className="flex items-baseline justify-between gap-2 text-[10px] text-tertiary">
                  <span className="truncate">
                    {option.name}
                    {option.role ? <span className="text-label"> · {option.role}</span> : null}
                  </span>
                  <span className="shrink-0 font-mono text-[8.5px] text-label">
                    {option.votes} · {option.percentage}%
                  </span>
                </div>
                <div className="mt-0.5 h-1 rounded-full bg-white/[0.06]">
                  <div className="h-1 rounded-full bg-lav/70" style={{ width: `${option.percentage}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
        <Field label="Options (one per line: Name | Role | image URL)">
          <Textarea
            value={optionsText}
            onChange={(event) => {
              setOptionsText(event.target.value)
              setOptionsDirty(true)
            }}
            className="min-h-[104px] font-mono text-[9.5px]"
          />
        </Field>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AdminButton size="sm" disabled={busy} onClick={() => void save()}>
          {busy ? 'Saving…' : 'Save poll'}
        </AdminButton>
        {optionsDirty && (
          <span className="text-[8.5px] uppercase tracking-[0.12em] text-ember">
            Replacing options clears votes
          </span>
        )}
        <ErrorNote>{error}</ErrorNote>
        <SuccessNote>{notice}</SuccessNote>
      </div>
    </div>
  )
}

function CreatePollCard({ onCreated }: { onCreated: () => void }) {
  const [animeId, setAnimeId] = useState('')
  const [animeTitle, setAnimeTitle] = useState('')
  const [question, setQuestion] = useState('Who is your favourite character?')
  const [optionsText, setOptionsText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const create = async () => {
    setError('')
    setNotice('')
    const options = parseOptionLines(optionsText)
    if (!animeId.trim() || !/^\d+$/.test(animeId.trim())) {
      setError('Enter the AniList anime id.')
      return
    }
    if (options.length < 2) {
      setError('Add at least two options, one per line.')
      return
    }
    setBusy(true)
    try {
      await communityApi.admin.createPoll({
        animeId: Number(animeId.trim()),
        animeTitle: animeTitle.trim(),
        question: question.trim(),
        options,
      })
      setNotice('Poll created. The public character poll now uses it.')
      setOptionsText('')
      onCreated()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create the poll.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AdminCard title="Create or replace a character poll">
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="AniList anime id">
          <Input value={animeId} onChange={(event) => setAnimeId(event.target.value.replace(/[^\d]/g, ''))} placeholder="16498" />
        </Field>
        <Field label="Display title">
          <Input value={animeTitle} onChange={(event) => setAnimeTitle(event.target.value)} placeholder="Anime title" />
        </Field>
        <Field label="Question">
          <Input value={question} onChange={(event) => setQuestion(event.target.value)} />
        </Field>
      </div>
      <Field label="Options (one per line: Name | Role | image URL)" className="mt-2">
        <Textarea
          value={optionsText}
          onChange={(event) => setOptionsText(event.target.value)}
          placeholder={'Naruto Uzumaki | MAIN\nSasuke Uchiha | MAIN\nhttps://… optional portrait URL'}
          className="min-h-[90px] font-mono text-[9.5px]"
        />
      </Field>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <AdminButton size="sm" disabled={busy} onClick={() => void create()}>
          {busy ? 'Creating…' : 'Create poll'}
        </AdminButton>
        <span className="text-[9px] text-label">
          Reusing an anime id replaces its options and clears votes.
        </span>
        <ErrorNote>{error}</ErrorNote>
        <SuccessNote>{notice}</SuccessNote>
      </div>
    </AdminCard>
  )
}

export default function AdminCommunity() {
  usePageTitle('Admin Studio · community moderation', { noindex: true })
  const [tab, setTab] = useState<Tab>('reports')
  const [stats, setStats] = useState<Awaited<ReturnType<typeof communityApi.admin.stats>> | null>(null)
  const [reports, setReports] = useState<Report[]>([])
  const [polls, setPolls] = useState<AdminPoll[]>([])
  const [requests, setRequests] = useState<CommunityRequest[]>([])
  const [feedback, setFeedback] = useState<FeedbackItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [requestFilter, setRequestFilter] = useState('')
  const [feedbackFilter, setFeedbackFilter] = useState('')

  const load = () => {
    setLoading(true)
    Promise.all([
      communityApi.admin.stats(),
      communityApi.admin.reports(),
      communityApi.admin.polls(),
      communityApi.admin.requests(),
      communityApi.admin.feedback(),
    ])
      .then(([statsPayload, reportsPayload, pollsPayload, requestsPayload, feedbackPayload]) => {
        setStats(statsPayload)
        setReports(reportsPayload.reports)
        setPolls(pollsPayload.polls)
        setRequests(requestsPayload.requests)
        setFeedback(feedbackPayload.feedback)
        setError('')
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load community moderation.'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const resolve = async (report: Report, action: 'resolve' | 'hide' | 'delete') => {
    setError('')
    setNotice('')
    try {
      await communityApi.admin.resolveReport(report.id, action)
      setNotice(
        action === 'resolve'
          ? 'Report marked reviewed.'
          : action === 'hide'
            ? 'Comment hidden from the community.'
            : 'Comment deleted.',
      )
      load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not resolve that report.')
    }
  }

  const filteredRequests = requestFilter
    ? requests.filter((item) => item.status === requestFilter)
    : requests
  const filteredFeedback = feedbackFilter
    ? feedback.filter((item) => item.status === feedbackFilter)
    : feedback

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] uppercase tracking-[0.3em] text-lav">Community</p>
          <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
            Moderation desk
          </h1>
          <p className="mt-1 text-[11px] text-label">
            Comments, reports, requests and feedback. Every action is real and immediate.
          </p>
        </div>
        <AdminButton variant="outline" size="sm" onClick={load}>
          Refresh
        </AdminButton>
      </header>

      <ErrorNote>{error}</ErrorNote>
      <SuccessNote>{notice}</SuccessNote>

      {stats && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          <Stat label="Comments" value={stats.comments} />
          <Stat label="Open reports" value={stats.openReports} tone={stats.openReports ? 'warn' : 'default'} />
          <Stat label="Requests" value={stats.requests} />
          <Stat label="Awaiting triage" value={stats.openRequests} tone={stats.openRequests ? 'warn' : 'default'} />
          <Stat label="Feedback" value={stats.feedback} />
          <Stat label="Open feedback" value={stats.openFeedback} />
          <Stat label="Rooms open" value={stats.rooms} tone="good" />
        </div>
      )}

      <div className="flex gap-1 border-b border-white/[0.07] pb-2">
        {(['reports', 'polls', 'requests', 'feedback'] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              'rounded-full px-4 py-1.5 text-[9px] uppercase tracking-[0.16em] transition',
              tab === item ? 'bg-white/[0.07] text-bone' : 'text-label hover:text-secondary',
            )}
          >
            {item}
            {item === 'reports' && stats?.openReports ? ` · ${stats.openReports}` : ''}
            {item === 'polls' ? ` · ${polls.length}` : ''}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="skeleton h-28 rounded-sm" />
          ))}
        </div>
      ) : tab === 'reports' ? (
        <AdminCard title="Comment reports">
          {reports.length === 0 ? (
            <p className="py-8 text-center text-[11px] text-label">No reports in the queue.</p>
          ) : (
            <div className="space-y-2">
              {reports.map((report) => (
                <ReportCard key={report.id} report={report} onResolve={(action) => void resolve(report, action)} />
              ))}
            </div>
          )}
        </AdminCard>
      ) : tab === 'polls' ? (
        <div className="space-y-3">
          <CreatePollCard onCreated={load} />
          <AdminCard title={`Character polls · ${polls.length}`}>
            {polls.length === 0 ? (
              <p className="py-8 text-center text-[11px] text-label">
                No character polls yet. The public anime page creates one from AniList characters on
                first view, or you can create one above.
              </p>
            ) : (
              <div className="space-y-2">
                {polls.map((poll) => (
                  <PollCard key={poll.id} poll={poll} onChanged={load} />
                ))}
              </div>
            )}
          </AdminCard>
        </div>
      ) : tab === 'requests' ? (
        <AdminCard
          title={`Requests · ${filteredRequests.length}`}
          action={
            <Select value={requestFilter} onChange={(event) => setRequestFilter(event.target.value)} className="w-auto py-1.5">
              <option value="">All statuses</option>
              {REQUEST_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          }
        >
          {filteredRequests.length === 0 ? (
            <p className="py-8 text-center text-[11px] text-label">No requests match this filter.</p>
          ) : (
            <div className="space-y-2">
              {filteredRequests.map((request) => (
                <RequestRow key={request.id} request={request} onSaved={load} />
              ))}
            </div>
          )}
        </AdminCard>
      ) : (
        <AdminCard
          title={`Feedback · ${filteredFeedback.length}`}
          action={
            <Select value={feedbackFilter} onChange={(event) => setFeedbackFilter(event.target.value)} className="w-auto py-1.5">
              <option value="">All statuses</option>
              {FEEDBACK_STATUSES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </Select>
          }
        >
          {filteredFeedback.length === 0 ? (
            <p className="py-8 text-center text-[11px] text-label">No feedback matches this filter.</p>
          ) : (
            <div className="space-y-2">
              {filteredFeedback.map((item) => (
                <FeedbackRow key={item.id} item={item} onSaved={load} />
              ))}
            </div>
          )}
        </AdminCard>
      )}

      <p className="text-[9px] uppercase tracking-[0.16em] text-label">
        Need a public view?{' '}
        <Link to="/community" className="text-lav hover:text-lav">
          Open the community hub
        </Link>{' '}
        ·{' '}
        <Link to="/community/guidelines" className="text-lav hover:text-lav">
          Guidelines
        </Link>
      </p>
    </div>
  )
}
