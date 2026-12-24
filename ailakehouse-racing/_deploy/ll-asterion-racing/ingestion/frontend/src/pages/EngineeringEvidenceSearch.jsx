import { useState } from 'react';
import { useData } from '../hooks/useData';
import { apiFetch } from '../utils/api';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

const examples = [
  'What happened to fuel pressure and flow on lap 46?',
  'What did the engineers observe when the cars reduced power?',
  'What does the race report say about the cause of the temperature rise?',
];

const documentTitles = {
  'ENG-RPT-01.pdf': 'Lap 46 fuel-pump temperature, pressure and flow',
  'SPEC-B.pdf': 'Fuel-pump design comparison and Design B sourcing approval',
  'TP-B-01.pdf': 'Design B kit mounting inspection and leak test',
};

const stopWords = new Set('a an the is are was were to from for of on in and or by at it what which how does did do about when with'.split(' '));

function EvidenceCard({ row, query }) {
  const terms = new Set((query.toLowerCase().match(/[a-z0-9-]+/g) || []).filter(term => !stopWords.has(term)));
  const reference = row.DOC_NAME.replace(/\.pdf$/i, '');
  return <article className="evidence-card">
    <span className="engineering-reference">{reference}</span>
    <h4>{documentTitles[row.DOC_NAME] || 'Engineering document'}</h4>
    <p className="engineering-note">Source file: {row.DOC_NAME}</p>
    <small>Nearest retrieved passage</small><blockquote>{row.PASSAGE?.split(/([a-z0-9-]+)/i).map((word, i) =>
      terms.has(word.toLowerCase()) ? <mark key={i}>{word}</mark> : word)}</blockquote>
    <p className="engineering-note">Highlighted terms indicate textual matches. The passage is retrieved using semantic vector similarity.</p>
    <a className="source-document" href={'/api/engineering/documents/' + encodeURIComponent(row.DOC_NAME)}
      target="_blank" rel="noreferrer">View Source Document ↗</a>
  </article>;
}

export default function EngineeringEvidenceSearch() {
  const [why, setWhy] = useState(false);
  const [question, setQuestion] = useState('');
  const [query, setQuery] = useState('');
  const search = useData(() => apiFetch('/engineering/search?q=' + encodeURIComponent(query)), [query], { autoFetch: Boolean(query) });

  function submit(event) {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    if (text === query) search.refetch();
    else setQuery(text);
  }

  return <div className="engineering-desk">
    <section className="engineering-panel engineering-search">
      <p className="section-kicker">Report and simulations · Oracle AI Vector Search</p>
      <h2>Find the fuel-pump evidence</h2>
      <p>Search the engineering documents by meaning. The database retrieves the closest indexed passage even for broad or unrelated questions. Check whether it addresses your question and refine the search if needed.</p>
      <details>
        <summary>Suggested questions</summary>
        <div className="engineering-examples mt-2">
          {examples.map(example => <button key={example} type="button" onClick={() => setQuestion(example)}>{example}</button>)}
        </div>
      </details>
      <form onSubmit={submit}>
        <label>Search the engineering evidence
          <input value={question} maxLength={1000} placeholder="Ask about the fuel-pump investigation…" onChange={event => setQuestion(event.target.value)} />
        </label>
        <button className="btn-primary" disabled={!question.trim() || search.loading}>Search</button>
      </form>
      <div aria-live="polite" className="engineering-results">
        {!query ? <p>Choose an example or enter your own question.</p>
          : search.loading ? <p>Searching indexed documents…</p>
          : search.error ? <p role="alert">{search.error}</p>
          : search.data?.length ? search.data.map(row => <EvidenceCard key={row.DOC_NAME} row={row} query={query} />)
          : <p>No indexed engineering passages returned.</p>}
      </div>
      <ImportanceButton onClick={() => setWhy(true)} />
      <ImportanceModal open={why} onClose={() => setWhy(false)} content={IMPORTANCE_CONTENT.evidenceSearch} />
    </section>
  </div>;
}
