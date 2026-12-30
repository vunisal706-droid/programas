// Aspecto de Programas: pone los dibujos en 3D donde antes había emoticonos. No toca datos ni funciones.
(function () {
  const O = ['plan', 'agenda', 'pizarra', 'reunion', 'diana', 'monedas', 'texto', 'plato', 'planta', 'gente', 'sesiones', 'evaluacion', 'pack', 'movil', 'subir', 'bajar', 'firma', 'imprime', 'reloj', 'lupa', 'tablon', 'problemas', 'pdfword', 'agora', 'registro', 'sol', 'puzle', 'pa', 'pb', 'pc'];
  const E = { '🏠': 'plan', '🏫': 'plan', '📅': 'agenda', '🗓️': 'agenda', '🧑‍🏫': 'pizarra', '🤝': 'reunion', '🎥': 'reunion', '🎯': 'diana', '💶': 'monedas', '📄': 'texto', '🍽️': 'plato', '🌱': 'planta', '👧': 'gente', '👥': 'gente', '👤': 'gente', '📋': 'sesiones', '✅': 'sesiones', '📈': 'evaluacion', '📊': 'evaluacion', '📦': 'pack', '📲': 'movil', '📤': 'subir', '🟢': 'subir', '📥': 'bajar', '✍️': 'firma', '🖨️': 'imprime', '⏳': 'reloj', '🕒': 'reloj', '🏢': 'reloj', '👁️': 'lupa', '📌': 'tablon', '🧾': 'problemas', '📑': 'pdfword', '📘': 'agora', '📝': 'registro', '☀️': 'sol' };
  const CARAS = { '👨‍🏫': 'pa', '👩‍🏫': 'pb', '🧑‍🏫': 'pc' };
  const claves = Object.keys(E).sort((a, b) => b.length - a.length);
  const icono = n => { const k = O.indexOf(n), i = document.createElement('i'); i.className = 'i3'; i.setAttribute('aria-hidden', 'true'); i.style.setProperty('--x', k % 10); i.style.setProperty('--y', Math.floor(k / 10)); return i; };
  const titulo = h => {
    const t = h.firstChild; if (!t || t.nodeType !== 3) return;
    const s = t.nodeValue.trimStart(), k = claves.find(c => s.startsWith(c)); if (!k) return;
    t.nodeValue = s.slice(k.length).replace(/^\uFE0F?\s*/, '');
    const r = document.createElement('span'); while (h.firstChild) r.appendChild(h.firstChild);
    h.append(icono(E[k]), r);
  };
  const cara = e => { const s = e.textContent.trim(); if (e.firstElementChild || !s) return; const n = (e.closest('.op.per') && CARAS[s]) || E[s]; if (n) e.replaceChildren(icono(n)); };
  const pinta = () => {
    document.querySelectorAll('main h2, dialog h2').forEach(titulo);
    document.querySelectorAll('.op .e').forEach(cara);
    const s = document.querySelector('#nav button.on'); if (s && document.body.dataset.sec !== s.dataset.s) document.body.dataset.sec = s.dataset.s;
  };
  document.querySelectorAll('#nav button').forEach(b => { const n = { panel: 'plan', plazos: 'agenda', acomp: 'pizarra', reuniones: 'reunion', palancas: 'diana', eco: 'monedas', memorias: 'texto', apertura: 'plato' }[b.dataset.s]; if (n) b.prepend(icono(n)); });
  new MutationObserver(pinta).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  pinta();
})();
