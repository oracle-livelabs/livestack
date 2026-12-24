import { useState, useRef, useEffect, useCallback } from 'react';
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
import { JetButton, JetProgressCircle } from '../components/JetControls';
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
  { text: 'Prepare a sourcing brief for Design B. Identify the specified component and the inspection obligations procurement should pass to kit assembly.', iconClass: 'oj-fwk-icon-tree-document', team: 'Procurement handoff' },
  { text: 'Build a receiving checklist for a completed Design B kit. Pair each required inspection with its test-plan reference and identify the part it applies to.', iconClass: 'oj-fwk-icon-checkmark', team: 'Inspection planning' },
];

function requirements(call) {
  if (call.TOOL_NAME !== 'ENGINEERING_REQUIREMENTS_TOOL') return [];
  try {
    const value = JSON.parse(call.RESULT_PREVIEW);
    const rows = typeof value?.result === 'string' ? JSON.parse(value.result) : value?.result ?? value;
    return Array.isArray(rows) ? rows.filter(row => row && ['part_id','check_name','plan_id'].every(key => typeof row[key] === 'string')) : [];
  } catch { return []; }
}
function formatted(value) {
  try { return JSON.stringify(JSON.parse(value), null, 2); } catch { return value || 'Unavailable'; }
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
      <strong>Recorded output</strong><pre className="whitespace-pre-wrap break-words">{formatted(call.RESULT_PREVIEW)}</pre>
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
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);
  const nativeAgentActive = runtime?.teamNames?.includes('ENGINEERING_SOURCING_TEAM') && runtime?.runtime === 'select_ai_agent';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = useCallback(async (text) => {
    const question = (text || input).trim();
    if (!question || sending || inFlight.current || !nativeAgentActive) return;
    inFlight.current = true;

    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: question, time: new Date() }]);
    setSending(true);

    try {
      const result = await api.agents.chat(question, 'ENGINEERING_SOURCING_TEAM', conversation.current);
      conversation.current = result.conversation;
      setMessages(prev => [...prev, {
        role: 'agent',
        text: result.response,
        team: result.team,
        intent: result.intent,
        agentUsed: result.agentUsed,
        runtime: result.runtime,
        runtimeLabel: result.runtimeLabel,
        executionNote: result.executionNote,
        provider: result.provider,
        actionId: result.actionId,
        requirements: (result.toolHistory || []).flatMap(requirements),
        workflow: result.workflow,
        nextActions: result.nextActions || result.workflow?.nextActions || [],
        data: result.data,
        elapsed: result.elapsed,
        time: new Date(),
      }]);
      if (onActionLogged) onActionLogged();
    } catch (err) {
      setMessages(prev => [...prev, {
        role: 'error',
        text: err.message,
        time: new Date(),
      }]);
    } finally {
      inFlight.current = false;
      setSending(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [input, sending, nativeAgentActive, onActionLogged]);

  const clearChat = useCallback(() => {
    conversation.current = undefined;
    setMessages([]);
    setInput('');
  }, []);

  return (
    <div className="agent-conversation glass-card overflow-hidden" style={{ border: '1px solid rgba(79,125,123,0.25)' }}>
      {/* Header */}
      <div className="px-5 py-3 flex items-center justify-between" style={{ background: 'rgba(79,125,123,0.06)', borderBottom: '1px solid rgba(79,125,123,0.15)' }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'rgba(79,125,123,0.2)' }}>
            <JetGlyph iconClass="oj-fwk-icon-message-info" className="tone-teal" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Sourcing and inspection brief</h3>
          </div>
        </div>
        {messages.length > 0 && (
          <JetButton
            label="Clear"
            iconClass="oj-fwk-icon oj-fwk-icon-cross"
            chroming="outlined"
            className="agent-console-clear-button"
            disabled={sending}
            onAction={clearChat}
          />
        )}
      </div>

      {/* Messages area */}
      <div role="log" aria-label="Engineering conversation" className="px-5 py-4 space-y-4 max-h-[500px] overflow-y-auto min-h-[200px]"
        style={{ background: 'var(--color-surface)' }}>

        {/* Empty state — example questions */}
        {messages.length === 0 && (
          <div className="space-y-3 py-4">
            <div className="text-center mb-4">
              <JetGlyph iconClass="oj-fwk-icon-users" className="agent-console-empty-glyph tone-teal" />
              <p className="text-sm">Choose a handoff task or describe the evidence you need. Follow up in the same conversation to inspect the test plan.</p>
            </div>
            <div className="agent-console-example-grid">
              {EXAMPLE_QUESTIONS.map((eq, i) => (
                <div key={i} className="agent-console-example-tile">
                  <div className="agent-console-example-meta">
                    <JetGlyph iconClass={eq.iconClass} className="tone-teal" />
                    <span className="text-[9px] text-[var(--color-text-dim)] uppercase">{eq.team}</span>
                  </div>
                  <p className="agent-console-example-question">
                    {eq.text}
                  </p>
                  <JetButton
                    label="Use task"
                    iconClass="oj-fwk-icon oj-fwk-icon-arrowtail-e"
                    chroming="outlined"
                    className="agent-console-example-button oj-button-sm"
                    disabled={!nativeAgentActive}
                    onAction={() => { setInput(eq.text); inputRef.current?.focus(); }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Message bubbles */}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] ${msg.role === 'user' ? '' : 'w-full'}`}>
              {/* User message */}
              {msg.role === 'user' && (
                <div className="flex items-start gap-2 justify-end">
                  <div className="px-4 py-2.5 rounded-2xl rounded-br-md text-sm"
                    style={{ background: 'rgba(79,125,123,0.15)', border: '1px solid rgba(79,125,123,0.25)' }}>
                    {msg.text}
                    <button type="button" className="block mt-1 text-xs underline" disabled={sending}
                      onClick={() => { setInput(msg.text); inputRef.current?.focus(); }}>Edit and reuse</button>
                  </div>
                  <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ background: 'rgba(79,125,123,0.2)' }}>
                    <JetGlyph iconClass="oj-fwk-icon-users" className="tone-teal" />
                  </div>
                </div>
              )}

              {/* Agent response */}
              {msg.role === 'agent' && (
                <div className="space-y-2">
                  {/* Team badge + timing */}
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                      style={{ background: `${(TEAM_INFO[msg.team] || {}).color || '#C74634'}22` }}>
                      <JetGlyph
                        iconClass={(TEAM_INFO[msg.team] || {}).iconClass || 'oj-fwk-icon-grid'}
                        style={{ color: (TEAM_INFO[msg.team] || {}).color || '#C74634' }}
                      />
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                      style={{ background: `${(TEAM_INFO[msg.team] || {}).color || '#C74634'}22`, color: (TEAM_INFO[msg.team] || {}).color || '#C74634' }}>
                      {(TEAM_INFO[msg.team] || {}).label || msg.team}
                    </span>
                    {(msg.agentUsed || msg.runtime === 'oracle_tool_response') && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded surface-plum-soft tone-plum">
                        {msg.runtime === 'select_ai_agent' ? 'SELECT AI AGENT' : 'ORACLE TOOLS'}
                      </span>
                    )}
                    <span className="text-[10px] text-[var(--color-text-dim)] ml-auto">{msg.elapsed}ms</span>
                  </div>

                  {/* Response text */}
                  <div className="px-4 py-3 rounded-2xl rounded-tl-md agent-answer text-sm leading-relaxed"
                    style={{ background: 'var(--color-surface-muted)', border: '1px solid var(--color-border)' }}>
                    <h4 className="font-semibold">Agent recommendation</h4>
                    <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['img']}>{msg.text}</ReactMarkdown>
                  </div>
                  {msg.requirements?.length > 0 && <table className="w-full text-left text-sm"><caption>Required checks for sourcing</caption><thead><tr><th>Component</th><th>Required inspection</th><th>Test plan</th></tr></thead>
                    <tbody>{msg.requirements.map((r,i) => <tr key={i}><td>{r.part_id}</td><td>{r.check_name}</td><td>{r.plan_id}</td></tr>)}</tbody></table>}
                  {msg.executionNote && <p className="text-xs text-[var(--color-text-dim)]">{msg.executionNote}</p>}

                  {/* Route map if present */}
                  {msg.data && msg.data.type === 'route' && (
                    <FulfillmentRouteMap routeData={msg.data} />
                  )}

                  {/* Data table if present */}
                  {msg.data && Array.isArray(msg.data) && msg.data.length > 0 && (
                    <div className="rounded-lg overflow-hidden border border-[var(--color-border)]">
                      <div className="overflow-x-auto max-h-[250px] overflow-y-auto">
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
                </div>
              )}

              {/* Error */}
              {msg.role === 'error' && (
                <div className="px-4 py-2.5 rounded-lg text-sm tone-red"
                  style={{ background: 'rgba(199,70,52,0.1)', border: '1px solid rgba(199,70,52,0.25)' }}>
                  {msg.text}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {sending && (
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'rgba(121,96,135,0.2)' }}>
              <JetGlyph iconClass="oj-fwk-icon-grid" className="tone-plum" />
            </div>
            <div className="px-4 py-2.5 rounded-2xl rounded-tl-md flex items-center gap-2 text-sm text-[var(--color-text-dim)]"
              style={{ background: 'var(--color-surface-muted)', border: '1px solid var(--color-border)' }}>
              <JetProgressCircle size="sm" className="agent-console-loading-progress" ariaLabel="Agent thinking" />
              {'Select AI Agent running…'}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div className="px-5 py-3" style={{ background: 'var(--color-surface-muted)', borderTop: '1px solid var(--color-border)' }}>

        <form className="jet-control-row" onSubmit={event => { event.preventDefault(); sendMessage(); }}>
          <div className="flex-1 min-w-[260px]">
            <input className="engineering-question"
              value={input}
              disabled={sending}
              ref={inputRef}
              aria-label="Request engineering requirements"
              placeholder="Ask about the Design B requirements…"
              onChange={event => setInput(event.target.value)}
            />
          </div>
          <button type="submit" className="rounded px-4 py-2 font-semibold disabled:opacity-50"
            style={{ background: 'var(--color-text)', color: 'var(--color-surface)' }}
            disabled={sending || !input.trim() || !nativeAgentActive}>
            {sending ? 'Sending…' : 'Send'}
          </button>
        </form>
      </div>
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
            Ask Your Data uses Select AI to generate SQL for your simulation comparison. Bring the selected design here.
            Oracle Select AI Agent calls the registered requirements tool to prepare a sourcing brief and inspection checklist.
          </p>
          <p className="text-sm mt-2">Sourcing approval covers procurement. Engineering release requires a human
            engineer to review accepted physical inspection results for the individual kit.</p>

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
                  <div className="flex items-center gap-2">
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
                  {payload?.team && <small>{payload.team} · {a.EXECUTION_STATUS}</small>}
                  <details className="action-tools" open={selectedAction === a.ACTION_ID || undefined}><summary>Recorded tool execution</summary>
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
