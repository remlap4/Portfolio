import test from 'node:test';
import assert from 'node:assert/strict';
import { OrderBook, limits, scenarios } from './engine.mjs';

const add = (id, side, price, quantity) => ({ kind: 'ADD', id, side, price, quantity });
const cancel = (id) => ({ kind: 'CANCEL', id });
const replace = (id, price, quantity) => ({ kind: 'REPLACE', id, price, quantity });

// Literal fixture from Order_Book/data/replay.expected.txt at f19e104.
test('matches the C++ checked-in replay, including exact events and final depth', () => {
  const book = new OrderBook();
  const commands = [
    add(1, 'SELL', 100, 5),
    add(2, 'SELL', 100, 4),
    add(3, 'BUY', 101, 7),
    add(4, 'SELL', 100, 3),
    replace(2, 100, 2),
    add(5, 'BUY', 100, 4),
    cancel(999),
    add(6, 'BUY', 98, 6),
    add(7, 'BUY', 99, 2),
    add(8, 'SELL', 102, 4),
  ];
  const lines = commands
    .flatMap((command) => book.process(command))
    .map((e) =>
      e.type === 'TRADE'
        ? `${e.sequence} TRADE ${e.makerId} ${e.takerId} ${e.price} ${e.quantity}`
        : `${e.sequence} ${e.type} ${e.kind} ${e.id}${e.reason ? ' ' + e.reason : ''}`,
    );
  assert.deepEqual(lines, [
    '1 ACCEPTED ADD 1',
    '2 ACCEPTED ADD 2',
    '3 ACCEPTED ADD 3',
    '4 TRADE 1 3 100 5',
    '5 TRADE 2 3 100 2',
    '6 ACCEPTED ADD 4',
    '7 ACCEPTED REPLACE 2',
    '8 ACCEPTED ADD 5',
    '9 TRADE 4 5 100 3',
    '10 TRADE 2 5 100 1',
    '11 REJECTED CANCEL 999 unknown_id',
    '12 ACCEPTED ADD 6',
    '13 ACCEPTED ADD 7',
    '14 ACCEPTED ADD 8',
  ]);
  const depth = (side) => book.levels(side).map((l) => [l.price, l.quantity, l.orders.length]);
  assert.deepEqual(depth('BUY'), [
    [99, 2, 1],
    [98, 6, 1],
  ]);
  assert.deepEqual(depth('SELL'), [
    [100, 1, 1],
    [102, 4, 1],
  ]);
});

for (const side of ['BUY', 'SELL']) {
  test(`${side} sweeps in price order, respects its limit, and rests the remainder`, () => {
    const book = new OrderBook();
    const other = side === 'BUY' ? 'SELL' : 'BUY';
    const price = (p) => (side === 'BUY' ? p : 200 - p);
    book.process(add(1, other, price(103), 4));
    book.process(add(2, other, price(100), 3));
    book.process(add(3, other, price(101), 2));
    const trades = book.process(add(4, side, price(101), 8)).filter((e) => e.type === 'TRADE');
    assert.deepEqual(
      trades.map((e) => [e.makerId, e.price, e.quantity]),
      [
        [2, price(100), 3],
        [3, price(101), 2],
      ],
    );
    assert.equal(book.orders.find((o) => o.id === 4).quantity, 3);
    assert.equal(book.orders.find((o) => o.id === 1).quantity, 4);
  });
}

test('rejection preserves FIFO and quantities; replacement resets priority', () => {
  const book = new OrderBook();
  book.process(add(10, 'BUY', 99, 5));
  book.process(add(11, 'BUY', 99, 5));
  book.process(replace(10, 99, 3));
  const state = structuredClone(book.orders);
  assert.equal(book.process(replace(11, 99, 0))[0].reason, 'invalid_quantity');
  assert.deepEqual(book.orders, state);
  const trades = book.process(add(12, 'SELL', 99, 6)).filter((e) => e.type === 'TRADE');
  assert.deepEqual(
    trades.map((e) => [e.makerId, e.quantity]),
    [
      [11, 5],
      [10, 1],
    ],
  );
  assert.equal(book.orders[0].quantity, 2);
});

test('a replacement can cross, retaining its side and executing at maker price', () => {
  const book = new OrderBook();
  book.process(add(20, 'SELL', 105, 2));
  book.process(add(21, 'BUY', 100, 3));
  const events = book.process(replace(21, 106, 3));
  assert.deepEqual(events[1], {
    sequence: 4,
    type: 'TRADE',
    makerId: 20,
    takerId: 21,
    price: 105,
    quantity: 2,
  });
  assert.deepEqual(book.orders, [{ id: 21, side: 'BUY', price: 106, quantity: 1 }]);
});

test('cancel removes a remainder; IDs can be reused only after leaving the book', () => {
  const book = new OrderBook();
  book.process(add(1, 'BUY', 100, 5));
  assert.equal(book.process(add(1, 'SELL', 102, 4))[0].reason, 'duplicate_id');
  book.process(add(2, 'SELL', 100, 2));
  book.process(cancel(1));
  assert.equal(book.orders.length, 0);
  assert.equal(book.process(cancel(1))[0].reason, 'unknown_id');
  assert.equal(book.process(add(1, 'SELL', 102, 4))[0].type, 'ACCEPTED');
});

test('input and capacity bounds reject without mutation, including a crossing add', () => {
  const book = new OrderBook();
  for (const command of [
    add(1, 'BUY', 1.5, 1),
    add(1, 'BUY', NaN, 1),
    add(0, 'BUY', 1, 1),
    add(1, 'OTHER', 1, 1),
    add(1, 'BUY', 1, limits.quantity + 1),
  ])
    assert.equal(book.process(command)[0].type, 'REJECTED');
  assert.equal(book.orders.length, 0);
  for (let id = 1; id <= limits.orders; id++) book.process(add(id, 'SELL', 100, 1));
  assert.equal(book.process(add(999, 'BUY', 100, 100))[0].reason, 'capacity_exceeded');
  assert.equal(book.orders.length, limits.orders);
  assert.equal(book.process(replace(1, 101, 2))[0].type, 'ACCEPTED');
});

for (const [name, scenario] of Object.entries(scenarios)) {
  test(`${name} walkthrough preserves uncrossed prices and positive remainders`, () => {
    const book = new OrderBook();
    for (const [command] of scenario.steps) {
      book.process(command);
      assert.equal(new Set(book.orders.map((o) => o.id)).size, book.orders.length);
      assert.ok(book.orders.every((o) => o.quantity > 0));
      const bids = book.levels('BUY'),
        asks = book.levels('SELL');
      if (bids.length && asks.length) assert.ok(bids[0].price < asks[0].price);
    }
  });
}
