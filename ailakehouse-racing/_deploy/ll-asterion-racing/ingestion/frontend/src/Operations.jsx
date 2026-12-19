import { useState } from 'react';
import { CircleMarker, GeoJSON, MapContainer, Polyline, Popup, TileLayer } from 'react-leaflet';
import { DesignDetail, DocumentDetail, Watchlist } from './Dashboard';
import { Feedback, request, Title, useData } from './data';
import RequirementGraph from './RequirementGraph';

const operations = '/api/operations';
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

export function Records({ rows, columns }) {
  if (!rows?.length) return <p>No records match.</p>;
  return <div className="table-scroll"><table>
    <thead><tr>{columns.map(([key, label]) => <th key={key} scope="col">{label || key}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={index}>
      {columns.map(([key, , render]) => <td key={key}>{render ? render(row) : row[key] ?? '—'}</td>)}
    </tr>)}</tbody>
  </table></div>;
}

function DesignPicker({ value, setValue }) {
  const result = useData(operations + '/catalog');
  return <>
    <Feedback result={result} />
    {result.data && <label>Cooling design <select value={value} onChange={event => setValue(event.target.value)}>
      {result.data.map(row => <option key={row.design_id} value={row.design_id}>{row.design_name}</option>)}
    </select></label>}
  </>;
}

function SiteMap({ sites, route = false, onSite, zones, transfers }) {
  if (!sites.length) return null;
  const points = sites.map(site => [site.latitude, site.longitude]);
  return <MapContainer className="map" bounds={points.length > 1 ? points : undefined} center={points[0]}
    zoom={points.length === 1 ? 10 : undefined} boundsOptions={{ padding: [30, 30] }} scrollWheelZoom={false}>
    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="&copy; OpenStreetMap contributors" />
    {zones && <GeoJSON key={sites.map(site => site.site_id).join(',')} data={zones}
      style={{ color: '#577900', weight: 2, fillOpacity: 0.15 }}
      filter={feature => sites.some(site => site.site_id === feature.properties.siteId)}
      onEachFeature={(feature, layer) => {
        const label = document.createElement('span');
        label.textContent = feature.properties.name;
        layer.bindTooltip(label);
      }} />}
    {transfers && Object.entries(Object.groupBy(transfers, stop => stop.order_id)).map(([orderId, stops]) =>
      <Polyline key={orderId} positions={stops.map(stop => [stop.latitude, stop.longitude])}
        pathOptions={{ color: stops[0].outcome === 'Eligible' ? '#577900' : '#c34d29', weight: 3 }}>
        <Popup>{orderId} · {stops[0].order_status} · {stops[0].outcome}</Popup>
      </Polyline>)}
    {route && <Polyline positions={points} pathOptions={{ color: '#577900', weight: 4 }} />}
    {sites.map((site, index) => <CircleMarker key={site.site_name} center={points[index]} radius={8}
      pathOptions={{ color: '#577900' }} eventHandlers={onSite ? { click: () => onSite(site.site_id) } : {}}>
      <Popup>{site.site_name}<br />{route ? site.milestone : (site.available - site.reserved) + ' free · ' + site.reserved + ' reserved'}</Popup>
    </CircleMarker>)}
  </MapContainer>;
}

function PageControls({ result, setPage }) {
  if (!result?.total) return null;
  const last = Math.ceil(result.total / result.limit);
  return <div className="controls">
    <button disabled={result.page <= 1} onClick={() => setPage(result.page - 1)}>Previous</button>
    <span>Page {result.page} of {last} · {result.total} records</span>
    <button disabled={result.page >= last} onClick={() => setPage(result.page + 1)}>Next</button>
  </div>;
}

function Catalog({ onDesign, onDocument }) {
  const [search, setSearch] = useState('');
  const [family, setFamily] = useState('');
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState('');
  const families = useData(operations + '/catalog/families');
  const result = useData(operations + '/catalog/page?' + new URLSearchParams({ search, family, page }));
  const visible = result.data?.rows || [];
  return <section className="panel">
    <form className="controls" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(draft.trim()); }}>
      <label>Search designs <input value={draft} maxLength={240} onChange={event => setDraft(event.target.value)} /></label>
      <button>Search</button>
      <label>Family <select value={family} onChange={event => { setPage(1); setFamily(event.target.value); }}><option value="">All</option>
        {families.data?.map(row => <option key={row.family}>{row.family}</option>)}</select></label>
    </form>
    <Feedback result={families} /><Feedback result={result} />
    {result.data && !visible.length && <p>No designs match the filters.</p>}
    <div className="module-grid">{visible.map(design => <article key={design.design_id}>
      <img src={design.drawing_path} alt={design.design_name + ' airflow drawing'} />
      <h2>{design.design_name}</h2>
      <p>{design.family} · {design.added_kg} kg added</p>
      <p>{design.description}</p>
      <div className="controls"><button onClick={() => onDesign(design.design_id)}>Open design detail</button>
        <button onClick={() => onDocument(design.document_id)}>Specification</button></div>
    </article>)}</div>
    <PageControls result={result.data} setPage={setPage} />
  </section>;
}

export function LiveTelemetry() {
  const [window, setWindow] = useState('15');
  const [overLimit, setOverLimit] = useState(false);
  const [revision, setRevision] = useState(0);
  const result = useData(operations + '/live-telemetry?' + new URLSearchParams({
    window, overLimit: overLimit ? '1' : '0', revision,
  }));
  return <section className="panel">
    <h2>Latest streaming telemetry</h2>
    <p>Replay records are scored against the race limit as soon as they land. The completed-race timeline remains the original evidence.</p>
    <div className="controls">
      <label>Landing window <select value={window} onChange={event => setWindow(event.target.value)}>
        <option value="5">Last 5 minutes</option><option value="15">Last 15 minutes</option><option value="60">Last hour</option>
      </select></label>
      <label><input type="checkbox" checked={overLimit} onChange={event => setOverLimit(event.target.checked)} /> Over limit only</label>
      <button onClick={() => setRevision(value => value + 1)}>Refresh</button>
    </div>
    <Feedback result={result} />
    {result.data && <>
      <Records rows={result.data.summary} columns={[
        ['car_id', 'Car'], ['samples', 'Samples'], ['over_limit', 'Over limit'],
        ['reduced_power', 'Reduced power'], ['peak_c', 'Peak °C'],
      ]} />
      {result.data.rows.length > 0 && <Records rows={result.data.rows} columns={[
        ['event_id', 'Landed event'], ['landed_at', 'Landed'], ['car_id', 'Car'], ['coolant_c', 'Coolant °C'],
        ['temp_limit_c', 'Limit °C'], ['replayed_from', 'Original event'],
      ]} />}
    </>}
  </section>;
}

function Notices({ onDocument }) {
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [severity, setSeverity] = useState('');
  const designs = useData('/watched?' + new URLSearchParams({ search }));
  const result = useData(operations + '/notices?' + new URLSearchParams({ search }));
  const notices = result.data?.filter(row => !severity || row.severity === severity);
  return <>
    <section className="panel">
      <form className="controls" onSubmit={event => { event.preventDefault(); setSearch(text.trim()); }}>
        <label>Search by engineering intent <input maxLength={240} value={text} onChange={event => setText(event.target.value)} /></label>
        <button>Search</button>
        <button type="button" onClick={() => { setText(''); setSearch(''); }}>Clear</button>
      </form>
      <h2>Cooling designs</h2><Feedback result={designs} />
      {designs.data && <Records rows={designs.data} columns={[
        ['design_name', 'Design'], ['thermal_margin_c', 'Thermal margin °C'],
        ['distance', 'Vector distance', row => row.distance?.toFixed(3) ?? '—'],
      ]} />}
    </section>
    <section className="panel">
      <h2>Engineering signal feed</h2>
      <label>Severity <select value={severity} onChange={event => setSeverity(event.target.value)}><option value="">All</option>
        {[...new Set(result.data?.map(notice => notice.severity))].map(value => <option key={value}>{value}</option>)}</select></label>
      <Feedback result={result} />
      {notices?.length === 0 && <p>No notices match.</p>}
      {notices?.map(notice => <article className="notice" key={notice.notice_id}>
        <small>{notice.severity} · {notice.notice_type} · {notice.notice_id} {notice.distance != null && '· distance ' + notice.distance.toFixed(3)}</small>
        <h3>{notice.title}</h3><p>{notice.detail}</p>
        {notice.car_id && <p>{notice.car_id} · minute {notice.elapsed_min} · {notice.coolant_c} °C · {notice.delivered_power_pct}% delivered of {notice.requested_power_pct}% requested power</p>}
        <button onClick={() => onDocument(notice.document_id)}>Open {notice.document_id}</button>
      </article>)}
    </section>
  </>;
}

function Graph({ onDocument, onDesign }) {
  const [id, setId] = useState('B');
  const [depth, setDepth] = useState(2);
  const [example, setExample] = useState('');
  const [run, setRun] = useState(null);
  const [revision, setRevision] = useState(0);
  const [minimum, setMinimum] = useState('1');
  const [requirement, setRequirement] = useState(null);
  const network = useData(operations + '/graph/network/' + encodeURIComponent(id) + '?depth=' + depth);
  const examples = useData(operations + '/graph/examples');
  const results = useData(run ? operations + '/graph/examples/' + run.example + '?' + new URLSearchParams({ minimum: run.minimum, revision }) : null);
  const selected = examples.data?.find(item => item.id === example);
  const data = network.data;
  return <>
    <section className="panel">
      <div className="controls"><DesignPicker value={id} setValue={setId} />
        <label>Graph depth <select value={depth} onChange={event => setDepth(Number(event.target.value))}><option>1</option><option>2</option></select></label></div>
      <Feedback result={network} />
      {data && <>
        <button onClick={() => onDesign(id)}>{data.root.design_name}</button>
        <RequirementGraph data={data} onChoose={node => {
          if (node.kind === 'design') onDesign(node.key);
          else if (node.kind === 'document') onDocument(node.key);
          else setRequirement(node.key);
        }} />
        {requirement && data.direct.some(edge => edge.target_id === requirement) && <p role="status">
          Selected requirement {requirement} · {data.direct.find(edge => edge.target_id === requirement).target_name}
        </p>}
        {!data.direct.length && <p>No requirements are linked to this design.</p>}
        {!!data.direct.length && <ul className="graph-tree">{data.direct.map(edge => <li key={edge.target_id}>
          <strong>{edge.target_name}</strong> <small>{edge.target_id}</small>
          {depth === 2 && <ul>{data.evidence.filter(link => link.source_id === edge.target_id).map(link => <li key={link.target_id}>
            <button className="text-button" onClick={() => onDocument(link.target_id)}>{link.target_name}</button>
          </li>)}</ul>}
        </li>)}</ul>}
      </>}
    </section>
    <section className="panel"><h2>Graph Query Explorer</h2><Feedback result={examples} />
      {examples.data && <div className="controls"><label>Query <select value={example} onChange={event => { setExample(event.target.value); setRun(null); }}>
        <option value="">Choose a graph query</option>{examples.data.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
        <label>Minimum relationships <input type="number" min="1" max="100" value={minimum}
          onChange={event => setMinimum(event.target.value)} /></label>
        <button disabled={!example || !/^([1-9]|[1-9][0-9]|100)$/.test(minimum)}
          onClick={() => { setRun({ example, minimum }); setRevision(value => value + 1); }}>Run query</button>
      </div>}
      {selected && <pre>{selected.sql}</pre>}
      {run && <Feedback result={results} />}
      {run && results.data && <Records rows={results.data} columns={Object.keys(results.data[0] || {}).map(key => [key, key.replaceAll('_', ' ')])} />}
    </section>
  </>;
}

function Logistics() {
  const [design, setDesign] = useState('B');
  const [site, setSite] = useState('');
  const [capacityOnly, setCapacityOnly] = useState(false);
  const [showZones, setShowZones] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const routes = useData(showRoutes ? operations + '/logistics/routes' : null);
  const options = useData(showRoutes && design === 'B' ? operations + '/logistics/options' : null);
  const nearest = useData(site ? operations + '/logistics/nearest?' + new URLSearchParams({ site, design }) : null);
  const zones = useData(showZones ? operations + '/logistics/zones' : null);
  const result = useData(operations + '/logistics?' + new URLSearchParams({ design }));
  const sites = result.data?.filter(row => !capacityOnly || row.available > row.reserved);
  return <section className="panel">
    <div className="controls"><DesignPicker value={design} setValue={value => { setDesign(value); setSite(''); }} />
      <label><input type="checkbox" checked={capacityOnly} onChange={event => { setCapacityOnly(event.target.checked); setSite(''); }} /> Sites with free capacity</label>
      <label><input type="checkbox" checked={showZones} onChange={event => setShowZones(event.target.checked)} /> Planning areas</label>
      <label><input type="checkbox" checked={showRoutes} onChange={event => setShowRoutes(event.target.checked)} /> Planned transfers</label></div>
    <Feedback result={result} />
    {sites && <><SiteMap key={design + capacityOnly} sites={sites} onSite={setSite} zones={showZones ? zones.data : null} transfers={showRoutes ? routes.data : null} />
      {showZones && <Feedback result={zones} />}
      {showRoutes && <Feedback result={routes} />}
      {showRoutes && design === 'B' && <>
        <h3>EC-204 route options</h3><Feedback result={options} />
        {options.data && <Records rows={options.data} columns={[
          ['option_name', 'Route'], ['leg_km', 'Straight-line legs km'], ['free_kits', 'Transferable kits'],
          ['eta_hour', 'T+ arrival'], ['delivery_margin', 'Hours to deadline'],
          ['outcome', 'Outcome'], ['planning_status', 'Planning condition'],
        ]} />}
      </>}
      <div className="controls"><label>Selected site <select value={site} onChange={event => setSite(event.target.value)}>
        <option value="">All visible sites</option>{sites.map(row => <option key={row.site_id} value={row.site_id}>{row.site_name}</option>)}
      </select></label></div>
      <Records rows={sites.filter(row => !site || row.site_id === site)} columns={[
        ['site_name', 'Site'], ['available', 'Free', row => row.available - row.reserved], ['reserved', 'Reserved'], ['circuit_km', 'Distance to circuit km'],
      ]} />
      {site && <><h3>Nearest alternate capacity</h3><Feedback result={nearest} />
        {nearest.data && <Records rows={nearest.data} columns={[
          ['site_name', 'Site'], ['free_kits', 'Free capacity'], ['distance_km', 'Distance km'],
        ]} />}
      </>}
    </>}
  </section>;
}

function Orders() {
  const [status, setStatus] = useState('');
  const [outcome, setOutcome] = useState('');
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState('');
  const [tab, setTab] = useState('detail');
  const [copyStatus, setCopyStatus] = useState('');
  const filters = useData(operations + '/orders/filters');
  const orders = useData(operations + '/orders/page?' + new URLSearchParams({ status, outcome, page }));
  const id = selection || orders.data?.rows[0]?.order_id;
  function resetSelection() {
    setSelection('');
    setTab('detail');
  }
  const path = id ? operations + '/orders/' + encodeURIComponent(id) : null;
  const order = useData(path);
  const duality = useData(path && tab === 'json' ? path + '/duality' : null);
  return <section className="panel">
    <div className="controls">
      <label>Order status <select value={status} onChange={event => { setStatus(event.target.value); setPage(1); resetSelection(); }}>
        <option value="">All statuses</option>{filters.data?.statuses.map(row => <option key={row.order_status}>{row.order_status}</option>)}
      </select></label>
      <label>Sourcing outcome <select value={outcome} onChange={event => { setOutcome(event.target.value); setPage(1); resetSelection(); }}>
        <option value="">All outcomes</option>{filters.data?.outcomes.map(row => <option key={row.outcome}>{row.outcome}</option>)}
      </select></label>
    </div>
    <Feedback result={filters} /><Feedback result={orders} />
    {!!orders.data?.rows.length && <label>Kit order <select value={id || ''} onChange={event => { setSelection(event.target.value); setTab('detail'); }}>
      {orders.data.rows.map(row => <option key={row.order_id} value={row.order_id}>{row.order_id} · {row.supplier_name}</option>)}
    </select></label>}
    {orders.data?.rows.length === 0 && <p>No kit orders are available for these filters.</p>}
    <PageControls result={orders.data} setPage={value => { setPage(value); resetSelection(); }} />
    <Feedback result={order} />
    {order.data && <>
      <h2>{order.data.order.order_id} · {order.data.order.order_status}</h2>
      <p>{order.data.order.change_id} · {order.data.order.kits_required} kits · {currency.format(order.data.order.total_usd)} total · T+{order.data.order.eta_hour} planned receipt / T+{order.data.order.delivery_due_hour} deadline</p>
      {order.data.order.update_id && <p>Latest supplier projection T+{order.data.order.supplier_eta_hour} · {order.data.order.outcome} · source change <code>{order.data.order.update_id}</code></p>}
      <div className="controls">{[['detail', 'Relational detail'], ['json', 'JSON Duality View'], ['route', 'Transfer route']].map(([value, label]) =>
        <button key={value} aria-pressed={tab === value} onClick={() => { setTab(value); setCopyStatus(''); }}>{label}</button>)}</div>
      {tab === 'detail' && <Records rows={order.data.lines} columns={[
        ['cost_type', 'Cost'], ['quantity', 'Quantity'], ['unit_cost_usd', 'Unit cost', row => currency.format(row.unit_cost_usd)],
        ['total_usd', 'Extended cost', row => currency.format(row.total_usd)],
      ]} />}
      {tab === 'detail' && <>
        <h3>Inspection evidence</h3><Records rows={order.data.inspections} columns={[
          ['kit_id', 'Kit'], ['test_name', 'Check'], ['outcome', 'Outcome'], ['measured_value', 'Reading', row => row.measured_value == null ? '—' : row.measured_value + ' ' + row.unit],
        ]} />
        <h3>Staffing</h3><Records rows={order.data.staffing} columns={[
          ['staff_name', 'Technician'], ['role_name', 'Assignment'], ['qualifications', 'Qualifications'], ['approval_status', 'Status'],
        ]} />
        <h3>Approvals</h3><Records rows={order.data.approvals} columns={[
          ['approval_type', 'Decision'], ['outcome', 'Outcome'], ['decision_hour', 'T+ hour'],
        ]} />
      </>}
      {tab === 'json' && <><Feedback result={duality} />{duality.data && <>
        <button onClick={async () => {
          try { await navigator.clipboard.writeText(JSON.stringify(duality.data, null, 2)); setCopyStatus('Copied'); }
          catch { setCopyStatus('Select the JSON to copy it.'); }
        }}>Copy JSON</button> <span role="status">{copyStatus}</span>
        <pre>{JSON.stringify(duality.data, null, 2)}</pre>
      </>}</>}
      {tab === 'route' && <><SiteMap key={id} sites={order.data.stops} route />
        <Records rows={order.data.stops} columns={[['stop_number', 'Stop'], ['site_name', 'Site'], ['milestone', 'Milestone'], ['planned_hour', 'Planned T+ hours']]} /></>}
    </>}
  </section>;
}

function OrderEvidence() {
  const orders = useData(operations + '/orders');
  const status = useData('/api/ai/status');
  const [id, setId] = useState('');
  const [selected, setSelected] = useState('');
  const [prompt, setPrompt] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [messages, setMessages] = useState([]);
  const [job, setJob] = useState({});
  const evidence = useData(selected ? '/api/ai/kit-order-evidence/' + encodeURIComponent(selected) : null);

  function resetConversation() {
    setSessionId('');
    setMessages([]);
    setJob({});
    setPrompt('');
  }

  async function submit(event) {
    event.preventDefault();
    const question = prompt.trim();
    setJob({ loading: true });
    try {
      const result = await request('/api/ai/order-chat', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: id, prompt: question, sessionId }),
      });
      setSessionId(result.sessionId);
      setMessages(previous => [...previous, { question, answer: result.answer }]);
      setPrompt('');
      setJob({});
    } catch (error) {
      setJob({ error: error.message });
    }
  }
  return <section className="panel">
    <h2>Ask about a kit order</h2>
    <p>Look up the source scenario and check whether physical release still gates the planned delivery.</p>
    <Feedback result={orders} />
    {orders.data && <div className="controls">
      <label>Kit order <select value={id} disabled={job.loading} onChange={event => { setId(event.target.value); setSelected(''); resetConversation(); }}>
        <option value="">Select a kit order</option>
        {orders.data.map(row => <option key={row.order_id} value={row.order_id}>{row.order_id}</option>)}
      </select></label>
      <button disabled={!id} onClick={() => setSelected(id)}>Check order and release status</button>
    </div>}
    {selected && <Feedback result={evidence} />}
    {selected && evidence.data && <>
      <p>{evidence.data.status} · {evidence.data.supplier} · {evidence.data.changeId}</p>
      <p>{currency.format(evidence.data.costUsd)} against {currency.format(evidence.data.budgetUsd)} · T+{evidence.data.plannedArrivalHour} planned receipt / T+{evidence.data.deadlineHour} deadline.</p>
      <p>{evidence.data.physicalTestsPending} kits need physical tests. {evidence.data.releasedKits} released.</p>
      <a href="/kit-orders">Open relational order detail</a>
    </>}
    <Feedback result={status} />
    {status.data?.orderTeamReady && <>
      <h3>Conversation with the order assistant</h3>
      {messages.map((message, index) => <article className="notice" key={index}>
        <h3>{message.question}</h3><pre className="wrapped-result">{message.answer}</pre>
      </article>)}
      <form onSubmit={submit}>
        <label className="search">Order question <textarea maxLength={2500} rows={3}
          value={prompt} onChange={event => setPrompt(event.target.value)} /></label>
        <div className="controls">
          <button disabled={!id || !prompt.trim() || job.loading}>Ask about this order</button>
          <button type="button" disabled={job.loading || !messages.length} onClick={resetConversation}>Start a new conversation</button>
        </div>
      </form>
      <Feedback result={job} />
    </>}
  </section>;
}

const screens = {
  '/cooling-design-catalog': ['Cooling Design Catalog', 'Compare the engineering records for each cooling alternative.', Catalog],
  '/thermal-event-monitoring': ['Thermal Event Monitoring', 'Search engineering signals and connect them to measured race conditions.', Notices],
  '/engineering-requirements-network': ['Engineering Requirements Network', 'Follow designs through Oracle Graph to parts, inspections and cited evidence.', Graph],
  '/kit-logistics-map': ['Kit Logistics Map', 'Inspect capacity and Oracle Spatial distances to the circuit.', Logistics],
  '/kit-orders': ['Kit Orders & Fulfillment Flow', 'Inspect the costed sourcing scenario and its planned route to the circuit.', Orders],
  '/engineering-discovery': ['Semantic & Visual Discovery', 'Find cooling designs by description or an airflow drawing.', Watchlist],
};

export default function Operations({ path }) {
  const [design, setDesign] = useState(null);
  const [document, setDocument] = useState(null);
  const [title, description, Screen] = screens[path];
  return <>
    <Title section={Screen === Watchlist ? 'Serve AI' : 'Serve Data'} description={description}>{title}</Title>
    <Screen onDesign={setDesign} onDocument={setDocument} />
    {Screen === Notices && <LiveTelemetry />}
    {Screen === Watchlist && <><Notices onDocument={setDocument} /><OrderEvidence /></>}
    {design && <DesignDetail key={design} id={design} onClose={() => setDesign(null)} onDocument={setDocument} />}
    {document && <DocumentDetail key={document} id={document} onClose={() => setDocument(null)} />}
  </>;
}
