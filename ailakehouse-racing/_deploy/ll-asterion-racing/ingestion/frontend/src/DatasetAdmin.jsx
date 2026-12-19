import { useEffect, useState } from 'react';
import { Feedback, request } from './data';
import { Records } from './Operations';

export default function DatasetAdmin() {
  const [token, setToken] = useState('');
  const [file, setFile] = useState(null);
  const [report, setReport] = useState(null);
  const [catalogs, setCatalogs] = useState(null);
  const [readiness, setReadiness] = useState(null);
  const [setup, setSetup] = useState(null);
  const [job, setJob] = useState(null);
  const [operation, setOperation] = useState({});
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    if (job?.status !== 'running') return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        setJob(await request('/api/admin/dataset/jobs/' + job.id, {
          headers: { Authorization: 'Bearer ' + token },
          signal: controller.signal,
        }));
      } catch (error) {
        if (!controller.signal.aborted) setOperation({ error: error.message });
      }
    }, 1500);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [job, token, refresh]);

  const running = job?.status === 'running';
  async function operate(name) {
    setOperation({ loading: true });
    try {
      const headers = { Authorization: 'Bearer ' + token };
      if (name === 'setup-status') setSetup(await request('/api/admin/setup/status', { headers }));
      else if (name === 'setup-retry') setSetup(await request('/api/admin/setup/retry', { headers, method: 'POST' }));
      else if (name === 'readiness') setReadiness(await request('/api/admin/readiness', { headers }));
      else if (name === 'index-drawings') {
        const indexed = await request('/api/admin/index-drawings', { headers, method: 'POST' });
        setReadiness(previous => ({ ...previous, indexed_drawings: indexed.indexed }));
      } else if (name === 'last-job') {
        const [latest] = await request('/api/admin/dataset/jobs', { headers });
        setJob(latest);
      } else if (name === 'catalogs') setCatalogs(await request('/api/admin/catalogs', { headers }));
      else if (name.startsWith('catalog-')) {
        setCatalogs(await request('/api/admin/catalogs/' + name.slice('catalog-'.length), { headers, method: 'POST' }));
      } else if (name === 'template') {
        const result = await fetch('/api/admin/dataset/template', { headers });
        if (!result.ok) throw new Error('Dataset template is unavailable. Verify the workshop operator token.');
        const url = URL.createObjectURL(await result.blob());
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'asterion-dataset.zip';
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 0);
      } else {
        const body = new FormData();
        if (file) body.set('file', file);
        const data = await request('/api/admin/dataset/' + name, {
          headers, method: 'POST', body: ['restore', 'reset'].includes(name) ? undefined : body,
        });
        if (name === 'validate') setReport(data.counts);
        else setJob(data);
      }
      setOperation({});
    } catch (error) {
      setOperation({ error: error.message });
    }
  }

  const disabled = !token || operation.loading || running;
  return <section className="panel">
    <h2>Workshop dataset controls</h2>
    <p>Import replaces the workshop dataset. Restore replaces it with the packaged racing baseline. Live ingestion logs are retained.</p>
    <label className="search">Workshop operator token <input type="password" value={token} autoComplete="off"
      onChange={event => { setToken(event.target.value); setReport(null); setReadiness(null); setSetup(null); }} /></label>
    <div className="controls">
      <button disabled={disabled} onClick={() => operate('readiness')}>Check database readiness</button>
      <button disabled={disabled} onClick={() => operate('index-drawings')}>Reindex design drawings</button>
      <button disabled={disabled} onClick={() => operate('template')}>Download dataset ZIP</button>
      <button disabled={!token || operation.loading} onClick={() => operate('last-job')}>Check latest dataset job</button>
      <button disabled={disabled} onClick={() => operate('restore')}>Restore racing baseline</button>
    </div>
    {readiness && <Records rows={Object.entries(readiness).map(([name, count]) => ({ name, count }))}
      columns={[[ 'name', 'Dataset' ], [ 'count', 'Count' ]]} />}
    <div className="controls">
      <label>Dataset ZIP <input type="file" accept=".zip,application/zip" disabled={running}
        onChange={event => { setFile(event.target.files[0]); setReport(null); }} /></label>
      <button disabled={disabled || !file} onClick={() => operate('validate')}>Validate ZIP</button>
      <button disabled={disabled || !report} onClick={() => operate('import')}>Import records</button>
    </div>
    {report && <Records rows={Object.entries(report).map(([name, count]) => ({ name, count }))}
      columns={[[ 'name', 'Dataset' ], [ 'count', 'ZIP records' ]]} />}
    <h3>Deployment setup</h3>
    <div className="controls">
      <button disabled={!token || operation.loading} onClick={() => operate('setup-status')}>Check setup status</button>
      <button disabled={!token || operation.loading || !['failed', 'incomplete'].includes(setup?.status)}
        onClick={() => operate('setup-retry')}>Retry setup</button>
    </div>
    {setup?.message && <p role="status">{setup.message}</p>}
    {setup?.steps.length > 0 && <Records rows={setup.steps}
      columns={[[ 'label', 'Setup step' ], [ 'status', 'Status' ]]} />}
    <h3>Source catalogs</h3>
    <div className="controls">
      <button disabled={disabled} onClick={() => operate('catalogs')}>Check mounted catalogs</button>
      <button disabled={disabled} onClick={() => operate('catalog-supplier')}>Mount supplier source</button>
      {['postgres', 'mysql', 'mongodb'].map(source => <button key={source} disabled={disabled} onClick={() => operate('catalog-' + source)}>Mount {source}</button>)}
      <button disabled={disabled} onClick={() => operate('catalog-glue')}>Mount AWS Glue</button>
    </div>
    {catalogs && <Records rows={catalogs} columns={[[ 'catalog_name', 'Mounted catalog' ]]} />}
    <Feedback result={operation} />
    {job && <p role="status">Dataset job {job.id} · {job.status}{job.error && ' · ' + job.error}</p>}
    {running && operation.error && <button onClick={() => { setOperation({}); setRefresh(value => value + 1); }}>Refresh job status</button>}
  </section>;
}
