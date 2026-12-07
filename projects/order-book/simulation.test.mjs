import test from 'node:test';
import assert from 'node:assert/strict';
import { OrderBook, limits } from './engine.mjs';
import { Simulation, nextAvailableId } from './simulation.mjs';

test('ID suggestions skip live orders, remain editable, and wrap safely', () => {
  const book = new OrderBook();
  for (const id of [1, 2, 10, limits.id])
    book.process({ kind: 'ADD', id, side: 'BUY', price: 99, quantity: 1 });
  assert.equal(nextAvailableId(book, 1), 3);
  assert.equal(nextAvailableId(book, 9), 9);
  assert.equal(nextAvailableId(book, limits.id), 3);
  assert.equal(
    book.process({ kind: 'ADD', id: 1, side: 'BUY', price: 99, quantity: 1 })[0].reason,
    'duplicate_id',
  );
});

test('seeded liquidity has six price levels on each side and no crossed prices', () => {
  const book = new OrderBook();
  const simulation = new Simulation();
  simulation.seed().forEach((command) => book.process(command));
  assert.equal(book.levels('BUY').length, 6);
  assert.equal(book.levels('SELL').length, 6);
  assert.equal(book.levels('BUY')[0].price, 99);
  assert.equal(book.levels('SELL')[0].price, 101);
});

test('long simulated sessions stay bounded, trade, and preserve book invariants', () => {
  let seed = 42;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const simulation = new Simulation(random);
  const book = new OrderBook();
  simulation.seed().forEach((command) => book.process(command));
  let trades = 0;
  const actions = new Set();
  for (let i = 0; i < 5000; i++) {
    const command = simulation.next(book, 1000);
    if (command.kind === 'ADD') assert.notEqual(command.id, 1000);
    actions.add(command.kind);
    const events = book.process(command);
    assert.equal(events[0].type, 'ACCEPTED');
    trades += events.filter((event) => event.type === 'TRADE').length;
    assert.ok(book.orders.length <= 70);
    assert.equal(new Set(book.orders.map((order) => order.id)).size, book.orders.length);
    assert.ok(book.orders.every((order) => order.quantity > 0));
    const bids = book.levels('BUY'),
      asks = book.levels('SELL');
    if (bids.length && asks.length) assert.ok(bids[0].price < asks[0].price);
  }
  assert.ok(trades > 100);
  assert.deepEqual(actions, new Set(['ADD', 'REPLACE', 'CANCEL']));
});
