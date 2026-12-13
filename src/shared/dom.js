function element(tag, className, label) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (label !== undefined) node.textContent = label;
  return node;
}

function icon(info, className) {
  const box = element('span', className + (info.sprite ? '' : ' missing'));
  box.setAttribute('aria-hidden', 'true');
  if (info.sprite) {
    const img = element('img'); img.alt = ''; img.src = info.sprite; box.append(img);
  } else box.textContent = info.label.slice(0, 1);
  return box;
}

// Keep one outstanding frame per list. A filter change replaces the queue,
// including work targeting groups that are no longer in the document.
function createRowRenderer(host) {
  let frame, pending = [], offset = 0;
  function draw(limit) {
    const end = Math.min(pending.length, offset + limit);
    while (offset < end) pending[offset++]();
    if (offset < pending.length) {
      frame = requestAnimationFrame(() => draw(80));
    } else {
      pending = [];
      frame = undefined;
      host.setAttribute('aria-busy', 'false');
    }
  }
  function render(rows, first = 40) {
    if (frame !== undefined) cancelAnimationFrame(frame);
    pending = rows;
    offset = 0;
    host.setAttribute('aria-busy', 'true');
    draw(typeof requestAnimationFrame === 'function' ? first : Infinity);
  }
  function finish() {
    if (frame === undefined) return;
    cancelAnimationFrame(frame);
    draw(Infinity);
  }
  return { render, finish };
}
