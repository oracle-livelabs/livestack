import { useState } from 'react';
import { useData } from '../hooks/useData';
import { apiFetch } from '../utils/api';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

const types = { Design: '#3e6277', Component: '#866338', Inspection: '#426955', Qualification: '#675777', 'Test plan': '#884d44' };
const label = name => /^[A-Z]$/.test(name) ? 'Design ' + name : name;
function typeOf(name, edges) {
  if (edges.some(e => e.SUBJECT === name && e.RELATION === 'requires_part')) return 'Design';
  const incoming = edges.filter(e => e.TARGET === name).map(e => e.RELATION);
  if (incoming.includes('requires_part')) return 'Component';
  if (incoming.includes('requires_check')) return 'Inspection';
  if (incoming.includes('documented_in')) return 'Test plan';
  return 'Qualification';
}

export default function EngineeringNetwork() {
  const graph = useData(() => apiFetch('/engineering/dependencies'), []);
  const [selection, select] = useState('');
  const [zoom, setZoom] = useState(1);
  const [why, setWhy] = useState(false);
  const edges = graph.data || [];
  const names = [...new Set(edges.flatMap(e => [e.SUBJECT, e.TARGET]))];
  const focus = names.includes(selection) ? selection : names[0];
  const columns = [[], [], []];
  const points = new Map();
  for (const name of names) {
    const type = typeOf(name, edges);
    columns[type === 'Design' ? 0 : ['Qualification', 'Test plan'].includes(type) ? 2 : 1].push(name);
  }
  columns.forEach((col, x) => col.forEach((name, i) => points.set(name, { x: 110 + x * 260, y: 220 * (i + 1) / (col.length + 1) })));
  return <section className="engineering-panel requirement-network">
    <div className="investigation-heading"><h2>Design dependencies</h2><ImportanceButton onClick={() => setWhy(true)} /></div>
    <ImportanceModal open={why} onClose={() => setWhy(false)} content={IMPORTANCE_CONTENT.returnsGraph} />
    <p>Follow requirements from the design to its component, checks and plan. These links describe obligations. Completed inspections require separate result records.</p>
    {graph.loading ? <p role="status">Reading Oracle Graph relationships…</p> : graph.error ? <p role="alert">{graph.error}</p> :
      !names.length ? <p>No engineering relationships returned.</p> : <>
        <div className="graph-controls">
          <button onClick={() => setZoom(Math.min(2, zoom + .25))} disabled={zoom >= 2}>Zoom in</button>
          <button onClick={() => setZoom(Math.max(1, zoom - .25))} disabled={zoom <= 1}>Zoom out</button>
          <button onClick={() => { setZoom(1); select(''); }}>Reset graph</button>
        </div>
        <div className="requirement-canvas" style={{ overflow: 'auto' }}><svg aria-label="Directed engineering requirements" viewBox="0 0 740 220" style={{ width: zoom * 100 + '%', maxWidth: 'none' }}>
          <defs><marker id="requirement-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10z" fill="#526760" /></marker></defs>
          {edges.map(e => {
            const a = points.get(e.SUBJECT), b = points.get(e.TARGET);
            return <line key={[e.SUBJECT,e.RELATION,e.TARGET].join('/')} x1={a.x+89} y1={a.y} x2={b.x-90} y2={b.y} stroke="#526760" strokeWidth={focus === e.SUBJECT || focus === e.TARGET ? 3 : 1} markerEnd="url(#requirement-arrow)"><title>{label(e.SUBJECT)} {e.RELATION.replaceAll('_',' ')} {label(e.TARGET)}</title></line>;
          })}
          {names.map(name => { const {x,y} = points.get(name); return <g key={name} role="button" tabIndex="0" aria-label={label(name)} aria-pressed={name === focus} onClick={() => select(name)} onKeyDown={e => { if (['Enter',' '].includes(e.key)) { e.preventDefault(); select(name); } }} style={{ cursor: 'pointer' }}>
            <rect x={x-89} y={y-19} width="178" height="38" rx="8" fill={types[typeOf(name, edges)]} stroke={name === focus ? '#171d1a' : 'none'} strokeWidth="2" />
            <text x={x} y={y+5} textAnchor="middle" fill="white" fontSize="14">{label(name)}</text>
          </g>; })}
        </svg></div>
        <div className="component-examples">{Object.entries(types).map(([type,color]) => <span key={type}><b style={{color}}>●</b> {type}</span>)}</div>
        <h3>{label(focus)} · {typeOf(focus, edges)}</h3>
        <ul className="relationship-list">{edges.filter(e => e.SUBJECT === focus || e.TARGET === focus).map(e => {
          const next = e.SUBJECT === focus ? e.TARGET : e.SUBJECT;
          return <li key={JSON.stringify(e)}>{label(e.SUBJECT)} {e.RELATION.replaceAll('_',' ')} {label(e.TARGET)}. <button onClick={() => select(next)}>Explore {label(next)}</button></li>;
        })}</ul>
      </>}
  </section>;
}
