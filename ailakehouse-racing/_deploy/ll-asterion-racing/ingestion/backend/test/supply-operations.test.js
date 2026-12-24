const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../config/database');
const dashboard = require('../routes/dashboard');
const products = require('../routes/products');

function getHandler(router, path) {
  return router.stack.find(layer => layer.route?.path === path).route.stack[0].handle;
}

test('activity windows bind hours and bucket timestamps at their recorded granularity', async t => {
  for (const hours of [1, 24, 48, 168, 720, 8760]) {
    await t.test(String(hours), async t => {
      t.mock.method(db, 'execute', async (sql, binds) => {
        assert.equal(binds.hours, hours);
        assert.match(sql, />= \(SELECT MAX\(posted_at\) FROM social_posts\) - NUMTODSINTERVAL\(:hours, 'HOUR'\)/);
        const bucket = hours <= 168 ? 'HH' : hours <= 1440 ? 'DD' : 'IW';
        assert.ok(sql.includes(`TRUNC(posted_at, '${bucket}')`));
        assert.ok(sql.includes(hours <= 168 ? "'YYYY-MM-DD HH24:MI'" : "'YYYY-MM-DD'"));
        return { rows: [] };
      });
      await getHandler(dashboard, '/social-velocity')({ query: { hours } }, { json: rows => assert.deepEqual(rows, []) });
    });
  }
});

test('component JSON reports the actual source and limits fallback to ORA-40666', async t => {
  for (const scenario of ['native', 'known failure', 'denied']) {
    await t.test(scenario, async t => {
      let calls = 0;
      t.mock.method(db, 'execute', async (sql, binds) => {
        assert.equal(binds.id, 1);
        if (++calls === 1) {
          assert.match(sql, /FROM products_inventory_dv/);
          if (scenario === 'denied') throw Error('ORA-01031');
          if (scenario === 'known failure') throw Error('ORA-40666');
        } else {
          assert.match(sql, /SELECT JSON_OBJECT/);
        }
        return { rows: [{ DOC: '{"_id":1}' }] };
      });
      let status = 200;
      let body;
      const response = { status(code) { status = code; return this; }, json(value) { body = value; } };
      await getHandler(products, '/:id/duality')({ params: { id: '1' } }, response);
      assert.equal(calls, scenario === 'known failure' ? 2 : 1);
      assert.equal(status, scenario === 'denied' ? 500 : 200);
      if (status === 200) {
        assert.equal(body.source === 'PRODUCTS_INVENTORY_DV', scenario === 'native');
        assert.deepEqual(body.document, { _id: 1 });
      }
    });
  }
});
