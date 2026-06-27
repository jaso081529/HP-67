(function normalizeHp67Icons() {
  const iconMap = new Map([
    ['💾', 'save'], ['📋', 'copy'], ['🗑️', 'trash'], ['🗑', 'trash'], ['💬', 'message'],
    ['📄', 'file'], ['📦', 'package'], ['📅', 'calendar'], ['🖨️', 'print'], ['🖨', 'print'],
    ['✏️', 'pencil'], ['✏', 'pencil'], ['⚠️', 'warning'], ['⚠', 'warning'], ['✅', 'check'],
    ['🔧', 'wrench'], ['💡', 'idea'], ['📝', 'file'], ['📊', 'calculator'], ['📥', 'download'],
    ['📤', 'upload'], ['➕', 'plus'], ['🔔', 'bell'], ['↺', 'reset'],
    ['🌙', 'moon'], ['☀️', 'sun'], ['☀', 'sun'], ['⚡', 'zap'], ['◀', 'chevron-left'], ['▶', 'chevron-right'],
    ['🔍', 'search'], ['👤', 'user'], ['👥', 'users'], ['💰', 'euro'], ['📸', 'camera'], ['📜', 'history'],
    ['🧮', 'calculator'], ['⏱', 'timer'], ['⏰', 'timer'], ['⚙️', 'settings'], ['⚙', 'settings'], ['💸', 'banknote'],
    ['🗓', 'calendar'], ['📐', 'ruler'], ['📏', 'ruler'], ['♻️', 'recycle'], ['♻', 'recycle'], ['⬆', 'arrow-up'],
    ['🏠', 'home'], ['🧰', 'wrench'], ['🧾', 'receipt'], ['🛠', 'wrench'], ['↩️', 'reset'], ['↩', 'reset'],
    ['➡️', 'arrow-right'], ['➡', 'arrow-right'], ['📂', 'folder'], ['📁', 'folder'], ['👕', 'shirt'], ['🖼️', 'image'], ['🖼', 'image'],
    ['✂️', 'scissors'], ['✂', 'scissors'], ['🎉', 'check'], ['⏸', 'pause'], ['☐', 'square'], ['☑', 'check'],
    ['🎯', 'target'], ['💧', 'droplets'], ['🚨', 'siren'], ['👏', 'check'],
  ]);
  const iconPattern = new RegExp([...iconMap.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp).join('|'), 'gu');

  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function makeIcon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'ui-icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `../hp67-ui-icons.svg#hp-${name}`);
    svg.appendChild(use);
    return svg;
  }

  function normalizeTextNode(node) {
    const text = node.nodeValue;
    if (!text || !iconPattern.test(text)) return;
    iconPattern.lastIndex = 0;
    const fragment = document.createDocumentFragment();
    let index = 0;
    for (const match of text.matchAll(iconPattern)) {
      if (match.index > index) fragment.append(text.slice(index, match.index));
      fragment.append(makeIcon(iconMap.get(match[0])));
      index = match.index + match[0].length;
    }
    if (index < text.length) fragment.append(text.slice(index));
    node.replaceWith(fragment);
  }

  function normalize(root) {
    if (!root || root.nodeType === Node.TEXT_NODE) return normalizeTextNode(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent || ['SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION'].includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(normalizeTextNode);
  }

  const start = () => {
    normalize(document.body);
    new MutationObserver((mutations) => mutations.forEach((mutation) => mutation.addedNodes.forEach(normalize)))
      .observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
