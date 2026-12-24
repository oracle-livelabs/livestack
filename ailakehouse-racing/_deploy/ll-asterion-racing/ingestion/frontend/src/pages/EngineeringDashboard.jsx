import { useData } from '../hooks/useData';
import { FileSearch, Activity, Wrench, ClipboardList } from 'lucide-react';
import { apiFetch } from '../utils/api';
import '../styles/engineering-dashboard.css';

const destinations = [
  [FileSearch, 'Engineering evidence', 'Search race reports', 'social', 'serve-data'],
  [Activity, 'Simulation analysis', 'Compare thermal performance', 'askdata', 'serve-ai'],
  [Wrench, 'Component discovery', 'Find parts by engineering function', 'webshop', 'serve-ai'],
  [ClipboardList, 'Engineering sourcing', 'Inspect component requirements', 'agents', 'serve-ai'],
];

const readings = [
  ['Pump temperature', 'PUMP_TEMP_C', '°C'],
  ['Operating limit', 'LIMIT_C', '°C'],
  ['Fuel pressure', 'PRESSURE_BAR', 'bar'],
  ['Fuel flow', 'FLOW_LPH', 'L/h'],
];

export default function EngineeringDashboard({ onNavigate }) {
  const evidence = useData(async () => ({ ...await apiFetch('/engineering/evidence'), refreshedAt: new Date() }), []);
  const lap = evidence.data?.observation;
  const awaitingTelemetry = !evidence.loading && !evidence.error && !lap;
  const excess = lap?.PUMP_TEMP_C != null && lap?.LIMIT_C != null ? Number(lap.PUMP_TEMP_C) - Number(lap.LIMIT_C) : null;
  return <div className="engineering-desk">
    <header className="engineering-hero">
      <div><p>ASTERION-R1 · Car 01 · Lap 46</p>
        <h2>Power loss on both cars</h2>
        <span>Investigate fuel delivery under race load.</span>
      </div>
    </header>
    <section id="lap-observation" tabIndex={-1} className={awaitingTelemetry ? 'engineering-panel telemetry-empty' : 'engineering-panel'}>
      <div className="investigation-heading"><div><p className="section-kicker">Telemetry · Car 01</p>
        <h3>{awaitingTelemetry ? 'Awaiting telemetry processing' : 'Lap 46 observation'}</h3></div>
        <button type="button" className="engineering-refresh" onClick={evidence.refetch} disabled={evidence.loading}>{evidence.loading ? 'Refreshing…' : '↻ Refresh'}</button>
      </div>
      <div aria-live="polite">
        {evidence.data?.refreshedAt && <small>Last refreshed <time dateTime={evidence.data.refreshedAt.toISOString()}>{evidence.data.refreshedAt.toLocaleTimeString()}</time></small>}
        {evidence.loading ? <p>Reading reservation telemetry…</p>
          : evidence.error ? <p role="alert">{evidence.error}</p>
          : lap ? <dl className="engineering-readings">{readings.map(([label, field, unit]) =>
            <div key={field} className={field === 'PUMP_TEMP_C' && excess > 0 ? 'reading-alert' : undefined}><dt>{label}</dt><dd>{lap[field] == null ? 'Unavailable' : lap[field] + ' ' + unit}</dd>{field === 'PUMP_TEMP_C' && excess > 0 && <dd className="reading-margin">{Number(excess.toFixed(3))} °C above limit</dd>}</div>)}</dl>
          : <p>Lap 46 measurements will appear here once the telemetry data has been processed.</p>}
      </div>
    </section>
    <nav className="engineering-destinations" aria-label="Engineering workspaces">
      {destinations.map(([Icon, title, detail, page, group]) =>
        <button type="button" key={page} onClick={() => onNavigate(page, { expandGroup: group })}>
          <Icon size={22} aria-hidden="true" /><strong>{title}</strong><span>{detail}</span>
        </button>)}
    </nav>
  </div>;
}
