import { useEffect, useMemo, useRef, useState } from 'react';
import { Boxes, Database, Package, RefreshCw, Search, Tags } from 'lucide-react';
import { api } from '../utils/api';
import { formatDate, formatNumber } from '../utils/format';
import { useData } from '../hooks/useData';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

const PAGE_SIZE = 50;

function formatMomentumLabel(flag) {
  if (!flag) return 'Baseline';
  return String(flag)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function SignalCard({ signal }) {

  return (
    <article className="product-catalog-signal-card">
      <div className="product-catalog-signal-card__header">
        <div>
          <span className="product-catalog-signal-source">
            {signal.HANDLE ? `@${signal.HANDLE.replace(/^@+/, '')}` : 'Signal source'}
          </span>
          <span className="product-catalog-signal-date">{formatDate(signal.POSTED_AT)}</span>
        </div>
        <span className={`momentum-badge momentum-${signal.MOMENTUM_FLAG || 'normal'}`}>
          {formatMomentumLabel(signal.MOMENTUM_FLAG)}
        </span>
      </div>

      <p className="product-catalog-signal-text">{signal.POST_TEXT}</p>

      {signal.MENTION_TYPE && <small>{signal.MENTION_TYPE}</small>}
    </article>
  );
}

function CatalogStat({ icon: Icon, label, value, accent }) {
  return (
    <div className="product-catalog-stat">
      <span className="product-catalog-stat__icon" style={{ color: accent, background: `${accent}16` }}>
        <Icon size={18} aria-hidden="true" />
      </span>
      <span>
        <strong>{value}</strong>
        <span>{label}</span>
      </span>
    </div>
  );
}

function ProductDetail({ productId, onClose }) {
  const { data, loading, error } = useData(() => api.products.detail(productId), [productId]);
  const panel = useRef(null);
  useEffect(() => { panel.current?.focus(); }, [productId]);
  const product = data?.product;
  const inventory = data?.inventory || [];
  const signals = data?.socialMentions || [];

  return (
    <aside ref={panel} tabIndex={-1} className="product-catalog-detail" aria-label="Component details">
      <div className="product-catalog-detail__header">
        <div>
          <p className="section-kicker">Engineering Component Detail</p>
          <h3>{product?.PRODUCT_NAME || 'Loading component'}</h3>
        </div>
        <button type="button" className="btn-ghost text-xs" onClick={onClose}>Close</button>
      </div>

      {loading && <p className="text-sm text-[var(--color-text-dim)]">Loading component details...</p>}
      {error && <p className="text-sm tone-red">{error}</p>}

      {product && (
        <>
          <div className="catalog-part-summary"><div className="product-catalog-detail__image">
            {product.IMAGE_URL ? (
              <img src={product.IMAGE_URL} alt={product.PRODUCT_NAME} loading="lazy" />
            ) : (
              <div className="product-catalog-detail__image-placeholder">
                <Package size={28} aria-hidden="true" />
                <span>No catalog image</span>
              </div>
            )}
          </div>

          <div><div className="product-catalog-detail__meta">
            <span>{product.SKU}</span>
            <span>{product.CATEGORY}</span>
          </div>
          <p className="product-catalog-detail__description">{product.DESCRIPTION || 'Engineering component from the curated catalog.'}</p></div></div>

          <h4>Inventory by Location</h4>
          <div className="product-catalog-mini-table">
            {!inventory.length && <p>No inventory locations returned.</p>}
            {inventory.map((row) => (
              <div key={`${row.CENTER_ID}-${row.INVENTORY_ID}`}>
                <span>{row.CENTER_NAME}</span>
                <span>{formatNumber(row.QUANTITY_ON_HAND)} on hand · {formatNumber(row.QUANTITY_RESERVED)} reserved · <strong>{formatNumber(row.QUANTITY_ON_HAND - row.QUANTITY_RESERVED)} available</strong></span>
              </div>
            ))}
          </div>

          <h4>Linked engineering signals · all dates (top five)</h4>
          <div className="product-catalog-signal-list">
            {signals.slice(0, 5).map((signal) => (
              <SignalCard key={signal.POST_ID} signal={signal} />
            ))}
            {!signals.length && (
              <p className="product-catalog-signal-empty">No engineering signals are linked to this component yet.</p>
            )}
          </div>
        </>
      )}
    </aside>
  );
}

function BracketLookup() {
  const { data, loading, error, refetch } = useData(
    () => api.products.list({ search: 'SKU-100001' }), [],
  );
  const part = Array.isArray(data) && data.find(row => row.SKU === 'SKU-100001');
  return (
    <section className="engineering-panel">
      <h3>Bracket catalog lookup</h3>
      <p>Design B specifies the revised mounting bracket, BRACKET-B. Check the current catalog entry for SKU-100001.</p>
      <div aria-live="polite">
        {loading ? <p>Reading the catalog…</p>
          : error ? <p>The catalog request failed. Check the connection and retry.</p>
          : !part ? <p>No matching SKU was returned.</p>
          : <>
              <strong>{part.PRODUCT_NAME}</strong>
              <p>{part.SKU} · {part.CATEGORY}</p>
              {!/\bBRACKET-B\b/i.test(part.PRODUCT_NAME) && <p>The returned entry does not identify the expected bracket.</p>}
            </>}
      </div>
      <button type="button" onClick={refetch} disabled={loading}>Refresh catalog entry</button>
    </section>
  );
}

export default function ProductCatalog() {
  const [showBracket, setShowBracket] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [showImportance, setShowImportance] = useState(false);

  const params = useMemo(() => ({
    page,
    limit: PAGE_SIZE,
    ...(category && { category }),
    ...(search && { search }),
  }), [page, category, search]);

  const { data: productsData, loading, error, refetch } = useData(() => api.products.list(params), [params], { initialData: [] });
  const { data: categoriesData } = useData(() => api.products.categories(), [], { initialData: [] });
  const products = Array.isArray(productsData) ? productsData : [];
  const categories = Array.isArray(categoriesData) ? categoriesData : [];

  const catalogTotal = useMemo(
    () => categories.reduce((sum, row) => sum + Number(row.PRODUCT_COUNT || 0), 0),
    [categories],
  );
  const applySearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
    setSelectedProductId(null);
  };

  const selectCategory = (nextCategory) => {
    setCategory(nextCategory === category ? '' : nextCategory);
    setPage(1);
    setSelectedProductId(null);
  };

  return (
    <div className="space-y-5 fade-in">
      <section className="glass-card product-catalog-hero">
        <div>
          <p className="section-kicker">Curated Data Catalog</p>
          <h2>Engineering Component Catalog</h2>
          <p>
            Browse engineering components derived from the curated lakehouse export. Catalog, inventory,
            engineering signals and orders share the same component identifiers.
          </p>
        </div>
        <ImportanceButton onClick={() => setShowImportance(true)} />
        <div className="product-catalog-stats">
          <CatalogStat icon={Package} label="Catalog components" value={formatNumber(catalogTotal)} accent="#437C94" />
          <CatalogStat icon={Tags} label="Categories" value={formatNumber(categories.length)} accent="#AA643B" />
          <CatalogStat icon={Database} label="Source" value="Oracle Database" accent="#4F7D7B" />
        </div>
      </section>

      <details className="engineering-exploration" onToggle={event => setShowBracket(event.currentTarget.open)}>
        <summary>Inspect the sourcing bracket record</summary>
        {showBracket && <BracketLookup />}
      </details>

      <ImportanceModal
        open={showImportance}
        onClose={() => setShowImportance(false)}
        content={IMPORTANCE_CONTENT.productCatalog}
      />

      <section className="glass-card product-catalog-toolbar">
        <form onSubmit={applySearch} className="product-catalog-search">
          <Search size={16} aria-hidden="true" />
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            aria-label="Search components by name, SKU, category, or brand"
            placeholder="Search component name, SKU, category, or brand"
          />
          <button type="button" className="btn-ghost" onClick={() => { setSearchInput(''); setSearch(''); setCategory(''); setPage(1); setSelectedProductId(null); }}>Clear search</button>
          <button type="submit" className="btn-primary text-sm">Search</button>
        </form>
        <button type="button" className="btn-ghost text-sm" onClick={refetch}>
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </button>
      </section>

      <section className="product-catalog-layout">
        <div className="glass-card product-catalog-filter">
          <h3>Categories</h3>
          <button
            type="button"
            className={!category ? 'active' : ''}
            onClick={() => selectCategory('')}
          >
            <span>All Components</span>
            <strong>{formatNumber(catalogTotal)}</strong>
          </button>
          {categories.map((row) => (
            <button
              key={row.CATEGORY}
              type="button"
              className={category === row.CATEGORY ? 'active' : ''}
              onClick={() => selectCategory(row.CATEGORY)}
            >
              <span>{row.CATEGORY}</span>
              <strong>{formatNumber(row.PRODUCT_COUNT)}</strong>
            </button>
          ))}
        </div>

        <div className="glass-card product-catalog-table-shell">
          <div className="product-catalog-table-header">
            <div>
              <h3>{category || 'All Components'}</h3>
              <p>
                {loading ? "…" : formatNumber(products[0]?.FILTERED_COUNT ?? 0)} {Number(products[0]?.FILTERED_COUNT) === 1 ? 'component' : 'components'}
                {search ? ` matching "${search}"` : ''}
              </p>
            </div>
            <div className="product-catalog-pager">
              <button type="button" className="btn-ghost text-xs" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page}</span>
              <button type="button" className="btn-ghost text-xs" disabled={page * PAGE_SIZE >= (products[0]?.FILTERED_COUNT ?? 0)} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          </div>

          {loading && <p className="text-sm text-[var(--color-text-dim)]">Loading engineering components...</p>}
          {error && <p className="text-sm tone-red">{error}</p>}

          {!loading && !error && (
            <div className="product-catalog-table-wrap">
              <table className="product-catalog-table">
                <thead>
                  <tr>
                    <th>Component</th>
                    <th>SKU</th>
                    <th>Category</th>
                    <th>Brand</th>
                    <th>On-hand units</th>
                    <th>Signals · latest 7 data days</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr
                      key={product.PRODUCT_ID}
                      className={selectedProductId === product.PRODUCT_ID ? 'is-selected' : ''}
                      onClick={() => setSelectedProductId(product.PRODUCT_ID)}
                    >
                      <td>
                        <span className="product-catalog-name">
                          <Boxes size={14} aria-hidden="true" />
                          <button type="button" className="text-left underline" onClick={() => setSelectedProductId(product.PRODUCT_ID)}>{product.PRODUCT_NAME}</button>
                        </span>
                      </td>
                      <td>{product.SKU}</td>
                      <td>{product.CATEGORY}</td>
                      <td>{product.BRAND_NAME}</td>
                      <td>{formatNumber(product.TOTAL_CAPACITY || 0)}</td>
                      <td>{formatNumber(product.SOCIAL_MENTIONS_7D || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!products.length && <p className="text-sm text-center text-[var(--color-text-dim)] py-8">No components match the current filters.</p>}
            </div>
          )}
        </div>

        {selectedProductId && (
          <ProductDetail productId={selectedProductId} onClose={() => setSelectedProductId(null)} />
        )}
      </section>
    </div>
  );
}
