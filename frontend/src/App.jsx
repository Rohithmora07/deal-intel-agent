import { useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import './App.css'

const API_BASE = 'http://127.0.0.1:8000'

async function api(path, options) {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: options?.body ? { 'Content-Type': 'application/json', ...options.headers } : options?.headers,
  })
  if (!response.ok) {
    const text = await response.text()
    let body = {}
    try {
      body = text ? JSON.parse(text) : {}
    } catch {
      body = {}
    }
    const detail = body.detail
    throw new Error(
      typeof detail === 'string'
        ? detail
        : text || `Request failed (${response.status})`,
    )
  }
  return response.json()
}

function App() {
  const [deals, setDeals] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [search, setSearch] = useState('')
  const [activeView, setActiveView] = useState('Dashboard')
  const [timeline, setTimeline] = useState([])
  const [error, setError] = useState('')
  const [briefStates, setBriefStates] = useState({})
  const [roleplayStates, setRoleplayStates] = useState({})
  const [ingestStates, setIngestStates] = useState({})
  const [closeStates, setCloseStates] = useState({})

  useEffect(() => {
    api('/deals')
      .then((data) => {
        setDeals(data)
        if (data.length) setSelectedId((current) => current || data[0].id)
      })
      .catch((err) => setError(err.message))
  }, [])

  useEffect(() => {
    if (!selectedId) {
      setTimeline([])
      return
    }
    api(`/deals/${encodeURIComponent(selectedId)}/timeline`)
      .then((data) => setTimeline(data.calls || []))
      .catch((err) => setError(err.message))
  }, [selectedId])

  const selectedDeal = deals.find((deal) => deal.id === selectedId) || null
  const filteredDeals = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return deals
    return deals.filter((deal) =>
      [deal.client_name, deal.id, deal.stage, deal.status, deal.summary]
        .some((value) => String(value || '').toLowerCase().includes(query)),
    )
  }, [deals, search])

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setActiveView('Dashboard')}>
          <span className="brand-mark">DP</span>
          <span>DealPulse <strong>AI</strong></span>
        </button>

        <nav className="nav-list" aria-label="Primary">
          {['Dashboard', 'Pre-Call Brief', 'Roleplay', 'Call Ingest', 'Close & Reflect'].map((item) => (
            <button
              key={item}
              className={activeView === item ? 'nav-item active' : 'nav-item'}
              onClick={() => setActiveView(item)}
            >
              {item}
            </button>
          ))}
        </nav>

        <div className="sidebar-section">
          <div className="sidebar-label">Deal</div>
          <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {deals.length === 0 && <option value="">No deals returned</option>}
            {deals.map((deal) => (
              <option key={deal.id} value={deal.id}>
                {deal.client_name}
              </option>
            ))}
          </select>
        </div>

        <div className="sidebar-section">
          <div className="sidebar-label">Active Hindsight bank</div>
          {selectedId && <span className="bank-label">deal_{selectedId}</span>}
          <span className="bank-label">org_winning_tactics</span>
        </div>
      </aside>

      <main className="app-main">
        <header className="topbar">
          <div>
            <div className="eyebrow">Workspace</div>
            <h1>{activeView}</h1>
          </div>
          <div className="topbar-actions">
            <input
              className="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search clients"
              aria-label="Search clients"
            />
            <button className="primary" onClick={() => setActiveView('Call Ingest')}>
              + Log Call
            </button>
          </div>
        </header>

        {error && (
          <div className="error-banner" role="alert">
            {error}
            <button onClick={() => setError('')} aria-label="Dismiss error">Close</button>
          </div>
        )}

        <div className="page-content">
          {activeView === 'Dashboard' && (
            <Dashboard
              deals={filteredDeals}
              allDeals={deals}
              selectedDeal={selectedDeal}
              timeline={timeline}
              onSelect={setSelectedId}
            />
          )}
          {activeView === 'Pre-Call Brief' && (
            <PreCallBrief
              deal={selectedDeal}
              state={briefStates[selectedId] || null}
              setState={(updater) => setBriefStates((current) => ({
                ...current,
                [selectedId]: typeof updater === 'function'
                  ? updater(current[selectedId] || {})
                  : updater,
              }))}
            />
          )}
          {activeView === 'Roleplay' && (
            <Roleplay
              deal={selectedDeal}
              state={roleplayStates[selectedId] || null}
              setState={(updater) => setRoleplayStates((current) => ({
                ...current,
                [selectedId]: typeof updater === 'function'
                  ? updater(current[selectedId] || {})
                  : updater,
              }))}
            />
          )}
          {activeView === 'Call Ingest' && (
            <CallIngest
              deal={selectedDeal}
              state={ingestStates[selectedId] || null}
              setState={(updater) => setIngestStates((current) => ({
                ...current,
                [selectedId]: typeof updater === 'function'
                  ? updater(current[selectedId] || {})
                  : updater,
              }))}
              onSaved={() => {
              if (selectedId) {
                api(`/deals/${encodeURIComponent(selectedId)}/timeline`)
                  .then((data) => setTimeline(data.calls || []))
                  .catch((err) => setError(err.message))
              }
            }} />
          )}
          {activeView === 'Close & Reflect' && (
            <CloseReflect
              deal={selectedDeal}
              state={closeStates[selectedId] || null}
              setState={(updater) => setCloseStates((current) => ({
                ...current,
                [selectedId]: typeof updater === 'function'
                  ? updater(current[selectedId] || {})
                  : updater,
              }))}
              onUpdated={(updated) => {
              setDeals((current) => current.map((deal) => deal.id === updated.id ? updated : deal))
            }} />
          )}
        </div>
      </main>
    </div>
  )
}

function Dashboard({ deals, allDeals, selectedDeal, timeline, onSelect }) {
  const activeDeals = allDeals.filter((deal) => !['Won', 'Lost'].includes(deal.status))
  const closedWon = allDeals.filter((deal) => deal.status === 'Won').length
  const closedLost = allDeals.filter((deal) => deal.status === 'Lost').length
  const winRate = closedWon + closedLost ? Math.round((closedWon / (closedWon + closedLost)) * 100) : 0

  return (
    <div className="dashboard">
      <section className="kpi-grid">
        <Kpi label="Total Deals" value={allDeals.length} />
        <Kpi label="Active Deals" value={activeDeals.length} />
        <Kpi label="Win Rate" value={`${winRate}%`} />
        <Kpi label="Calls Logged" value={timeline.length} detail={selectedDeal?.client_name || 'No deal selected'} />
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-left">
          <section className="panel portfolio-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">Portfolio</div>
                <h2>Deal Portfolio</h2>
              </div>
            </div>
            {deals.length === 0 ? (
              <div className="empty-state">No deals match the current filter.</div>
            ) : (
              <div className="deal-list">
                {deals.map((deal) => (
                  <button
                    className={deal.id === selectedDeal?.id ? 'deal-row selected' : 'deal-row'}
                    key={deal.id}
                    onClick={() => onSelect(deal.id)}
                  >
                    <div>
                      <strong>{deal.client_name}</strong>
                      <span className="buyer-info">{deal.summary}</span>
                    </div>
                    <div className="deal-row-meta">
                      <span className="stage-label">{deal.stage}</span>
                      <span className={`status ${String(deal.status).toLowerCase().replaceAll(' ', '-')}`}>
                        {deal.status === 'Won' ? 'Won' : deal.status === 'Lost' ? 'Lost' : 'Active'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="panel recent-panel">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">Selected deal</div>
                <h2>Recent Call Activity</h2>
              </div>
            </div>
            {!selectedDeal && <div className="empty-state">No deal selected.</div>}
            {selectedDeal && timeline.length === 0 && <div className="empty-state">No calls returned for this deal.</div>}
            {timeline.map((call) => (
              <div className="call-item" key={call.id}>
                <div className="call-number">#{call.call_number}</div>
                <div>
                  <time>{call.created_at}</time>
                  <p>{call.transcript}</p>
                </div>
              </div>
            ))}
          </section>
        </div>

        <aside className="panel memory-status-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">Memory isolation</div>
              <h2>Hindsight Memory Status</h2>
            </div>
          </div>
          <div className="bank-status-list">
            <div className="bank-status blue">
              <span className="bank-dot"></span>
              <div>
                <strong>{selectedDeal ? `deal_${selectedDeal.id}` : 'deal_<selected_id>'}</strong>
                <small>Deal-specific client bank</small>
              </div>
            </div>
            <div className="bank-status violet">
              <span className="bank-dot"></span>
              <div>
                <strong>org_winning_tactics</strong>
                <small>Organization winning-tactics bank</small>
              </div>
            </div>
          </div>
          <div className="memory-pipeline">
            <span>RETAIN</span><b>→</b><span>REFLECT</span><b>→</b><span>RECALL</span>
          </div>
        </aside>
      </div>
    </div>
  )
}

function Kpi({ label, value, detail }) {
  return (
    <article className="kpi-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </article>
  )
}

function PreCallBrief({ deal, state = {}, setState }) {
  const memoryOn = state?.memoryOn ?? true
  const query = state?.query ?? 'Prepare me for the next sales call. What objections and next steps matter?'
  const offResult = state?.offResult ?? null
  const onResult = state?.onResult ?? null
  const busy = state?.busy ?? false
  const error = state?.error ?? ''

  const setMemoryOn = (value) => setState((current) => ({ ...current, memoryOn: value }))
  const setQuery = (value) => setState((current) => ({ ...current, query: value }))

  async function compare() {
    if (!deal) return
    setState((current) => ({ ...current, busy: true, error: '' }))
    try {
      const off = await api('/brief', {
        method: 'POST',
        body: JSON.stringify({ deal_id: deal.id, use_memory: false, query }),
      })
      const on = await api('/brief', {
        method: 'POST',
        body: JSON.stringify({ deal_id: deal.id, use_memory: true, query }),
      })
      setState((current) => ({ ...current, offResult: off, onResult: on }))
    } catch (err) {
      setState((current) => ({ ...current, error: err.message }))
    } finally {
      setState((current) => ({ ...current, busy: false }))
    }
  }

  return (
    <div className="view-stack">
      <section className="panel form-panel">
        <div className="form-header">
          <div>
            <div className="eyebrow">Pre-call preparation</div>
            <h2>{deal?.client_name || 'Select a deal'}</h2>
          </div>
          <label className="toggle">
            <span>{memoryOn ? 'Memory ON' : 'Memory OFF'}</span>
            <input type="checkbox" checked={memoryOn} onChange={(event) => setMemoryOn(event.target.checked)} />
          </label>
        </div>
        <textarea value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Brief query" />
        <button className="primary" onClick={compare} disabled={!deal || busy}>
          {busy ? 'Comparing...' : 'Compare OFF vs ON'}
        </button>
        {error && <div className="inline-error">{error}</div>}
      </section>

      <div className="compare-grid">
        <BriefColumn title="Without Hindsight Memory" result={offResult} />
        <BriefColumn title="With Hindsight Memory" result={onResult} />
      </div>
    </div>
  )
}

function BriefColumn({ title, result }) {
  const withMemory = title === 'With Hindsight Memory'
  const normalizedBrief = result?.briefing
    ? String(result.briefing).replace(/<br\s*\/?>/gi, '\n')
    : ''

  return (
    <section className={withMemory ? 'panel brief-column with-memory' : 'panel brief-column without-memory'}>
      <div className="panel-heading"><h2>{title}</h2></div>
      {!result && <div className="empty-state">Run a comparison to load the briefing.</div>}
      {result && (
        <>
          <div className="brief-citations">
            <span className="citation-label">Citations</span>
            {result.citations?.length ? result.citations.map((citation) => (
              <span className={withMemory ? 'memory-chip emerald-chip' : 'memory-chip indigo-chip'} key={citation}>{citation}</span>
            )) : <span className="no-memory-citation">No memory citations — stateless baseline</span>}
          </div>
          <div className="briefing markdown-body">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{normalizedBrief}</ReactMarkdown>
          </div>
        </>
      )}
    </section>
  )
}

function Roleplay({ deal, state = {}, setState }) {
  const message = state?.message ?? ''
  const messages = state?.messages ?? []
  const coach = state?.coach ?? null
  const memories = state?.memories ?? []
  const tactics = state?.tactics ?? []
  const showAllMemories = state?.showAllMemories ?? false
  const showAllTactics = state?.showAllTactics ?? false
  const busy = state?.busy ?? false
  const error = state?.error ?? ''

  const setMessage = (value) => setState((current) => ({ ...current, message: value }))
  const setShowAllMemories = (updater) => setState((current) => ({
    ...current,
    showAllMemories: typeof updater === 'function' ? updater(current.showAllMemories ?? false) : updater,
  }))
  const setShowAllTactics = (updater) => setState((current) => ({
    ...current,
    showAllTactics: typeof updater === 'function' ? updater(current.showAllTactics ?? false) : updater,
  }))

  const dedupeItems = (items) => {
    const seen = new Set()
    return (Array.isArray(items) ? items : []).filter((item) => {
      const key = item?.text || JSON.stringify(item)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  const dealMemories = dedupeItems(memories)
  const winningTactics = dedupeItems(tactics)
  const cleanCoachTip = coach?.tip
    ? String(coach.tip).replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){2,3}-[0-9a-f]{12}|[0-9a-f]{8}-[0-9a-f-]+/gi, 'org playbook')
    : ''

  async function sendReply(event) {
    event.preventDefault()
    if (!deal || !message.trim()) return
    const repMessage = message.trim()
    setState((current) => ({ ...current, busy: true, error: '' }))
    try {
      const result = await api('/roleplay', {
        method: 'POST',
        body: JSON.stringify({ deal_id: deal.id, rep_message: repMessage }),
      })
      setState((current) => ({
        ...current,
        messages: [
          ...(current.messages || []),
          { role: 'rep', text: repMessage },
          { role: 'buyer', text: result.buyer_reply },
        ],
        coach: { score: result.coach_score, tip: result.coach_tip },
        memories: result.deal_memory || [],
        tactics: result.winning_tactics || [],
        message: '',
      }))
    } catch (err) {
      setState((current) => ({ ...current, error: err.message }))
    } finally {
      setState((current) => ({ ...current, busy: false }))
    }
  }

  return (
    <div className="roleplay-layout">
      <section className="panel chat-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">Roleplay</div>
            <h2>{deal?.client_name || 'Select a deal'}</h2>
          </div>
        </div>
        <div className="chat-messages">
          {messages.length === 0 && <div className="empty-state">Send a representative message to begin.</div>}
          {messages.map((item, index) => (
            <div className={`chat-message ${item.role}`} key={`${item.role}-${index}`}>
              <span>{item.role === 'rep' ? 'Representative' : 'Buyer'}</span>
              <p>{item.text}</p>
            </div>
          ))}
        </div>
        <form className="chat-compose" onSubmit={sendReply}>
          <input value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Type your sales reply" />
          <button className="primary" disabled={!deal || busy}>{busy ? 'Thinking...' : 'Send'}</button>
        </form>
        {error && <div className="inline-error">{error}</div>}
      </section>

      <aside className="panel coach-panel">
        <div className="panel-heading"><h2>Live Coach</h2></div>
        {coach ? (
          <div className="coach-top">
            <div className="score">{coach.score}<small>/10</small></div>
            <div className="coaching-tip"><span>Coaching Tip</span><p>{cleanCoachTip}</p></div>
          </div>
        ) : <div className="empty-state">No coach response yet.</div>}
        <div className="memory-list">
          <h3><span className="memory-dot blue-dot"></span>Deal memories</h3>
          {dealMemories.length ? dealMemories.slice(0, showAllMemories ? undefined : 2).map((item, index) => (
            <div className="memory-record" key={item.id || index}>{item.text || JSON.stringify(item)}</div>
          )) : <span className="muted">No deal memories returned</span>}
          {dealMemories.length > 2 && (
            <button className="view-all-button" onClick={() => setShowAllMemories((current) => !current)}>
              {showAllMemories ? 'Show less' : `View all (${dealMemories.length})`}
            </button>
          )}
          <h3><span className="memory-dot violet-dot"></span>Winning tactics</h3>
          {winningTactics.length ? winningTactics.slice(0, showAllTactics ? undefined : 2).map((item, index) => (
            <div className="memory-record" key={item.id || index}>{item.text || JSON.stringify(item)}</div>
          )) : <span className="muted">No winning tactics returned</span>}
          {winningTactics.length > 2 && (
            <button className="view-all-button" onClick={() => setShowAllTactics((current) => !current)}>
              {showAllTactics ? 'Show less' : `View all (${winningTactics.length})`}
            </button>
          )}
        </div>
      </aside>
    </div>
  )
}

function CallIngest({ deal, state = {}, setState, onSaved }) {
  const callText = state?.callText ?? ''
  const callNumber = state?.callNumber ?? ''
  const metadata = state?.metadata ?? ''
  const timeline = state?.timeline ?? []
  const saved = state?.saved ?? null
  const error = state?.error ?? ''
  const busy = state?.busy ?? false

  const setCallText = (value) => setState((current) => ({ ...current, callText: value }))
  const setCallNumber = (value) => setState((current) => ({ ...current, callNumber: value }))
  const setMetadata = (value) => setState((current) => ({ ...current, metadata: value }))

  useEffect(() => {
    if (!deal) return
    api(`/deals/${encodeURIComponent(deal.id)}/timeline`)
      .then((data) => setState((current) => ({ ...current, timeline: data.calls || [] })))
      .catch((err) => setState((current) => ({ ...current, error: err.message })))
  }, [deal])

  async function submit(event) {
    event.preventDefault()
    if (!deal || !callText.trim()) return
    let parsedMetadata = {}
    if (metadata.trim()) {
      try {
        parsedMetadata = JSON.parse(metadata)
      } catch {
        setState((current) => ({ ...current, error: 'Metadata must be valid JSON.' }))
        return
      }
    }
    setState((current) => ({ ...current, busy: true, error: '' }))
    try {
      const result = await api('/ingest', {
        method: 'POST',
        body: JSON.stringify({
          deal_id: deal.id,
          call_text: callText.trim(),
          metadata: parsedMetadata,
          ...(callNumber ? { call_number: Number(callNumber) } : {}),
        }),
      })
      setState((current) => ({
        ...current,
        saved: result,
        callText: '',
        callNumber: '',
        metadata: '',
      }))
      onSaved()
      const fresh = await api(`/deals/${encodeURIComponent(deal.id)}/timeline`)
      setState((current) => ({ ...current, timeline: fresh.calls || [] }))
    } catch (err) {
      setState((current) => ({ ...current, error: err.message }))
    } finally {
      setState((current) => ({ ...current, busy: false }))
    }
  }

  return (
    <div className="ingest-grid">
      <section className="panel timeline-panel">
        <div className="panel-heading"><h2>Timeline</h2></div>
        {!deal && <div className="empty-state">Select a deal to view its timeline.</div>}
        {deal && timeline.length === 0 && <div className="empty-state">No calls returned for this deal.</div>}
        {timeline.map((call) => (
          <div className="call-item" key={call.id}>
            <div className="call-number">#{call.call_number}</div>
            <div><time>{call.created_at}</time><p>{call.transcript}</p></div>
          </div>
        ))}
      </section>

      <section className="panel form-panel">
        <div className="panel-heading">
          <h2>Log a call</h2>
          {deal && <span className="memory-badge client-badge">Memory destination: deal_{deal.id}</span>}
        </div>
        <form className="stacked-form" onSubmit={submit}>
          <label>Call text<textarea value={callText} onChange={(event) => setCallText(event.target.value)} required /></label>
          <label>Call number <span className="optional">(optional)</span>
            <input type="number" min="1" value={callNumber} onChange={(event) => setCallNumber(event.target.value)} />
          </label>
          <label>Metadata JSON <span className="optional">(optional)</span>
            <textarea value={metadata} onChange={(event) => setMetadata(event.target.value)} placeholder='{}' />
          </label>
          <button className="primary" disabled={!deal || busy}>{busy ? 'Saving...' : 'Submit call'}</button>
        </form>
        {saved && (
          <div className="retain-confirmation">
            <strong>Transcript Saved</strong>
            <span>{saved.memory_retained ? 'Hindsight RETAIN completed' : 'Hindsight RETAIN status unavailable'}</span>
          </div>
        )}
        {error && <div className="inline-error">{error}</div>}
      </section>
    </div>
  )
}

function CloseReflect({ deal, state = {}, setState, onUpdated }) {
  const outcome = state?.outcome ?? 'Won'
  const result = state?.result ?? null
  const error = state?.error ?? ''
  const busy = state?.busy ?? false
  const setOutcome = (value) => setState((current) => ({ ...current, outcome: value }))
  const reflectionText = typeof result?.reflection?.text === 'string'
    ? String(result.reflection.text).replace(/<br\s*\/?>/gi, '\n')
    : result?.reflection
      ? JSON.stringify(result.reflection, null, 2)
      : ''

  async function save(event) {
    event.preventDefault()
    if (!deal) return
    setState((current) => ({ ...current, busy: true, error: '' }))
    try {
      const response = await api('/outcome', {
        method: 'POST',
        body: JSON.stringify({ deal_id: deal.id, outcome }),
      })
      setState((current) => ({ ...current, result: response }))
      if (response.deal) onUpdated(response.deal)
    } catch (err) {
      setState((current) => ({ ...current, error: err.message }))
    } finally {
      setState((current) => ({ ...current, busy: false }))
    }
  }

  return (
    <div className="close-grid">
      <section className="panel form-panel">
        <div className="panel-heading">
          <div><div className="eyebrow">Outcome</div><h2>{deal?.client_name || 'Select a deal'}</h2></div>
        </div>
        <form className="stacked-form" onSubmit={save}>
          <label>Outcome
            <select value={outcome} onChange={(event) => setOutcome(event.target.value)}>
              <option>Won</option>
              <option>Lost</option>
            </select>
          </label>
          <button className="primary" disabled={!deal || busy}>{busy ? 'Saving...' : 'Submit outcome'}</button>
        </form>
        {error && <div className="inline-error">{error}</div>}
      </section>
      <section className="panel reflection-panel">
        <div className="panel-heading">
          <h2>Hindsight REFLECT</h2>
          <span className="memory-badge global-badge">Target bank: org_winning_tactics</span>
        </div>
        {!result && <div className="empty-state">Submit an outcome to generate a reflection.</div>}
        {result?.reflection && (
          <div className="reflection markdown-body">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{reflectionText}</ReactMarkdown>
          </div>
        )}
      </section>
    </div>
  )
}

export default App
