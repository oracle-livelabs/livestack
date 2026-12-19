import { useState } from 'react';
import { Feedback, request, Title, useData } from './data';
import { Records } from './Operations';

const questions = [
  'Which cars exceeded the coolant operating limit and what was their peak temperature?',
  'Which supplier scenario meets the kit delivery deadline and budget?',
  'How many kits still need physical validation?',
  'Using AIEL_SIMS, show A, B and C with peak_pct, added_kg and source_id. Mark peak_pct <= 100 as eligible and rank eligible designs by added mass.',
];

export default function AiWorkspace({ agent }) {
  const [foundation, setFoundation] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [profile, setProfile] = useState('');
  const [historyItems, setHistoryItems] = useState([]);
  const [action, setAction] = useState('narrate');
  const [result, setResult] = useState({});
  const [historyVersion, setHistoryVersion] = useState(0);
  const status = useData('/api/ai/status');
  const history = useData(agent ? '/api/ai/agent-history?version=' + historyVersion : null);
  const activeProfile = profile || status.data?.profile;
  const ready = agent
    ? (foundation ? status.data?.foundationTeamReady : status.data?.teamReady)
    : status.data?.profiles.includes(activeProfile);
  async function submit(event) {
    event.preventDefault();
    setResult({ loading: true });
    try {
      const path = agent ? (foundation ? 'foundation-agent' : 'agent') : 'ask';
      const data = await request('/api/ai/' + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, action, profile: activeProfile }),
      });
      setResult({ data });
      if (!agent) setHistoryItems(items => [{ prompt, action }, ...items].slice(0, 10));
      if (agent && !foundation && data.runtime === 'team') setHistoryVersion(value => value + 1);
    } catch (error) {
      setResult({ error: error.message });
    }
  }
  return <>
    <Title section="Serve AI" description={agent ? 'Run the native cooling operations team and inspect its evidence calls.' : 'Ask questions of the racing schema using Oracle Select AI.'}>
      {agent ? 'Racing Operations Agents' : 'Ask Your Data'}
    </Title>
    <section className="panel">
      <Feedback result={status} />
      {agent && <label>Oracle database agent team <select value={foundation ? 'foundation' : 'operations'}
        disabled={result.loading} onChange={event => {
          setFoundation(event.target.value === 'foundation');
          setPrompt('');
          setResult({});
        }}>
        <option value="operations">Cooling operations</option>
        <option value="foundation">Foundation requirements</option>
      </select></label>}
      {status.data && <p>{agent ? (foundation ? 'AIEL_FOUNDATION_TEAM' : status.data.team) : status.data.profile} · {ready ? 'Enabled' : 'Configuration required'}</p>}
      {!agent && status.data && <label>Oracle AI profile <select value={activeProfile}
        onChange={event => { setProfile(event.target.value); setResult({}); }} disabled={result.loading}>
        {status.data.profiles.map(name => <option key={name}>{name}</option>)}
      </select></label>}
      <div className="controls">
        {(agent ? [foundation
          ? 'What revised bracket and physical checks does Design B require? Cite the test plan.'
          : 'What does the evidence tell us about the overheating, and what is still pending before release?'] : questions).map(question =>
          <button key={question} onClick={() => setPrompt(question)}>{question}</button>)}
      </div>
      <form onSubmit={submit}>
        <label className="search">Question<textarea maxLength={2500} rows={4} value={prompt} onChange={event => setPrompt(event.target.value)} /></label>
        <div className="controls">{!agent && <label>Action <select value={action} onChange={event => setAction(event.target.value)}>
          <option value="narrate">Narrate with SQL</option><option value="showsql">Show SQL</option><option value="runsql">Run SQL</option><option value="chat">Chat</option>
        </select></label>}
          <button disabled={!ready || !prompt.trim() || result.loading}>{agent ? 'Run operations team' : 'Submit question'}</button>
        </div>
      </form>
      <Feedback result={result} />
      {result.data && <>
        {result.data.answer != null && <><h2>Response</h2><pre className="wrapped-result">{result.data.answer}</pre></>}
        {result.data.rows && <>
          <h2>Query results</h2>
          <Records rows={result.data.rows} columns={result.data.columns.map(column => [
            column, column, row => row[column] == null ? '—'
              : typeof row[column] === 'object' ? JSON.stringify(row[column]) : String(row[column]),
          ])} />
          {result.data.truncated && <p>Showing the first 200 rows.</p>}
        </>}
        {result.data.sql && <><h2>Generated SQL</h2><pre>{result.data.sql}</pre></>}
        {result.data.runtime === 'evidence' && <>
          <h2>Evidence recovered after team timeout</h2>
          <p>The team did not finish its answer. The following records come from the registered Oracle tools.</p>
          {result.data.evidence.map(item => <div key={item.tool}>
            <h3>{item.tool}</h3><pre>{JSON.stringify(item.result, null, 2)}</pre>
          </div>)}
        </>}
        {agent && result.data.tools && <><h2>Registered tool calls</h2><Records rows={result.data.tools} columns={[
          ['tool_name', 'Tool'], ['start_date', 'Time'], ['result_preview', 'Evidence'],
        ]} /></>}
      </>}
    </section>
    {!agent && !!historyItems.length && <section className="panel">
      <h2>Questions in this workspace</h2>
      {historyItems.map((item, index) => <p key={index}>
        <button onClick={() => { setPrompt(item.prompt); setAction(item.action); }}>{item.prompt}</button>
      </p>)}
    </section>}
    {agent && !foundation && <section className="panel"><h2>Recent completed runs</h2><Feedback result={history} />
      {history.data && <Records rows={history.data} columns={[['run_id', 'Run'], ['recorded_at', 'Time'], ['preview', 'Response']]} />}
    </section>}
  </>;
}
