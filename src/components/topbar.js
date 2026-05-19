/**
 * Top navigation bar
 */

export function renderTopbar(activePath = '/') {
  const links = [
    { path: '/', label: 'Home' },
    { path: '/quiz', label: 'Practice' },
  ];

  const nav = links.map(l => {
    const cls = l.path === activePath ? 'active' : '';
    return `<a href="#${l.path}" class="${cls}">${l.label}</a>`;
  }).join('');

  return `
    <div class="topbar">
      <a href="#/" class="logo">TOEIC<small>Adaptive v4</small></a>
      <nav>${nav}</nav>
    </div>
  `;
}
