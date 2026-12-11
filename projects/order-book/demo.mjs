import { OrderBook, scenarios, limits } from './engine.mjs';
import { Simulation, nextAvailableId } from './simulation.mjs';

const $ = (selector) => document.querySelector(selector);
let book = new OrderBook();
let simulation = new Simulation();
let step = 0;
let timer = null;
let eventCount = 0;
let commandCount = 0;
let changed = new Set();
let depthView = 'bars';
let guidedInterrupted = false;
const selected = () => scenarios[$('#scenario').value];
const isGuided = () => $('#mode').value === 'guided';

function renderControls() {
  const finished = isGuided() && !guidedInterrupted && step >= selected().steps.length;
  $('#step').disabled = Boolean(timer) || finished;
  $('#play').disabled = finished;
  $('#play').textContent = timer ? 'Ⅱ Pause' : '▶ Play';
  $('#play').setAttribute('aria-pressed', String(Boolean(timer)));
  $('#run-status').textContent = timer ? 'Running' : finished ? 'Complete' : 'Paused';
  $('#run-status').classList.toggle('running', Boolean(timer));
  $('#step-count').textContent =
    isGuided() && !guidedInterrupted
      ? `Step ${step} of ${selected().steps.length}${finished ? ' · Complete' : ''}`
      : `${commandCount} commands · ${guidedInterrupted ? 'Free exploration' : 'Continuous simulation'}`;
}

function stopPlayback() {
  clearInterval(timer);
  timer = null;
  renderControls();
}

function commandText(command) {
  if (command.kind === 'CANCEL') return `CANCEL ${command.id}`;
  return `${command.kind} ${command.id} ${command.kind === 'ADD' ? command.side + ' ' : ''}${command.price} ${command.quantity}`;
}

// Cumulative depth is calculated from the best price outward, before asks are
// reversed for the display. Both sides use the same horizontal quantity scale.
function withDepth(levels) {
  let cumulative = 0;
  return levels.map((level) => ({
    ...level,
    cumulative: (cumulative += level.quantity),
  }));
}

function renderSide(target, levels, maximum, side) {
  const body = $(target);
  body.replaceChildren();
  body.classList.toggle('line-view', depthView === 'line');
  if (!levels.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-book';
    empty.textContent = 'No resting orders';
    body.append(empty);
    return;
  }
  if (depthView === 'line') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 1000 ${levels.length * 38}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.style.height = `${levels.length * 38}px`;
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('depth-overlay');
    const points = levels.map((level, i) => [(level.cumulative / maximum) * 1000, i * 38 + 19]);
    let path = `M ${points[0][0]} 0 V ${points[0][1]}`;
    points.slice(1).forEach(([x, y]) => {
      path += ` V ${y} H ${x}`;
    });
    path += ` V ${levels.length * 38}`;
    const area = document.createElementNS(ns, 'path');
    area.setAttribute('d', `${path} H 0 V 0 Z`);
    area.classList.add('depth-area');
    const outline = document.createElementNS(ns, 'path');
    outline.setAttribute('d', path);
    outline.classList.add('depth-outline');
    svg.append(area, outline);
    body.append(svg);
  }
  for (const level of levels) {
    const row = document.createElement('div');
    row.className = 'ladder-row';
    row.setAttribute('role', 'listitem');
    const price = document.createElement('span');
    price.className = 'level-price';
    price.textContent = level.price;
    const quantity = document.createElement('span');
    quantity.textContent = level.quantity;
    quantity.title = 'Quantity at this price';
    const depth = document.createElement('div');
    depth.className = 'depth-cell';
    const bar = document.createElement('span');
    bar.className = 'depth-bar';
    bar.style.width = `${(level.quantity / maximum) * 100}%`;
    const value = document.createElement('span');
    value.className = 'depth-value';
    value.textContent = depthView === 'line' ? level.cumulative : level.quantity;
    value.title =
      depthView === 'line' ? 'Cumulative quantity from the best price' : 'Quantity at this price';
    depth.append(bar, value);
    const queue = document.createElement('div');
    queue.className = 'order-queue';
    for (const order of level.orders) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'order-chip' + (changed.has(order.id) ? ' changed' : '');
      chip.textContent = `#${order.id} × ${order.quantity}`;
      chip.setAttribute(
        'aria-label',
        `Select ${side.toLowerCase()} order ${order.id}, ${order.quantity} remaining at ${level.price} ticks`,
      );
      chip.addEventListener('click', () => {
        stopPlayback();
        $('#operation').value = 'CANCEL';
        $('#order-id').value = order.id;
        $('#price').value = level.price;
        $('#quantity').value = order.quantity;
        updateForm();
        $('#order-id').focus({ preventScroll: true });
        $('#narration').textContent =
          `Order #${order.id} selected. Cancel it, or choose Replace to amend its price and remaining quantity.`;
      });
      queue.append(chip);
    }
    row.append(price, quantity, depth, queue);
    body.append(row);
  }
}

function render() {
  const bids = withDepth(book.levels('BUY'));
  const asks = withDepth(book.levels('SELL'));
  $('#best-bid').textContent = bids[0]?.price ?? '—';
  $('#best-ask').textContent = asks[0]?.price ?? '—';
  $('#spread').textContent = bids.length && asks.length ? asks[0].price - bids[0].price : '—';
  $('#live-count').textContent = book.orders.length;
  $('#command-count').textContent = commandCount;
  const maximum = Math.max(
    1,
    ...[...bids, ...asks].map((level) =>
      depthView === 'line' ? level.cumulative : level.quantity,
    ),
  );
  renderSide('#asks', [...asks].reverse(), maximum, 'SELL');
  renderSide('#bids', bids, maximum, 'BUY');
  $('#depth-heading').textContent = depthView === 'line' ? 'Cumulative qty' : 'Level quantity';
  $('#depth-legend').textContent =
    depthView === 'line'
      ? `Step line: cumulative quantity from the best price · shared scale 0–${maximum}`
      : `Bars: quantity at each price · shared scale 0–${maximum}`;
  renderControls();
}

function execute(command, { quiet = false } = {}) {
  const takerSide = command.side || book.orders.find((order) => order.id === command.id)?.side;
  const events = book.process(command);
  commandCount++;
  changed = new Set();
  for (const event of events) {
    if (event.type === 'ACCEPTED') changed.add(event.id);
    if (event.type === 'TRADE') {
      changed.add(event.makerId);
      changed.add(event.takerId);
      $('#last-price').textContent = event.price;
      $('#last-price').className =
        takerSide === 'BUY' ? 'buy-text' : takerSide === 'SELL' ? 'sell-text' : '';
      const trade = document.createElement('li');
      trade.className = takerSide === 'BUY' ? 'buy-text' : takerSide === 'SELL' ? 'sell-text' : '';
      const time = new Date().toLocaleTimeString([], { hour12: false });
      for (const value of [time, event.price, event.quantity, takerSide]) {
        const cell = document.createElement('span');
        cell.textContent = value;
        trade.append(cell);
      }
      $('#trades').prepend(trade);
    }
    const item = document.createElement('li');
    item.className = event.type.toLowerCase();
    const sequence = document.createElement('span');
    sequence.className = 'event-sequence';
    sequence.textContent = String(event.sequence).padStart(2, '0');
    const label = document.createElement('strong');
    label.textContent = event.type;
    const description = document.createElement('span');
    description.textContent =
      event.type === 'TRADE'
        ? `#${event.makerId} → #${event.takerId} · ${event.quantity} units at ${event.price} ticks`
        : `${event.kind} #${event.id}${event.reason ? ' · ' + event.reason.replaceAll('_', ' ') : ''}`;
    item.append(sequence, label, description);
    $('#events').prepend(item);
    eventCount++;
  }
  while ($('#events').children.length > 80) $('#events').lastElementChild.remove();
  while ($('#trades').children.length > 20) $('#trades').lastElementChild.remove();
  $('#event-count').textContent = `${eventCount} events`;
  $('#last-command').textContent = commandText(command);
  if (!quiet) render();
  return events;
}

function nextStep() {
  if (isGuided() && !guidedInterrupted) {
    if (step >= selected().steps.length) return;
    const [command, explanation] = selected().steps[step++];
    execute(command);
    $('#narration').textContent = explanation;
    if (step === selected().steps.length) stopPlayback();
  } else {
    const command = simulation.next(book, Number($('#order-id').value));
    const events = execute(command);
    const trades = events.filter((event) => event.type === 'TRADE');
    $('#narration').textContent = trades.length
      ? `${commandText(command)} matched ${trades.length} resting order${trades.length === 1 ? '' : 's'}. Pause to inspect the queues or submit your own command.`
      : `${commandText(command)} processed. Orders and cancellations are generated synthetically; all matches follow price-time priority.`;
  }
}

function startPlayback() {
  if (timer || $('#play').disabled) return;
  // Keep a fixed tempo. Pressing Play never silently resets the current book.
  const delay = Number($('#speed').value);
  timer = setInterval(nextStep, isGuided() && !guidedInterrupted ? Math.max(1400, delay) : delay);
  renderControls();
}

function reset(empty = false) {
  stopPlayback();
  book = new OrderBook();
  simulation = new Simulation();
  step = 0;
  guidedInterrupted = false;
  eventCount = 0;
  commandCount = 0;
  changed.clear();
  $('#events').replaceChildren();
  $('#trades').replaceChildren();
  $('#event-count').textContent = '0 events';
  $('#last-command').textContent = 'No command yet';
  $('#last-price').textContent = '—';
  $('#last-price').className = '';
  $('.scenario-label').hidden = !isGuided();
  if (!empty && !isGuided()) {
    for (const command of simulation.seed()) execute(command, { quiet: true });
    changed.clear();
    $('#last-command').textContent = 'Seeded 12 resting orders · synthetic liquidity';
  }
  $('#order-id').value = nextAvailableId(book);
  $('#narration').textContent = empty
    ? 'An empty book. Submit a command or press Play to generate new order flow.'
    : isGuided()
      ? `${selected().intro} Press Step to submit the first command, or Play to watch the sequence.`
      : 'The book starts with synthetic resting liquidity. Press Play for continuous order flow, or Step to advance one command.';
  render();
}

$('#step').addEventListener('click', nextStep);
$('#play').addEventListener('click', () => (timer ? stopPlayback() : startPlayback()));
$('#reset').addEventListener('click', () => reset());
$('#clear').addEventListener('click', () => {
  $('#mode').value = 'simulation';
  reset(true);
});
// Scenario shortcuts restart a guided example through the same reset path as the selectors.
for (const button of document.querySelectorAll('[data-scenario]')) {
  button.addEventListener('click', () => {
    $('#mode').value = 'guided';
    $('#scenario').value = button.dataset.scenario;
    reset();
    $('#step').focus({ preventScroll: true });
  });
}
$('#scenario').addEventListener('change', () => reset());
$('#mode').addEventListener('change', () => reset());
$('#speed').addEventListener('change', () => {
  if (timer) {
    stopPlayback();
    startPlayback();
  }
});
for (const [id, view] of [
  ['#view-bars', 'bars'],
  ['#view-line', 'line'],
]) {
  $(id).addEventListener('click', () => {
    depthView = view;
    $('#view-bars').setAttribute('aria-pressed', String(view === 'bars'));
    $('#view-line').setAttribute('aria-pressed', String(view === 'line'));
    render();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopPlayback();
});
window.addEventListener('pagehide', stopPlayback);

function updateForm() {
  const kind = $('#operation').value;
  $('#side-field').hidden = kind !== 'ADD';
  $('#side').disabled = kind !== 'ADD';
  $('#price-quantity').hidden = kind === 'CANCEL';
  $('#price').disabled = $('#quantity').disabled = kind === 'CANCEL';
  $('#action-help').textContent =
    kind === 'CANCEL'
      ? 'Cancel removes the live order’s entire remaining quantity.'
      : kind === 'REPLACE'
        ? 'ID and side stay the same. Quantity is the new remainder; queue priority resets.'
        : 'A crossing limit order matches immediately; any remainder rests.';
}
$('#operation').addEventListener('change', updateForm);
// Stop when editing begins, not just on submit, so displayed orders stay stable.
$('#order-form').addEventListener('focusin', () => {
  if (timer) stopPlayback();
});
$('#order-form').addEventListener('submit', (event) => {
  event.preventDefault();
  stopPlayback();
  if (isGuided()) guidedInterrupted = true;
  const kind = $('#operation').value;
  const id = Number($('#order-id').value);
  const command = {
    kind,
    id,
    side:
      kind === 'REPLACE' ? book.orders.find((order) => order.id === id)?.side : $('#side').value,
    price: Number($('#price').value),
    quantity: Number($('#quantity').value),
  };
  const events = execute(command);
  const rejection = events.find((event) => event.type === 'REJECTED');
  if (!rejection && kind === 'ADD')
    $('#order-id').value = nextAvailableId(book, id === limits.id ? 1 : id + 1);
  const traded = events
    .filter((event) => event.type === 'TRADE')
    .reduce((sum, event) => sum + event.quantity, 0);
  $('#narration').textContent = rejection
    ? `Rejected: ${rejection.reason.replaceAll('_', ' ')}. The resting book is unchanged. You can edit the command and try again.`
    : `${kind} #${id} accepted.${traded ? ` ${traded} units traded.` : ' No trades were generated.'} Press Play to continue simulated flow on this same book.${guidedInterrupted ? ' Reset to restart the guided example.' : ''}`;
});
updateForm();
reset();
