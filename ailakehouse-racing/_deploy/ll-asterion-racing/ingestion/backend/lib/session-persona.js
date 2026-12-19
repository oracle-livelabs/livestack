const { AsyncLocalStorage } = require('node:async_hooks');

const store = new AsyncLocalStorage();
const personas = Object.freeze({
  engineering: 'ASTERION_ENGINEERING',
  sourcing: 'ASTERION_SOURCING',
  logistics: 'ASTERION_LOGISTICS',
  observer: 'ASTERION_OBSERVER',
});

function personaMiddleware(req, res, next) {
  const requested = req.get('X-Asterion-Persona') || 'engineering';
  const identifier = Object.hasOwn(personas, requested) ? personas[requested] : personas.observer;
  return store.run(identifier, next);
}

function currentPersona() {
  return store.getStore();
}

function asOperator(work) {
  return store.run('ASTERION_OPERATOR', work);
}

module.exports = { personaMiddleware, currentPersona, asOperator };
