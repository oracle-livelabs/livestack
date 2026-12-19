import { useEffect, useState } from 'react';

import { request } from './api.mjs';
export { request } from './api.mjs';

export function useData(path) {
  const [result, setResult] = useState({});
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    setResult({ loading: true });
    request(path, { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setResult({ data }); })
      .catch(error => { if (!controller.signal.aborted) setResult({ error: error.message }); });
    return () => controller.abort();
  }, [path]);
  return result;
}

export function Feedback({ result }) {
  if (result.error) return <p role="alert" className="warning">{result.error}</p>;
  if (result.loading) return <p role="status" className="muted">Loading Oracle data…</p>;
  return null;
}

export function Title({ section, children, description }) {
  return <header className="page-title"><p className="eyebrow">{section}</p><h1>{children}</h1><p>{description}</p></header>;
}

