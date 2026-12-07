import { limits } from './engine.mjs';

// Find a live-ID-safe suggestion, wrapping at the browser's documented limit.
export function nextAvailableId(book, start = 1) {
  const used = new Set(book.orders.map((order) => order.id));
  let id = Number.isSafeInteger(start) && start >= 1 && start <= limits.id ? start : 1;
  while (used.has(id)) id = id === limits.id ? 1 : id + 1;
  return id;
}

// Synthetic order flow for illustration, not a fitted financial market model.
// Commands still pass through the same matching engine as manual input.
export class Simulation {
  constructor(random = Math.random) {
    this.random = random;
    this.nextId = 1000;
  }

  seed() {
    const commands = [];
    for (let level = 0; level < 6; level++) {
      commands.push({
        kind: 'ADD',
        id: level + 1,
        side: 'BUY',
        price: 99 - level,
        quantity: 6 + level * 3,
      });
      commands.push({
        kind: 'ADD',
        id: level + 7,
        side: 'SELL',
        price: 101 + level,
        quantity: 8 + level * 2,
      });
    }
    return commands;
  }

  next(book, reservedId) {
    const pick = (n) => Math.floor(this.random() * n);
    const bids = book.levels('BUY');
    const asks = book.levels('SELL');
    const action = this.random();
    const order = book.orders.length ? book.orders[pick(book.orders.length)] : null;
    // Bound the display and replenish depleted sides instead of exhausting liquidity.
    if (order && (book.orders.length >= 70 || (action < 0.15 && bids.length && asks.length))) {
      return { kind: 'CANCEL', id: order.id };
    }
    if (order && action < 0.23 && bids.length && asks.length) {
      return { kind: 'REPLACE', id: order.id, price: order.price, quantity: 2 + pick(14) };
    }
    const side = !bids.length ? 'BUY' : !asks.length ? 'SELL' : pick(2) ? 'BUY' : 'SELL';
    const own = side === 'BUY' ? bids : asks;
    const opposite = side === 'BUY' ? asks : bids;
    const crossing = own.length && opposite.length && this.random() < 0.4;
    let price;
    if (crossing) price = opposite[0].price;
    else if (own.length) price = own[0].price + (side === 'BUY' ? -pick(6) : pick(6));
    else if (opposite.length) price = opposite[0].price + (side === 'BUY' ? -1 : 1);
    else price = side === 'BUY' ? 99 : 101;
    price = Math.max(1, Math.min(limits.price, price));
    let id = nextAvailableId(book, this.nextId);
    if (id === reservedId) id = nextAvailableId(book, id === limits.id ? 1 : id + 1);
    this.nextId = id === limits.id ? 1 : id + 1;
    return { kind: 'ADD', id, side, price, quantity: 1 + pick(crossing ? 12 : 18) };
  }
}
