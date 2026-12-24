import { useState, useEffect, useCallback, useRef } from 'react';
import { Activity, RefreshCw, X, Package, MapPin, MessageSquare, ChevronRight, Search } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
  MapContainer, TileLayer, CircleMarker, Tooltip as LeafletTooltip, useMap,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { api } from '../utils/api';
import { useData } from '../hooks/useData';
import { formatNumber, getMomentumColor } from '../utils/format';
import ImportanceModal, { ImportanceButton } from '../components/ImportanceModal';
import { SqlBlock } from '../components/OracleInfoPanel';
import { RegisterOraclePanel } from '../context/OraclePanelContext';
import { IMPORTANCE_CONTENT } from '../content/importanceContent';

function StatCard({ iconClass, label, value, subValue, color = 'var(--color-accent)', trend }) {
  return (
    <div className="stat-card dashboard-stat-card">
      <div className="flex items-start justify-between">
        <div className="dashboard-stat-card__icon" style={{ background: `${color}18`, color }}>
          <span className={`${iconClass} oj-fwk-icon`} aria-hidden="true" />
        </div>
        {trend && (
          <span className={`text-xs font-medium ${trend > 0 ? 'tone-pine' : 'tone-red'}`}>
            {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}%
          </span>
        )}
      </div>
      <div className="dashboard-stat-card__copy">
        <p className="dashboard-stat-card__value">{value}</p>
        <p className="dashboard-stat-card__label">{label}</p>
      </div>
      {subValue && <p className="dashboard-stat-card__meta">{subValue}</p>}
    </div>
  );
}

function getFulfillmentStatusStyle(status) {
  switch (status) {
    case 'constrained':
      return { color: '#C74634', background: 'rgba(199,70,52,0.12)', border: 'rgba(199,70,52,0.35)' };
    case 'limited':
      return { color: '#AA643B', background: 'rgba(170,100,59,0.12)', border: 'rgba(170,100,59,0.35)' };
    case 'watch':
      return { color: '#A36472', background: 'rgba(163,100,114,0.12)', border: 'rgba(163,100,114,0.35)' };
    case 'ready':
      return { color: '#4C825C', background: 'rgba(76,130,92,0.12)', border: 'rgba(76,130,92,0.35)' };
    default:
      return { color: 'var(--color-text-dim)', background: 'var(--color-surface)', border: 'var(--color-border)' };
  }
}

function formatStatus(status) {
  if (!status) return 'Unknown';
  return status.replace('_', ' ');
}

function ProductSiteMapBounds({ points }) {
  const map = useMap();

  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lon], 5);
      return;
    }
    map.fitBounds(points.map((point) => [point.lat, point.lon]), { padding: [28, 28], maxZoom: 6 });
  }, [map, points]);

  return null;
}

function ProductSiteMiniMap({ inventory }) {
  const points = (inventory || [])
    .map((site) => {
      const lat = Number(site.LATITUDE);
      const lon = Number(site.LONGITUDE);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
      const available = Number(site.QUANTITY_ON_HAND || 0) - Number(site.QUANTITY_RESERVED || 0);
      return { ...site, lat, lon, available };
    })
    .filter(Boolean);

  if (!points.length) return null;

  const markerColor = (available) => {
    if (available <= 20) return '#C74634';
    if (available <= 75) return '#AA643B';
    return '#4C825C';
  };

  return (
    <div>
      <h4 className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
        <MapPin size={12} /> Site Location Map
      </h4>
      <div
        className="overflow-hidden rounded-xl"
        style={{ border: '1px solid var(--color-border)', background: 'var(--color-surface)' }}
      >
        <MapContainer
          center={[39.5, -98.35]}
          zoom={4}
          scrollWheelZoom={false}
          style={{ height: 180, width: '100%' }}
          className="z-0"
        >
          <ProductSiteMapBounds points={points} />
          <TileLayer
            attribution=""
            url="https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          />
          {points.map((site) => {
            const color = markerColor(site.available);
            return (
              <CircleMarker
                key={site.CENTER_ID}
                center={[site.lat, site.lon]}
                radius={6}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.82,
                  weight: 2,
                }}
              >
                <LeafletTooltip direction="top" offset={[0, -8]} opacity={0.95}>
                  <div className="text-xs">
                    <div className="font-semibold">{site.CENTER_NAME}</div>
                    <div>{site.CITY}, {site.STATE_PROVINCE}</div>
                    <div>{formatNumber(site.available)} net available</div>
                  </div>
                </LeafletTooltip>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-[var(--color-text-dim)]">
        <span><span className="inline-block h-2 w-2 rounded-full mr-1" style={{ background: '#4C825C' }} />Ready</span>
        <span><span className="inline-block h-2 w-2 rounded-full mr-1" style={{ background: '#AA643B' }} />Limited</span>
        <span><span className="inline-block h-2 w-2 rounded-full mr-1" style={{ background: '#C74634' }} />Low</span>
      </div>
    </div>
  );
}

/* ─── Product Detail Modal ────────────────────────────────────────────── */
function ProductDetailModal({ productId, onClose }) {
  const { data, loading, error } = useData(() => api.products.detail(productId), [productId]);
  const { data: duality, loading: loadingDuality } = useData(() => api.products.duality(productId), [productId]);
  const [tab, setTab] = useState('details'); // 'details' | 'json'
  const [copied, setCopied] = useState(false);

  // Close on Escape or backdrop click
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  const copyJson = useCallback(() => {
    if (duality?.document) {
      navigator.clipboard.writeText(JSON.stringify(duality.document, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [duality]);

  const product = data?.product;
  const inventory = data?.inventory || [];
  const mentions = data?.socialMentions || [];

  const totalOnHand = inventory.reduce((sum, r) => sum + (r.QUANTITY_ON_HAND || 0), 0);
  const totalReserved = inventory.reduce((sum, r) => sum + (r.QUANTITY_RESERVED || 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(49,45,42,0.7)', backdropFilter: 'blur(4px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="glass-card w-full max-w-3xl max-h-[85vh] overflow-y-auto"
        style={{ border: '1px solid var(--color-border)', borderRadius: 16 }}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between p-5 border-b border-[var(--color-border)]">
          {loading ? (
            <div className="space-y-2">
              <div className="h-5 w-48 rounded bg-[var(--color-surface-hover)] animate-pulse" />
              <div className="h-3 w-32 rounded bg-[var(--color-surface-hover)] animate-pulse" />
            </div>
          ) : product ? (
            <div className="flex items-start gap-4 min-w-0">
              <div
                className="flex h-20 w-20 flex-shrink-0 items-center justify-center overflow-hidden rounded-lg"
                style={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
              >
                {product.IMAGE_URL ? (
                  <img
                    src={product.IMAGE_URL}
                    alt={product.PRODUCT_NAME}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <Package size={24} className="text-[var(--color-text-dim)]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold">{product.PRODUCT_NAME}</h3>
                  {product.PEAK_MOMENTUM && (
                    <span className={`momentum-badge momentum-${product.PEAK_MOMENTUM}`} title={SIGNAL_INTENSITY_HELP}>
                      {formatSignalIntensity(product.PEAK_MOMENTUM)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 mt-1 text-sm text-[var(--color-text-dim)]">
                  <span>{product.BRAND_NAME}</span>
                  <span>·</span>
                  <span>{product.CATEGORY}</span>

                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm tone-red">{error || 'Failed to load component'}</p>
          )}
          <button aria-label="Close component details" onClick={onClose} className="btn-ghost p-1.5 ml-4 flex-shrink-0">
            <X size={16} />
          </button>
        </div>

        {/* View toggle tabs */}
        {!loading && product && (
          <div className="flex items-center gap-1 px-5 pt-3 pb-0">
            <button onClick={() => setTab('details')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={tab === 'details' ? {
                background: 'rgba(67,124,148,0.15)', border: '1px solid rgba(67,124,148,0.4)', color: '#437C94'
              } : {
                background: 'transparent', border: '1px solid transparent', color: 'var(--color-text-dim)'
              }}>
              <Package size={12} /> Details
            </button>
            <button onClick={() => setTab('json')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
              style={tab === 'json' ? {
                background: 'rgba(170,100,59,0.15)', border: '1px solid rgba(170,100,59,0.4)', color: '#AA643B'
              } : {
                background: 'transparent', border: '1px solid transparent', color: 'var(--color-text-dim)'
              }}>
              <Activity size={12} /> JSON Duality View
            </button>
            <span className="text-[10px] text-[var(--color-text-dim)] ml-2 hidden sm:inline">
              Same data — two interfaces
            </span>
          </div>
        )}

        {!loading && product && tab === 'details' && (
          <div className="p-5 space-y-5">
            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-card p-3 text-center" style={{ background: 'rgba(76,130,92,0.05)', borderColor: 'rgba(76,130,92,0.2)' }}>
                <p className="text-lg font-bold tone-pine">{formatNumber(totalOnHand - totalReserved)}</p>
                <p className="text-[10px] text-[var(--color-text-dim)]">Available Units</p>
              </div>
              <div className="glass-card p-3 text-center" style={{ background: 'rgba(170,100,59,0.05)', borderColor: 'rgba(170,100,59,0.2)' }}>
                <p className="text-lg font-bold tone-sienna">{formatNumber(totalReserved)}</p>
                <p className="text-[10px] text-[var(--color-text-dim)]">Reserved Units</p>
              </div>
              <div className="glass-card p-3 text-center" style={{ background: 'rgba(67,124,148,0.05)', borderColor: 'rgba(67,124,148,0.2)' }}>
                <p className="text-lg font-bold tone-ocean">{formatNumber(mentions.length)}</p>
                <p className="text-[10px] text-[var(--color-text-dim)]">Signal Mentions</p>
              </div>
            </div>

            <ProductSiteMiniMap inventory={inventory} />

            {/* Inventory Breakdown */}
            {inventory.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <MapPin size={12} /> Inventory by Fulfillment Site
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[10px] text-[var(--color-text-dim)] uppercase tracking-wider border-b border-[var(--color-border)]">
                        <th className="text-left py-2 px-2">Center</th>
                        <th className="text-left py-2 px-2">Location</th>
                        <th className="text-left py-2 px-2">Type</th>
                        <th className="text-right py-2 px-2">On Hand</th>
                        <th className="text-right py-2 px-2">Reserved Units</th>
                        <th className="text-right py-2 px-2">Net Available</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventory.map((inv, i) => {
                        const available = (inv.QUANTITY_ON_HAND || 0) - (inv.QUANTITY_RESERVED || 0);
                        const isLow = available < 20;
                        return (
                          <tr key={i} className="border-b border-[var(--color-border)]/30 hover:bg-[var(--color-surface-hover)]">
                            <td className="py-2 px-2 font-medium">{inv.CENTER_NAME}</td>
                            <td className="py-2 px-2 text-[var(--color-text-dim)]">{inv.CITY}, {inv.STATE_PROVINCE}</td>
                            <td className="py-2 px-2">
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-medium"
                                style={{
                                  background: inv.CENTER_TYPE === 'distribution' ? 'rgba(67,124,148,0.15)' :
                                              inv.CENTER_TYPE === 'warehouse' ? 'rgba(76,130,92,0.15)' : 'rgba(170,100,59,0.15)',
                                  color: inv.CENTER_TYPE === 'distribution' ? '#437C94' :
                                         inv.CENTER_TYPE === 'warehouse' ? '#4C825C' : '#AA643B',
                                }}>
                                {inv.CENTER_TYPE}
                              </span>
                            </td>
                            <td className="py-2 px-2 text-right">{formatNumber(inv.QUANTITY_ON_HAND)}</td>
                            <td className="py-2 px-2 text-right tone-sienna">{formatNumber(inv.QUANTITY_RESERVED)}</td>
                            <td className={`py-2 px-2 text-right font-medium ${isLow ? 'tone-red' : 'tone-pine'}`}>
                              {formatNumber(available)}{isLow ? ' ⚠' : ''}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Signal Mentions */}
            {mentions.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold text-[var(--color-text-dim)] uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <MessageSquare size={12} /> Linked engineering signals
                </h4>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {mentions.map((m, i) => (
                    <div key={i} className="p-3 rounded-lg text-xs" style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid var(--color-border)' }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-[var(--color-accent)]">{m.HANDLE?.replace(/^@+/, '@') || 'Unknown source'}</span>
                        <div className="flex items-center gap-2">
                          {m.MOMENTUM_FLAG && (
                            <span className={`momentum-badge momentum-${m.MOMENTUM_FLAG}`} style={{ fontSize: 9 }}>
                              {formatSignalIntensity(m.MOMENTUM_FLAG)}
                            </span>
                          )}
                          <span className="font-mono text-[10px]" style={{ color: getMomentumColor(m.MOMENTUM_FLAG) }}>
                            {m.VIRALITY_SCORE?.toFixed(1)}
                          </span>
                        </div>
                      </div>
                      {m.POST_TEXT && (
                        <details><summary>Read source observation</summary><p>{m.POST_TEXT}</p></details>
                      )}
                      {m.MENTION_TYPE && (
                        <span className="text-[9px] tone-plum mt-1 inline-block">{m.MENTION_TYPE}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {inventory.length === 0 && mentions.length === 0 && (
              <p className="text-sm text-[var(--color-text-dim)] text-center py-4">No detailed data available for this component.</p>
            )}
          </div>
        )}

        {/* JSON Duality View Tab */}
        {!loading && product && tab === 'json' && (
          <div className="p-5 space-y-4">
            {loadingDuality ? (
              <div className="flex items-center gap-2 text-sm text-[var(--color-text-dim)] py-8 justify-center">
                <RefreshCw size={14} className="animate-spin" /> Querying duality view…
              </div>
            ) : duality?.document ? (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[#AA643B]/10 text-[#AA643B] border border-[#AA643B]/30 font-mono">
                    {duality.source}
                  </span>
                  <button onClick={copyJson}
                    className="flex items-center gap-1 text-[10px] px-2 py-1 rounded border border-[var(--color-border)] hover:border-[#AA643B]/50 text-[var(--color-text-dim)] hover:text-[#AA643B] transition-colors">
                    {copied ? <span className="tone-pine">✓ Copied</span> : 'Copy JSON'}
                  </button>
                </div>

                <div className="rounded-lg p-3 text-xs leading-relaxed" style={{ background: 'rgba(170,100,59,0.06)', border: '1px dashed rgba(170,100,59,0.3)' }}>
                  <span className="text-[#AA643B] font-semibold">Component inventory document</span>
                  <span className="text-[var(--color-text-dim)]"> · The source label identifies how Oracle returned this document.</span>
                </div>

                <div className="dashboard-duality-json-panel">
                  <div className="dashboard-duality-json-panel__header">
                    <span className="dashboard-duality-json-panel__title">JSON Document</span>
                    <span className="text-[10px] text-[var(--color-text-dim)] font-mono">
                      {duality.document.inventory?.length || 0} service locations
                    </span>
                  </div>
                  <pre className="dashboard-duality-json-panel__body">
{JSON.stringify(duality.document, null, 2)}
                  </pre>
                </div>
              </>
            ) : (
              <p className="text-sm text-[var(--color-text-dim)] text-center py-8">Unable to load duality view data</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Watched Products Table ───────────────────────────────────────────── */
function TooltipHeader({ className, label, help }) {
  return (
    <th scope="col" className={`${className} cursor-help`} title={help} aria-label={`${label}. ${help}`}>
      <span className="underline decoration-dotted underline-offset-4">{label}</span>
    </th>
  );
}

function TrendingTable({ products, onSelect, selectedId, search }) {
  if (!products?.length) return <p className="text-sm text-[var(--color-text-dim)]">No matching supply records</p>;

  return (
    <div className="overflow-x-auto">
      <table className="supply-results w-full text-sm">
        <thead>
          <tr className="text-[11px] text-[var(--color-text-dim)] uppercase tracking-wider border-b border-[var(--color-border)]">
            <TooltipHeader className="text-left py-2 px-3" label="Component" help={WATCHED_COLUMN_HELP.product} />
            <TooltipHeader className="text-left py-2 px-3" label="Demand Region" help={WATCHED_COLUMN_HELP.demandRegion} />
            <TooltipHeader className="text-left py-2 px-3" label="Nearest Site" help={WATCHED_COLUMN_HELP.nearestSite} />
            <TooltipHeader className="text-right py-2 px-3" label="Inventory" help={WATCHED_COLUMN_HELP.inventory} />
            <TooltipHeader className="text-right py-2 px-3" label="Graph Reach" help={WATCHED_COLUMN_HELP.graphReach} />
            <TooltipHeader className="text-right py-2 px-3" label="Action Score" help={WATCHED_COLUMN_HELP.actionScore} />
            <TooltipHeader className="text-center py-2 px-3" label="Signal Intensity" help={WATCHED_COLUMN_HELP.signalIntensity} />
            <th className="py-2 px-2 w-6" />
          </tr>
        </thead>
        <tbody>
          {products.map((p, i) => {
            const isSelected = selectedId === p.PRODUCT_ID;
            return (
              <tr
                key={p.PRODUCT_ID || i}
                onClick={() => onSelect(p.PRODUCT_ID)}
                className="border-b border-[var(--color-border)]/30 hover:bg-[var(--color-surface-hover)] transition-colors cursor-pointer"
                style={isSelected ? { background: 'rgba(199,70,52,0.12)', borderColor: 'rgba(199,70,52,0.3)' } : {}}
              >
                <td className="py-2.5 px-3">
                  <div className="font-medium">{p.PRODUCT_NAME}</div>
                  {search && [p.SKU, p.PRODUCT_NAME].some(value => value?.toLowerCase() === search.toLowerCase()) && <small>Exact match</small>}
                  <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[var(--color-text-dim)]">
                    <span>{p.BRAND_NAME}</span>
                    <span>{p.CATEGORY}</span>
                    {p.SEMANTIC_SCORE != null && <span className="font-mono tone-teal">Similarity {Math.round(p.SEMANTIC_SCORE * 100)}%</span>}
                    {p.IMAGE_SIMILARITY != null && <span className="font-mono tone-sienna">Visual {Math.round(p.IMAGE_SIMILARITY * 100)}%</span>}
                  </div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-medium">{p.HOT_REGION || '—'}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--color-text-dim)]">
                    {formatNumber(p.PREDICTED_DEMAND)} forecast · {Number(p.SOCIAL_FACTOR || 1).toFixed(2)}x signal
                  </div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-medium">{p.NEAREST_CENTER || 'No site'}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--color-text-dim)]">
                    {p.CENTER_STATE || '—'} · {p.DISTANCE_KM != null ? `${p.DISTANCE_KM} km` : 'distance n/a'} · {p.SERVICE_ZONE || 'standard'}
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <span
                    className="inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold uppercase"
                    style={{
                      color: getFulfillmentStatusStyle(p.FULFILLMENT_STATUS).color,
                      background: getFulfillmentStatusStyle(p.FULFILLMENT_STATUS).background,
                      border: `1px solid ${getFulfillmentStatusStyle(p.FULFILLMENT_STATUS).border}`,
                    }}
                  >
                    {formatStatus(p.FULFILLMENT_STATUS)}
                  </span>
                  <div className="mt-1 text-[10px] text-[var(--color-text-dim)]">
                    {formatNumber(p.AVAILABLE_UNITS)} site · {formatNumber(p.REGIONAL_AVAILABLE_UNITS)} region
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <div className="font-mono font-medium">{formatNumber(p.GRAPH_REACH)}</div>
                  <div className="mt-0.5 text-[10px] text-[var(--color-text-dim)]">
                    {Number(p.GRAPH_STRENGTH || 0).toFixed(2)} strength
                  </div>
                </td>
                <td className="py-2.5 px-3 text-right">
                  <div className="font-mono font-medium" style={{ color: getMomentumColor(p.PEAK_MOMENTUM) }}>
                    {p.ACTION_SCORE ?? p.AVG_VIRALITY}
                  </div>
                  <div className="mt-0.5 text-[10px] text-[var(--color-text-dim)]">
                    {formatNumber(p.MENTION_COUNT)} mentions
                  </div>
                </td>
                <td className="py-2.5 px-3 text-center">
                  <span
                    className={`momentum-badge momentum-${p.PEAK_MOMENTUM || 'normal'}`}
                    title={SIGNAL_INTENSITY_HELP}
                  >
                    {formatSignalIntensity(p.PEAK_MOMENTUM)}
                  </span>
                </td>
                <td className="py-2.5 px-2 text-[var(--color-text-dim)]">
                  <ChevronRight size={13} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}


const SIGNAL_INTENSITY_HELP = 'Peak signal intensity across recent component signal records. This indicator describes recorded activity rather than a verified stock shortage.';
const WATCHED_COLUMN_HELP = {
  product: 'Component being monitored. The smaller text shows brand, category, and semantic match score when AI vector search is active.',
  demandRegion: 'Region where demand is currently strongest. The smaller text shows forecasted demand and the social signal multiplier.',
  nearestSite: 'Best matching fulfillment site for the demand region. The smaller text shows site state, distance to demand region, and service zone.',
  inventory: 'Fulfillment readiness for the product. READY has enough site and regional capacity, WATCH has low-stock risk, LIMITED has site pressure, and CONSTRAINED means demand exceeds available regional capacity.',
  graphReach: 'Signal-source network spread for the product signal. The main value is reachable connected sources, and strength is the average relationship strength.',
  actionScore: 'Priority score for operations. It combines signal intensity, views, signal multiplier, graph strength, and inventory risk; mentions shows how many recent demand signals reference the product.',
  signalIntensity: SIGNAL_INTENSITY_HELP,
};

function formatSignalIntensity(flag) {
  if (flag === 'mega_viral') return 'CRITICAL';
  if (flag === 'viral') return 'High';
  return flag?.replace('_', ' ') || 'normal';
}

const VELOCITY_RANGES = [
  { label: '1h',  hours: 1 },
  { label: '24h', hours: 24 },
  { label: '48h', hours: 48 },
  { label: '7d',  hours: 168 },
  { label: '30d', hours: 720 },
  { label: '1y',  hours: 8760 },
];

export default function Dashboard() {
  const { data: summary, error: summaryError } = useData(() => api.dashboard.summary());
  const [showImportance, setShowImportance] = useState(false);
  const [velocityHours, setVelocityHours] = useState(168); // default 7d — wide enough to always show data
  const { data: velocity, loading: loadingVelocity, error: velocityError } = useData(() => api.dashboard.velocity(velocityHours), [velocityHours]);
  const { data: revenue, error: categoryError } = useData(() => api.dashboard.revenueByCategory());

  // Search / filter state
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(null);
  const debounceRef = useRef(null);

  const { data: trending, loading: loadingTrending, error: trendingError } = useData(
    () => api.dashboard.trending(25, search),
    [search]
  );

  // Debounce free-text search
  const handleSearchChange = useCallback((val) => {
    setSearchInput(val);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setSearch(val.trim()), 350);
  }, []);

  const clearSearch = () => {
    setSearchInput('');
    setSearch('');
  };

  useEffect(() => () => clearTimeout(debounceRef.current), []);
  const metric = key => summary ? formatNumber(summary[key]) : '—';
  return (
    <div className="space-y-6 fade-in">

      {/* Register Oracle Internals into the right panel */}
      <RegisterOraclePanel title="Dashboard">
        <p>Procurement and inventory metrics use relational SQL. The activity chart counts recorded engineering signals in time buckets anchored to the latest observation.</p>
        <SqlBlock code={`-- Activity window predicate
WHERE posted_at >= (SELECT MAX(posted_at) FROM social_posts)
                   - NUMTODSINTERVAL(:hours, 'HOUR')`} />
      </RegisterOraclePanel>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Supply Operations Dashboard</h2>
          <p className="text-sm text-[var(--color-text-dim)] mt-1">
            Engineering procurement and inventory in Oracle AI Database 26ai
          </p>
        </div>
        <ImportanceButton onClick={() => setShowImportance(true)} />
      </div>

      <ImportanceModal
        open={showImportance}
        onClose={() => setShowImportance(false)}
        content={IMPORTANCE_CONTENT.dashboard}
      />

      {summaryError && <p role="alert">{summaryError}</p>}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard iconClass="oj-fwk-icon-tree-document" label="Procurement orders" value={metric('ORDERS_TOTAL')} />
        <StatCard iconClass="oj-fwk-icon-grid" label="Component units requested" value={metric('UNITS_REQUESTED')} />
        <StatCard iconClass="oj-fwk-icon-message-warning" label="Reorder alerts" value={metric('REORDER_ALERTS')} subValue="Component-location pairs at or below reorder point" />
        <StatCard iconClass="oj-fwk-icon-view" label="Components requiring attention" value={metric('AFFECTED_COMPONENTS')} subValue="Distinct components with a reorder alert" />
      </div>
      <section className="glass-card p-5"><h3>Component availability and supply risk</h3>
        <p>Inspect site inventory alongside regional demand and source signals. Select a component for its facility details.</p>
        <div className="supply-search"><Search size={18} aria-hidden="true"/><input aria-label="Search components" placeholder="Component name, SKU, region or category" className="engineering-question" value={searchInput} onChange={e => handleSearchChange(e.target.value)} />
        <button className="btn-ghost" onClick={() => { clearTimeout(debounceRef.current); clearSearch(); }}>Clear</button></div>
        <small>Named matches appear first. Related matches show cosine similarity between query and catalog embeddings as a percentage.</small>
        {loadingTrending ? <p>Reading supply records…</p> : trendingError ? <p role="alert">{trendingError}</p> : <TrendingTable search={search} products={trending} selectedId={selectedProductId} onSelect={setSelectedProductId} />}
      </section>
      <section className="glass-card p-5"><h3>Engineering supply activity</h3>
        <p>Recorded engineering signals by date and time within the selected data window.</p>
        <div className="component-examples">{VELOCITY_RANGES.map(r => <button key={r.hours} aria-pressed={velocityHours === r.hours} onClick={() => setVelocityHours(r.hours)}>{r.label}</button>)}</div>
        {loadingVelocity ? <p>Loading signal history…</p> : velocityError ? <p role="alert">{velocityError}</p> : velocity?.length ? <ResponsiveContainer width="100%" height={150}><BarChart data={velocity}>
          <XAxis dataKey="HOUR_BUCKET" minTickGap={30}/><YAxis allowDecimals={false}/><Tooltip/><Bar dataKey="POST_COUNT" name="Recorded signals" fill="#44736b"/>
        </BarChart></ResponsiveContainer> : <p>No signals recorded in this window.</p>}
      </section>
      <section className="glass-card p-5"><h3>Component requests by category</h3><p>Units requested in the latest 30 days of procurement data.</p>
        {categoryError ? <p role="alert">{categoryError}</p> : !revenue ? <p>Reading procurement lines…</p> : !revenue.length ? <p>No requests in this window.</p> :
          <dl className="engineering-readings">{[...revenue].sort((a,b) => b.UNITS_REQUESTED-a.UNITS_REQUESTED).map(row => <div key={row.CATEGORY}><dt>{row.CATEGORY}</dt><dd>{formatNumber(row.UNITS_REQUESTED)}</dd></div>)}</dl>}
      </section>
      {/* Product Detail Modal */}
      {selectedProductId && (
        <ProductDetailModal
          productId={selectedProductId}
          onClose={() => setSelectedProductId(null)}
        />
      )}
    </div>
  );
}
