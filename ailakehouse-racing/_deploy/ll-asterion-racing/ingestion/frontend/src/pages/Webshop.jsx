import { useEffect, useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Search, Upload, X } from 'lucide-react';
import { api } from '../utils/api';
import { formatNumber } from '../utils/format';
import { convertPngToJpegFile } from '../utils/imageFiles';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { SqlBlock } from '../components/OracleInfoPanel';
import { RegisterOraclePanel } from '../context/OraclePanelContext';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

const PAGE_SIZE = 16;
const examples = [
  'Find a component that secures the fuel pump to the Design B mount.',
  'Find a temperature probe for measuring fuel-pump temperature during a race simulation.',
  'Find an inspection gauge for checking the installed mounting bracket.',
  'Find an adapter for connecting the fuel supply line to the pump inlet.',
];

function ComponentCard({ component, showImage, onSample }) {
  return <article className="component-record">
    <header><code>{component.sku}</code><span>{component.category}</span></header>
    <h3>{component.productName}</h3>
    {showImage && component.imageUrl && <img src={component.imageUrl} alt={component.productName} loading="lazy" />}
    {showImage && component.imageUrl && <div><small>Illustrative demonstration image</small>
      <div className="component-examples"><a download href={component.imageUrl}>Download JPEG</a>
        <button type="button" onClick={() => onSample(component)}>Try a sample image</button></div></div>}
    <p>{component.description || 'Engineering function unavailable.'}</p>
    <footer>
      <strong>{component.inventoryReported === false || component.totalInventory == null
        ? 'On-hand quantity unavailable' : component.totalInventory.toLocaleString() + ' units on hand'}</strong>
      {component.textSimilarity != null && <span>Text cosine similarity {component.textSimilarity.toFixed(3)}</span>}
      {component.imageSimilarity != null && <span>Image cosine similarity {component.imageSimilarity.toFixed(3)}</span>}
    </footer>
  </article>;
}

export default function Webshop() {
  const [queryInput, setQueryInput] = useState('');
  const [request, setRequest] = useState({ text: '', offset: 0, illustrated: true });
  const { text: query, offset } = request;
  const [hasMore, setHasMore] = useState(false);
  const [sample, setSample] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [imageSearch, setImageSearch] = useState(null);
  const [status, setStatus] = useState(null);
  const [statusError, setStatusError] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [error, setError] = useState('');
  const [showSearchImportance, setShowSearchImportance] = useState(false);
  const version = useRef(0);
  const filePicker = useRef(null);

  useEffect(() => {
    let isMounted = true;
    api.webshop.status()
      .then((data) => {
        if (isMounted) setStatus(data);
      })
      .catch((err) => {
        if (isMounted) setStatusError(err.message);
      });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => () => {
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  }, [imagePreviewUrl]);

  useEffect(() => {
    let isMounted = true;
    const id = ++version.current;
    async function runSearch() {
      setLoading(true);
      setError('');
      try {
        const data = await api.webshop.search(query, PAGE_SIZE, offset, request.illustrated);
        if (!isMounted || id !== version.current) return;
        if (!query && !offset) setSample(data.results?.find(row => row.imageUrl) || null);
        setHasMore(Boolean(data.hasMore));
        setResults(data.results || []);
        setStatus((current) => ({
          ...(current || {}),
          indexedImages: data.index?.indexed ?? current?.indexedImages,
          imageModel: data.models?.image || current?.imageModel,
          imageTextModel: data.models?.imageText || current?.imageTextModel,
          catalogTextModel: data.models?.catalogText || current?.catalogTextModel,
        }));
      } catch (err) {
        if (isMounted && id === version.current) setError(err.message);
      } finally {
        if (isMounted && id === version.current) setLoading(false);
      }
    }
    runSearch();
    return () => { isMounted = false; };
  }, [request]);

  function searchCatalog(text, offset = 0, illustrated = false) {
    setQueryInput(text);
    setImageSearch(null);
    setHasMore(false);
    setRequest({ text, offset, illustrated });
  }

  const selectImage = (event) => {
    const file = event.target.files?.[0] || null;
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setError('');

    if (!file) {
      setImageFile(null);
      setImagePreviewUrl('');
      return;
    }

    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      setImageFile(null);
      setImagePreviewUrl('');
      setError('Upload a JPG or PNG image.');
      return;
    }

    setImageFile(file);
    setImagePreviewUrl(URL.createObjectURL(file));
  };

  const clearImage = () => {
    if (filePicker.current) filePicker.current.value = '';
    if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    setImageFile(null);
    setImagePreviewUrl('');
  };

  const runImageSearch = async (sample = null) => {
    if ((!sample && !imageFile) || imageLoading) return;
    const id = ++version.current;
    setImageLoading(true);
    setLoading(true);
    setError('');
    try {
      let file = imageFile;
      if (sample) {
        const response = await fetch(sample.imageUrl);
        if (!response.ok) throw new Error('The sample JPEG could not be loaded.');
        file = new File([await response.blob()], sample.imageFilename, { type: 'image/jpeg' });
        setImageFile(file);
        setImagePreviewUrl(URL.createObjectURL(file));
      }
      const searchableImage = await convertPngToJpegFile(file, 'component-image');
      const data = await api.webshop.imageSearch(searchableImage, PAGE_SIZE);
      if (id !== version.current) return;
      setResults(data.results || []);
      setHasMore(false);
      setQueryInput('');
      setImageSearch({ ...data.upload, lakehouse: data.lakehouse || null, warning: data.warning || null });
      setStatus((current) => ({
        ...(current || {}),
        indexedImages: data.index?.indexed ?? current?.indexedImages,
        imageModel: data.models?.image || current?.imageModel,
        uploadStorage: 'vm',
      }));
    } catch (err) {
      if (id === version.current) setError(err.message);
    } finally {
      setImageLoading(false);
      if (id === version.current) setLoading(false);
    }
  };

  return (
    <div className="webshop-page fade-in">
      <RegisterOraclePanel title="Engineering Component Discovery">
        <div className="space-y-3">
          <p>Oracle embeds each component’s name, category and engineering description. The search service embeds your
            question using {status?.catalogTextModel || 'all-minilm-l12-v2'} and Oracle AI Vector Search compares it
            with catalog vectors using cosine distance. Smaller distances indicate closer matches.</p>
          <SqlBlock code={`SELECT p.sku, p.product_name,
       1 - VECTOR_DISTANCE(pe.embedding, TO_VECTOR(:queryVector), COSINE) AS text_similarity
FROM products p JOIN product_embeddings pe ON pe.product_id = p.product_id
WHERE p.is_active = 1 AND LOWER(pe.embedding_model) = :embeddingModel
ORDER BY CASE WHEN REGEXP_LIKE(pe.embedding_text, :designPattern, 'i') THEN 0 ELSE 1 END,
         VECTOR_DISTANCE(pe.embedding, TO_VECTOR(:queryVector), COSINE), p.product_id
FETCH FIRST :topK ROWS ONLY`} />
          <p>Image search compares photograph embeddings separately. Use the measured text or image similarity for the search you performed.</p>
        </div>
      </RegisterOraclePanel>

      <section className="glass-card webshop-discovery-panel" aria-label="Engineering component discovery">
        <div className="webshop-discovery-panel__header">
          <div>
            <h2>Engineering Component Discovery</h2>
          </div>
          <ImportanceButton onClick={() => setShowSearchImportance(true)} />
        </div>

        <ImportanceModal
          open={showSearchImportance}
          onClose={() => setShowSearchImportance(false)}
          content={IMPORTANCE_CONTENT.webshop}
        />

        <div className="webshop-discovery-grid">
          <div className="webshop-discovery-option">
            <div className="webshop-discovery-option__heading">
              <Search size={18} aria-hidden="true" />
              <div>
                <p>Semantic search</p>
                <h3>Find engineering parts by function</h3>
              </div>
            </div>
            <p>Named designs take priority when present in the indexed description. Within each group, results are ordered by vector similarity.</p>
            <form className="webshop-search" onSubmit={event => { event.preventDefault(); searchCatalog(queryInput.trim()); }}>
              <Search size={18} aria-hidden="true" />
              <input
                value={queryInput}
                onChange={(event) => setQueryInput(event.target.value)}
                aria-label="Search by engineering function"
                placeholder="Describe the component you need..."
              />
              <button type="submit" className="btn-primary text-sm" disabled={loading}>
                {loading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Search size={15} aria-hidden="true" />}
                Search
              </button>
            </form>
            <details className="component-suggestions">
              <summary>Suggested searches</summary>
              <div className="component-examples">{examples.map(text =>
                <button type="button" key={text} disabled={imageLoading} onClick={() => searchCatalog(text)}>{text}</button>)}</div>
            </details>
          </div>

          <div className="webshop-discovery-option">
            <div className="webshop-discovery-option__heading">
              <ImageIcon size={18} aria-hidden="true" />
              <div>
                <p>Visual Search</p>
                <h3>Find components by photograph</h3>
              </div>
            </div>
            {!status?.imageRootAvailable ? <p>{status?.imageRootAvailable === false ? 'No registered component photographs are available. Register racing images to enable visual search and index refresh.' : statusError ? 'Could not check image registration: ' + statusError : 'Checking image registration…'}</p> : <div className="webshop-image-search__controls">
              <p>Upload a component photo or try a registered sample. Compare the closest matches below.</p>
              {sample && <button type="button" className="btn-ghost" disabled={imageLoading || loading} onClick={() => runImageSearch(sample)}>Try a sample image · {sample.sku}</button>}
              <label className="webshop-image-picker">
                <input ref={filePicker} type="file" accept="image/jpeg,image/png" onChange={selectImage} />
                <span>
                  <Upload size={16} aria-hidden="true" />
                  {imageFile ? imageFile.name : 'Upload JPG or PNG'}
                </span>
              </label>
              {imagePreviewUrl && (
                <div className="webshop-image-preview">
                  <img src={imagePreviewUrl} alt="Uploaded search preview" />
                  <button type="button" className="webshop-icon-button" onClick={clearImage} aria-label="Remove uploaded image">
                    <X size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              <button type="button" className="btn-primary text-sm" onClick={() => runImageSearch()} disabled={!imageFile || imageLoading}>
                {imageLoading ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <ImageIcon size={15} aria-hidden="true" />}
                Find Similar
              </button>
            </div>}
          </div>
        </div>
      </section>

      <section aria-label="Component search results">
        <div className="webshop-results-shell">
          <div className="webshop-results-header">
            <div>
              <h3>{imageSearch ? 'Visual matches for uploaded image' : query ? `Results for "${query}"` : request.illustrated ? 'Illustrated components' : 'All components'}</h3>
              <p>
                {loading ? 'Searching...' : imageSearch || query ? `${results.length} ranked matches · up to ${PAGE_SIZE}` : `${results.length ? offset + 1 : 0}–${offset + results.length} of ${(request.illustrated ? results.length : status?.productCount) ?? '—'} active components`}
                {status?.indexedImages != null ? ` · ${formatNumber(status.indexedImages)} visual embeddings` : ''}
              </p>
            </div>
            <div className="component-examples">
              <button disabled={imageLoading} onClick={() => searchCatalog('', 0, true)}>Illustrated components</button>
              <button onClick={() => searchCatalog('')} disabled={imageLoading}>All components</button>
              <button onClick={() => { clearImage(); searchCatalog('', 0, true); }} disabled={imageLoading}>Clear search</button>
            </div>
          </div>

          {error && <p role="alert" className="webshop-error">{error}</p>}

          {!loading && !error && <div className="component-record-grid">
            {results.map((product) => (
              <ComponentCard key={product.productId} component={product} onSample={runImageSearch} showImage={status?.imageRootAvailable} />
            ))}
          </div>}
          <nav aria-label="Catalog navigation" className="component-examples">
            {query || imageSearch ? <button type="button" onClick={() => searchCatalog('')}>Browse all components</button> : <>
              <button type="button" disabled={!offset || loading} onClick={() => searchCatalog('', offset - PAGE_SIZE)}>Previous</button>
              <button type="button" disabled={!hasMore || loading} onClick={() => searchCatalog('', offset + PAGE_SIZE)}>Next</button>
            </>}
          </nav>

          {!loading && !error && !results.length && (
            <p className="webshop-empty">
              {query ? 'No matching components returned.' : 'No components returned.'}
            </p>
          )}
        </div>

      </section>
    </div>
  );
}
