import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Feedback, useData } from './data';
import './style.css';

const Dashboard = lazy(() => import('./Dashboard'));
const Operations = lazy(() => import('./Operations'));
const AiWorkspace = lazy(() => import('./AiWorkspace'));
const Predictions = lazy(() => import('./Predictions'));
const Pipelines = lazy(() => import('./Pipelines'));

const pipelineLinks = {
  'Data Catalog': '/data-catalog',
  'Business Annotations & Metadata': '/business-metadata',
  'Lineage & Impact Analysis': '/data-lineage',
  'Curated Data Products': '/curated-data-products',
  'Security & Access Control': '/security-access',
  'Policy Enforcement & Compliance': '/policy-governance',
  'Oracle Machine Learning': '/lakehouse-tools/oracle-machine-learning',
  'SQL Developer Web': '/lakehouse-tools/sql-developer-web',
  'DB Actions Launchpad': '/lakehouse-tools/db-actions-launchpad',
  'Graph Studio': '/lakehouse-tools/graph-studio',
  'Spatial Studio': '/lakehouse-tools/spatial-studio',
  'JSON': '/lakehouse-tools/json',
  'Data Studio Overview': '/lakehouse-tools/data-studio-overview',
  'Real-Time Streaming': '/real-time-streaming',
  'Change Data Capture (GoldenGate Studio)': '/change-data-capture',
  'Batch & File Loading (Data Studio)': '/batch-files',
  'Table AI Assist': '/table-ai-assist',
  'Transform Iceberg Data': '/transform-iceberg',
  'Load Data to Iceberg Catalog Server': '/publish-iceberg',
  'Add Iceberg Catalog Server': '/iceberg-catalog-server',
  'LiveStack Configuration': '/livestack-configuration',
};

const links = {
  ...pipelineLinks,
  'Operations Dashboard': '/operations-dashboard',
  'Cooling Design Catalog': '/cooling-design-catalog',
  'Thermal Event Monitoring': '/thermal-event-monitoring',
  'Engineering Requirements Network': '/engineering-requirements-network',
  'Kit Logistics Map': '/kit-logistics-map',
  'Kit Orders & Fulfillment Flow': '/kit-orders',
  'Semantic & Visual Discovery': '/engineering-discovery',
  'Cooling and Readiness Predictions': '/cooling-predictions',
  'Ask Your Data': '/ask-your-data',
  'Racing Operations Agents': '/racing-operations-agents',
};

function Welcome() {
  const { data, ...status } = useData('/summary');
  return <>
    <section className="hero">
      <p className="eyebrow">Asterion Racing · Engineering Operations</p>
      <h1>One week to solve<br />an overheating problem.</h1>
      <p>Both cars ran hot and had to reduce power. Engineering must find the cause, validate a revised cooling kit, and get four kits to the circuit two days before the next race.</p>
      <a className="primary" href="/operations-dashboard">Open Operations Dashboard <span aria-hidden="true">↗</span></a>
    </section>
    <Feedback result={status} />
    {data?.nextRace && <div className="strip">
      <span><strong>{data.nextRace.race_offset_hours / 24} days</strong> to the next race at the start of the scenario</span>
      <span><strong>{data.metrics.peak_c} °C</strong> recorded peak coolant temperature</span>
      <span><strong>{data.program.kits_required} kits</strong> due by T+{data.program.delivery_due_hour} hours</span>
    </div>}
    <section className="panel">
      <h2>From race telemetry to a decision</h2>
      <p>The AI Lakehouse brings race measurements, engineering reports, prepared simulations, and readiness records together. Use the dashboard to inspect the power reductions, compare cooling designs by thermal margin and mass, and see which tests and approvals still stand between a sourcing decision and track readiness.</p>
    </section>
  </>;
}

const stages = [
  ['Catalog', 'Data Catalog', 'Business Annotations & Metadata', 'Lineage & Impact Analysis', 'Curated Data Products'],
  ['Ingest', 'Real-Time Streaming', 'Change Data Capture (GoldenGate Studio)', 'Batch & File Loading (Data Studio)'],
  ['Process', 'Table AI Assist', 'Add Iceberg Catalog Server', 'Transform Iceberg Data', 'Load Data to Iceberg Catalog Server'],
  ['Serve Data', 'Operations Dashboard', 'Cooling Design Catalog', 'Thermal Event Monitoring', 'Engineering Requirements Network', 'Kit Logistics Map', 'Kit Orders & Fulfillment Flow'],
  ['Serve AI', 'Cooling and Readiness Predictions', 'Semantic & Visual Discovery', 'Ask Your Data', 'Racing Operations Agents'],
  ['Govern', 'Security & Access Control', 'Policy Enforcement & Compliance'],
  ['AI Lakehouse tools', 'Oracle Machine Learning', 'SQL Developer Web', 'DB Actions Launchpad', 'Graph Studio', 'Spatial Studio', 'JSON', 'Data Studio Overview'],
  ['LiveStack Admin', 'LiveStack Configuration'],
];

function routeScreen(path) {
  if (path === links['Operations Dashboard']) return <Dashboard />;
  if (path === links['Racing Operations Agents']) return <AiWorkspace agent />;
  if (path === links['Ask Your Data']) return <AiWorkspace />;
  if (path === links['Cooling and Readiness Predictions']) return <Predictions />;
  if (Object.values(pipelineLinks).includes(path)) return <Pipelines path={path} />;
  if (Object.values(links).includes(path)) return <Operations path={path} />;
  return <Welcome />;
}

function App() {
  const config = useData('/api/pipelines/configuration');
  const path = location.pathname.replace(/\/$/, '') || '/';
  return <div className="shell">
    <aside className="sidebar">
      <a className="wordmark" href="/"><span aria-hidden="true">◈</span> ASTERION <small>RACING</small></a>
      <p className="nav-title">AI Lakehouse</p>
      <nav aria-label="Lakehouse">
        <a href="/" aria-current={path === '/' ? 'page' : undefined}>AI Lakehouse Workflow</a>
        {stages.map(([stage, ...items]) => <details key={stage} open={stage === 'Serve Data' || stage === 'Serve AI' || items.some(item => links[item] === path)}><summary>{stage}</summary>
          {items.map(item => links[item]
            ? <a key={item} href={links[item]} aria-current={links[item] === path ? 'page' : undefined}>{item}</a>
            : <span className="unavailable" key={item}>{item} <small>Planned</small></span>)}
        </details>)}
      </nav>
    </aside>
    <div className="workspace"><div className="topbar"><span>Engineering Operations</span>{config.data?.personaPolicy && <label>Workshop persona <select
      defaultValue={sessionStorage.getItem('asterion-workshop-persona') || 'engineering'}
      onChange={event => {
        sessionStorage.setItem('asterion-workshop-persona', event.target.value);
        location.reload();
      }}><option value="engineering">Engineering</option><option value="sourcing">Sourcing</option>
      <option value="logistics">Logistics</option><option value="observer">Observer</option>
    </select></label>}<span className="demo">Fictional demo data</span></div>
      <main><Suspense fallback={<p role="status">Loading…</p>}>{routeScreen(path)}</Suspense></main>
    </div>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
