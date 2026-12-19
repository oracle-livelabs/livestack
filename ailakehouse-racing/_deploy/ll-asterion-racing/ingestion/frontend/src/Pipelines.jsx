import { useState } from 'react';
import { Feedback, request, Title, useData } from './data';
import { Records } from './Operations';
import DatasetAdmin from './DatasetAdmin';

const api = '/api/pipelines';

function ExternalLink({ href, children }) {
  if (!href) return <p>{children} requires a service URL in the LiveStack configuration.</p>;
  return <a className="primary" href={href} target="_blank" rel="noreferrer">{children} ↗</a>;
}

function Copy({ value }) {
  const [copied, setCopied] = useState('');
  return value && <div className="controls"><code>{value}</code>
    <button onClick={async () => {
      try { await navigator.clipboard.writeText(value); setCopied('Copied'); }
      catch { setCopied('Select the value to copy it.'); }
    }}>Copy</button><span role="status">{copied}</span>
  </div>;
}

function Stream({ config }) {
  const [version, setVersion] = useState(0);
  const [operation, setOperation] = useState({});
  const [scenario, setScenario] = useState('race');
  const status = useData(api + '/stream/status?version=' + version);
  const deployment = useData(api + '/stream/pipeline?version=' + version);
  const bronze = useData(api + '/stream/bronze?version=' + version);
  async function command(action) {
    setOperation({ loading: true });
    try {
      const mode = !status.data?.active && ['start', 'produce-once'].includes(action)
        ? '?' + new URLSearchParams({ scenario }) : '';
      await request(api + '/stream/' + action + mode, { method: 'POST' });
      setOperation({});
      setVersion(value => value + 1);
    } catch (error) { setOperation({ error: error.message }); }
  }
  return <section className="panel">
    <h2>Kafka to GoldenGate Stream Analytics</h2>
    <ExternalLink href={config?.streamAnalytics}>Open Stream Analytics</ExternalLink>
    <Copy value={config?.topic} />
    <p>Target table <code>BRONZE_TELEMETRY_STREAM</code>. The producer replays sample telemetry with newly assigned event IDs. The landing table is updated by the deployed Stream Analytics pipeline.</p>
    <Feedback result={status} /><Feedback result={deployment} /><Feedback result={operation} />
    {deployment.data?.configured && <p>{deployment.data.name} · {
      deployment.data.running ? 'Running' : deployment.data.deployed ? 'Published' : 'Awaiting deployment'
    }</p>}
    <label>Replay scenario <select disabled={status.data?.active} value={scenario} onChange={event => setScenario(event.target.value)}>
      <option value="race">Original completed race</option>
      <option value="mixed">Hot, wet and pit-cycle sessions</option>
      <option value="transitions">Heat excursions and recovery windows</option>
    </select></label>
    {status.data && <p>{status.data.active ? 'Replaying' : 'Stopped'} · {status.data.published} published{status.data.lastEventId && ' · last ' + status.data.lastEventId}</p>}
    <div className="controls">
      <button disabled={!status.data || operation.loading} onClick={() => command('topic')}>Verify Kafka topic</button>
      <button disabled={!status.data || operation.loading} onClick={() => command('produce-once')}>Publish one event</button>
      <button disabled={!status.data || status.data.active || operation.loading} onClick={() => command('start')}>Start replay</button>
      <button disabled={!status.data?.active || operation.loading} onClick={() => command('stop')}>Stop replay</button>
      <button onClick={() => setVersion(value => value + 1)}>Refresh status and Bronze events</button>
    </div>
    <h2>Recently landed events</h2><Feedback result={bronze} />
    {bronze.data && <Records rows={bronze.data} columns={[
      ['event_id', 'Event ID'], ['landed_at', 'Landed'], ['car_id', 'Car'],
      ['coolant_c', 'Coolant °C'], ['requested_power_pct', 'Requested power %'], ['delivered_power_pct', 'Delivered power %'],
    ]} />}
  </section>;
}

function Cdc({ config }) {
  const [version, setVersion] = useState(0);
  const [supplierId, setSupplierId] = useState('');
  const [editId, setEditId] = useState('');
  const [hour, setHour] = useState('');
  const [reason, setReason] = useState('');
  const [operation, setOperation] = useState({});
  const bronze = useData(api + '/cdc/bronze?version=' + version);
  const runtime = useData(api + '/cdc/status?version=' + version);
  const suppliers = useData(api + '/cdc/suppliers?version=' + version);
  async function submit(event) {
    event.preventDefault();
    setOperation({ loading: true });
    try {
      const data = await request(api + '/cdc/change' + (editId ? '/' + encodeURIComponent(editId) : ''), {
        method: editId ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplierId, arrivalHour: Number(hour), reason }),
      });
      setOperation({ data });
      setVersion(value => value + 1);
    } catch (error) { setOperation({ error: error.message }); }
  }
  return <section className="panel">
    <h2>Supplier shipment change capture</h2>
    <ExternalLink href={config?.goldenGate}>Open GoldenGate Studio</ExternalLink>
    <p>Source <code>SUPPLIER_SHIPMENT_UPDATE</code> · ADB target <code>BRONZE_SUPPLIER_CDC</code></p>
    <Feedback result={suppliers} /><Feedback result={operation} /><Feedback result={runtime} />
    {runtime.data?.configured && <Records rows={runtime.data.processes}
      columns={[[ 'kind', 'Process type' ], [ 'name', 'Name' ], [ 'state', 'State' ], [ 'lag', 'Lag' ]]} />}
    {config && !config.cdcAvailable && <p>The operational source connection needs to be configured before submitting changes.</p>}
    <form onSubmit={submit} className="controls">
      <label>Supplier <select required value={supplierId} onChange={event => setSupplierId(event.target.value)}>
        <option value="">Choose a supplier</option>
        {suppliers.data?.map(row => <option key={row.supplier_id} value={row.supplier_id}>{row.supplier_name} · {row.change_id}</option>)}
      </select></label>
      <label>Projected arrival T+hours <input type="number" required min="0" max="720" value={hour} onChange={event => setHour(event.target.value)} /></label>
      <label>Reason <input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <button disabled={!config?.cdcAvailable || operation.loading}>{editId ? 'Update source change' : 'Save source change'}</button>
      {editId && <button type="button" onClick={() => setEditId('')}>New source change</button>}
    </form>
    {operation.data && <p role="status">Source committed {operation.data.updateId}. Refresh the Bronze mirror to check replication.</p>}
    <div className="controls"><button onClick={() => setVersion(value => value + 1)}>Refresh Bronze mirror</button></div>
    <details><summary>Baseline and effective supplier ETAs</summary>
      <Records rows={suppliers.data} columns={[
        ['change_id', 'Program change'], ['supplier_name', 'Supplier'],
        ['baseline_arrival_hour', 'Baseline T+'], ['arrival_hour', 'Effective T+'], ['outcome', 'Outcome'],
      ]} />
    </details>
    <Feedback result={bronze} />
    {bronze.data && <Records rows={bronze.data} columns={[
      ['update_id', 'Update ID'], ['supplier_id', 'Supplier'], ['projected_arrival_hour', 'Arrival T+hours'], ['reason', 'Reason'], ['changed_at', 'Source time'], ['edit', 'Source action', row => <button onClick={() => {
        setEditId(row.update_id); setSupplierId(row.supplier_id); setHour(String(row.projected_arrival_hour)); setReason(row.reason);
      }}>Edit source record</button>],
    ]} />}
  </section>;
}

function Prepare({ config, path }) {
  const [version, setVersion] = useState(0);
  const [namespace, setNamespace] = useState(path === '/publish-iceberg' ? 'gold' : 'bronze');
  const silver = useData(path === '/transform-iceberg' ? api + '/silver/designs?version=' + version : null);
  const catalog = useData(['/publish-iceberg', '/transform-iceberg', '/iceberg-catalog-server'].includes(path)
    ? api + '/catalog/' + namespace + '?version=' + version : null);
  if (path === '/batch-files') return <section className="panel">
    <h2>Cooling design master CSV</h2><ExternalLink href={config?.dataStudio}>Open Data Studio</ExternalLink>
    <p>Load <code>cooling_design_raw.csv</code> into <code>BRONZE_COOLING_DESIGN_RAW</code> with the first row as column headers.</p>
    <Copy value={config?.bronzeFiles} />
    <a href={api + '/files/cooling-design'}>Download the workshop CSV</a>
  </section>;
  if (path === '/table-ai-assist') return <section className="panel">
    <h2>Prepare live telemetry</h2>
    <ExternalLink href={config?.dataStudio}>Open Data Studio</ExternalLink>
    <p>Create a recipe on BRONZE_RACE_EVENT, preview the payload, and use AI Assist to extract the car and coolant values from JSON.</p>
  </section>;
  return <section className="panel">
    <h2>Iceberg REST and Data Transforms</h2>
    <div className="controls"><ExternalLink href={config?.dataTransforms}>Open Data Transforms</ExternalLink></div>
    <Copy value={config?.catalog} />
    <p>{path === '/publish-iceberg' ? 'Publish SILVER_COOLING_DESIGN_LAB to gold.cooling_design_ready and refresh the catalog to verify registration.'
      : path === '/iceberg-catalog-server' ? 'Use the configured REST URL to test and save the Apache Iceberg connection, then verify the Bronze namespace.'
        : 'Read bronze.cooling_design_raw in Data Transforms and standardize it into SILVER_COOLING_DESIGN_LAB. Refresh after the job finishes.'}</p>
    <div className="controls">
      <label>Namespace <select value={namespace} onChange={event => setNamespace(event.target.value)}><option>bronze</option><option>gold</option></select></label>
      <button onClick={() => setVersion(value => value + 1)}>Refresh verification</button>
    </div>
    <Feedback result={catalog} />
    {catalog.data && <Records rows={catalog.data} columns={[[ 'name', 'Iceberg table' ]]} />}
    {path === '/transform-iceberg' && <><h2>Silver output</h2><Feedback result={silver} />
      {silver.data && <Records rows={silver.data} columns={[
        ['design_id', 'Design'], ['design_name', 'Name'], ['family', 'Family'], ['added_kg', 'Added kg'], ['document_id', 'Evidence'],
      ]} />}</>}
  </section>;
}

const titles = {
  '/real-time-streaming': ['Ingest', 'Real-Time Streaming'],
  '/change-data-capture': ['Ingest', 'Change Data Capture (GoldenGate Studio)'],
  '/batch-files': ['Ingest', 'Batch & File Loading (Data Studio)'],
  '/data-catalog': ['Catalog', 'Data Catalog'],
  '/business-metadata': ['Catalog', 'Business Annotations & Metadata'],
  '/data-lineage': ['Catalog', 'Lineage & Impact Analysis'],
  '/curated-data-products': ['Catalog', 'Curated Data Products'],
  '/security-access': ['Govern', 'Security & Access Control'],
  '/policy-governance': ['Govern', 'Policy Enforcement & Compliance'],
  '/table-ai-assist': ['Process', 'Table AI Assist'],
  '/transform-iceberg': ['Process', 'Transform Iceberg Data'],
  '/publish-iceberg': ['Process', 'Load Data to Iceberg Catalog Server'],
  '/iceberg-catalog-server': ['Process', 'Add Iceberg Catalog Server'],
  '/livestack-configuration': ['LiveStack Admin', 'LiveStack Configuration'],
};

function Configuration({ config }) {
  return <section className="panel">
    <h2>Oracle services</h2>
    {config && <>
      <p>Autonomous Database schema <code>{config.schema}</code></p>
      <Records rows={[[ 'Data Studio', config.dataStudio ], [ 'Data Transforms', config.dataTransforms ], [ 'Stream Analytics', config.streamAnalytics ],
        [ 'GoldenGate Studio', config.goldenGate ], [ 'Iceberg REST', config.catalog ]].map(([service, url]) => ({ service, url }))}
        columns={[[ 'service', 'Service' ], [ 'url', 'Endpoint', row => row.url ? <a href={row.url} target="_blank" rel="noreferrer">Open service</a> : 'Configuration required' ]]} />
    </>}
  </section>;
}

function CatalogMetadata({ config, path }) {
  const metadata = useData(api + '/metadata');
  const [search, setSearch] = useState('');
  const [asset, setAsset] = useState('');
  const showLineage = path === '/data-lineage';
  const lineage = useData(showLineage && asset ? api + '/lineage?' + new URLSearchParams({ asset }) : null);
  const rows = metadata.data?.filter(row => row.table_name.toLowerCase().includes(search.trim().toLowerCase())
    && (path !== '/curated-data-products' || row.table_name.startsWith('GOLD_') || row.table_name.endsWith('_DV')));
  return <section className="panel">
    <ExternalLink href={config?.dataStudio}>Open Data Studio</ExternalLink>
    <p>Inspect the data products registered in the racing schema. Open Data Studio for table metadata, catalog lineage, and AI Assist.</p>
    <label className="search">Find a data asset <input value={search} onChange={event => setSearch(event.target.value)} /></label>
    <Feedback result={metadata} />
    {rows && <Records rows={rows} columns={[
      ['table_name', 'Data asset', row => showLineage
        ? <button className="text-button" onClick={() => setAsset(row.table_name)}>{row.table_name}</button> : row.table_name],
      ['table_type', 'Type'], ['comments', 'Catalog description'],
    ]} />}
    {showLineage && asset && <>
      <h2>{asset} dependencies</h2><Feedback result={lineage} />
      {lineage.data && <>
        <h3>Upstream sources</h3>
        <Records rows={lineage.data.upstream} columns={[[ 'source', 'Source' ], [ 'dependent', 'Dependent' ], [ 'hop', 'Depth' ]]} />
        <h3>Downstream consumers</h3>
        <Records rows={lineage.data.downstream} columns={[[ 'dependent', 'Consumer' ], [ 'source', 'Source' ], [ 'hop', 'Depth' ]]} />
      </>}
    </>}
  </section>;
}

function Governance({ config, policy }) {
  const status = useData(api + '/governance');
  return <section className="panel">
    <ExternalLink href={config?.tools['db-actions-launchpad']}>Open Database Actions</ExternalLink>
    <p>{policy ? 'Row access policies on the selected racing objects.' : 'Object grants made by the application schema on the selected racing objects.'}</p>
    <Feedback result={status} />
    {status.data && (policy
      ? <Records rows={status.data.policies} columns={[[ 'object_name', 'Object' ], [ 'policy_name', 'Policy' ], [ 'enable', 'Enabled' ]]} />
      : <Records rows={status.data.privileges} columns={[[ 'table_name', 'Object' ], [ 'privilege', 'Privilege' ], [ 'grants', 'Grants' ]]} />)}
  </section>;
}

const toolLabels = {
  'oracle-machine-learning': 'Oracle Machine Learning',
  'sql-developer-web': 'SQL Developer Web',
  'db-actions-launchpad': 'DB Actions Launchpad',
  'graph-studio': 'Graph Studio',
  'spatial-studio': 'Spatial Studio',
  'json': 'JSON',
  'data-studio-overview': 'Data Studio Overview',
};

export default function Pipelines({ path }) {
  const tool = path.startsWith('/lakehouse-tools/') ? path.split('/').at(-1) : null;
  const [section, title] = tool ? ['AI Lakehouse tools', toolLabels[tool]] : titles[path];
  const config = useData(api + '/configuration');
  const services = config.data;
  let content;
  if (tool) content = <section className="panel"><ExternalLink href={services?.tools[tool]}>Open {title}</ExternalLink></section>;
  else if (path === '/real-time-streaming') content = <Stream config={services} />;
  else if (path === '/change-data-capture') content = <Cdc config={services} />;
  else if (path === '/livestack-configuration') content = <><Configuration config={services} /><DatasetAdmin /></>;
  else if (section === 'Catalog') content = <CatalogMetadata config={services} path={path} />;
  else if (section === 'Govern') content = <Governance config={services} policy={path === '/policy-governance'} />;
  else content = <Prepare config={services} path={path} />;

  return <>
    <Title section={section}>{title}</Title>
    <Feedback result={config} />
    {content}
  </>;
}
