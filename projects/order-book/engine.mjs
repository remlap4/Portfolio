// Small, readable browser model of the C++ engine's matching contract.
// Prices are integer ticks. Limits are intentionally lower for interactive use.
export const limits = { id: 999999, price: 100000, quantity: 10000, orders: 100 };

export class OrderBook {
  constructor() {
    this.orders = [];
    this.sequence = 1;
  }

  process(command) {
    const { kind, id, side, price, quantity } = command;
    const existing = this.orders.find((order) => order.id === id);
    const validInteger = (value, max) => Number.isSafeInteger(value) && value >= 1 && value <= max;
    let reason;
    if (!['ADD', 'CANCEL', 'REPLACE'].includes(kind)) reason = 'invalid_command';
    else if (!validInteger(id, limits.id)) reason = 'invalid_id';
    else if (kind === 'ADD' && !['BUY', 'SELL'].includes(side)) reason = 'invalid_side';
    else if (kind !== 'CANCEL' && !validInteger(price, limits.price)) reason = 'invalid_price';
    else if (kind !== 'CANCEL' && !validInteger(quantity, limits.quantity))
      reason = 'invalid_quantity';
    else if (kind === 'ADD' && existing) reason = 'duplicate_id';
    else if (kind === 'ADD' && this.orders.length >= limits.orders) reason = 'capacity_exceeded';
    else if (kind !== 'ADD' && !existing) reason = 'unknown_id';

    const emit = (type, payload) => ({ sequence: this.sequence++, type, ...payload });
    if (reason) return [emit('REJECTED', { kind, id, reason })];
    const events = [emit('ACCEPTED', { kind, id })];
    if (kind === 'CANCEL') {
      this.orders.splice(this.orders.indexOf(existing), 1);
      return events;
    }

    // Validate first: a rejected replacement must leave the original untouched.
    const incoming = { id, side: kind === 'REPLACE' ? existing.side : side, price, quantity };
    if (kind === 'REPLACE') this.orders.splice(this.orders.indexOf(existing), 1);

    while (incoming.quantity > 0) {
      let maker;
      for (const order of this.orders) {
        if (order.side === incoming.side) continue;
        const isBuy = incoming.side === 'BUY';
        if (isBuy ? order.price > incoming.price : order.price < incoming.price) continue;
        // Strict price improvement keeps the first arrival when prices tie.
        if (!maker || (isBuy ? order.price < maker.price : order.price > maker.price))
          maker = order;
      }
      if (!maker) break;
      const filled = Math.min(incoming.quantity, maker.quantity);
      events.push(
        emit('TRADE', {
          makerId: maker.id,
          takerId: id,
          price: maker.price,
          quantity: filled,
        }),
      );
      incoming.quantity -= filled;
      maker.quantity -= filled;
      if (maker.quantity === 0) this.orders.splice(this.orders.indexOf(maker), 1);
    }
    // Residuals join the back; a partially filled maker keeps its position.
    if (incoming.quantity > 0) this.orders.push(incoming);
    return events;
  }

  levels(side) {
    const levels = new Map();
    for (const order of this.orders.filter((order) => order.side === side)) {
      if (!levels.has(order.price))
        levels.set(order.price, { price: order.price, quantity: 0, orders: [] });
      const level = levels.get(order.price);
      level.quantity += order.quantity;
      level.orders.push({ ...order });
    }
    return [...levels.values()].sort((a, b) =>
      side === 'BUY' ? b.price - a.price : a.price - b.price,
    );
  }
}

// The first scenario follows the literal worked example in docs/contract.md.
export const scenarios = {
  fifo: {
    title: 'Price-time priority',
    intro: 'Two sellers offer the same price. Step through an incoming buy to see who fills first.',
    steps: [
      [
        { kind: 'ADD', id: 1, side: 'SELL', price: 100, quantity: 5 },
        'Order #1 is first in the sell queue at 100 ticks.',
      ],
      [
        { kind: 'ADD', id: 2, side: 'SELL', price: 100, quantity: 4 },
        'Order #2 joins behind #1 at the same price.',
      ],
      [
        { kind: 'ADD', id: 3, side: 'BUY', price: 101, quantity: 7 },
        'The buy fills #1’s five units, then two from #2. Both trades execute at the resting price of 100, not the buyer’s limit of 101.',
      ],
    ],
  },
  sweep: {
    title: 'Partial fills & price limits',
    intro:
      'Watch a buy consume two price levels, stop at its limit, and rest its remaining quantity.',
    steps: [
      [
        { kind: 'ADD', id: 1, side: 'SELL', price: 100, quantity: 3 },
        'Three units are offered at 100 ticks.',
      ],
      [
        { kind: 'ADD', id: 2, side: 'SELL', price: 101, quantity: 2 },
        'Two more units are offered at 101.',
      ],
      [
        { kind: 'ADD', id: 3, side: 'SELL', price: 103, quantity: 4 },
        'Another seller asks 103—above the upcoming buy’s limit.',
      ],
      [
        { kind: 'ADD', id: 4, side: 'BUY', price: 101, quantity: 8 },
        'Five units trade at 100 and 101. The remaining three rest as a bid at 101; the ask at 103 stays untouched.',
      ],
    ],
  },
  cancel: {
    title: 'Cancellation',
    intro: 'Remove a resting order and see how that changes the next match.',
    steps: [
      [
        { kind: 'ADD', id: 1, side: 'SELL', price: 100, quantity: 5 },
        'Order #1 takes the first position at 100.',
      ],
      [{ kind: 'ADD', id: 2, side: 'SELL', price: 100, quantity: 4 }, 'Order #2 joins the queue.'],
      [
        { kind: 'CANCEL', id: 1 },
        'Cancelling #1 removes its remaining quantity. Order #2 is now first.',
      ],
      [
        { kind: 'ADD', id: 3, side: 'BUY', price: 100, quantity: 2 },
        'The incoming buy fills two units from #2.',
      ],
      [
        { kind: 'CANCEL', id: 1 },
        'Cancelling #1 again is rejected: it is no longer live. The book does not change.',
      ],
    ],
  },
  replace: {
    title: 'Replacement & queue priority',
    intro:
      'In this engine, even reducing an order’s size resets its queue priority. This is a project policy, not a universal exchange rule.',
    steps: [
      [
        { kind: 'ADD', id: 10, side: 'BUY', price: 99, quantity: 5 },
        'Order #10 is first in the bid queue.',
      ],
      [{ kind: 'ADD', id: 11, side: 'BUY', price: 99, quantity: 5 }, 'Order #11 is second.'],
      [
        { kind: 'REPLACE', id: 10, price: 99, quantity: 3 },
        'Replacing #10 gives it a new remaining quantity of three and moves it behind #11.',
      ],
      [
        { kind: 'REPLACE', id: 11, price: 99, quantity: 0 },
        'A zero-size replacement is rejected. Order #11 keeps its quantity and priority.',
      ],
      [
        { kind: 'ADD', id: 12, side: 'SELL', price: 99, quantity: 6 },
        'The sell fills #11 first, then one unit from #10, leaving two.',
      ],
    ],
  },
};
