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
