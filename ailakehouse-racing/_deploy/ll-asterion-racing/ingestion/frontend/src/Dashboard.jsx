import { useEffect, useRef, useState } from 'react';
import { CircleMarker, MapContainer, Popup, TileLayer } from 'react-leaflet';
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import 'leaflet/dist/leaflet.css';
import { Feedback, Title, request, useData } from './data';

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const signed = value => value > 0 ? '+' + value : String(value);

function Telemetry({ onDocument }) {
  const [minutes, setMinutes] = useState(80);
  const [metric, setMetric] = useState('coolant_c');
  const result = useData('/telemetry?minutes=' + minutes);
  const rows = new Map();
  for (const sample of result.data || []) {
    const row = rows.get(sample.elapsed_min) || { minute: sample.elapsed_min };
    row[sample.car_id] = sample[metric];
    row[sample.car_id + ' requested'] = sample.requested_power_pct;
    rows.set(sample.elapsed_min, row);
  }
  return <section className="panel">
    <div className="section-heading"><div><h2>Completed race telemetry</h2><p>Inspect the temperature rise and compare requested with delivered power.</p></div>
      <div className="controls">
        {[20, 40, 80].map(value => <button key={value} aria-pressed={minutes === value} onClick={() => setMinutes(value)}>{value === 80 ? 'Full race' : 'Last ' + value + ' min'}</button>)}
      </div>
    </div>
    <div className="controls">
      <button aria-pressed={metric === 'coolant_c'} onClick={() => setMetric('coolant_c')}>Coolant °C</button>
      <button aria-pressed={metric === 'delivered_power_pct'} onClick={() => setMetric('delivered_power_pct')}>Power %</button>
      <button onClick={() => onDocument('ER-101')}>Read post-race report ↗</button>
    </div>
    <Feedback result={result} />
    {rows.size > 0 && <div role="img" aria-label="Telemetry from both cars over race time">
      <ResponsiveContainer width="100%" height={285}>
        <LineChart data={[...rows.values()]} margin={{ left: 4, right: 25, top: 18, bottom: 12 }}>
          <CartesianGrid stroke="#2c3b3a" vertical={false} />
          <XAxis dataKey="minute" unit="m" stroke="#a8b8b5" />
          <YAxis domain={['auto', 'auto']} stroke="#a8b8b5" width={42} />
          <Tooltip contentStyle={{ background: '#263332', border: 0 }} />
          <Legend />
          {metric === 'coolant_c'
            ? <ReferenceLine y={result.data[0].temp_limit_c} stroke="#ff9a82" strokeDasharray="6 4" label={{ value: 'Operating limit', fill: '#ffb19e', position: 'insideTopRight' }} />
            : ['AR-01', 'AR-02'].map(car => <Line key={car} dataKey={car + ' requested'} stroke={car === 'AR-01' ? '#d5ef72' : '#77d2ee'} strokeDasharray="5 5" dot={false} />)}
          <Line dataKey="AR-01" stroke="#d5ef72" strokeWidth={2} dot={false} />
          <Line dataKey="AR-02" stroke="#77d2ee" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>}
  </section>;
}

export function Watchlist({ onDesign, onDocument }) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [foundation, setFoundation] = useState(false);
  const [family, setFamily] = useState('');
  const [file, setFile] = useState(null);
  const [imageResult, setImageResult] = useState(null);
  const imageRequest = useRef();
  useEffect(() => {
    const timer = setTimeout(() => setTerm(search.trim()), 280);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => () => imageRequest.current?.abort(), []);
  const result = useData(imageResult ? null : '/watched?' + new URLSearchParams({ family, search: term }));
  const visible = imageResult || result;
  const passages = useData(onDocument && term && !imageResult
    ? '/document-search?' + new URLSearchParams({ search: term, scope: foundation ? 'foundation' : 'racing' }) : null);
  function clearImage() {
    imageRequest.current?.abort();
    setImageResult(null);
  }
  async function match(event) {
    event.preventDefault();
    clearImage();
    const controller = new AbortController();
    imageRequest.current = controller;
    const body = new FormData();
    body.set('file', file);
    body.set('family', family);
    setImageResult({ loading: true });
    try {
      const data = await request('/watched-image-search', { method: 'POST', body, signal: controller.signal });
      if (!controller.signal.aborted) setImageResult({ data });
    } catch (error) {
      if (!controller.signal.aborted) setImageResult({ error: error.message });
    }
  }
  return <section className="panel">
    <h2>Watched cooling designs</h2>
    <p>Compare prepared simulations using completed race conditions. Select a design to open the supporting evidence and site capacity.</p>
    <label className="search">Semantic search
      <input value={search} maxLength={240} placeholder="Lightweight inlet with more airflow" onChange={event => { clearImage(); setSearch(event.target.value); }} />
    </label>
    {onDocument && <label>
      <input type="checkbox" checked={foundation} onChange={event => setFoundation(event.target.checked)} />
      Search Foundation engineering evidence
    </label>}
    <div className="controls">
      {['', 'Baseline', 'Revised inlet', 'High capacity'].map(value => <button key={value} aria-pressed={family === value} onClick={() => { clearImage(); setFamily(value); }}>{value || 'All designs'}</button>)}
    </div>
    <details className="image-form"><summary>Match a cooling drawing</summary>
      <p>Download a query drawing and upload it to compare against the indexed views.</p>
      <div className="controls">
        <a href="/designs/query-b-inlet.png" download>Revised inlet query</a>
        <a href="/designs/query-c-core.png" download>Exchanger query</a>
        <a href="/designs/query-b-bracket.png" download>Bracket query</a>
      </div>
      <form className="controls" onSubmit={match}>
        <label>Drawing image <input type="file" accept="image/jpeg,image/png" onChange={event => setFile(event.target.files[0])} /></label>
        <button disabled={!file || imageResult?.loading}>Match image</button>
        {imageResult && <button type="button" onClick={clearImage}>Clear image match</button>}
      </form>
    </details>
    <Feedback result={visible} />
    {visible.data && <div className="table-scroll"><table>
      <thead><tr>{['Design', 'Peak °C', 'Thermal margin', 'Added kg', 'Free / reserved kits', 'Nearest free capacity', 'Requirements', ...(term || imageResult ? ['Match distance'] : [])].map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{visible.data.map(row => <tr key={row.design_id} onClick={() => onDesign(row.design_id)}>
        <th scope="row"><button className="text-button" onClick={event => { event.stopPropagation(); onDesign(row.design_id); }}>{row.design_name}</button><small>{row.family}</small></th>
        <td>{row.peak_c}</td><td className={row.thermal_margin_c < 0 ? 'warning' : 'good'}>{signed(row.thermal_margin_c)} °C</td><td>{row.added_kg}</td><td>{row.free_kits} / {row.reserved_kits}</td><td>{row.nearest_free_km == null ? '—' : row.nearest_free_km + ' km'}</td><td>{row.requirement_count}</td>
        {(term || imageResult) && <td>{row.distance?.toFixed(3) ?? '—'}</td>}
      </tr>)}</tbody>
    </table>{!visible.data.length && <p>No designs match this filter.</p>}</div>}
    {onDocument && term && !imageResult && <div>
      <h3>Matching engineering passages</h3><Feedback result={passages} />
      {passages.data?.map(row => <article key={row.document_id + ':' + row.chunk_number}>
        <button className="text-button" onClick={() => onDocument(row.document_id)}>{row.document_id} · {row.section_title}</button>
        <p>{row.passage}</p>
      </article>)}
    </div>}
  </section>;
}

function Readiness({ data }) {
  return <section className="panel">
    <h2>Cooling kit readiness</h2>
    <p>{data.program.change_id} · {data.program.sourcing_status} · {dollars.format(data.program.budget_usd)} budget · Circuit receipt by T+{data.program.delivery_due_hour}</p>
    <div className="table-scroll"><table>
      <caption>Prepared sourcing scenarios</caption>
      <thead><tr><th>Supplier</th><th>Package cost</th><th>Delivery margin</th><th>Additional staff</th><th>Outcome</th></tr></thead>
      <tbody>{data.suppliers.map(row => <tr key={row.supplier_id}><th scope="row">{row.supplier_name}</th><td>{dollars.format(row.package_usd)}</td><td>{Math.abs(row.lead_hours)} h {row.lead_hours < 0 ? 'late' : 'early'}</td><td>{row.additional_staff}</td><td>{row.outcome}{row.update_id && <small title={row.reason}>CDC change {row.update_id}</small>}</td></tr>)}</tbody>
    </table></div>
    <div className="table-scroll"><table>
      <caption>Physical validation and delivery gates</caption>
      <thead><tr>{['Kit', 'Mounting', 'Leak test', 'Release', 'Delivery', 'Installation', 'Track check'].map(label => <th key={label}>{label}</th>)}</tr></thead>
      <tbody>{data.kits.map(kit => <tr key={kit.kit_id}><th scope="row">{kit.kit_id}</th>{['mounting', 'leak', 'release', 'delivery', 'installation', 'track_check'].map(field => <td key={field}>{kit[field + '_status']}</td>)}</tr>)}</tbody>
    </table></div>
  </section>;
}

function Dialog({ title, onClose, children }) {
  const ref = useRef();
  useEffect(() => { ref.current.showModal(); }, []);
  return <dialog ref={ref} onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="dialog-title"><h2>{title}</h2><button onClick={onClose} autoFocus aria-label="Close dialog">✕</button></div>
    {children}
  </dialog>;
}

export function DesignDetail({ id, onClose, onDocument }) {
  const result = useData('/designs/' + id);
  const [tab, setTab] = useState('detail');
  const [copyStatus, setCopyStatus] = useState('');
  const duality = useData(tab === 'json' ? '/designs/' + id + '/duality' : null);
  const data = result.data;
  const points = data?.sites.map(site => [site.latitude, site.longitude]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(duality.data, null, 2));
      setCopyStatus('Copied');
    } catch {
      setCopyStatus('Clipboard unavailable. Select the JSON to copy it.');
    }
  }
  return <Dialog title={data?.design.design_name || 'Cooling design'} onClose={onClose}>
    <Feedback result={result} />
    {data && <>
      <div className="controls"><button aria-pressed={tab === 'detail'} onClick={() => setTab('detail')}>Engineering & site detail</button><button aria-pressed={tab === 'json'} onClick={() => setTab('json')}>JSON Duality View</button></div>
      {tab === 'json' ? <>
        <p>Oracle exposes the same design, capacity, and simulation records as a nested JSON document.</p>
        <Feedback result={duality} />
        {duality.data && <><button onClick={copy}>Copy JSON</button> <span role="status">{copyStatus}</span><pre>{JSON.stringify(duality.data, null, 2)}</pre></>}
      </> : <>
        <div className="design-overview"><img src={data.design.drawing_path} alt={data.design.design_name + ' illustrative airflow drawing'} /><div>
          <p>{data.design.description}</p>
          <p><strong>{data.design.added_kg} kg</strong> added · <strong>{data.design.free_kits}</strong> free · <strong>{data.design.reserved_kits}</strong> reserved</p>
          <button onClick={() => onDocument(data.document.document_id)}>Open specification ↗</button>
        {data.drawings?.length > 1 && <details><summary>Drawing revisions and component views</summary>
          <ul>{data.drawings.map(drawing => <li key={drawing.drawing_id}>
            <a href={drawing.drawing_path} target="_blank" rel="noreferrer">{drawing.drawing_title}</a> · {drawing.drawing_kind}
          </li>)}</ul>
        </details>}
        </div></div>
        <h3>Simulation evidence</h3>
        <ul>{data.simulations.map(run => <li key={run.run_id}><strong>{run.run_id}</strong> · {run.race_name} · {run.ambient_c} °C ambient · {run.peak_c} °C peak / {run.temp_limit_c} °C limit · {run.evidence_label}</li>)}</ul>
        {!!data.requirements.length && <><h3>Linked requirements</h3><ul>{data.requirements.map(row => <li key={row.requirement_name}>{row.requirement_name} · <button className="text-button" onClick={() => onDocument(row.document_id)}>{row.document_id}</button></li>)}</ul></>}
        <h3>Capacity by site</h3>
        {!!points.length && <MapContainer className="map" bounds={points.length > 1 ? points : undefined} center={points[0]} zoom={points.length === 1 ? 10 : undefined} boundsOptions={{ padding: [26, 26] }} scrollWheelZoom={false}>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
          {data.sites.map(site => <CircleMarker key={site.site_name} center={[site.latitude, site.longitude]} pathOptions={{ color: '#577900' }} radius={9}><Popup>{site.site_name}<br />{site.available - site.reserved} free · {site.reserved} reserved</Popup></CircleMarker>)}
        </MapContainer>}
        <div className="table-scroll"><table><thead><tr><th>Site</th><th>Free</th><th>Reserved</th><th>Distance to circuit</th></tr></thead>
          <tbody>{data.sites.map(site => <tr key={site.site_name}><th scope="row">{site.site_name}</th><td>{site.available - site.reserved}</td><td>{site.reserved}</td><td>{site.circuit_km} km</td></tr>)}</tbody>
        </table></div>
      </>}
    </>}
  </Dialog>;
}

export function DocumentDetail({ id, onClose }) {
  const result = useData('/documents/' + id);
  return <Dialog title={result.data?.title || id} onClose={onClose}>
    <Feedback result={result} />
    {result.data && <div className="document">{result.data.body.trim().split(/\n\s*\n/).slice(1).map(paragraph => <p key={paragraph}>{paragraph}</p>)}</div>}
  </Dialog>;
}

function ActivityBreakdown() {
  const result = useData('/activity-breakdown');
  return <section className="panel">
    <h2>Thermal activity by car</h2>
    <Feedback result={result} />
    {result.data?.length > 0 && <div role="img" aria-label="Over-limit and reduced-power sample counts for each car">
      <ResponsiveContainer width="100%" height={220}>
        <BarChart data={result.data}>
          <CartesianGrid stroke="#344340" vertical={false} /><XAxis dataKey="car_id" /><YAxis allowDecimals={false} />
          <Tooltip contentStyle={{ background: '#263332', border: 0 }} /><Legend />
          <Bar dataKey="over_limit" name="Over limit" fill="#ffa582" />
          <Bar dataKey="reduced_power" name="Reduced power" fill="#d6f35a" />
        </BarChart>
      </ResponsiveContainer>
    </div>}
  </section>;
}

export default function Dashboard() {
  const status = useData('/summary');
  const [design, setDesign] = useState(null);
  const [document, setDocument] = useState(null);
  const metrics = status.data?.metrics;
  return <>
    <Title section="Serve Data" description="Review the overheating evidence and track the cooling program against race readiness gates.">Operations Dashboard</Title>
    <h2>Command Center</h2>
    <Feedback result={status} />
    {metrics && <div className="metrics">
      {[
        ['Peak coolant', metrics.peak_c + ' °C', metrics.limit_c + ' °C operating limit'],
        ['Over-limit samples', metrics.over_limit, 'Across ' + metrics.cars + ' cars'],
        ['Reduced-power samples', metrics.derated, metrics.samples + ' total telemetry samples'],
        ['Watched designs', metrics.watched, 'Prepared simulation comparisons'],
        ['Kits delivered', metrics.delivered + ' / ' + metrics.required, 'Circuit receipt'],
        ['Completed agent runs', metrics.agent_runs, 'Recorded cooling operations responses'],
      ].map(([label, value, context]) => <div className="metric" key={label}><small>{label}</small><strong>{value}</strong><span>{context}</span></div>)}
    </div>}
    <Telemetry onDocument={setDocument} />
    <ActivityBreakdown />
    <Watchlist onDesign={setDesign} onDocument={setDocument} />
    {status.data?.program && <Readiness data={status.data} />}
    {design && <DesignDetail key={design} id={design} onClose={() => setDesign(null)} onDocument={setDocument} />}
    {document && <DocumentDetail key={document} id={document} onClose={() => setDocument(null)} />}
  </>;
}

