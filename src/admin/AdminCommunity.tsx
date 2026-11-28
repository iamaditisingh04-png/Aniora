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

type Tab = 'reports' | 'requests' | 'feedback'
type Report = Awaited<ReturnType<typeof communityApi.admin.reports>>['reports'][number]

const REQUEST_STATUSES = ['submitted', 'review', 'planned', 'in_progress', 'completed', 'declined', 'merged']
const FEEDBACK_STATUSES = ['open', 'triaged', 'planned', 'resolved', 'declined']
const PRIORITIES = ['low', 'normal', 'high', 'critical']

function ReportCard({ report, onResolve }: { report: Report; onResolve: (action: 'resolve' | 'hide' | 'delete') => void }) {
  const resolved = report.status === 'resolved'
  return (
    <div className={cn('rounded-sm border border-white/[0.08] p-4', resolved && 'opacity-60')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[8px] uppercase tracking-[0.16em] text-bone/30">
          {report.reason} · reported {timeAgo(Date.parse(report.createdAt))}
        </p>
        <span className="text-[8px] uppercase tracking-[0.14em] text-bone/25">{report.status}</span>
      </div>
      <p className="mt-2 whitespace-pre-wrap rounded-sm border-l-2 border-white/12 bg-white/[0.02] px-3 py-2 text-[11.5px] leading-relaxed text-bone/60">
        {report.comment}
      </p>
      <p className="mt-2 text-[9px] uppercase tracking-[0.12em] text-bone/25">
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
          <p className="text-[8px] uppercase tracking-[0.15em] text-bone/30">
            {request.category} · {request.user.name} · {timeAgo(Date.parse(request.createdAt))} · {request.votes} votes
          </p>
          <p className="mt-1.5 text-[12px] font-semibold text-bone/80">{request.title}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-bone/40">{request.description}</p>
          {request.mergedInto && (
            <p className="mt-1.5 text-[9px] uppercase tracking-[0.12em] text-lav/60">
              merged into {request.mergedInto}
            </p>
          )}
        </div>
        <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-bone/40">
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
          <p className="text-[8px] uppercase tracking-[0.15em] text-bone/30">
            {item.type} · {item.user?.name || 'unknown'} · {timeAgo(Date.parse(item.createdAt))}
            {item.rating ? ` · rated ${item.rating}/5` : ''}
          </p>
          <p className="mt-1.5 text-[12px] font-semibold text-bone/80">{item.title}</p>
          <p className="mt-1 whitespace-pre-wrap text-[11px] leading-relaxed text-bone/40">{item.body}</p>
        </div>
        <div className="flex gap-1.5">
          <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-bone/40">
            {item.status}
          </span>
          <span className="rounded-full border border-white/12 px-2 py-0.5 text-[7.5px] uppercase tracking-[0.12em] text-bone/40">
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

export default function AdminCommunity() {
  usePageTitle('Admin Studio · community moderation', { noindex: true })
  const [tab, setTab] = useState<Tab>('reports')
  const [stats, setStats] = useState<Awaited<ReturnType<typeof communityApi.admin.stats>> | null>(null)
  const [reports, setReports] = useState<Report[]>([])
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
      communityApi.admin.requests(),
      communityApi.admin.feedback(),
    ])
      .then(([statsPayload, reportsPayload, requestsPayload, feedbackPayload]) => {
        setStats(statsPayload)
        setReports(reportsPayload.reports)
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
          <p className="text-[9px] uppercase tracking-[0.3em] text-lav/55">Community</p>
          <h1 className="mt-2 font-display text-[clamp(1.6rem,2.6vw,2.2rem)] font-semibold tracking-[-0.03em]">
            Moderation desk
          </h1>
          <p className="mt-1 text-[11px] text-bone/35">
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
        {(['reports', 'requests', 'feedback'] as Tab[]).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              'rounded-full px-4 py-1.5 text-[9px] uppercase tracking-[0.16em] transition',
              tab === item ? 'bg-white/[0.07] text-bone' : 'text-bone/35 hover:text-bone/70',
            )}
          >
            {item}
            {item === 'reports' && stats?.openReports ? ` · ${stats.openReports}` : ''}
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
            <p className="py-8 text-center text-[11px] text-bone/30">No reports in the queue.</p>
          ) : (
            <div className="space-y-2">
              {reports.map((report) => (
                <ReportCard key={report.id} report={report} onResolve={(action) => void resolve(report, action)} />
              ))}
            </div>
          )}
        </AdminCard>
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
            <p className="py-8 text-center text-[11px] text-bone/30">No requests match this filter.</p>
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
            <p className="py-8 text-center text-[11px] text-bone/30">No feedback matches this filter.</p>
          ) : (
            <div className="space-y-2">
              {filteredFeedback.map((item) => (
                <FeedbackRow key={item.id} item={item} onSaved={load} />
              ))}
            </div>
          )}
        </AdminCard>
      )}

      <p className="text-[9px] uppercase tracking-[0.16em] text-bone/20">
        Need a public view?{' '}
        <Link to="/community" className="text-lav/60 hover:text-lav">
          Open the community hub
        </Link>{' '}
        ·{' '}
        <Link to="/community/guidelines" className="text-lav/60 hover:text-lav">
          Guidelines
        </Link>
      </p>
    </div>
  )
}
