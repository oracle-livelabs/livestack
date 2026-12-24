import { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useData } from '../hooks/useData';
import { api, apiFetch } from '../utils/api';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { FeatureBadge, SqlBlock, DiagramBox } from '../components/OracleInfoPanel';
import { RegisterOraclePanel } from '../context/OraclePanelContext';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

const MODES = [
  { id: 'narrate', label: 'Narrate', desc: 'Read an answer grounded in the database.' },
  { id: 'chat', label: 'Chat', desc: 'Discuss how to interpret the evidence. Use a database mode for measured values.' },
  { id: 'showsql', label: 'Show SQL', desc: 'Inspect the generated query before running it.' },
  { id: 'runsql', label: 'Run SQL', desc: 'Generate a read-only query and return its result rows.' },
];

const EXAMPLE_QUESTIONS = [
  { category: 'Thermal limits', text: 'Which fuel-pump designs stay within the operating limit under race conditions?' },
  { category: 'Design selection', text: 'Of the designs that meet the thermal limit, which adds the least weight?' },
  { category: 'Simulation evidence', text: 'How close does each design come to the thermal limit, and which simulation supports each figure?' },
  { category: 'Lap telemetry', text: 'How much did the fuel-pump temperature exceed its operating limit on lap 46?' },
];

const RUNTIME_LOADING_PROFILE = {
  name: '__RUNTIME_LOADING__',
  label: 'Checking runtime',
  model: 'Checking runtime',
  provider: 'Runtime discovery',
  desc: 'Checking available runtime',
  runtime: 'loading',
  runtimeLabel: 'Checking runtime',
};

function JetGlyph({ iconClass, className = '', style }) {
  return <span className={`oj-fwk-icon ${iconClass} ${className}`.trim()} aria-hidden="true" style={style} />;
}

const RESPONSE_MARKDOWN_COMPONENTS = {
  a: ({ node, ...props }) => (
    <a {...props} target="_blank" rel="noreferrer" />
  ),
};

function AssistantMarkdown({ children }) {
  return (
    <div className="askdata-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={RESPONSE_MARKDOWN_COMPONENTS}
      >
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}

function SimulationComparison() {
  const evidence = useData(() => apiFetch('/engineering/evidence'), []);
  const simulations = evidence.data?.simulations || [];
  const massScale = Math.max(0, ...simulations.map(row => row.ADDED_KG ?? 0));
  return <section className="engineering-panel">
    <h3>Simulation measurements</h3>
    <p>Check thermal eligibility first, then compare added mass among the qualifying designs.</p>
          {evidence.loading ? <p role="status">Reading simulations…</p>
            : evidence.error ? <p role="alert">Simulation comparison is unavailable. Refresh measurements to retry.</p>
            : !simulations.length ? <p>No simulations returned.</p>
            : <div className="simulation-scroll"><table>
              <caption>Simulated peak relative to the operating limit</caption>
              <thead><tr><th>Simulation</th><th>Peak</th><th>Thermal eligibility</th><th>Added mass</th></tr></thead>
              <tbody>{simulations.map(row => {
                const known = row.PEAK_PCT != null;
                const eligible = known && row.PEAK_PCT <= 100;
                return <tr key={row.SOURCE_ID}><th scope="row">{row.SOURCE_ID}</th>
                  <td>{known ? row.PEAK_PCT + '%' : 'Unavailable'}</td>
                  <td><span className={'thermal-state ' + (known ? eligible ? 'eligible' : 'over-limit' : '')}>
                    {known ? eligible ? 'Within limit' : 'Over limit' : 'Unknown'}</span></td>
                  <td className="mass-reading">{row.ADDED_KG != null ? <>{row.ADDED_KG} kg
                    {massScale > 0 && <meter aria-label={row.SOURCE_ID + ' added mass in kilograms'} min={0} max={massScale} value={row.ADDED_KG} />}</> : 'Unavailable'}</td></tr>;
              })}</tbody>
            </table></div>}
    <button type="button" onClick={evidence.refetch} disabled={evidence.loading}>Refresh measurements</button>
  </section>;
}

export default function AskData() {
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [mode, setMode] = useState('narrate');
  const [profile, setProfile] = useState(RUNTIME_LOADING_PROFILE.name);
  const [profiles, setProfiles] = useState([RUNTIME_LOADING_PROFILE]);
  const [profilesLoading, setProfilesLoading] = useState(true);
  const [runtimeError, setRuntimeError] = useState(null);
  const [showImportance, setShowImportance] = useState(false);
  const inputRef = useRef(null);
  const busy = useRef(false);
  const activeProfile = profiles.find((p) => p.name === profile) || profiles[0] || RUNTIME_LOADING_PROFILE;
  const activeModelLabel = activeProfile.model || 'Model unavailable';
  const isRuntimeLoading = profilesLoading;
  const isSelectAiRuntime = activeProfile.runtime === 'select_ai';
  const activeRuntimeLabel = isSelectAiRuntime ? 'Oracle Select AI' : 'Oracle Select AI unavailable';
  const currentMode = MODES.find(item => item.id === mode);

  // Fetch available AI profiles from the database
  useEffect(() => {
    let cancelled = false;
    api.selectai.profiles().then(data => {
      const allProfiles = (data.profiles || [])
        .filter(p => p.status === 'ENABLED' && p.name !== 'PG_EMBED_PROFILE')
        .map(p => ({ ...p, runtime: p.runtime || 'select_ai' }));

      const selectAiProfiles = allProfiles.filter((p) => p.runtime === 'select_ai');
      const list = selectAiProfiles;

      if (!cancelled) {
        setProfiles(list);
        setProfile((current) => {
          if (list.some((item) => item.name === current)) return current;
          if (data.activeProfile && list.some((item) => item.name === data.activeProfile)) return data.activeProfile;
          return list[0]?.name || RUNTIME_LOADING_PROFILE.name;
        });
        setRuntimeError(list.length ? null : 'Oracle Select AI is unavailable. Check the OCI GenAI profile and database connection.');
        setProfilesLoading(false);
      }
    }).catch((error) => {
      if (!cancelled) {
        setProfiles([]);
        setProfile(RUNTIME_LOADING_PROFILE.name);
        setRuntimeError(error.message || 'Oracle Select AI profile discovery failed.');
        setProfilesLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function reuseQuestion(text) {
    setInput(text);
    inputRef.current?.focus();
  }

  async function submit(reviewed = null) {
    const question = reviewed ? reviewed.question : input.trim();
    if (!question || busy.current || profilesLoading || !isSelectAiRuntime) return;
    const submittedMode = reviewed ? 'runsql' : mode;
    const entry = { question, mode: submittedMode, reviewed: Boolean(reviewed) };
    busy.current = true;
    setSending(true);
    if (!reviewed) setInput('');
    setMessages(prev => [...prev, entry]);
    try {
      const service = api.selectai;
      let result;
      if (reviewed) result = await service.runReviewed(reviewed.queryId);
      else if (mode === 'narrate') result = await service.chat(question, true, profile);
      else if (mode === 'chat') result = await service.chatMode(question, true, profile);
      else result = await service[mode](question, profile);
      setMessages(prev => prev.map(item => item === entry ? { ...entry, result } : item));
    } catch (error) {
      setMessages(prev => prev.map(item => item === entry ? { ...entry, error: error.message } : item));
    } finally {
      busy.current = false;
      setSending(false);
    }
  }

  return (
    <div className="ask-workbench space-y-3 fade-in">

      {/* Oracle Internals */}
      <RegisterOraclePanel title="Ask Your Data">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2">What's Happening</p>
            <p className="text-[var(--color-text)] leading-relaxed">
              {isRuntimeLoading ? (
                <>
                  This page is checking whether OCI GenAI and Oracle Select AI are available for the current runtime.
                  An enabled profile supplies the model used for questions.
                </>
              ) : isSelectAiRuntime ? (
                <>
                  This page uses <span className="tone-plum font-mono">DBMS_CLOUD_AI.GENERATE</span> with an AI profile in the application database.
                  Oracle Select AI sends schema metadata to <span className="tone-plum font-mono">OCI GenAI ({activeModelLabel})</span>,
                  and returns a response for the selected mode. Run SQL executes a validated query against the live application schema.
                </>
              ) : (
                <>{runtimeError || 'Oracle Select AI is unavailable.'}</>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <FeatureBadge label={isRuntimeLoading ? 'Runtime Check' : isSelectAiRuntime ? 'Oracle Select AI' : 'Unavailable'} color="purple" />
            <FeatureBadge label={activeModelLabel} color="pink" />
            {isSelectAiRuntime && <FeatureBadge label="OCI GenAI" color="blue" />}
            <FeatureBadge label="Oracle SQL Execution" color="orange" />
            <FeatureBadge label="Generated SQL Inspection" color="cyan" />
            <FeatureBadge label="Live Oracle Schema" color="blue" />
          </div>
          <SqlBlock code={isRuntimeLoading ? `-- Ask Data runtime discovery
-- The runtime check is still in progress. This seeded query is executable in the meantime.
SELECT COUNT(*) AS seeded_products
FROM products;` : isSelectAiRuntime ? `-- Ask Data runtime: question -> DBMS_CLOUD_AI -> OCI GenAI -> Oracle SQL -> UI answer
-- Active profile: ${profile}
-- Model: ${activeModelLabel}

-- SHOWSQL uses DBMS_CLOUD_AI.GENERATE without executing the generated SQL:
SELECT DBMS_CLOUD_AI.GENERATE(
         prompt       => 'Which designs meet the thermal limit and add the least weight?',
         profile_name => '${profile}',
         action       => 'showsql'
       ) AS generated_sql
FROM dual;

-- RUNSQL mode validates the generated SELECT, then executes it through Oracle.
-- CHAT mode uses the same profile with action => 'chat'.
-- NARRATE mode uses action => 'narrate' and displays the narrative. Use SHOWSQL to review a query.` : `-- Oracle Select AI is unavailable.
-- Check the OCI GenAI profile and database connection.`} />

          <div>
            <p className="text-[10px] font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2">How It Works</p>
            <div className="space-y-1" style={{ fontSize: 9 }}>
              <DiagramBox label="User asks a question" sub="Natural language input" color="#4F7D7B" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label={isRuntimeLoading ? 'App checks runtime status' : isSelectAiRuntime ? 'Oracle reads profile metadata' : 'Select AI is unavailable'} sub="Includes the selected runtime profile" color="#796087" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label={isRuntimeLoading ? 'Runtime selected' : isSelectAiRuntime ? `OCI GenAI (${activeModelLabel})` : 'OCI GenAI unavailable'} sub="Drafts SQL or a narrated response plan" color="#AA643B" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label="Oracle processes the selected action" sub="Run SQL executes the validated query. Narrate requests an independent narrative." color="#437C94" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label="UI returns rows or narration" sub="The response identifies the selected mode" color="#4C825C" />
            </div>
          </div>

          <div className="rounded-lg p-2 text-[9px]" style={{ background: 'rgba(79,125,123,0.08)', border: '1px dashed rgba(79,125,123,0.3)', color: 'var(--color-text)' }}>
            <span className="font-semibold">Key insight:</span> {isRuntimeLoading
              ? 'Ask Your Data is checking the available runtime before exposing a profile option.'
              : isSelectAiRuntime
              ? 'Oracle Select AI is now the natural-language-to-SQL engine, using an app-database AI profile and OCI GenAI directly from Oracle AI Database.'
              : 'Oracle Select AI must be available before questions can run.'}
            {' '}You can inspect a generated query before choosing to run it.
          </div>
        </div>
      </RegisterOraclePanel>

      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <JetGlyph iconClass="oj-fwk-icon-message-info" className="askdata-page-glyph tone-teal" /> Ask Your Data
          </h2>
          <p className="text-sm text-[var(--color-text-dim)] mt-1">
            Ask questions in natural language. <span className="tone-plum">{activeRuntimeLabel}</span> uses the active database profile.
          </p>
        </div>
        <ImportanceButton onClick={() => setShowImportance(true)} />
      </div>

      <ImportanceModal
        open={showImportance}
        onClose={() => setShowImportance(false)}
        content={IMPORTANCE_CONTENT.askData}
      />

      <section className="glass-card p-4 space-y-3">
        {profilesLoading ? <p role="status">Checking Oracle Select AI…</p> : runtimeError ? <p role="alert">{runtimeError}</p> :
          <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
            <div><dt>Provider</dt><dd className="font-semibold">{activeProfile.provider || 'Unavailable'}</dd></div>
            <div><dt>Model</dt><dd className="font-semibold">{activeModelLabel}</dd></div>
            <div><dt>Active profile</dt><dd>{profiles.length > 1 ?
              <select aria-label="Active profile" value={profile} onChange={event => setProfile(event.target.value)}>
                {profiles.map(p => <option key={p.name}>{p.name}</option>)}
              </select> : <code>{profile}</code>}</dd></div>
          </dl>}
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
        <fieldset>
          <legend className="font-semibold">Mode for the next question</legend>
          <div className="mt-1 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {MODES.map(item => <label key={item.id} className="cursor-pointer rounded border p-2 text-sm">
              <input type="radio" name="askdata-mode" checked={mode === item.id} onChange={() => setMode(item.id)} />
              <strong className="ml-2">{item.label}</strong>
              <span className="block mt-1">{item.desc}</span>
            </label>)}
          </div>
        </fieldset>
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); submit(); }}>
          <input ref={inputRef} type="text" className="flex-1 min-w-0" aria-label="Engineering question"
            placeholder="Type or edit an engineering question…" value={input} onChange={event => setInput(event.target.value)} />
          <button type="submit" className="rounded px-4 py-2 font-semibold disabled:opacity-50"
            style={{ background: 'var(--color-text)', color: 'var(--color-surface)' }}
            disabled={!input.trim() || sending || !isSelectAiRuntime}>Send · {currentMode.label}</button>
        </form>
      </section>

      {messages.length > 0 && <section aria-label="Conversation history" className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Conversation</h3>
          <button type="button" disabled={sending} onClick={() => { setMessages([]); setInput(''); }}>Clear history</button>
        </div>
        {messages.map((entry, index) => {
          const { result } = entry;
          const label = MODES.find(item => item.id === entry.mode).label;
          const columns = result?.columns || [];
          return <article key={index} className="glass-card p-4 space-y-2">
            <header className="flex items-start justify-between gap-3">
              <div><span className="text-xs font-semibold tone-teal">{label}{entry.reviewed && ' · Reviewed query'}</span>
                <h4 className="font-semibold">{entry.question}</h4></div>
              <button type="button" className="text-sm underline" onClick={() => reuseQuestion(entry.question)}>Reuse question</button>
            </header>
            {entry.error ? <p role="alert">{entry.error}</p> : !result ? <p role="status">Waiting for Oracle Select AI…</p> : <>
              <p className="text-xs text-[var(--color-text-dim)]">{[result.model, result.elapsed != null && 'Total ' + result.elapsed + ' ms', ...Object.entries(result.timings || {}).map(([phase, ms]) => (phase === 'sql_execution' ? 'Database execution' : 'Oracle AI ' + phase.replace(/_/g, ' ')) + ' ' + ms + ' ms')].filter(Boolean).join(' · ')}</p>
              {result.answer && <AssistantMarkdown>{result.answer}</AssistantMarkdown>}
              {entry.mode === 'runsql' && (result.rows?.length ? <div className="overflow-auto max-h-[400px]">
                <table className="w-full text-sm"><caption>{result.rowCount} rows returned</caption>
                  <thead><tr>{columns.map(col => <th className="text-left p-2" key={col}>{col}</th>)}</tr></thead>
                  <tbody>{result.rows.map((row, i) => <tr key={i}>{columns.map(col => <td className="p-2" key={col}>{String(row[col] ?? '—')}</td>)}</tr>)}</tbody>
                </table></div> : <p>No rows returned.</p>)}
              {result.sql && <details open={entry.mode === 'showsql'}>
                <summary className="cursor-pointer">{entry.mode === 'narrate' ? 'Review independently generated SQL' : 'Inspect generated SQL'}</summary>
                {entry.mode === 'narrate' && <p>Oracle generated this query in a separate Show SQL call. The service does not report the SQL behind the narration. Choose Run this query to execute the displayed SQL.</p>}
                <pre className="generated-sql overflow-x-auto">{result.sql}</pre>
                {result.queryId && <button type="button" className="mt-2 rounded border px-3 py-1"
                  disabled={sending || !isSelectAiRuntime} onClick={() => submit({ question: entry.question, queryId: result.queryId })}>
                  Run this query
                </button>}
              </details>}
            </>}
          </article>;
        })}
      </section>}
      <details className="engineering-exploration" onToggle={event => setShowMeasurements(event.currentTarget.open)}>
        <summary>Inspect simulation measurements</summary>
        {showMeasurements && <SimulationComparison />}
      </details>
    </div>
  );
}
