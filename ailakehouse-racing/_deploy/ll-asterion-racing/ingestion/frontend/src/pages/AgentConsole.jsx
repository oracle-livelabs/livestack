import { useState, useRef } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip as MapTooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../utils/api';
import { useUser } from '../context/UserContext';
import { useData } from '../hooks/useData';
import { timeAgo } from '../utils/format';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { FeatureBadge, SqlBlock, DiagramBox } from '../components/OracleInfoPanel';
import { RegisterOraclePanel } from '../context/OraclePanelContext';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

function JetGlyph({ iconClass, className = '', style }) {
  return <span className={`oj-fwk-icon ${iconClass} ${className}`.trim()} aria-hidden="true" style={style} />;
}

const STATUS_ICONS = {
  completed: { iconClass: 'oj-fwk-icon-checkmark', className: 'tone-pine' },
  failed: { iconClass: 'oj-fwk-icon-message-error', className: 'tone-red' },
  proposed: { iconClass: 'oj-fwk-icon-message-warning', className: 'tone-sienna' },
  executing: { iconClass: 'oj-fwk-icon-sortrelevancehigh', className: 'tone-ocean animate-pulse' },
};

const AGENT_COLORS = {
  trend_detection_agent: '#AA643B',
  inventory_agent: '#437C94',
  fulfillment_agent: '#4C825C',
  master_orchestrator: '#796087',
  chat_agent: '#4F7D7B',
};

const TEAM_INFO = {
  ENGINEERING_SOURCING_TEAM: { label: 'Engineering Sourcing Team', color: '#4F7D7B', iconClass: 'oj-fwk-icon-sortrelevancehigh', desc: 'Design requirements lookup' },
};

const EXAMPLE_QUESTIONS = [
  { category: 'Component requirements', text: 'Which component is required for Design B?' },
  { category: 'Inspection requirements', text: 'What inspections are required for a completed Design B kit?' },
  { category: 'Test plan', text: 'Which test plan documents the required inspections for Design B?' },
  { category: 'Sourcing brief', text: 'What should procurement know before sourcing components for Design B?' },
];

function requirements(call) {
  if (call.TOOL_NAME !== 'ENGINEERING_REQUIREMENTS_TOOL') return [];
  try {
    const value = typeof call.RESULT_PREVIEW === 'string' ? JSON.parse(call.RESULT_PREVIEW) : call.RESULT_PREVIEW;
    const rows = typeof value?.result === 'string' ? JSON.parse(value.result) : value?.result ?? value;
    return Array.isArray(rows) ? rows.filter(row => row && ['part_id','check_name','plan_id'].every(key => typeof row[key] === 'string')) : [];
  } catch { return []; }
}
function formatted(value) {
  if (value == null) return 'Unavailable';
  try {
    return JSON.stringify(typeof value === 'string' ? JSON.parse(value) : value, null, 2);
  } catch {
    return value;
  }
}

function RecordedOutput({ value }) {
  let result;
  try {
    const envelope = typeof value === 'string' ? JSON.parse(value) : value;
    if (typeof envelope?.result === 'string') result = JSON.parse(envelope.result);
  } catch {
    // Keep partial or non-JSON previews exactly as received.
  }
  return <>
    <strong>Recorded output</strong><pre>{formatted(value)}</pre>
    {result != null && typeof result === 'object' && <details>
      <summary>Read decoded result</summary><pre>{formatted(result)}</pre>
    </details>}
  </>;
}

function ToolEvidence({ calls }) {
  if (!calls?.length) return <p>No tool execution details were recorded.</p>;
  return <ol className="space-y-2">{calls.map((call, index) => {
    return <li key={index} className="rounded border p-3 space-y-2">
      <strong className="break-all">{call.TOOL_NAME}</strong>
      <p className="text-xs">{[
        call.CALLED_AT && 'Started ' + call.CALLED_AT, call.ENDED_AT && 'Ended ' + call.ENDED_AT,
        call.TEAM_STATE && 'Team run: ' + call.TEAM_STATE,
      ].filter(Boolean).join(' · ')}</p>
      <strong>Recorded input</strong><pre className="whitespace-pre-wrap break-words">{formatted(call.INPUT_PREVIEW)}</pre>
      <RecordedOutput value={call.RESULT_PREVIEW} />
    </li>;
  })}</ol>;
}

// ── Fulfillment Route Map (rendered inside chat messages) ─────────────────────
function FulfillmentRouteMap({ routeData }) {
  const { customer, centers, product } = routeData;
  if (!customer || !centers || centers.length === 0) return null;

  // Calculate map bounds
  const allPoints = [
    [customer.lat, customer.lon],
    ...centers.map(c => [c.lat, c.lon]),
  ];
  const lats = allPoints.map(p => p[0]);
  const lons = allPoints.map(p => p[1]);
  const bounds = [[Math.min(...lats) - 1, Math.min(...lons) - 1], [Math.max(...lats) + 1, Math.max(...lons) + 1]];

  const best = centers[0];

  return (
    <div className="rounded-xl overflow-hidden border border-[var(--color-border)]" style={{ background: 'var(--color-surface)' }}>
      {/* Header */}
      <div className="px-3 py-2 flex items-center gap-2" style={{ background: 'rgba(67,124,148,0.08)', borderBottom: '1px solid rgba(67,124,148,0.2)' }}>
        <JetGlyph iconClass="oj-fwk-icon-arrowtail-e" className="tone-ocean" />
        <span className="text-xs font-bold tone-ocean">Service Route — {product}</span>
        <span className="ml-auto text-[9px] px-2 py-0.5 rounded-full font-semibold" style={{ background: 'rgba(76,130,92,0.15)', color: '#4C825C' }}>
          Best: {best.name} ({best.distance} mi)
        </span>
      </div>

      {/* Map */}
      <div style={{ height: 240 }}>
        <MapContainer bounds={bounds} style={{ height: '100%', width: '100%', borderRadius: 0 }}
          zoomControl={false} attributionControl={false} scrollWheelZoom={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />

          {/* Route lines from customer to each center */}
          {centers.map((c, i) => (
            <Polyline key={i}
              positions={[[customer.lat, customer.lon], [c.lat, c.lon]]}
              pathOptions={{
                color: i === 0 ? '#4C825C' : 'rgba(255,255,255,0.15)',
                weight: i === 0 ? 3 : 1,
                dashArray: i === 0 ? null : '6 4',
              }}
            />
          ))}

          {/* Fulfillment center markers */}
          {centers.map((c, i) => (
            <CircleMarker key={i}
              center={[c.lat, c.lon]}
              radius={i === 0 ? 8 : 5}
              pathOptions={{
                fillColor: i === 0 ? '#4C825C' : '#437C94',
                fillOpacity: i === 0 ? 0.9 : 0.5,
                color: i === 0 ? '#4C825C' : '#437C94',
                weight: i === 0 ? 2 : 1,
              }}>
              <MapTooltip permanent={i === 0} direction="top" offset={[0, -8]}
                className="route-map-tooltip">
                <div style={{ fontSize: 10, lineHeight: 1.4 }}>
                  <strong>{c.name}</strong><br />
                  {c.city}, {c.state}<br />
                  <span style={{ color: '#4C825C' }}>{c.capacity} units</span> · {c.distance} mi
                </div>
              </MapTooltip>
            </CircleMarker>
          ))}

          {/* Customer marker */}
          <CircleMarker center={[customer.lat, customer.lon]} radius={7}
            pathOptions={{ fillColor: '#AA643B', fillOpacity: 0.9, color: '#AA643B', weight: 2 }}>
            <MapTooltip permanent direction="bottom" offset={[0, 8]}
              className="route-map-tooltip">
              <div style={{ fontSize: 10 }}>
                <strong>Requesting team</strong><br />{customer.city}, {customer.state}
              </div>
            </MapTooltip>
          </CircleMarker>
        </MapContainer>
      </div>

      {/* Legend / center list */}
      <div className="px-3 py-2 space-y-1" style={{ borderTop: '1px solid var(--color-border)' }}>
        {centers.map((c, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ background: i === 0 ? '#4C825C' : '#437C94', opacity: i === 0 ? 1 : 0.5 }} />
            <span className={`font-medium ${i === 0 ? 'tone-pine' : 'text-[var(--color-text-dim)]'}`}>
              {c.name}
            </span>
            <span className="text-[var(--color-text-dim)]">{c.city}, {c.state}</span>
            <span className="ml-auto font-mono text-[10px]" style={{ color: c.capacity > 50 ? '#4C825C' : '#AA643B' }}>
              {c.capacity} units
            </span>
            <span className="font-mono text-[10px] text-[var(--color-text-dim)]">{c.distance} mi</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Chat Agent Component ─────────────────────────────────────────────────────
function ChatAgent({ onActionLogged, inspectAction, runtime }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const conversation = useRef();
  const inFlight = useRef(false);
  const nextId = useRef(0);
  const inputRef = useRef(null);
  const nativeAgentActive = runtime?.teamNames?.includes('ENGINEERING_SOURCING_TEAM') && runtime?.runtime === 'select_ai_agent';

  function reuseQuestion(text) {
    setInput(text);
    inputRef.current?.focus();
  }

  async function sendMessage(text = input) {
    const question = text.trim();
    if (!question || inFlight.current || !nativeAgentActive) return;
    inFlight.current = true;
    const entry = { id: nextId.current++, question };
    setMessages(prev => [entry, ...prev]);
    setSending(true);
    setInput('');
    try {
      const result = await api.agents.chat(question, 'ENGINEERING_SOURCING_TEAM', conversation.current);
      conversation.current = result.conversation;
      setMessages(prev => prev.map(item => item.id === entry.id ? { ...item, result } : item));
      onActionLogged();
    } catch (err) {
      setMessages(prev => prev.map(item => item.id === entry.id ? { ...item, error: err.message } : item));
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  }

  function clearChat() {
    conversation.current = undefined;
    setMessages([]);
    setInput('');
  }

  return (
    <div className="agent-conversation space-y-3">
      <section className="glass-card p-4 space-y-3">
        <details open={messages.length === 0}>
          <summary className="cursor-pointer font-semibold">Suggested questions</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {EXAMPLE_QUESTIONS.map(item => <button key={item.category} type="button"
              className="rounded border p-2 text-left hover:bg-[var(--color-surface-muted)]"
              onClick={() => reuseQuestion(item.text)}>
              <span className="block text-xs font-semibold tone-teal">{item.category}</span>
              <span className="text-sm">{item.text}</span>
            </button>)}
          </div>
        </details>
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); sendMessage(); }}>
          <input className="engineering-question flex-1 min-w-0" ref={inputRef} value={input}
            aria-label="Request engineering requirements" placeholder="Ask an engineering question…"
            onChange={event => setInput(event.target.value)} />
          <button type="submit" className="engineering-primary" disabled={sending || !input.trim() || !nativeAgentActive}>Send</button>
        </form>
      </section>
      {messages.length > 0 && <section aria-label="Engineering conversation" className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Conversation</h3>
          <button type="button" disabled={sending} onClick={clearChat}>Clear history</button>
        </div>
        {messages.map(({ id, question, result: msg, error }) => {
          const rows = (msg?.toolHistory || []).flatMap(requirements);
          return <article key={id} className="glass-card p-4 space-y-3">
            <header className="flex items-start justify-between gap-3">
              <h4 className="font-semibold">{question}</h4>
              <button type="button" className="shrink-0 text-sm underline" onClick={() => reuseQuestion(question)}>Reuse question</button>
            </header>
            {error ? <p role="alert">{error}</p> : !msg ? <p role="status">Oracle Select AI Agent is processing your question…</p> : <>
              <p className="text-xs text-[var(--color-text-dim)]">{[
                TEAM_INFO[msg.team]?.label || msg.team, msg.runtimeLabel, msg.model,
                msg.elapsed != null && 'Response time ' + (msg.elapsed / 1000).toFixed(2) + ' s',
              ].filter(Boolean).join(' · ')}</p>
              <div className="agent-answer text-sm">
                <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img']}>{msg.response}</ReactMarkdown>
              </div>
              {rows.length > 0 && <table className="agent-requirements">
                <caption>Requirements returned by the tool</caption>
                <thead><tr><th scope="col">Component</th><th scope="col">Required inspection</th><th scope="col">Test plan</th></tr></thead>
                <tbody>{rows.map((r,i) => <tr key={i}><td>{r.part_id}</td><td>{r.check_name}</td><td>{r.plan_id}</td></tr>)}</tbody>
              </table>}
              {msg.executionNote && <p className="text-xs text-[var(--color-text-dim)]">{msg.executionNote}</p>}
              {/* Route map if present */}
              {msg.data && msg.data.type === 'route' && (
                <FulfillmentRouteMap routeData={msg.data} />
              )}

              {/* Data table if present */}
              {msg.data && Array.isArray(msg.data) && msg.data.length > 0 && (
                <div className="rounded-lg overflow-hidden border border-[var(--color-border)]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[var(--color-surface)]">
                          {Object.keys(msg.data[0]).map(col => (
                            <th key={col} className="px-3 py-1.5 text-left text-[9px] font-semibold text-[var(--color-text-dim)] uppercase tracking-wider whitespace-nowrap border-b border-[var(--color-border)]">
                              {col.replace(/_/g, ' ')}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {msg.data.slice(0, 10).map((row, ri) => (
                          <tr key={ri} className="border-b border-[var(--color-border)]/30 hover:bg-[var(--color-surface)]/30">
                            {Object.values(row).map((val, ci) => (
                              <td key={ci} className="px-3 py-1.5 whitespace-nowrap font-mono">
                                {val == null ? '—' : typeof val === 'number'
                                  ? (Number.isInteger(val) ? val.toLocaleString() : val.toFixed(2))
                                  : String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Suggested workflow actions */}
              {msg.nextActions && msg.nextActions.length > 0 && (
                <div className="agent-console-next-actions">
                  <div className="agent-console-next-actions__header">
                    <JetGlyph iconClass="oj-fwk-icon-arrowtail-e" />
                    <span>Suggested next steps</span>
                  </div>
                  <div className="agent-console-next-actions__list">
                    {msg.nextActions.map((action, ai) => (
                      <button
                        key={`${action.question}-${ai}`}
                        type="button"
                        className="agent-console-next-action"
                        disabled={sending}
                        title={action.reason || action.question}
                        onClick={() => sendMessage(action.question)}
                      >
                        <span className="agent-console-next-action__label">{action.label}</span>
                        {action.reason && (
                          <span className="agent-console-next-action__reason">{action.reason}</span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {msg.actionId && <button type="button" className="underline" onClick={() => inspectAction(msg.actionId)}>View recorded agent action #{msg.actionId}</button>}
            </>}
          </article>;
        })}
      </section>}
    </div>
  );
}

export default function AgentConsole() {
  const { currentUser } = useUser();
  return <AgentWorkspace key={currentUser?.USERNAME} />;
}

function AgentWorkspace() {
  const [selectedAction, setSelectedAction] = useState(null);
  const selected = useData(() => api.agents.actions({ entityType: 'engineering_sourcing', actionId: selectedAction }), [selectedAction], { autoFetch: Boolean(selectedAction) });
  const actionSection = useRef(null);
  function inspectAction(id) {
    const details = document.getElementById('agent-action-' + id)?.querySelector('details');
    if (details) details.open = true;
    setSelectedAction(id);
    actionSection.current?.scrollIntoView({ behavior: 'smooth' });
  }
  const [showImportance, setShowImportance] = useState(false);
  const { data: profiles, loading, error } = useData(() => api.agents.profiles(), []);
  const agentRuntime = profiles?.agentRuntime || profiles?.runtime;
  const nativeAgentActive = agentRuntime?.teamNames?.includes('ENGINEERING_SOURCING_TEAM') && agentRuntime?.runtime === 'select_ai_agent';
  const { data: actions, loading: actionsLoading, error: actionsError, refetch: refetchActions } =
    useData(() => api.agents.actions({ limit: 3, entityType: 'engineering_sourcing' }));

  return (
    <div className="space-y-6 fade-in">

      {/* Register Oracle Internals into the right panel */}
      <RegisterOraclePanel title="Racing Operations Agents">
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text)]">
            The prepared Select AI Agent calls a PG function to retrieve the part, required inspections and test plan. Sourcing approval precedes human engineering release.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <FeatureBadge label={nativeAgentActive ? 'Oracle Select AI Agent' : 'Unavailable'} color="purple" />
            <FeatureBadge label="OCI GenAI" color="pink" />
            <FeatureBadge label="PL/SQL lookup" color="orange" />
            <FeatureBadge label="PG Schema" color="blue" />
          </div>
          <SqlBlock code={`DECLARE
  conversation_id VARCHAR2(200);
  response CLOB;
BEGIN
  conversation_id := DBMS_CLOUD_AI.CREATE_CONVERSATION();
  response := DBMS_CLOUD_AI_AGENT.RUN_TEAM(
    team_name => 'ENGINEERING_SOURCING_TEAM',
    user_prompt => 'Prepare a Design B sourcing brief with the part, required inspections and plan.',
    params => JSON_OBJECT('conversation_id' VALUE conversation_id)
  );
END;
/`} />
          <div className="space-y-1" style={{ fontSize: 9 }}>
            <DiagramBox label="Engineering requirements" sub="GET_ENGINEERING_REQUIREMENTS → PG.AIEL_REQUIREMENTS" color="#437C94" />
          </div>
        </div>
      </RegisterOraclePanel>

      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <JetGlyph iconClass="oj-fwk-icon-users" className="agent-console-page-glyph tone-plum" /> Engineering Sourcing Assistant
          </h2>
          <p className="text-sm text-[var(--color-text-dim)] mt-1">
            Ask questions about component requirements, engineering specifications and required inspections using Oracle Select AI Agent.
          </p>
          <p className="text-sm mt-2">Sourcing approval covers procurement only. Final engineering release requires human acceptance of the kit’s inspection results.</p>

        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <ImportanceButton onClick={() => setShowImportance(true)} />
          {loading ? <p role="status">Checking Oracle Select AI Agent…</p> : !nativeAgentActive ?
            <p role="alert">{error || 'Engineering sourcing team unavailable.'}</p> :
            <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <div><dt>Provider</dt><dd className="font-semibold">{agentRuntime.provider || 'Unavailable'}</dd></div>
              <div><dt>Model</dt><dd className="font-semibold">{agentRuntime.model || 'Unavailable'}</dd></div>
              <div><dt>Service</dt><dd>Oracle Select AI Agent</dd></div>
            </dl>}

        </div>
      </div>

      <ImportanceModal
        open={showImportance}
        onClose={() => setShowImportance(false)}
        content={IMPORTANCE_CONTENT.agents}
      />

      {/* ── Chat Agent ── */}
      <ChatAgent inspectAction={inspectAction} runtime={agentRuntime} onActionLogged={() => { refetchActions(); }} />

      {/* Recorded actions */}
      <div ref={actionSection} className="glass-card p-5">
        <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
          <JetGlyph iconClass="oj-fwk-icon-calendar-clock" /> Recent Agent Actions
        </h3>
        <div className="space-y-2">
          {selectedAction && <button className="btn-ghost" onClick={() => setSelectedAction(null)}>Show latest actions</button>}
          {selectedAction && (selected.loading ? <p>Reading selected action…</p> : selected.error ? <p role="alert">{selected.error}</p> : !selected.data?.length && <p>No recorded action returned.</p>)}
          {((selectedAction ? selected.data : actions) || []).map(a => {
            let payload = null;
            try { payload = typeof a.DECISION_PAYLOAD === 'string' ? JSON.parse(a.DECISION_PAYLOAD) : a.DECISION_PAYLOAD; } catch {}
            const statusIcon = STATUS_ICONS[a.EXECUTION_STATUS] || { iconClass: 'oj-fwk-icon-clock', className: 'tone-neutral' };

            return (
              <div id={'agent-action-' + a.ACTION_ID} key={a.ACTION_ID} className="flex items-start gap-3 p-3 rounded-lg hover:bg-[var(--color-surface-hover)] transition-colors">
                <JetGlyph iconClass={statusIcon.iconClass} className={statusIcon.className} />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium">{a.ACTION_TYPE.replace(/_/g, ' ')}</span>
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-medium"
                      style={{
                        background: `${AGENT_COLORS[a.AGENT_NAME] || '#6F757E'}22`,
                        color: 'var(--color-text)',
                        border: `1px solid ${AGENT_COLORS[a.AGENT_NAME] || '#6F757E'}33`,
                      }}>
                      {a.AGENT_NAME.replace(/_/g, ' ')}
                    </span>
                    {a.ENTITY_TYPE && a.ENTITY_ID != null && (
                      <span className="text-[10px] text-[var(--color-text-dim)]">{a.ENTITY_TYPE} #{a.ENTITY_ID}</span>
                    )}
                  </div>
                  <p className="action-question">{payload?.question || payload?.reason}</p>
                  <small>{[payload?.team, a.EXECUTION_STATUS].filter(Boolean).join(' · ')}</small>
                  <details className="action-tools" open={selectedAction != null && String(selectedAction) === String(a.ACTION_ID) || undefined}><summary>Recorded tool execution</summary>
                    {a.CREATED_AT && <p className="text-xs">Recorded <time dateTime={a.CREATED_AT}>{a.CREATED_AT}</time></p>}
                    {a.EXECUTED_AT && <p className="text-xs">Executed <time dateTime={a.EXECUTED_AT}>{a.EXECUTED_AT}</time></p>}
                    <ToolEvidence calls={payload?.toolHistory} />
                  </details>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-[11px] text-[var(--color-text-dim)]">{timeAgo(a.CREATED_AT)}</span>
                </div>
              </div>
            );
          })}
          {actionsLoading && <p role="status">Reading agent actions…</p>}
          {actionsError && <p role="alert">{actionsError}</p>}
          {!actionsLoading && !actionsError && !actions?.length && (
            <p className="text-sm text-[var(--color-text-dim)] text-center py-4">No agent actions yet. Ask the engineering team a question to get started.</p>
          )}
        </div>
      </div>

    </div>
  );
}
