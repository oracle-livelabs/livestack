import { useState, useCallback } from 'react';
import { TrendingUp, Sparkles, Info } from 'lucide-react';
import { api } from '../utils/api';
import { useData } from '../hooks/useData';
import { useUser } from '../context/UserContext';
import { formatNumber, formatCurrency } from '../utils/format';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { FeatureBadge, SqlBlock, DiagramBox } from '../components/OracleInfoPanel';
import { RegisterOraclePanel } from '../context/OraclePanelContext';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

const SOURCE_CHANNEL_LABELS = {
  instagram: 'Instagram',
  tiktok: 'TikTok',
  twitter: 'Twitter',
  youtube: 'YouTube',
  threads: 'Threads',
};
const TEAM_LABELS = {
  '@asterion_assembly': 'Assembly Team',
  '@asterion_hydraulics': 'Hydraulics Team',
  '@asterion_circuit_logistics': 'Circuit Logistics',
  '@asterion_inspection': 'Inspection Team',
  '@asterion_instrumentation': 'Instrumentation Team',
  '@asterion_race_engineering': 'Race Engineering',
  '@asterion_track_support': 'Track Support',
  '@asterion_powertrain': 'Powertrain Team',
};
const REGION_LABELS = {
  TX: 'Texas',
  CA: 'California',
  OH: 'Ohio',
  IN: 'Indiana',
  AZ: 'Arizona',
  PA: 'Pennsylvania',
  WA: 'Washington',
};

function formatSourceChannel(platform) {
  return SOURCE_CHANNEL_LABELS[platform] || platform;
}

function formatSignalIntensity(flag) {
  if (flag === 'mega_viral') return 'Urgent';
  if (flag === 'viral') return 'High';
  if (flag === 'rising') return 'Emerging';
  return 'Baseline';
}

function formatRegion(region) {
  if (!region) return null;
  return REGION_LABELS[region] || region;
}

function getRecommendedAction(post) {
  const text = (post.POST_TEXT || '').toLowerCase();
  if (text.includes('substitute')) return 'Watch substitute items';
  if (post.MOMENTUM_FLAG === 'mega_viral') return 'Review allocation';
  if (post.MOMENTUM_FLAG === 'viral') return 'Check parts inventory';
  if (post.MOMENTUM_FLAG === 'rising') return 'Coordinate sourcing';
  return 'Monitor demand';
}

function getRecommendedActionReason(post) {
  const text = (post.POST_TEXT || '').toLowerCase();
  if (text.includes('substitute')) {
    return 'Recommended because the signal mentions substitute coverage, so sourcing teams should check compatible components before demand shifts.';
  }
  if (post.MOMENTUM_FLAG === 'mega_viral') {
    return 'Recommended because the signal is Urgent, which means allocation should be reviewed before demand outpaces available inventory.';
  }
  if (post.MOMENTUM_FLAG === 'viral') {
    return 'Recommended because the signal is High intensity, so inventory and fulfillment sites should be checked for near-term stock risk.';
  }
  if (post.MOMENTUM_FLAG === 'rising') {
    return 'Recommended because the signal is Emerging, so procurement and inventory teams can coordinate before the trend peaks.';
  }
  return 'Recommended because the signal is Baseline, so it should stay on the watchlist without immediate action.';
}

function SignalChip({ label, value, tone = 'neutral', title, showInfo = false }) {
  if (!value) return null;

  const toneClass = tone === 'action'
    ? 'border border-pine-soft tone-pine'
    : tone === 'region'
      ? 'border border-teal-soft tone-teal'
      : 'border border-[var(--color-border)]/50 text-[var(--color-text)]';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${toneClass}`}
      title={title || `${label}: ${value}`}
      aria-label={title || `${label}: ${value}`}
    >
      <span className="text-[var(--color-text-dim)]">{label}</span>
      <span>{value}</span>
      {showInfo && (
        <Info
          size={11}
          className="opacity-80"
          aria-hidden="true"
        />
      )}
    </span>
  );
}

function SignalContextChips({ post }) {
  const recommendedAction = getRecommendedAction(post);

  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <SignalChip label="Component category" value={post.PRODUCT_CATEGORY} />
      <SignalChip label="Region" value={formatRegion(post.DEMAND_REGION)} tone="region" />
      <SignalChip
        label="Recommended Action"
        value={recommendedAction}
        tone="action"
        title={getRecommendedActionReason(post)}
        showInfo
      />
    </div>
  );
}

function PostCard({ post }) {
  const handle = post.INFLUENCER_HANDLE;
  const metrics = [
    ['Communication channel', formatSourceChannel(post.PLATFORM)],
    ['Account', handle], ['Followers', post.FOLLOWER_COUNT], ['Influence score', post.INFLUENCE_SCORE],
    ['Likes', post.LIKES_COUNT], ['Shares', post.SHARES_COUNT], ['Comments', post.COMMENTS_COUNT],
    ['Views', post.VIEWS_COUNT], ['Sentiment score', post.SENTIMENT_SCORE],
  ];
  return <article className="glass-card p-4 space-y-2">
    <header className="flex flex-wrap justify-between items-baseline gap-2">
      <h4 className="font-semibold">{TEAM_LABELS[handle] || post.INFLUENCER_NAME || handle || 'Requesting team unavailable'}</h4>
      <span className="text-sm">Demand priority · {formatSignalIntensity(post.MOMENTUM_FLAG)}
        {post.VIRALITY_SCORE != null && ' · ' + post.VIRALITY_SCORE + '/100'}</span>
    </header>
    <p className="leading-relaxed">{post.POST_TEXT}</p>
    <SignalContextChips post={post} />
    <div className="flex flex-wrap gap-x-4 text-xs text-[var(--color-text-dim)]">
      {post.POSTED_AT && <time dateTime={post.POSTED_AT} title={post.POSTED_AT}>Recorded {new Date(post.POSTED_AT).toLocaleString()}</time>}
      {post.SIMILARITY_SCORE != null && <span>Semantic similarity · {(post.SIMILARITY_SCORE * 100).toFixed(1)}%</span>}
    </div>
    <details><summary>Signal details</summary>
      <dl className="demand-metrics">{metrics.map(([label,value]) => <div key={label}>
        <dt>{label}</dt><dd>{typeof value === 'number' ? value.toLocaleString() : value ?? 'Unavailable'}</dd>
      </div>)}</dl>
    </details>
  </article>;
}

// ── Vector Search Section ─────────────────────────────────────────────────────
function VectorSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [meta, setMeta] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(null);

  const EXAMPLE_QUERIES = [
    'fuel-pump mounting bracket',
    'replacement kit inventory',
    'fuel-pressure sensor',
    'mounting hardware availability',
    'pump assembly',
    'inspection tooling',
  ];

  const runSearch = useCallback(async (searchQuery) => {
    const q = searchQuery || query;
    if (searching || !q.trim()) return;
    setSearching(true);
    setError(null);
    try {
      const data = await api.social.search(q.trim(), 8);
      setResults(data.results || []);
      setMeta({ model: data.model, dimensions: data.dimensions, query: data.query });
    } catch (err) {
      setError(err.message);
      setResults([]);
    } finally {
      setSearching(false);
    }
  }, [query, searching]);

  return (
    <div className="glass-card p-5 border border-teal-soft social-vector-search-panel">
      <div className="flex items-center gap-2 mb-4">
        <Sparkles size={18} className="tone-teal social-vector-search-panel__spark" />
        <h3 className="social-vector-search-panel__title">Find Demand Patterns</h3>
      </div>

      <form className="demand-search" onSubmit={event => { event.preventDefault(); runSearch(); }}>
        <input aria-label="Find demand patterns" placeholder="Search for component demand or sourcing needs..."
          value={query} onChange={event => setQuery(event.target.value)} />
        <button className="engineering-primary" disabled={searching || !query.trim()}>{searching ? 'Searching…' : 'Search'}</button>
        {(results || query) && <button type="button" disabled={searching} onClick={() => {
          setQuery(''); setResults(null); setMeta(null); setError(null);
        }}>Clear</button>}
      </form>
      <details><summary>Suggested searches</summary>
        <div className="component-examples mt-2">{EXAMPLE_QUERIES.map(eq =>
          <button type="button" key={eq} disabled={searching} onClick={() => { setQuery(eq); runSearch(eq); }}>{eq}</button>)}</div>
      </details>

      {/* Error */}
      {error && (
        <div className="text-sm tone-red mt-2">Search error: {error}</div>
      )}

      {/* Results */}
      {results && !error && (
        <div className="mt-3">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs text-[var(--color-text-dim)]">
              {results.length} {results.length === 1 ? 'component' : 'components'} matched for "<span className="tone-teal">{meta?.query}</span>"
            </p>
            {meta && (
              <span className="text-[10px] text-[var(--color-text-dim)] font-mono">
                {meta.model} · {meta.dimensions}d · cosine
              </span>
            )}
          </div>
          {results.length === 0 ? (
            <p className="text-sm text-[var(--color-text-dim)]">No components matched the query vector.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {results.map((r, i) => (
                <article key={r.PRODUCT_ID} className="rounded border p-3 space-y-1">
                  <h4 className="font-semibold break-words">{i + 1}. {r.PRODUCT_NAME}</h4>
                  <p className="text-sm">{[r.BRAND_NAME, r.CATEGORY, formatCurrency(r.UNIT_PRICE)].filter(Boolean).join(' · ')}</p>
                  <p className="text-sm">Semantic similarity · {(r.SIMILARITY_SCORE * 100).toFixed(1)}%
                    {r.MENTION_COUNT != null && <span> · {r.MENTION_COUNT} {Number(r.MENTION_COUNT) === 1 ? 'mention' : 'mentions'}</span>}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SocialFeed() {
  const { currentUser } = useUser();
  return <DemandWorkspace key={currentUser?.USERNAME} currentUser={currentUser} />;
}

function DemandWorkspace({ currentUser }) {
  const [momentum, setMomentum] = useState('');
  const [platform, setPlatform] = useState('');
  const [influencer, setInfluencer] = useState('');
  const [page, setPage] = useState(1);
  const [postQuery, setPostQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [showImportance, setShowImportance] = useState(false);
  const search = useData(() => api.social.postSearch(submittedQuery), [submittedQuery], { autoFetch: Boolean(submittedQuery) });

  function clearFilters() {
    setMomentum('');
    setPlatform('');
    setInfluencer('');
    setPostQuery('');
    setSubmittedQuery('');
    setPage(1);
  }

  // Fetch all signal sources for dropdown filter
  const { data: influencerList } = useData(
    () => api.social.influencers(),
    [currentUser?.USERNAME]
  );
  const influencers = influencerList || [];

  // Refetch when user changes (VPD filters demand signals by region)
  const { data: postsData, loading, error: feedError } = useData(
    () => api.social.posts({ momentum, platform, page, limit: 15, ...(influencer && { influencer }) }),
    [momentum, platform, influencer, page, currentUser?.USERNAME]
  );


  const posts = submittedQuery ? (search.data?.posts || []).filter(post =>
    (!momentum || post.MOMENTUM_FLAG === momentum) && (!platform || post.PLATFORM === platform)
    && (!influencer || post.INFLUENCER_HANDLE === influencer)) : postsData?.posts || [];
  const busy = submittedQuery ? search.loading : loading;
  const error = submittedQuery ? search.error : feedError;
  const total = postsData?.total || 0;

  return (
    <div className="demand-workspace space-y-6 fade-in">

      {/* Register Oracle Internals into the right panel */}
      <RegisterOraclePanel title="Component Demand Sensing">
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2">What's Happening</p>
            <p className="text-[var(--color-text)] leading-relaxed">
              The <span className="tone-teal font-mono">vector search bar</span> embeds your query at runtime using <span className="tone-teal font-mono">VECTOR_EMBEDDING(ALL_MINILM_L12_V2)</span> —
              an ONNX model loaded directly into Oracle. It then computes <span className="tone-sienna font-mono">VECTOR_DISTANCE(COSINE)</span> against{' '}
              <span className="tone-pine">indexed component descriptions</span> and returns the top matches via an <span className="tone-plum font-mono">ANN index</span>
              (approximate nearest neighbor). No external API, no Python, no microservice — the entire embedding + search pipeline runs inside the database.
              The visible feed currently shows <span className="tone-pine">{formatNumber(total)} demand signals</span> from the seeded component demand sample, with{' '}
              <span className="tone-sienna">semantic matches</span> that connect source activity to components, categories, and regions.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <FeatureBadge label="VECTOR_EMBEDDING (ONNX)" color="cyan" />
            <FeatureBadge label="VECTOR_DISTANCE(COSINE)" color="cyan" />
            <FeatureBadge label="ANN Index (HNSW)" color="purple" />
            <FeatureBadge label="ALL_MINILM_L12_V2" color="green" />
            <FeatureBadge label="384-dim Vectors" color="blue" />
            <FeatureBadge label="FETCH APPROXIMATE" color="yellow" />
            <FeatureBadge label="Momentum Scoring" color="red" />
            <FeatureBadge label="product_embeddings" color="orange" />
            <FeatureBadge label="signal_embeddings" color="orange" />
          </div>
          <SqlBlock code={`-- Real-time vector semantic search for components
-- Embeds the demand-pattern query, then ranks the nearest product vectors
WITH ranked_products AS (
  SELECT p.product_id,
         p.product_name,
         p.category,
         p.unit_price,
         b.brand_name,
         VECTOR_DISTANCE(
           pe.embedding,
           VECTOR_EMBEDDING(
             ALL_MINILM_L12_V2
             USING 'fuel-pump mounting bracket' AS DATA
           ),
           COSINE
         ) AS distance
  FROM product_embeddings pe
  JOIN products p ON pe.product_id = p.product_id
  JOIN brands b ON p.brand_id = b.brand_id
)
SELECT product_id,
       product_name,
       category,
       unit_price,
       brand_name,
       ROUND(1 - distance, 4) AS similarity_score
FROM ranked_products
ORDER BY distance
FETCH FIRST 10 ROWS ONLY;`} />
          <div>
            <p className="text-[10px] font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2">Vector Search Pipeline</p>
            <div className="space-y-1.5">
              <DiagramBox label="User Query" sub="'fuel-pump mounting bracket'" color="#4F7D7B" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label="VECTOR_EMBEDDING" sub="ALL_MINILM_L12_V2 ONNX model · 384 dimensions" color="#4F7D7B" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label="VECTOR_DISTANCE(COSINE)" sub="Query vector vs indexed component descriptions" color="#AA643B" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label="ANN Index Scan" sub="FETCH APPROXIMATE FIRST K ROWS · 95% accuracy" color="#796087" />
              <div className="text-center text-[var(--color-text-dim)]">↓</div>
              <DiagramBox label="Ranked components" sub="Similarity score · component category · signal mentions" color="#4C825C" />
            </div>
            <p className="text-[10px] font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2 mt-4">Embedding Tables</p>
            <div className="space-y-1.5">
              <DiagramBox label="product_embeddings" sub="engineering components · 384-dim VECTOR · COSINE ANN index" color="#AA643B" />
              <DiagramBox label="signal_embeddings" sub="visible demand-signal sample · 384-dim VECTOR · COSINE ANN index" color="#AA643B" />
              <DiagramBox label="semantic_matches" sub="demand signal-product matches · vector method" color="#796087" />
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2">Virtual Private Database (VPD)</p>
            <p className="text-[var(--color-text)] leading-relaxed">
              <span className="tone-pine font-mono">DBMS_RLS</span> policies filter demand signals and source data
              based on the active user's role and region — applied transparently at the database kernel level.
              {currentUser?.ROLE === 'fulfillment_mgr' ? (
                <span className="tone-sienna"> Showing North American demand signals for your assigned US region (<strong>{currentUser.REGION}</strong>).</span>
              ) : (
                <span className="tone-pine"> Full access — all regions visible.</span>
              )}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              <FeatureBadge label="DBMS_RLS" color="green" />
              <FeatureBadge label="Row-Level Security" color="green" />
              <FeatureBadge label="Region Filtering" color="blue" />
            </div>
          </div>
        </div>
      </RegisterOraclePanel>

      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <TrendingUp className="text-[var(--color-accent)]" /> Component Demand Sensing
          </h2>
          <p className="text-sm text-[var(--color-text-dim)] mt-1">
            Review component demand signals and check where sourcing or inventory needs attention.
          </p>
        </div>
        <ImportanceButton inline onClick={() => setShowImportance(true)} />
      </div>

      <ImportanceModal
        open={showImportance}
        onClose={() => setShowImportance(false)}
        content={IMPORTANCE_CONTENT.socialFeed}
      />

      {/* ── Vector Search ── */}
      <VectorSearch />

      <section className="glass-card p-4 space-y-3">
        <h3 className="font-semibold">Engineering Demand Signals</h3>
        <p className="text-sm">All selected filters apply together. With a text search, filters narrow the top 20 semantic matches.</p>
        <div className="demand-filters">
          <div><label htmlFor="demand-priority">Demand priority</label><select id="demand-priority" value={momentum} onChange={e => { setMomentum(e.target.value); setPage(1); }}>
            <option value="">All priorities</option>
            {['mega_viral','viral','rising','normal'].map(value => <option key={value} value={value}>{formatSignalIntensity(value)}</option>)}
          </select></div>
          <div><label htmlFor="demand-channel">Communication channel</label><select id="demand-channel" value={platform} onChange={e => { setPlatform(e.target.value); setPage(1); }}>
            <option value="">All channels</option>
            {Object.entries(SOURCE_CHANNEL_LABELS).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
          </select></div>
          <div><label htmlFor="demand-team">Requesting team</label><select id="demand-team" value={influencer} onChange={e => { setInfluencer(e.target.value); setPage(1); }}>
            <option value="">All teams</option>
            {influencers.map(({ HANDLE }) => <option key={HANDLE} value={HANDLE}>{TEAM_LABELS[HANDLE] || HANDLE}</option>)}
          </select></div>
        </div>
        <form className="demand-search" onSubmit={e => {
          e.preventDefault();
          if (postQuery.trim() === submittedQuery) search.refetch();
          else setSubmittedQuery(postQuery.trim());
          setPage(1);
        }}>
          <input aria-label="Search demand signals" placeholder="Search demand signal text..." value={postQuery}
            onChange={e => setPostQuery(e.target.value)} />
          <button className="engineering-primary" disabled={!postQuery.trim() || search.loading}>Search signals</button>
          <button type="button" onClick={clearFilters}>Clear filters</button>
        </form>
      </section>
      {busy ? <p role="status">Loading demand signals…</p> : error ? <p role="alert">{error}</p> : <div className="space-y-3">
        {submittedQuery && search.data && <p className="text-sm">Semantic matches for “{search.data.query}” · {search.data.model} · {search.data.elapsed} ms</p>}
        {posts.length ? <><p className="text-sm">{formatNumber(submittedQuery ? posts.length : total)} visible demand {(submittedQuery ? posts.length : total) === 1 ? 'signal' : 'signals'}</p>
          {posts.map(post => <PostCard key={post.POST_ID} post={post} />)}</> :
          <p>No demand signals match the selected filters.</p>}
      </div>}
          {!submittedQuery && total > 15 && (
            <div className="flex items-center justify-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="btn-ghost">← Prev</button>
              <span className="text-sm text-[var(--color-text-dim)]">Page {page} of {Math.ceil(total / 15)}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(total / 15)} className="btn-ghost">Next →</button>
            </div>
          )}
    </div>
  );
}
