const test = require('node:test');
const assert = require('node:assert/strict');
const db = require('../config/database');
const router = require('../routes/ml');
const handler = router.stack.find(layer => layer.route?.path === '/revenue-forecast').route.stack[0].handle;

test('quantity forecast preserves observed calendar gaps and genuine zero slopes', async t => {
  const rows = [];
  t.mock.method(db, 'execute', async (sql, binds) => {
    assert.deepEqual(binds, { lookback: 30 });
    assert.match(sql, /SUM\(oi.quantity\)/);
    assert.match(sql, /order_day - MIN\(order_day\)/);
    for (const fn of ['REGR_COUNT','REGR_SLOPE','REGR_INTERCEPT','REGR_R2']) assert.ok(sql.includes(fn));
    return { rows };
  });
  const run = () => handler({ query: { metric: 'units', forecast: 3 } }, { json: value => value });
  assert.equal((await run()).model.observations, 0);
  rows.push({ DAY: '2026-05-01', ACTUAL_UNITS: 4, ELAPSED: 0, OBSERVATIONS: 1 });
  assert.deepEqual((await run()).forecast, []);
  rows.push({ DAY: '2026-05-04', ACTUAL_UNITS: 10, ELAPSED: 3, OBSERVATIONS: 2, INTERCEPT: 4, SLOPE: 2, R_SQUARED: 1 });
  const result = await run();
  assert.deepEqual(result.historical.map(row => row.DAY), ['2026-05-01','2026-05-04']);
  assert.deepEqual(result.forecast.map(row => row.FORECAST_UNITS), [12,14,16]);
  assert.equal(result.forecast[0].DAY, '2026-05-05');
  Object.assign(rows[1], { ACTUAL_UNITS: 4, SLOPE: 0, R_SQUARED: null });
  const flat = await run();
  assert.deepEqual(flat.forecast.map(row => row.FORECAST_UNITS), [4,4,4]);
  assert.equal(flat.model.r_squared, null);
});

test('existing forecast callers keep the original procurement value response', async t => {
  t.mock.method(db, 'execute', async sql => {
    assert.match(sql, /SUM\(o.order_total\)/i);
    return { rows: [] };
  });
  const result = await handler({ query: {} }, { json: value => value });
  assert.deepEqual(result, { historical: [], forecast: [], model: null });
});
