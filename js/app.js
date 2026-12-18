/* Almacenamiento seguro: si el visor bloquea localStorage, la app funciona en memoria en vez de detenerse */
let storeBlocked = false;
const store = (() => {
  try { localStorage.getItem('shinobiTest'); return localStorage; }
  catch (e) {
    storeBlocked = true;
    const m = new Map();
    return {
      getItem: k => m.has(k) ? m.get(k) : null,
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: k => { m.delete(k); },
      key: n => [...m.keys()][n] ?? null,
      get length() { return m.size; }
    };
  }
})();

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
const sfxMaster = audioCtx.createGain();
sfxMaster.gain.value = 0.7;
sfxMaster.connect(audioCtx.destination);
let sfxMuted = false;
try { sfxMuted = store.getItem('shinobiSoundMuted') === '1'; } catch (e) {}

function playTone(freq = 520, duration = 0.12, type = 'sine', vol = 0.08, delay = 0) {
  if (sfxMuted) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(sfxMaster);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

// Campana suave: fundamental + parciales que se apagan antes
function playBell(freq, vol = 0.06, dur = 0.8, delay = 0) {
  playTone(freq, dur, 'sine', vol, delay);
  playTone(freq * 2.01, dur * 0.6, 'sine', vol * 0.35, delay);
  playTone(freq * 3.0, dur * 0.3, 'sine', vol * 0.12, delay);
}

// Golpe grave tipo taiko (el tono baja rápido)
function playThump(vol = 0.16, delay = 0) {
  if (sfxMuted) return;
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(150, t0);
  osc.frequency.exponentialRampToValueAtTime(42, t0 + 0.32);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
  osc.connect(gain);
  gain.connect(sfxMaster);
  osc.start(t0);
  osc.stop(t0 + 0.5);
}

// Marcar una serie: S1 = Do, S2 = Mi, S3 = Sol
const SET_NOTES = [523.25, 659.25, 783.99];
function sfxSet(i = 0) { playBell(SET_NOTES[i % 3], 0.06, 0.35); }
function sfxAllSets() { [0, 1, 2].forEach(i => playBell(SET_NOTES[i], 0.055, 0.4, i * 0.07)); }
function sfxUndo() { playTone(330, 0.1, 'sine', 0.04); }

// Fin de temporizador: gong suave de tres notas
function sfxTimerEnd() {
  playBell(392, 0.08, 1.4);
  playBell(587.33, 0.06, 1.2, 0.28);
  playBell(783.99, 0.05, 1.6, 0.56);
}

// Bono de Excelia: golpe de tambor, arpegio ascendente y acorde final
function sfxEpic() {
  if (sfxMuted) return;
  playThump(0.18, 0);
  playThump(0.14, 0.34);
  [293.66, 440, 587.33, 739.99, 880, 1174.66].forEach((f, i) => {
    playTone(f, 0.28, 'triangle', 0.07, 0.4 + i * 0.1);
    playBell(f, 0.03, 0.5, 0.4 + i * 0.1);
  });
  [587.33, 739.99, 880, 1174.66].forEach(f => playBell(f, 0.06, 2.0, 1.05));
  playTone(73.42, 2.0, 'sine', 0.08, 1.05);
}

function playCheckSound(allDone, idx = 0, on = true) {
  if (!on) return sfxUndo();
  sfxSet(idx);
  if (allDone) playBell(1174.66, 0.05, 0.5, 0.1);
}

const SND_ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>';
const SND_ICON_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>';
function updateSoundBtn() {
  const b = document.getElementById('btn-sound');
  if (!b) return;
  b.innerHTML = sfxMuted ? SND_ICON_OFF : SND_ICON_ON;
  b.classList.toggle('off', sfxMuted);
  b.setAttribute('aria-pressed', String(!sfxMuted));
  b.title = sfxMuted ? 'Activar sonidos' : 'Silenciar sonidos';
  b.setAttribute('aria-label', b.title);
}
function toggleSound() {
  sfxMuted = !sfxMuted;
  try { store.setItem('shinobiSoundMuted', sfxMuted ? '1' : '0'); } catch (e) {}
  updateSoundBtn();
  if (!sfxMuted) playBell(880, 0.06, 0.4);
}

function playFanfare(big) {
  const n = big ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568] : [523.25, 659.25, 783.99, 1046.5];
  n.forEach((f, i) => setTimeout(() => { playTone(f, 0.2, 'triangle', 0.09); playTone(f * 2, 0.3, 'sine', 0.025); }, i * 110));
  setTimeout(() => { playTone(1046.5, 0.8, 'triangle', 0.08); playTone(1318.5, 0.8, 'sine', 0.05); playTone(783.99, 0.8, 'sine', 0.05); if (big) playTone(261.6, 0.9, 'sawtooth', 0.03); }, n.length * 110);
}

function burst(x, y, n = 10, dist = 60) {
  const colors = ['#fde047', '#eab308', '#fff7c2', '#f97316'];
  for (let i = 0; i < n; i++) {
    const e = document.createElement('i');
    e.className = 'spark';
    e.style.cssText = `left:${x}px;top:${y}px;background:${colors[i % 4]}`;
    document.body.appendChild(e);
    const a = Math.random() * Math.PI * 2, d = dist * (0.4 + Math.random() * 0.9);
    e.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d + 24}px)) scale(0)`, opacity: 0 }
    ], { duration: 500 + Math.random() * 450, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => e.remove();
  }
}

function clickRing(x, y) {
  const r = document.createElement('i');
  r.className = 'click-ring';
  r.style.cssText = `left:${x}px;top:${y}px`;
  document.body.appendChild(r);
  r.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(4)', opacity: 0 }],
    { duration: 520, easing: 'ease-out' }).onfinish = () => r.remove();
}

document.addEventListener('pointerdown', e => {
  const btn = e.target.closest('button, .day-pill');
  burst(e.clientX, e.clientY, btn ? 12 : 6, btn ? 55 : 30);
  clickRing(e.clientX, e.clientY);
  if (btn) playTone(900 + Math.random() * 350, 0.05, 'sine', 0.03);
});

const STAT_ICONS = { Fuerza: '⚔', Resistencia: '🛡', Destreza: '🎯', Agilidad: '⚡', Inteligencia: '📘', Velocidad: '💨', Reflejos: '👁', Equilibrio: '☯', Disciplina: '🔱' };

function countUp(el, to) {
  const t0 = performance.now(), dur = 550;
  (function step(t) {
    const k = Math.min(1, (t - t0) / dur);
    el.textContent = '+' + Math.round(to * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}

function showSummary(title, text, before, lvBefore) {
  const leveled = appState.level > lvBefore;
  const saved = leveled ? appState.poderAcumuladoNivelesAnteriores.slice(-1)[0] : null;
  const after = saved ? saved.atributos : appState.stats;
  const rows = Object.keys(after).map(k => ({ k, d: after[k] - before[k] })).filter(r => r.d > 0);
  const total = rows.reduce((a, r) => a + r.d, 0);
  document.getElementById('summary-title').textContent = title;
  document.getElementById('summary-text').textContent = text;

  const box = document.getElementById('summary-rewards');
  box.innerHTML = rows.map(r => `<div class="reward-row sum-row"><span>${STAT_ICONS[r.k] || '✦'} ${r.k}</span><span>+0</span></div>`).join('')
    + `<div class="reward-row sum-row sum-total"><span>✦ TOTAL DEL DÍA</span><span>+0</span></div>`;

  let extra = `<div class="reward-row"><span>🥷 Senda Shinobi</span><span>+1 Jornada</span></div>`;
  extra += window._upgradeHtml || ''; window._upgradeHtml = '';
  if (leveled) {
    extra += `<div class="levelup">⬆ ¡SUBISTE DE NIVEL! Nv. ${lvBefore} → Nv. ${appState.level}</div>`;
    extra += `<div class="skill-unlock">✦ ${saved.puntos} PTS del Nv. ${saved.nivel} guardados. Tus atributos vuelven a I 0.</div>`;
  }
  SKILLS.filter(k => skillUnlocked(k) && !skillUnlocked(k, lvBefore, window._ukemiBefore)).forEach(k => {
    extra += `<div class="skill-unlock">🔓 Habilidad desbloqueada: <strong>[${k.name}]</strong> (${k.type})</div>`;
  });
  const ex = document.getElementById('summary-extra');
  ex.innerHTML = '';
  document.getElementById('victory-modal').classList.add('active');

  const kids = [...box.children];
  kids.forEach((el, i) => {
    el.style.animationDelay = `${i * 110}ms`;
    const target = i === kids.length - 1 ? total : rows[i].d;
    setTimeout(() => {
      countUp(el.lastElementChild, target);
      playTone(480 + i * 70, 0.1, 'triangle', 0.07);
      const r = el.getBoundingClientRect();
      burst(r.right - 30, r.top + r.height / 2, 5, 30);
    }, 300 + i * 110);
  });

  const end = 300 + kids.length * 110 + 350;
  setTimeout(() => {
    ex.innerHTML = extra;
    playFanfare(leveled);
    for (let i = 0; i < (leveled ? 7 : 4); i++) {
      setTimeout(() => burst(innerWidth * (0.25 + Math.random() * 0.5), innerHeight * (0.2 + Math.random() * 0.4), 28, 130), i * 140);
    }
  }, end);
}

const popKeys = new Set();
let prevDone = {}, prevCount = null;

const REP_IDS = ['q1', 'q2', 'q3', 'q4', 'q5', 'q13', 'q14'];

/* 3 Ramas de Constitución / Objetivo Físico (12 personalizadas + 2 fijas: q8 y q12) */
const OBJETIVOS_CONFIG = {
  compacto: {
    label: 'Compacto, Ágil y Explosivo',
    titles: {
      q1: 'Planchas Explosivas / Clásicas',
      q2: 'Remo Inclinado Dinámico',
      q3: 'Press Militar Explosivo',
      q4: 'Curl de Bíceps + Agarre Rápido',
      q5: 'Sentadilla Explosiva / Zancadas Reactivas',
      q6: 'Escaladores Rápidos + Plancha',
      q7: 'Sprint Intenso (Aceleración)',
      q8: 'Leer libros',
      q9: 'Ukemi + Equilibrio Dinámico a un Pie',
      q10: 'Regate Rápido, Cambios de Ritmo y Toques',
      q11: 'Movilidad Reactiva de Cadera y Tobillos',
      q12: 'Respiración Tanden (Enfoque Yin)',
      q13: 'Elevación de Piernas / Tijeras Rápidas',
      q14: 'Giros Rusos Explosivos (Oblicuos)'
    },
    extraGains: { q5: { Agilidad: 1 }, q7: { Velocidad: 1 }, q10: { Agilidad: 1, Velocidad: 1 }, q14: { Agilidad: 1 } }
  },
  potente: {
    label: 'Alto, Fuerte y Potente',
    titles: {
      q1: 'Planchas Declinadas / Lastradas',
      q2: 'Remo Inclinado con Pausa Isométrica',
      q3: 'Flexiones en Pica / Press Estricto',
      q4: 'Curl de Bíceps Excéntrico Lento (3s)',
      q5: 'Sentadilla Búlgara / Profunda Lenta',
      q6: 'Plancha RKC Máxima Tensión + Escaladores',
      q7: 'Sprint de Potencia Anaeróbica',
      q8: 'Leer libros',
      q9: 'Ukemi + Isometría de Estabilidad',
      q10: 'Protección de Balón, Giro y Remate Potente',
      q11: 'Descompresión de Hombros, Espalda y Cadera',
      q12: 'Respiración Tanden (Enfoque Yin)',
      q13: 'Elevación de Piernas Estricta (Bajada Lenta)',
      q14: 'Giros Rusos con Carga / Pausa Isométrica'
    },
    extraGains: { q1: { Fuerza: 1 }, q2: { Fuerza: 1 }, q3: { Fuerza: 1 }, q5: { Fuerza: 2, Equilibrio: 1 }, q13: { Fuerza: 1 } }
  },
  equilibrado: {
    label: 'Atléticamente Equilibrado',
    titles: {
      q1: 'Planchas Clásicas Controladas',
      q2: 'Remo Inclinado Completo',
      q3: 'Press Militar Estricto',
      q4: 'Curl de Bíceps Alterno',
      q5: 'Sentadillas + Zancadas Alternas',
      q6: 'Escaladores + Plancha Isométrica',
      q7: 'Intervalos de Ritmo Sostenido',
      q8: 'Leer libros',
      q9: 'Caídas Seguras (Ukemi) + Equilibrio',
      q10: 'Control Orientado y Conducción Continua',
      q11: 'Movilidad Articular Integral',
      q12: 'Respiración Tanden (Enfoque Yin)',
      q13: 'Elevación de Piernas Controlada',
      q14: 'Giros Rusos Alternos (Core Rotacional)'
    },
    extraGains: { q6: { Resistencia: 1 }, q10: { Resistencia: 1 }, q11: { Resistencia: 1 }, q13: { Resistencia: 1 } }
  }
};

const QUEST_BASE = [
  { id: 'q11', icon: '🧘', title: 'Movilidad y Estiramiento Activo' },
  { id: 'q9', icon: '🥋', title: 'Caídas Seguras (Ukemi) + Equilibrio' },
  { id: 'q10', icon: '⚽', title: 'Técnica de Fútbol / Agilidad' },
  { id: 'q5', icon: '⚡', title: 'Sentadillas o Zancadas' },
  { id: 'q1', icon: '🔥', title: 'Planchas' },
  { id: 'q2', icon: '⚔', title: 'Remo Inclinado' },
  { id: 'q3', icon: '🔱', title: 'Press Militar' },
  { id: 'q4', icon: '💪', title: 'Curl de Bíceps' },
  { id: 'q6', icon: '🥷', title: 'Escaladores + Plancha' },
  { id: 'q13', icon: '🛡️', title: 'Elevación de Piernas (Abdomen Inferior)' },
  { id: 'q14', icon: '🌀', title: 'Giros Rusos (Core Rotacional)' },
  { id: 'q7', icon: '🌪', title: 'Sprint Intenso' },
  { id: 'q12', icon: '☯', title: 'Respiración Tanden (Enfoque Yin)' },
  { id: 'q8', icon: '📜', title: 'Leer Libros' }
];

const QUEST_GAINS = {
  q1: { Fuerza: 4, Resistencia: 2, Disciplina: 1 },
  q2: { Fuerza: 4, Destreza: 2, Disciplina: 1 },
  q3: { Fuerza: 3, Equilibrio: 2, Disciplina: 1 },
  q4: { Fuerza: 3, Destreza: 3, Disciplina: 1 },
  q5: { Resistencia: 2, Agilidad: 3, Equilibrio: 5, Disciplina: 1 },
  q6: { Resistencia: 5, Agilidad: 4, Equilibrio: 4, Reflejos: 3, Disciplina: 1 },
  q7: { Resistencia: 7, Velocidad: 14, Agilidad: 8, Reflejos: 6, Disciplina: 1 },
  q8: { Inteligencia: 18, Destreza: 8, Reflejos: 3, Disciplina: 8 },

  asc1: { Fuerza: 12, Resistencia: 8, Equilibrio: 10, Disciplina: 15, Agilidad: 10, Destreza: 10 },
  asc2: { Fuerza: 15, Resistencia: 10, Equilibrio: 12, Disciplina: 20, Agilidad: 12, Destreza: 12, Velocidad: 10 },
  asc3: { Fuerza: 20, Resistencia: 15, Equilibrio: 15, Disciplina: 25, Agilidad: 15, Destreza: 15, Velocidad: 15, Reflejos: 10 },

  q9: { Equilibrio: 6, Destreza: 4, Reflejos: 4 },
  q10: { Agilidad: 7, Velocidad: 5, Reflejos: 4 },
  q11: { Equilibrio: 6, Resistencia: 4 },
  q12: { Disciplina: 5, Inteligencia: 4 },
  q13: { Resistencia: 3, Equilibrio: 3, Fuerza: 2, Disciplina: 1 },
  q14: { Equilibrio: 4, Agilidad: 3, Reflejos: 2, Disciplina: 1 }
};
const BONO_MIN = 7, BONO_EXCELIA = 0.15;

const QUEST_FILTERS = {
  fuerza: ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q13', 'q14'],
  cardio: ['q6', 'q7', 'q10'],
  mente: ['q8', 'q9', 'q10', 'q11', 'q12']
};
let questFilter = 'todas';

function setQuestFilter(f) {
  questFilter = f;
  closeTips();
  document.querySelectorAll('.q-tab').forEach(b => {
    b.classList.toggle('on', b.dataset.f === f);
    b.setAttribute('aria-pressed', String(b.dataset.f === f));
  });
  document.getElementById('quests-list').scrollTop = 0;
  renderQuests();
}

/* Sobrecarga progresiva: contadores de sesiones completadas por ejercicio (appState.prog) */
/* Nivel inicial: 'principiante' (base 12), 'intermedio' (base 16), 'avanzado' (base 20) */
/* Progresión semanal: +2 reps cada 4 sesiones completadas (1 semana = Lun, Mar, Jue, Vie) */
function baseRepsForLevel() {
  const nivel = appState.nivelInicial || 'intermedio';
  return nivel === 'principiante' ? 12 : nivel === 'avanzado' ? 20 : 16;
}
function baseQ6SecsForLevel() {
  const nivel = appState.nivelInicial || 'intermedio';
  return nivel === 'principiante' ? 30 : nivel === 'avanzado' ? 60 : 45;
}
function baseSprintRoundsForLevel() {
  const nivel = appState.nivelInicial || 'intermedio';
  return nivel === 'principiante' ? 6 : nivel === 'avanzado' ? 8 : 7;
}
function repsFor(c) { return baseRepsForLevel() + Math.floor(c / 4) * 2; }
function q6Secs(c) { return baseQ6SecsForLevel() + Math.floor(c / 4) * 15; }
function sprintRounds(c) { return baseSprintRoundsForLevel() + Math.floor(c / 4); }
function q6Dur() { return q6Secs(appState.prog.q6); }
function sprintRoundsNow() { return sprintRounds(appState.prog.q7); }

function getAscTimerTarget(qid) {
  if (!appState.ascensionActive) return null;
  const challenges = getAscensionChallenges(appState.level + 1);
  const ch = challenges.find(c => c.id === ('asc_' + qid));
  if (!ch) return null;
  return {
    chId: ch.id,
    sec: ch.sec || q6Dur(),
    rounds: ch.rounds || sprintRoundsNow()
  };
}

function markTimerRoundDone(qid, roundIdx) {
  const asc = getAscTimerTarget(qid);
  if (asc) {
    if (!appState.ascensionProgress[asc.chId]) appState.ascensionProgress[asc.chId] = [];
    appState.ascensionProgress[asc.chId][roundIdx] = true;
  } else {
    if (!appState.checks[qid]) appState.checks[qid] = [];
    appState.checks[qid][roundIdx] = true;
  }
}
function ses(n) { return n + (n === 1 ? ' sesión' : ' sesiones'); }

/* ===== HABILIDADES (Tope Nivel 10 · Estilo DanMachi) ===== */
const SKILLS = [
  { name: 'Paso Relámpago', type: 'Pasiva', lv: 1, desc: 'Centro de gravedad bajo, arranque explosivo y cambios de dirección ágiles.', train: ['5. Sentadillas o Zancadas', '7. Sprint intenso', '⚽ Partidos de Fútbol'] },
  { name: 'Mente Estratégica', type: 'Pasiva', lv: 2, desc: 'Atención sostenida, lectura táctica y toma de decisiones bajo fatiga (Zanshin).', train: ['8. Leer libros', '12. Respiración Tanden'] },
  { name: 'Núcleo de Acero', type: 'Pasiva', lv: 2, desc: 'Estabilidad anti-rotación del core (Tanden) que protege la zona lumbar en choques.', train: ['6. Escaladores + Plancha', '1. Planchas'] },
  { name: 'Cáscara de Bambú', type: 'Activa', lv: 3, ukemi: true, desc: 'Reflejo de amortiguación y rodada diagonal (Ukemi) que disipa impactos al caer.', train: ['9. Caídas Seguras (Ukemi) + Equilibrio'] },
  { name: 'Tracción de Hierro', type: 'Activa', lv: 3, desc: 'Fuerza de empuje, tracción escapular y blindaje de hombros en duelos físicos.', train: ['2. Remo inclinado', '3. Press militar', '4. Curl de bíceps'] },
  { name: 'Pisada Silenciosa', type: 'Pasiva', lv: 4, desc: 'Recepción suave sobre metatarsos (Nuki-ashi) que reduce el impacto articular y el ruido al correr.', train: ['9. Caídas Seguras (Ukemi) + Equilibrio', '11. Movilidad y Estiramiento Activo', '7. Sprint intenso'] },
  { name: 'Zancada Fantasma', type: 'Activa', lv: 4, desc: 'Zancada elástica y reactiva que maximiza la aceleración en los primeros 10 metros.', train: ['7. Sprint intenso', '5. Sentadillas o Zancadas'] },
  { name: 'Ojo de Halcón', type: 'Pasiva', lv: 5, desc: 'Visión periférica ampliada para detectar espacios libres y rivales sin fijar la vista.', train: ['10. Técnica de Fútbol / Agilidad', '⚽ Partidos de Fútbol', '8. Leer libros'] },
  { name: 'Raíz Inamovible', type: 'Pasiva', lv: 5, desc: 'Propiocepción avanzada de tobillo y cadera que evita torceduras y mantiene el equilibrio bajo presión.', train: ['9. Equilibrio a un pie', '11. Movilidad y Estiramiento Activo'] },
  { name: 'Brazo del Trueno', type: 'Activa', lv: 6, desc: 'Potencia explosiva de tren superior para proteger el balón y ganar duelos cuerpo a cuerpo.', train: ['1. Planchas', '3. Press militar', '2. Remo inclinado'] },
  { name: 'Recuperación Cardíaca', type: 'Pasiva', lv: 6, desc: 'Control respiratorio nasal que baja las pulsaciones en segundos tras un sprint máximo.', train: ['12. Respiración Tanden', '7. Sprint intenso'] },
  { name: 'Articulación Elástica', type: 'Pasiva', lv: 7, desc: 'Rango de movimiento óptimo en cadera y tobillos que previene desgarros en estiramientos bruscos.', train: ['11. Movilidad y Estiramiento Activo'] },
  { name: 'Pulmón de Hierro', type: 'Pasiva', lv: 7, desc: 'Alta capacidad aeróbica y resistencia a la fatiga durante los 90 minutos de partido.', train: ['⚽ Partidos de Fútbol', '7. Sprint intenso', '6. Escaladores + Plancha'] },
  { name: 'Contragolpe Letal', type: 'Activa', lv: 8, desc: 'Transición inmediata de defensa a ataque combinando velocidad máxima y control de balón.', train: ['10. Técnica de Fútbol / Agilidad', '7. Sprint intenso'] },
  { name: 'Voluntad Inquebrantable', type: 'Pasiva', lv: 8, desc: 'Tolerancia mental al esfuerzo intenso y disciplina constante incluso en días de cansancio.', train: ['8. Leer libros', '12. Respiración Tanden', '🔥 Rachas cumplidas (Bitácora)'] },
  { name: 'Agarre de Tornillo', type: 'Pasiva', lv: 8, desc: 'Fuerza isométrica en antebrazos, manos y bíceps para control y sujeción firme.', train: ['2. Remo inclinado', '4. Curl de bíceps'] },
  { name: 'Instinto de Supervivencia', type: 'Activa', lv: 9, desc: 'Reacción automática ante tropiezos, empujones o caídas imprevistas sin pérdida de control.', train: ['9. Caídas Seguras (Ukemi) + Equilibrio', '⚽ Partidos de Fútbol'] },
  { name: 'Flujo del Tanden', type: 'Pasiva', lv: 9, desc: 'Sincronización total entre respiración abdominal y explosividad muscular en cada movimiento.', train: ['12. Respiración Tanden', '1. Planchas', '5. Sentadillas o Zancadas'] },
  { name: 'Velocidad de Incursión', type: 'Activa', lv: 9, desc: 'Capacidad de repetir sprints de alta intensidad sin pérdida de técnica ni velocidad.', train: ['7. Sprint intenso (6-8 rondas)', '⚽ Partidos de Fútbol'] },
  { name: 'Dominio Integral Shinobi', type: 'Definitiva', lv: 10, desc: 'Maestría completa de fuerza funcional, resistencia, equilibrio, técnica y calma mental.', train: ['Todas las ramas de entrenamiento'] }
];

function skillUnlocked(k, level = appState.level, ukemi = appState.ukemiSesiones) {
  return level >= k.lv && (!k.ukemi || ukemi > 0);
}

function openSkill(i) {
  const k = SKILLS[i], has = skillUnlocked(k);
  let when = has ? `Obtenida en Nv. ${k.lv}` : `Se desbloquea al alcanzar Nv. ${k.lv}`;
  if (k.ukemi && !has) {
    when = appState.level >= k.lv
      ? 'Nivel alcanzado: finaliza una jornada con el encargo 9 (Ukemi) para despertarla'
      : `Se desbloquea al alcanzar Nv. ${k.lv}` + (appState.ukemiSesiones > 0 ? ' (Ukemi ya entrenado ✓)' : ' y finalizar una jornada con el encargo 9 (Ukemi)');
  }
  document.getElementById('skm-type').textContent = k.type;
  document.getElementById('skm-name').textContent = `[${k.name}]`;
  document.getElementById('skm-desc').textContent = k.desc;
  document.getElementById('skm-when').textContent = (has ? '✓ ' : '🔒 ') + when;
  document.getElementById('skm-train').innerHTML = k.train.map(t => `<li>${t}</li>`).join('');
  document.getElementById('skill-modal').classList.add('open');
  document.getElementById('skm-close').focus();
  playTone(700, 0.08, 'sine', 0.05);
}

function closeSkill() { document.getElementById('skill-modal').classList.remove('open'); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSkill(); });
let QUESTS_CONFIG = [];
function getObjetivoCfg() {
  return OBJETIVOS_CONFIG[appState.objetivoFisico] || OBJETIVOS_CONFIG.compacto;
}

function setObjetivoFisico(val) {
  if (!OBJETIVOS_CONFIG[val]) return;
  appState.objetivoFisico = val;
  saveState();
  closeTips();
  renderAll();
  playTone(760, 0.12, 'triangle', 0.08);
  showToast(`✦ Constitución activa: ${OBJETIVOS_CONFIG[val].label}`);
}

function buildQuests() {
  const P = appState.prog;
  const objCfg = getObjetivoCfg();
  // Equilibrio time for q9 based on nivelInicial
  const eqTime = (appState.nivelInicial === 'principiante' ? 30 : appState.nivelInicial === 'avanzado' ? 60 : 45);
  QUESTS_CONFIG = QUEST_BASE.map((b, idx) => {
    const num = idx + 1;
    const q = { ...b, title: `${num}. ${objCfg.titles[b.id] || b.title}`, tag: '', tagCls: '' };
    if (REP_IDS.includes(b.id)) {
      const c = P[b.id], r = repsFor(c);
      q.sub = `3 series × ${r} reps`;
      q.labels = ['S1', 'S2', 'S3'];
      // Cap raised to ~50 reps for mastery
      if (r >= 50) { q.tag = '★ DOMINADO · sube la carga'; q.tagCls = 'mastered'; }
      else q.tag = `Carga +${Math.floor(c / 4) * 2} · +2 reps en ${ses(4 - (c % 4 || 4))}`;
    } else if (b.id === 'q6') {
      const c = P.q6, sec = q6Secs(c);
      q.sub = `3 rondas × (${sec}s escaladores + ${sec}s plancha)`;
      q.labels = ['R1', 'R2', 'R3'];
      q.tag = `+${Math.floor(c / 4) * 15}s · +15s en ${ses(4 - (c % 4 || 4))}`;
    } else if (b.id === 'q7') {
      const c = P.q7, n = sprintRounds(c);
      q.sub = `${n} rondas × (45s sprint / 20s descanso)`;
      q.labels = Array.from({ length: n }, (_, i) => 'R' + (i + 1));
      if (n >= 12) { q.tag = '★ TOPE 12 rondas · protege tus piernas'; q.tagCls = 'mastered'; }
      else q.tag = `+${n - baseSprintRoundsForLevel()} rondas · +1 ronda en ${ses(4 - (c % 4 || 4))}`;
      const a = appState.checks.q7 || [];
      while (a.length < n) a.push(false);
      a.length = n;
      appState.checks.q7 = a;
    } else if (b.id === 'q8') {
      q.sub = 'Enfoque mental · 30 min';
      q.labels = ['30m'];
    } else if (b.id === 'q9') {
      q.sub = `3 rondas · (Rodadas Ukemi + ${eqTime}s equilibrio a un pie)`;
      q.labels = ['R1', 'R2', 'R3'];
      q.tag = 'Sube Equilibrio · Destreza · Reflejos';
    } else if (b.id === 'q10') {
      q.sub = '15 min · (Control de balón, cambios de ritmo y coordinación)';
      q.labels = ['15m'];
      q.tag = 'Sube Agilidad · Velocidad · Reflejos';
    } else if (b.id === 'q11') {
      q.sub = '10 min · (Cadera, tobillos, hombros y descarga muscular)';
      q.labels = ['10m'];
      q.tag = 'Sube Equilibrio · Resistencia · ideal en descanso';
    } else {
      q.sub = '5 min · (Respiración nasal controlada 4-4-8)';
      q.labels = ['5m'];
      q.tag = 'Sube Disciplina · Inteligencia';
    }
    return q;
  });
}

function getAscensionChallenges(targetLevel) {
  const currentReps = repsFor(appState.prog.q1 || 0);
  const objCfg = getObjetivoCfg();

  if (targetLevel === 2) {
    const r = Math.max(20, currentReps + 8);
    return [
      { id: 'asc_q1', baseId: 'q1', icon: '🔥', title: `1. ${objCfg.titles.q1 || 'Planchas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q2', baseId: 'q2', icon: '⚔', title: `2. ${objCfg.titles.q2 || 'Remo Inclinado'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q5', baseId: 'q5', icon: '⚡', title: `3. ${objCfg.titles.q5 || 'Sentadillas o Zancadas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q6', baseId: 'q6', icon: '🥷', title: `4. ${objCfg.titles.q6 || 'Escaladores + Plancha'}`, sub: `3 rondas × (45s escaladores + 45s plancha)`, labels: ['R1', 'R2', 'R3'], type: 'timer_q6', sec: 45 }
    ];
  } else if (targetLevel === 3) {
    const r = Math.max(25, currentReps + 9);
    return [
      { id: 'asc_q1', baseId: 'q1', icon: '🔥', title: `1. ${objCfg.titles.q1 || 'Planchas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q2', baseId: 'q2', icon: '⚔', title: `2. ${objCfg.titles.q2 || 'Remo Inclinado'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q3', baseId: 'q3', icon: '🔱', title: `3. ${objCfg.titles.q3 || 'Press Militar'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q5', baseId: 'q5', icon: '⚡', title: `4. ${objCfg.titles.q5 || 'Sentadillas o Zancadas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q7', baseId: 'q7', icon: '🌪', title: `5. ${objCfg.titles.q7 || 'Sprint Intenso'}`, sub: `8 rondas × (45s sprint / 20s descanso)`, labels: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'], type: 'timer_q7', rounds: 8 }
    ];
  } else if (targetLevel === 4) {
    const r = Math.max(30, currentReps + 10);
    return [
      { id: 'asc_q1', baseId: 'q1', icon: '🔥', title: `1. ${objCfg.titles.q1 || 'Planchas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q2', baseId: 'q2', icon: '⚔', title: `2. ${objCfg.titles.q2 || 'Remo Inclinado'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q3', baseId: 'q3', icon: '🔱', title: `3. ${objCfg.titles.q3 || 'Press Militar'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q5', baseId: 'q5', icon: '⚡', title: `4. ${objCfg.titles.q5 || 'Sentadillas o Zancadas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q13', baseId: 'q13', icon: '🛡️', title: `5. ${objCfg.titles.q13 || 'Elevación de Piernas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q6', baseId: 'q6', icon: '🥷', title: `6. ${objCfg.titles.q6 || 'Escaladores + Plancha'}`, sub: `3 rondas × (60s escaladores + 60s plancha)`, labels: ['R1', 'R2', 'R3'], type: 'timer_q6', sec: 60 }
    ];
  } else {
    // targetLevel >= 5
    const r = currentReps + 8 + targetLevel;
    return [
      { id: 'asc_q1', baseId: 'q1', icon: '🔥', title: `1. ${objCfg.titles.q1 || 'Planchas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q2', baseId: 'q2', icon: '⚔', title: `2. ${objCfg.titles.q2 || 'Remo Inclinado'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q3', baseId: 'q3', icon: '🔱', title: `3. ${objCfg.titles.q3 || 'Press Militar'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q5', baseId: 'q5', icon: '⚡', title: `4. ${objCfg.titles.q5 || 'Sentadillas o Zancadas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q13', baseId: 'q13', icon: '🛡️', title: `5. ${objCfg.titles.q13 || 'Elevación de Piernas'}`, sub: `3 series × ${r} reps`, labels: ['S1', 'S2', 'S3'], type: 'reps' },
      { id: 'asc_q7', baseId: 'q7', icon: '🌪', title: `6. ${objCfg.titles.q7 || 'Sprint Intenso'}`, sub: `10 rondas × (45s sprint / 20s descanso)`, labels: Array.from({ length: 10 }, (_, i) => 'R' + (i + 1)), type: 'timer_q7', rounds: 10 }
    ];
  }
}

function startAscensionEvent() {
  appState.ascensionActive = true;
  appState.ascensionMinimized = false;
  if (!appState.ascensionProgress) appState.ascensionProgress = {};
  saveState();
  renderQuests();
  checkLevelUp();
  sfxEpic();
}

function postponeAscensionEvent() {
  appState.ascensionActive = false;
  appState.ascensionMinimized = true;
  saveState();
  renderQuests();
  checkLevelUp();
}

function resumeAscensionEvent() {
  appState.ascensionMinimized = false;
  saveState();
  renderQuests();
  checkLevelUp();
  playTone(880, 0.12, 'triangle', 0.08);
}

function toggleAscensionSet(chId, idx) {
  if (!appState.ascensionProgress[chId]) appState.ascensionProgress[chId] = [];
  appState.ascensionProgress[chId][idx] = !appState.ascensionProgress[chId][idx];
  if (appState.ascensionProgress[chId][idx]) popKeys.add(chId + '-' + idx);
  saveState();
  renderQuests();
  playTone(600 + idx * 80, 0.08, 'sine', 0.06);
}

function toggleAllAscensionSets(chId, totalSets) {
  if (!appState.ascensionProgress[chId]) appState.ascensionProgress[chId] = [];
  const current = appState.ascensionProgress[chId];
  const allDone = current.length >= totalSets && current.every(Boolean);
  appState.ascensionProgress[chId] = Array(totalSets).fill(!allDone);
  saveState();
  renderQuests();
  playTone(allDone ? 440 : 880, 0.1, 'sine', 0.07);
}

function completeAscension() {
  const targetLevel = appState.level + 1;
  const challenges = getAscensionChallenges(targetLevel);

  // Verificar que todos los desafíos de la ascensión estén completos antes de subir de nivel
  let allDone = true;
  challenges.forEach(ch => {
    const prog = appState.ascensionProgress[ch.id] || [];
    const totalSets = ch.labels ? ch.labels.length : 3;
    if (!(prog.length >= totalSets && prog.every(Boolean))) allDone = false;
  });
  if (!allDone) {
    showToast('⚠️ Debes completar todos los desafíos de la Prueba de Ascenso antes de sellar.', true);
    return;
  }

  const lvBefore = appState.level;
  const ptsNivel = Object.values(appState.stats).reduce((a, v) => a + v, 0);

  appState.poderAcumuladoNivelesAnteriores.push({
    nivel: lvBefore,
    puntos: ptsNivel,
    atributos: { ...appState.stats }
  });
  Object.keys(appState.stats).forEach(k => appState.stats[k] = 0);
  appState.level = Math.min(MAX_LEVEL, targetLevel);

  // Bonus shield
  if (typeof appState.streakFreezes !== 'number') appState.streakFreezes = 1;
  if (appState.streakFreezes < 2) {
    appState.streakFreezes = Math.min(2, appState.streakFreezes + 1);
    showToast(`¡Has ganado +1 Escudo de Racha! (Total: ${appState.streakFreezes}/2)`, false);
  }

  // Clear ascension event state
  appState.pendingAscension = false;
  appState.ascensionActive = false;
  appState.ascensionMinimized = false;
  appState.ascensionProgress = {};

  // Check if remaining/future points qualify for next ascension
  if (canRankUp()) {
    appState.pendingAscension = true;
  }

  saveState();
  renderAll();

  // Show epic level up modal
  document.getElementById('ru-old-lv').textContent = `Nv. ${lvBefore}`;
  document.getElementById('ru-new-lv').textContent = `Nv. ${appState.level}`;
  document.getElementById('ru-desc').innerHTML =
    `¡PRUEBA DE ASCENSO SUPERADA! Los <strong>${ptsNivel} PTS</strong> forjados en el Nv. ${lvBefore} han sido grabados en tu alma como poder oculto. Tus atributos visibles vuelven a <strong>I 0</strong> para alcanzar un límite superior.`;

  const nuevas = SKILLS.filter(k => skillUnlocked(k, appState.level) && !skillUnlocked(k, lvBefore));
  document.getElementById('ru-skills').innerHTML = nuevas.length
    ? nuevas.map(k => `<div class="skill-unlock">🔓 Nueva Habilidad Desbloqueada: <strong>[${k.name}]</strong> (${k.type})</div>`).join('')
    : `<div class="skill-unlock">✨ Recipiente espiritual expandido · Multiplicador de rango aumentado</div>`;

  document.getElementById('rankup-modal').classList.add('active');
  sfxEpic();
  setTimeout(() => playFanfare(true), 450);
  for (let i = 0; i < 8; i++) {
    setTimeout(() => burst(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.2 + Math.random() * 0.5), 30, 150), i * 130);
  }
}

const DAYS_CONFIG = [
  { key: 'LUN', type: 'Entreno', cls: '' },
  { key: 'MAR', type: 'Entreno', cls: '' },
  { key: 'MIÉ', type: 'Descanso', cls: 'rest' },
  { key: 'JUE', type: 'Entreno', cls: '' },
  { key: 'VIE', type: 'Entreno', cls: '' },
  { key: 'SÁB', type: 'Fútbol ⚽', cls: 'futbol' },
  { key: 'DOM', type: 'Fútbol ⚽', cls: 'futbol' }
];

const DEFAULT_STATE = {
  name: 'Kael',
  alias: 'Implacable',
  objetivoFisico: 'compacto',
  nivelInicial: 'intermedio',
  checks: {
    q1: [false, false, false],
    q2: [false, false, false],
    q3: [false, false, false],
    q4: [false, false, false],
    q5: [false, false, false],
    q6: [false, false, false],
    q7: [false, false, false, false, false, false],
    q8: [false],
    q9: [false, false, false],
    q10: [false],
    q11: [false],
    q12: [false],
    q13: [false, false, false],
    q14: [false, false, false]
  },
  week: { LUN: false, MAR: false, MIÉ: false, JUE: false, VIE: false, SÁB: false, DOM: false },
  totalDays: 0,
  level: 2,
  poderAcumuladoNivelesAnteriores: [],
  ukemiSesiones: 0,
  streakFreezes: 1,
  protectedDays: [],
  prog: { q1: 0, q2: 0, q3: 0, q4: 0, q5: 0, q6: 0, q7: 0, q13: 0, q14: 0 },
  log: { days: {}, matches: [] },
  stats: {
    Fuerza: 180,
    Resistencia: 280,
    Destreza: 170,
    Agilidad: 260,
    Inteligencia: 160,
    Velocidad: 250,
    Reflejos: 170,
    Equilibrio: 70,
    Disciplina: 90
  },
  // Registro diario de encargos sellados hoy
  todayClaimedIds: [],
  todayBonoClaimed: false,
  lastClaimDate: '',
  // Ascension Event (Prueba de Ascenso)
  pendingAscension: false,
  ascensionActive: false,
  ascensionMinimized: false,
  ascensionProgress: {}
};

function loadState() {
  const raw = store.getItem('shinobiFalnaState_v3');
  if (raw) {
    try {
      const st = JSON.parse(raw);
      const obj = v => v && typeof v === 'object';
      if (obj(st) && obj(st.stats) && obj(st.checks) && obj(st.week) && Number.isFinite(st.level) && Number.isFinite(st.totalDays)) return st;
    } catch (e) {}
    try { store.setItem('shinobiRespaldoDanado', raw); } catch (e) {}
  }
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}
let appState = loadState();

if (typeof appState.name !== 'string' || !appState.name.trim()) appState.name = DEFAULT_STATE.name;
if (typeof appState.alias !== 'string' || !appState.alias.trim()) appState.alias = DEFAULT_STATE.alias;
if (!OBJETIVOS_CONFIG[appState.objetivoFisico]) appState.objetivoFisico = DEFAULT_STATE.objetivoFisico;
// Backward compatibility: deduce nivelInicial from appState.level for old save files
if (!appState.nivelInicial) {
  if (appState.level <= 1) appState.nivelInicial = 'principiante';
  else if (appState.level >= 3) appState.nivelInicial = 'avanzado';
  else appState.nivelInicial = 'intermedio';
}
if (!appState.log || typeof appState.log !== 'object') appState.log = { days: {}, matches: [] };
if (!appState.log.days) appState.log.days = {};
if (!Array.isArray(appState.log.matches)) appState.log.matches = [];
Object.keys(DEFAULT_STATE.checks).forEach(k => { if (!Array.isArray(appState.checks[k])) appState.checks[k] = [...DEFAULT_STATE.checks[k]]; });
if (!Array.isArray(appState.poderAcumuladoNivelesAnteriores)) appState.poderAcumuladoNivelesAnteriores = [];
if (typeof appState.ukemiSesiones !== 'number') appState.ukemiSesiones = 0;
// Backward compatibility: streak freezes (max 2) and protected days
if (typeof appState.streakFreezes !== 'number') appState.streakFreezes = 1;
if (appState.streakFreezes > 2) appState.streakFreezes = 2;
if (!Array.isArray(appState.protectedDays)) appState.protectedDays = [];
if (!appState.prog) appState.prog = { ...DEFAULT_STATE.prog };
Object.keys(DEFAULT_STATE.prog).forEach(k => { if (typeof appState.prog[k] !== 'number') appState.prog[k] = DEFAULT_STATE.prog[k]; });
Object.keys(DEFAULT_STATE.stats).forEach(k => { if (typeof appState.stats[k] !== 'number') appState.stats[k] = DEFAULT_STATE.stats[k]; });
// Backward compatibility: daily claim fields (added for multi-session daily training)
if (!Array.isArray(appState.todayClaimedIds)) appState.todayClaimedIds = [];
if (typeof appState.todayBonoClaimed !== 'boolean') appState.todayBonoClaimed = false;
if (typeof appState.lastClaimDate !== 'string') appState.lastClaimDate = '';
// Backward compatibility: ascension event fields
if (typeof appState.pendingAscension !== 'boolean') appState.pendingAscension = false;
if (typeof appState.ascensionActive !== 'boolean') appState.ascensionActive = false;
if (typeof appState.ascensionMinimized !== 'boolean') appState.ascensionMinimized = false;
if (!appState.ascensionProgress || typeof appState.ascensionProgress !== 'object') appState.ascensionProgress = {};

function saveState() {
  store.setItem('shinobiFalnaState_v3', JSON.stringify(appState));
}

const timers = {
  q6: { running: false, interval: null, phase: 1, round: 1, sec: q6Dur() },
  q7: { running: false, interval: null, phase: 'run', round: 1, sec: 45 },
  q8: { running: false, interval: null, sec: 1800 }
};

function formatTime(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function toggleTimer(qid) {
  const t = timers[qid];
  if (t.running) {
    clearInterval(t.interval);
    t.running = false;
    renderQuests();
    return;
  }

  const asc = getAscTimerTarget(qid);
  const dur6 = asc ? asc.sec : q6Dur();
  const maxRounds7 = asc ? asc.rounds : sprintRoundsNow();

  t.running = true;
  playTone(620, 0.1, 'sine', 0.08);

  t.interval = setInterval(() => {
    t.sec--;

    if (qid === 'q6') {
      if (t.sec <= 0) {
        if (t.phase === 1) {
          t.phase = 2;
          t.sec = dur6;
          playTone(740, 0.15, 'triangle', 0.09);
        } else {
          markTimerRoundDone('q6', t.round - 1);
          saveState();
          sfxTimerEnd();
          clearInterval(t.interval);
          t.running = false;
          t.phase = 1;
          t.sec = dur6;
          t.round = t.round < 3 ? t.round + 1 : 1;
        }
      }
    } else if (qid === 'q7') {
      if (t.sec <= 0) {
        if (t.phase === 'run') {
          markTimerRoundDone('q7', t.round - 1);
          saveState();
          if (t.round < maxRounds7) {
            sfxSet(t.round - 1);
            t.phase = 'rest';
            t.sec = 20;
          } else {
            sfxTimerEnd();
            clearInterval(t.interval);
            t.running = false;
            t.round = 1;
            t.phase = 'run';
            t.sec = 45;
          }
        } else {
          sfxTimerEnd();
          clearInterval(t.interval);
          t.running = false;
          t.round++;
          t.phase = 'run';
          t.sec = 45;
        }
      }
    } else if (qid === 'q8') {
      if (t.sec <= 0) {
        clearInterval(t.interval);
        t.running = false;
        t.sec = 1800;
        appState.checks.q8[0] = true;
        saveState();
        sfxTimerEnd();
      }
    }

    renderAll();
  }, 1000);

  renderQuests();
}

function resetTimer(qid) {
  const t = timers[qid];
  clearInterval(t.interval);
  t.running = false;
  const asc = getAscTimerTarget(qid);
  if (qid === 'q6') { t.phase = 1; t.round = 1; t.sec = asc ? asc.sec : q6Dur(); }
  if (qid === 'q7') { t.phase = 'run'; t.round = 1; t.sec = 45; }
  if (qid === 'q8') { t.sec = 1800; }
  renderQuests();
}

function toggleSingleSet(qid, idx) {
  appState.checks[qid][idx] = !appState.checks[qid][idx];
  if (appState.checks[qid][idx]) popKeys.add(qid + '-' + idx);
  const allDone = appState.checks[qid].every(Boolean);
  playCheckSound(allDone, idx, appState.checks[qid][idx]);
  saveState();
  renderAll();
}

function toggleAllSets(qid) {
  const arr = appState.checks[qid];
  const nextVal = !arr.every(Boolean);
  appState.checks[qid] = arr.map(() => nextVal);
  if (nextVal) arr.forEach((_, i) => popKeys.add(qid + '-' + i));
  if (nextVal) sfxAllSets(); else sfxUndo();
  saveState();
  renderAll();
}

function toggleDay(dayKey) {
  appState.week[dayKey] = !appState.week[dayKey];
  playTone(appState.week[dayKey] ? 660 : 380, 0.1, 'sine', 0.07);
  saveState();
  renderWeek();
}

function resetWeek() {
  Object.keys(appState.week).forEach(k => appState.week[k] = false);
  saveState();
  renderWeek();
}

function clearToday() {
  syncTodayClaimed(); // Sincroniza al inicio
  if (!Array.isArray(appState.todayClaimedIds)) appState.todayClaimedIds = [];
  // Limpiar únicamente las casillas que NO estén en todayClaimedIds
  Object.keys(appState.checks).forEach(qid => {
    if (!appState.todayClaimedIds.includes(qid)) {
      appState.checks[qid] = appState.checks[qid].map(() => false);
    }
  });
  saveState();
  renderAll();
  showToast('🧹 Casillas del día limpiadas (se mantienen los encargos ya sellados).');
}


/* Escala Falna: un rango cada 100 puntos; SS y SSS son rangos ocultos */
function getRank(val) {
  if (val >= 1100) return 'SSS';
  if (val >= 1000) return 'SS';
  if (val >= 900) return 'S';
  return 'IHGFEDCBA'[Math.max(0, Math.floor(val / 100))];
}

function poderPrevio() {
  return appState.poderAcumuladoNivelesAnteriores.reduce((a, n) => a + n.puntos, 0);
}

const MAX_LEVEL = 10;

/* Factor de ganancia de Excelia según nivel (en DanMachi cuesta más subir stats en niveles altos) */
function exceliaFactor(lv = appState.level) {
  if (lv <= 2) return 1;
  return Math.max(0.35, 1 - (lv - 2) * 0.085);
}

/* Rank Up 100% fiel a DanMachi: disponible al alcanzar Rango D (500+) en al menos 1 habilidad básica, hasta Nv. 10 */
function canRankUp() {
  return appState.level < MAX_LEVEL && Object.values(appState.stats).some(v => v >= 500);
}

function checkLevelUp() {
  const ascBtn = document.getElementById('btn-open-ascension-confirm');
  const ascTargetLevel = document.getElementById('ascension-target-level');
  if (!ascBtn) return;
  const ready = canRankUp();

  if (ready && !appState.ascensionActive) {
    appState.pendingAscension = true;
    saveState();
  }

  // Aparece siempre que se cumpla Rango D (500+) y no haya una ascensión activa.
  // El usuario puede posponerlo indefinidamente y seguir acumulando puntos.
  if (ready && !appState.ascensionActive) {
    ascBtn.hidden = false;
    if (ascTargetLevel) ascTargetLevel.textContent = appState.level + 1;
  } else {
    ascBtn.hidden = true;
  }
}

function openRankUpModal() {
  if (!canRankUp()) return;
  const lvBefore = appState.level;
  const ptsNivel = Object.values(appState.stats).reduce((a, v) => a + v, 0);

  appState.poderAcumuladoNivelesAnteriores.push({
    nivel: lvBefore,
    puntos: ptsNivel,
    atributos: { ...appState.stats }
  });
  Object.keys(appState.stats).forEach(k => appState.stats[k] = 0);
  appState.level = Math.min(MAX_LEVEL, lvBefore + 1);

  saveState();
  renderAll();

  document.getElementById('ru-old-lv').textContent = `Nv. ${lvBefore}`;
  document.getElementById('ru-new-lv').textContent = `Nv. ${appState.level}`;
  document.getElementById('ru-desc').innerHTML =
    `Los <strong>${ptsNivel} PTS</strong> forjados en el Nv. ${lvBefore} han sido grabados en tu alma como poder oculto. Tus atributos visibles vuelven a <strong>I 0</strong> para alcanzar un límite superior.`;

  const nuevas = SKILLS.filter(k => skillUnlocked(k, appState.level) && !skillUnlocked(k, lvBefore));
  document.getElementById('ru-skills').innerHTML = nuevas.length
    ? nuevas.map(k => `<div class="skill-unlock">🔓 Nueva Habilidad Desbloqueada: <strong>[${k.name}]</strong> (${k.type})</div>`).join('')
    : `<div class="skill-unlock">✨ Recipiente espiritual expandido · Multiplicador de rango aumentado</div>`;

  document.getElementById('rankup-modal').classList.add('active');
  sfxEpic();
  setTimeout(() => playFanfare(true), 450);
  for (let i = 0; i < 8; i++) {
    setTimeout(() => burst(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.2 + Math.random() * 0.5), 30, 150), i * 130);
  }
}

function closeRankUpModal() {
  document.getElementById('rankup-modal').classList.remove('active');
}

// Ascension Confirmation Modal Functions
function openAscensionConfirmModal() {
  if (!appState.pendingAscension || appState.ascensionActive) return;
  const targetLevel = appState.level + 1;
  document.getElementById('ascension-confirm-level').textContent = targetLevel;
  document.getElementById('ascension-confirm-modal').classList.add('active');
  sfxEpic();
}

function closeAscensionConfirmModal() {
  document.getElementById('ascension-confirm-modal').classList.remove('active');
}

function acceptAscensionChallenge() {
  closeAscensionConfirmModal();
  startAscensionEvent();
}

// Sincroniza el estado diario: si cambió el día, limpia los encargos sellados y las casillas del día anterior
function syncTodayClaimed() {
  if (!Array.isArray(appState.todayClaimedIds)) appState.todayClaimedIds = [];
  const today = isoDate(new Date());
  if (appState.lastClaimDate !== today) {
    appState.lastClaimDate = today;
    appState.todayClaimedIds = [];
    appState.todayBonoClaimed = false;
    // Desmarcar casillas del día anterior (las que NO están selladas hoy)
    Object.keys(appState.checks).forEach(qid => {
      appState.checks[qid] = appState.checks[qid].map(() => false);
    });
  }
}

function isTodayClaimed() {
  const today = isoDate(new Date());
  const ev = (appState.log && appState.log.days && appState.log.days[today]) || [];
  return appState.lastClaimDate === today || ev.includes('entreno');
}

function isTodayFootballClaimed() {
  const today = isoDate(new Date());
  const ev = (appState.log && appState.log.days && appState.log.days[today]) || [];
  return ev.includes('futbol');
}

function getDailyPriorityId() {
  const now = new Date();
  const dayNum = Math.floor(new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000);
  if (now.getDay() === 3) {
    // Miércoles: prioridades de descanso/activación - orden fisiológico
    const restPool = ['q11', 'q9', 'q10', 'q12', 'q8'];
    const weekNum = Math.floor(dayNum / 7);
    return restPool[(weekNum * 3) % restPool.length];
  }
  // Días de entreno: orden fisiológico completo (q11→q9→q10→q5→q1→q2→q3→q4→q6→q13→q14→q7→q12→q8)
  const allPool = ['q11', 'q9', 'q10', 'q5', 'q1', 'q2', 'q3', 'q4', 'q6', 'q13', 'q14', 'q7', 'q12', 'q8'];
  return allPool[((dayNum % allPool.length) + allPool.length) % allPool.length];
}

function doneQuests() {
  return QUESTS_CONFIG.filter(q => appState.checks[q.id].every(Boolean));
}

function claimDailyReward() {
  syncTodayClaimed(); // Sincroniza al inicio
  if (!Array.isArray(appState.todayClaimedIds)) appState.todayClaimedIds = [];
  const today = isoDate(new Date());

  const done = doneQuests();
  // Filtrar solo los encargos NUEVOS (no sellados hoy aún)
  const newDone = done.filter(q => !appState.todayClaimedIds.includes(q.id));
  if (!newDone.length) return;

  const isFirstClaimToday = appState.todayClaimedIds.length === 0;
  const before = { ...appState.stats }, lvBefore = appState.level;
  window._ukemiBefore = appState.ukemiSesiones;
  if (newDone.some(q => q.id === 'q9')) appState.ukemiSesiones++;

  const prioId = getDailyPriorityId();
  let prioTitle = '';
  const gains = {};
  const extraCfg = getObjetivoCfg().extraGains || {};
  newDone.forEach(q => {
    const qMult = q.id === prioId ? 1.5 : 1;
    if (q.id === prioId) prioTitle = q.title.replace(/^\d+\. /, '');
    Object.entries(QUEST_GAINS[q.id]).forEach(([k, v]) => gains[k] = (gains[k] || 0) + Math.round(v * qMult));
    if (extraCfg[q.id]) {
      Object.entries(extraCfg[q.id]).forEach(([k, v]) => gains[k] = (gains[k] || 0) + Math.round(v * qMult));
    }
  });

  // Bono: se otorga la primera vez que se llega a BONO_MIN encargos sellados hoy
  const hadBonoBefore = appState.todayClaimedIds.length >= BONO_MIN;
  const willHaveBono = (appState.todayClaimedIds.length + newDone.length) >= BONO_MIN;
  const bonoTrigger = !hadBonoBefore && willHaveBono;

  const mult = exceliaFactor() * (bonoTrigger ? (1 + BONO_EXCELIA) : 1);
  Object.entries(gains).forEach(([k, v]) => appState.stats[k] += Math.max(1, Math.round(v * mult)));

  // Loguear evento solo la primera vez del día
  if (isFirstClaimToday) {
    logEvent('entreno');
    appState.totalDays += 1;

    const dowMap = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
    const todayKeyName = dowMap[new Date().getDay()];
    if (todayKeyName) appState.week[todayKeyName] = true;
  }

  // Marcar los encargos como sellados hoy
  newDone.forEach(q => appState.todayClaimedIds.push(q.id));

  // Otorgar bono si corresponde
  if (bonoTrigger) {
    appState.todayBonoClaimed = true;
  }

  appState.lastClaimDate = today;

  const specsBefore = QUESTS_CONFIG.map(q => q.sub);
  newDone.forEach(q => { if (q.id in appState.prog) appState.prog[q.id]++; });
  buildQuests();
  window._upgradeHtml = (prioTitle && newDone.some(q => q.id === prioId) ? `<div class="skill-unlock">★ Encargo Prioritario cumplido: <strong>${prioTitle}</strong> (+50% PTS)</div>` : '')
    + (bonoTrigger ? `<div class="skill-unlock">✨ Bono de Rendimiento +15% (${appState.todayClaimedIds.length} encargos)</div>` : '')
    + QUESTS_CONFIG.filter((q, i) => q.sub !== specsBefore[i])
      .map(q => `<div class="skill-unlock">📈 Sobrecarga: <strong>${q.title.replace(/^\d+\. /, '')}</strong> → ${q.sub}</div>`).join('');

  // NO desmarcar casillas - dejarlas marcadas para que se vean completadas todo el día
  // ['q6', 'q7', 'q8'].forEach(k => resetTimer(k)); // Comentado: mantener timers también

  checkLevelUp();

  saveState();
  renderAll();

  const msgTitle = isFirstClaimToday ? '¡JORNADA INICIADA!' : '¡AVANCE REGISTRADO!';
  const msgText = isFirstClaimToday
    ? 'Tu Estado Físico ha grabado el primer entrenamiento de hoy. Puedes seguir sumando encargos durante el día.'
    : `Has completado ${newDone.length} encargo${newDone.length > 1 ? 's' : ''} más. ¡Sigue así!`;
  showSummary(msgTitle, msgText, before, lvBefore);
}

function registerFootball() {
  if (isTodayFootballClaimed()) {
    showToast('🔒 Ya registraste un partido hoy. Vuelve mañana para registrar otro.', true);
    return;
  }
  const before = { ...appState.stats }, lvBefore = appState.level;
  window._ukemiBefore = appState.ukemiSesiones;
  logEvent('futbol');
  const fMult = exceliaFactor();
  appState.stats.Agilidad += Math.max(1, Math.round(12 * fMult));
  appState.stats.Resistencia += Math.max(1, Math.round(14 * fMult));
  appState.stats.Destreza += Math.max(1, Math.round(6 * fMult));
  appState.stats.Velocidad += Math.max(1, Math.round(10 * fMult));
  appState.stats.Reflejos += Math.max(1, Math.round(8 * fMult));
  appState.totalDays += 1;
  checkLevelUp();

  if (!appState.week['SÁB']) appState.week['SÁB'] = true;
  else if (!appState.week['DOM']) appState.week['DOM'] = true;

  saveState();
  renderAll();
  showSummary('¡PARTIDO REGISTRADO!', 'El fútbol también forja a un shinobi. Esto es lo que subiste:', before, lvBefore);
}

function closeModal() {
  document.getElementById('victory-modal').classList.remove('active');
}

function renderWeek() {
  const container = document.getElementById('week-tracker');
  const anchorEl = document.getElementById('header-streak') || container.querySelector('.btn-reset-week');
  container.querySelectorAll('.day-pill').forEach(el => el.remove());

  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const todayKey = isoDate(now);
  const dow = now.getDay(); // 0 = Dom, 1 = Lun ... 6 = Sab
  const monday = new Date(now);
  monday.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1));

  // Check protected days for this week
  const protectedDays = appState.protectedDays || [];

  DAYS_CONFIG.forEach((d, idx) => {
    const dayDate = new Date(monday);
    dayDate.setDate(monday.getDate() + idx);
    const k = isoDate(dayDate);
    const isToday = k === todayKey;
    const isPast = k < todayKey;
    const hasLog = !!(appState.log && appState.log.days && appState.log.days[k]);
    const isProtected = protectedDays.includes(k);
    const done = hasLog || isProtected || (isToday && appState.week[d.key]);
    const isMandatory = idx === 0 || idx === 1 || idx === 3 || idx === 4;
    const missed = isPast && !done && isMandatory;

    const pill = document.createElement('div');
    pill.className = `day-pill ${d.cls} ${done ? 'done' : ''} ${isToday ? 'today' : ''} ${missed ? 'missed' : ''} ${isProtected ? 'protected' : ''}`;
    pill.style.cursor = 'default';

    let subTxt = d.type;
    if (isProtected) subTxt = '🛡️ Protegido';
    else if (done) subTxt = '✓ Listo';
    else if (isToday) subTxt = d.key === 'SÁB' || d.key === 'DOM' ? '★ HOY ⚽' : '★ HOY';
    else if (missed) subTxt = '✕ Sin reg.';

    pill.title = `${d.key} (${k})${isProtected ? ' — Día protegido por Escudo de Racha' : ''}`;
    pill.innerHTML = `<span>${d.key}</span><span>${subTxt}</span>`;
    container.insertBefore(pill, anchorEl);
  });

  const hs = document.getElementById('header-streak');
  if (hs && typeof computeStreaks === 'function') {
    const { cur } = computeStreaks();
    hs.textContent = `🔥 ${cur} ${cur === 1 ? 'día' : 'días'}`;
  }
  // Actualizar contador de escudos
  const shieldEl = document.getElementById('shield-count');
  if (shieldEl) shieldEl.textContent = appState.streakFreezes ?? 1;
}

function renderQuests() {
  syncTodayClaimed(); // Sincroniza al inicio por si cambió el día
  if (!Array.isArray(appState.todayClaimedIds)) appState.todayClaimedIds = [];
  buildQuests();
  const list = document.getElementById('quests-list');
  const scroll = list.scrollTop;
  list.innerHTML = '';
  const isWednesday = new Date().getDay() === 3;
  const prioId = getDailyPriorityId();
  if (isWednesday) {
    list.insertAdjacentHTML('beforeend', `<div class="rest-banner"><span>☾ <strong>DÍA DE DESCANSO ACTIVO (MIÉRCOLES):</strong> Prioriza Movilidad, Respiración y Lectura sin carga muscular.</span></div>`);
  }

  // ---- Ascension event overlay (only when ascensionActive) ----
  let ascensionMode = false;
  if (appState.ascensionActive) {
    ascensionMode = true;
    const targetLevel = appState.level + 1;
    const challenges = getAscensionChallenges(targetLevel);
    list.insertAdjacentHTML('beforeend', `<div class="ascension-event-header">✦ PRUEBA DE ASCENSO · NV. ${targetLevel} ✦</div>`);
    challenges.forEach(ch => {
      const prog = appState.ascensionProgress[ch.id] || [];
      const totalSets = ch.labels ? ch.labels.length : 3;
      const isDone = prog.length >= totalSets && prog.every(Boolean);
      const setsHtml = ch.labels.map((lbl, idx) =>
        `<button class="set-box ${prog[idx] ? 'checked' : ''} ${popKeys.has(ch.id + '-' + idx) ? 'pop' : ''}" onclick="toggleAscensionSet('${ch.id}', ${idx})">${lbl}</button>`
      ).join('');

      // Cronómetro funcional para pruebas cronometradas (Escaladores/Plancha y Sprints)
      let timerHtml = '';
      if (ch.type === 'timer_q6') {
        const t = timers.q6;
        if (!t.running && t.round === 1 && t.phase === 1) {
          t.sec = ch.sec;
        }
        const label = t.phase === 1 ? 'Esc' : 'Pla';
        const phaseCls = t.phase === 2 ? 'rest-phase' : '';
        timerHtml = `
          <div class="timer-pill">
            <span class="timer-phase ${phaseCls}">${label}</span>
            <span class="timer-display">${formatTime(t.sec)}</span>
            <button class="timer-btn" onclick="toggleTimer('q6')">${t.running ? '⏸' : '▶'}</button>
            <button class="timer-btn" onclick="resetTimer('q6')">↺</button>
          </div>`;
      } else if (ch.type === 'timer_q7') {
        const t = timers.q7;
        const label = t.phase === 'run' ? 'Run' : 'Desc';
        const phaseCls = t.phase === 'rest' ? 'rest-phase' : '';
        timerHtml = `
          <div class="timer-pill">
            <span class="timer-phase ${phaseCls}">${label}</span>
            <span class="timer-display">${formatTime(t.sec)}</span>
            <button class="timer-btn" onclick="toggleTimer('q7')">${t.running ? '⏸' : '▶'}</button>
            <button class="timer-btn" onclick="resetTimer('q7')">↺</button>
          </div>`;
      }

      const row = document.createElement('div');
      row.className = `quest-row ascension-card`;
      row.innerHTML = `
        <div class="quest-left">
          <div class="quest-icon">${ch.icon}</div>
          <div class="quest-text">
            <span class="quest-title">${ch.title}</span>
            <span class="quest-sub">${ch.sub}</span>
          </div>
        </div>
        <div class="quest-right">
          ${window.ShinobiVision && ShinobiVision.isSupported(ch.baseId) ? `<button type="button" class="btn-vision-cam" data-base="${ch.baseId}" data-target="${ch.id}" data-asc="1" title="Contar repeticiones con cámara IA">📷 IA</button>` : ''}<button class="btn-quick-fill" onclick="toggleAllAscensionSets('${ch.id}', ${totalSets})" title="Marcar o desmarcar todas las series">${isDone ? '✓ LISTO' : '✦ COMPLETAR'}</button>
          <div class="sets-row">${setsHtml}</div>
          ${timerHtml}
        </div>
      `;
      list.appendChild(row);
    });

    // Verifica si todos los desafíos de la ascensión tienen todas sus series marcadas
    let completedAscensions = 0;
    challenges.forEach(ch => {
      const prog = appState.ascensionProgress[ch.id] || [];
      const totalSets = ch.labels ? ch.labels.length : 3;
      const chDone = prog.length >= totalSets && prog.every(Boolean);
      if (chDone) completedAscensions++;
    });
    const allAscensionDone = challenges.length > 0 && completedAscensions === challenges.length;

    list.insertAdjacentHTML('beforeend', `
      <div class="ascension-seal-wrap" style="margin-top:16px; text-align:center;">
        ${challenges.length > 0 ? `
          <div class="ascension-progress" style="margin:8px 0; font-weight:bold; color:#e7e7e7;">
            ${allAscensionDone ? '✦ TODOS LOS DESAFÍOS COMPLETADOS ✦' : `COMPLETA LA HAZAÑA DE ASCENSO (${completedAscensions} / ${challenges.length} DESAFÍOS)`}
          </div>
        ` : ''}
        <button class="btn-seal-ascension" onclick="completeAscension()" ${allAscensionDone ? '' : 'disabled'} ${allAscensionDone ? '' : 'style="opacity:.55; cursor:not-allowed;"'} >✦ SELLAR ASCENSO A NV. ${targetLevel} ✦</button>
        <button class="btn btn-postpone-ascension" onclick="postponeAscensionEvent()" style="margin-top:8px;">↩ Abandonar / Posponer prueba</button>
      </div>
    `);
  }

  let completedMissions = 0;
  const newPrev = {};
  if (!ascensionMode) {
    const isWedSort = new Date().getDay() === 3;
    const claimedSortSet = new Set(Array.isArray(appState.todayClaimedIds) ? appState.todayClaimedIds : []);
    const orderedQuests = [...QUESTS_CONFIG].sort((a, b) => {
      const aClaimed = claimedSortSet.has(a.id) ? 1 : 0;
      const bClaimed = claimedSortSet.has(b.id) ? 1 : 0;
      if (aClaimed !== bClaimed) return aClaimed - bClaimed;
      if (isWedSort && !aClaimed) {
        const aRest = a.restOk ? 0 : 1;
        const bRest = b.restOk ? 0 : 1;
        if (aRest !== bRest) return aRest - bRest;
      }
      return 0;
    });
    orderedQuests.forEach(q => {
      const arr = appState.checks[q.id];
      const isDone = arr.every(Boolean);
      if (isDone) completedMissions++;
      const justDone = isDone && prevDone[q.id] === false;
      newPrev[q.id] = isDone;
      if (questFilter !== 'todas' && !QUEST_FILTERS[questFilter].includes(q.id)) return;

      // Verificar si este encargo ya fue sellado hoy
      const isSealedToday = appState.todayClaimedIds.includes(q.id);

      let timerHtml = '';
      if (q.id === 'q6') {
        const t = timers.q6;
        const label = t.phase === 1 ? 'Esc' : 'Pla';
        const phaseCls = t.phase === 2 ? 'rest-phase' : '';
        timerHtml = `
          <div class="timer-pill">
            <span class="timer-phase ${phaseCls}">${label}</span>
            <span class="timer-display">${formatTime(t.sec)}</span>
            <button class="timer-btn" onclick="toggleTimer('q6')">${t.running ? '⏸' : '▶'}</button>
            <button class="timer-btn" onclick="resetTimer('q6')">↺</button>
          </div>`;
      } else if (q.id === 'q7') {
        const t = timers.q7;
        const label = t.phase === 'run' ? 'Run' : 'Desc';
        const phaseCls = t.phase === 'rest' ? 'rest-phase' : '';
        timerHtml = `
          <div class="timer-pill">
            <span class="timer-phase ${phaseCls}">${label}</span>
            <span class="timer-display">${formatTime(t.sec)}</span>
            <button class="timer-btn" onclick="toggleTimer('q7')">${t.running ? '⏸' : '▶'}</button>
            <button class="timer-btn" onclick="resetTimer('q7')">↺</button>
          </div>`;
      } else if (q.id === 'q8') {
        const t = timers.q8;
        timerHtml = `
          <div class="timer-pill">
            <span class="timer-phase">Lectura</span>
            <span class="timer-display">${formatTime(t.sec)}</span>
            <button class="timer-btn" onclick="toggleTimer('q8')">${t.running ? '⏸' : '▶'}</button>
            <button class="timer-btn" onclick="resetTimer('q8')">↺</button>
          </div>`;
      }

      const setsHtml = q.labels.map((lbl, idx) =>
        `<button class="set-box ${arr[idx] ? 'checked' : ''} ${popKeys.has(q.id + '-' + idx) ? 'pop' : ''}" onclick="toggleSingleSet('${q.id}', ${idx})" ${isSealedToday ? 'disabled' : ''}>${lbl}</button>`
      ).join('');

      const isPrio = q.id === prioId;
      const isRestPick = isWednesday && ['q8', 'q11', 'q12'].includes(q.id);
      const row = document.createElement('div');
      // Clase 'sealed-today' para estilos de encargos ya sellados
      row.className = `quest-row ${isDone ? 'completed' : ''} ${justDone ? 'just-done' : ''} ${isPrio ? 'daily-focus' : (isRestPick ? 'rest-focus' : '')} ${isSealedToday ? 'sealed-today' : ''}`;
      if (justDone) { const r = row; setTimeout(() => { const b = r.getBoundingClientRect(); burst(b.left + 60, b.top + b.height / 2, 16, 70); }, 30); }
      const prioBadge = isPrio ? `<span class="quest-tag daily-badge">★ PRIORITARIA DE HOY · +50% PTS</span>` : '';
      const sealedBadge = isSealedToday ? `<span class="quest-tag sealed-badge">✓ SELLADO HOY</span>` : '';
      row.innerHTML = `
        <div class="quest-left">
          <div class="quest-icon">${q.icon}</div>
          <div class="quest-text">
            <span class="quest-title tip-link" onclick="toggleTips('${q.id}', event)" title="Ver guía rápida">${q.title}</span>
            <span class="quest-sub">${q.sub}</span>${prioBadge}${q.tag ? `<span class="quest-tag ${q.tagCls}">${q.tag}</span>` : ''}${sealedBadge}
          </div>
        </div>
        <div class="quest-right">
          ${timerHtml}
          <div class="sets-stack">
            ${!isSealedToday && window.ShinobiVision && ShinobiVision.isSupported(q.id) ? `<button type="button" class="btn-vision-cam" data-base="${q.id}" data-target="${q.id}" data-asc="0" title="Contar repeticiones con cámara IA">📷 IA</button>` : ''}<button class="btn-quick-fill" onclick="toggleAllSets('${q.id}')" title="Marcar o desmarcar todas las sesiones" ${isSealedToday ? 'disabled' : ''}>
              ${isSealedToday ? '✓ SELLADO HOY' : (isDone ? '✓ LISTO' : '✦ COMPLETAR')}
            </button>
            <div class="sets-row">${setsHtml}</div>
          </div>
        </div>`;
      list.appendChild(row);
    });
  }

  popKeys.clear();
  prevDone = newPrev;
  const mc = document.getElementById('mission-counter');
  list.scrollTop = scroll;
  mc.textContent = `${completedMissions} / ${QUESTS_CONFIG.length} Completados`;
  if (prevCount !== null && completedMissions > prevCount) {
    mc.classList.remove('pulse'); void mc.offsetWidth; mc.classList.add('pulse');
    if (completedMissions === BONO_MIN) setTimeout(sfxEpic, 260);
  }
  prevCount = completedMissions;

  // Calcular encargos nuevos listos para registrar (completados pero no sellados hoy)
  const done = doneQuests();
  const newDone = done.filter(q => !appState.todayClaimedIds.includes(q.id));

  const claimBtn = document.getElementById('btn-claim');
  if (newDone.length === 0) {
    // No hay encargos nuevos para registrar
    if (appState.todayClaimedIds.length > 0) {
      // Ya hay encargos sellados hoy
      claimBtn.classList.remove('ready');
      claimBtn.disabled = true;
      claimBtn.textContent = `✓ JORNADA ACTIVA (${appState.todayClaimedIds.length}/${QUESTS_CONFIG.length} sellados) · Puedes seguir sumando`;
    } else {
      // No hay nada sellado hoy
      claimBtn.classList.remove('ready');
      claimBtn.disabled = true;
      claimBtn.textContent = 'COMPLETA AL MENOS 1 ENCARGO';
    }
  } else {
    // Hay encargos nuevos listos para registrar
    claimBtn.classList.add('ready');
    claimBtn.disabled = false;
    claimBtn.textContent = `✦ REGISTRAR AVANCE DE HOY (+${newDone.length} ${newDone.length === 1 ? 'encargo' : 'encargos'})`;
  }

  const futBtn = document.querySelector('.btn-futbol');
  if (futBtn) {
    const futDone = isTodayFootballClaimed();
    futBtn.disabled = futDone;
    futBtn.textContent = futDone
      ? '🔒 Partido de hoy registrado · Disponible mañana'
      : '⚽ Registrar Partido de Fútbol (+Agilidad / +Resistencia)';
  }
}

const TAO_STAGES = [
  { n: 'I', name: 'Despertar del Aliento', at: 0 },
  { n: 'II', name: 'Raíz del Equilibrio', at: 30 },
  { n: 'III', name: 'Flujo del Tanden', at: 60 },
  { n: 'IV', name: 'Circulación del Qi', at: 100 },
  { n: 'V', name: 'Unidad Yin-Yang', at: 150 }
];

function renderTao() {
  const d = appState.totalDays;
  let i = TAO_STAGES.length - 1;
  while (i > 0 && d < TAO_STAGES[i].at) i--;
  const cur = TAO_STAGES[i], nxt = TAO_STAGES[i + 1];
  const pct = nxt ? Math.min(100, Math.floor(((d - cur.at) / (nxt.at - cur.at)) * 100)) : 100;
  document.getElementById('tao-stage').textContent = `【ETAPA ${cur.n}: ${cur.name.toUpperCase()}】`;
  document.getElementById('tao-fill').style.width = pct + '%';
  document.getElementById('tao-pct').textContent = pct + '%';
  document.getElementById('tao-next').textContent = nxt ? `Hacia Etapa ${nxt.n} · ${d}/${nxt.at} jornadas` : `Etapa máxima · ${d} jornadas`;
}

function editIdentity(field) {
  const isName = field === 'name';
  const current = isName ? appState.name : appState.alias;
  const label = isName ? 'Escribe tu nombre de aventurero (máx. 22 caracteres):' : 'Escribe tu título o alias (máx. 36 caracteres):';
  const input = prompt(label, current);
  if (input === null) return;
  const clean = input.replace(/[<>«»]/g, '').trim().slice(0, isName ? 22 : 36);
  if (!clean) return;
  appState[field] = clean;
  saveState();
  renderFalna();
  playTone(740, 0.1, 'triangle', 0.07);
  showToast(isName ? `✦ Nombre actualizado: ${clean}` : `✦ Alias actualizado: «${clean}»`);
}

function renderFalna() {
  document.getElementById('profile-name').textContent = appState.name;
  document.getElementById('profile-alias').textContent = `«${appState.alias}»`;
  const selObj = document.getElementById('objetivo-select');
  if (selObj) selObj.value = appState.objetivoFisico || 'compacto';
  renderPhoto();
  renderTao();
  checkLevelUp();
  if (window._lastLevel !== undefined && appState.level !== window._lastLevel) {
    const w = document.getElementById('falna-level').parentElement;
    w.classList.remove('lvpop'); void w.offsetWidth; w.classList.add('lvpop');
  }
  window._lastLevel = appState.level;
  document.getElementById('falna-level').textContent = appState.level;
  const lvPlate = document.getElementById('falna-level').parentElement;
  const lvN = Number(appState.level) || 1;
  lvPlate.style.setProperty('--lv-i', Math.min(1, Math.max(0, (lvN - 1) / 9)).toFixed(2));
  lvPlate.classList.toggle('lv-max', lvN >= MAX_LEVEL);
  document.getElementById('total-days').textContent = appState.totalDays;
  document.getElementById('total-days-2').textContent = appState.totalDays;

  const statConfig = [
    { key: 'Fuerza', icon: '⚔', color: 'linear-gradient(90deg, #b91c1c, #ef4444)' },
    { key: 'Resistencia', icon: '🛡', color: 'linear-gradient(90deg, #0f766e, #2dd4bf)' },
    { key: 'Destreza', icon: '🎯', color: 'linear-gradient(90deg, #0369a1, #38bdf8)' },
    { key: 'Agilidad', icon: '⚡', color: 'linear-gradient(90deg, #b45309, #facc15)' },
    { key: 'Inteligencia', icon: '📘', color: 'linear-gradient(90deg, #6d28d9, #c084fc)' },
    { key: 'Velocidad', icon: '💨', color: 'linear-gradient(90deg, #0891b2, #67e8f9)' },
    { key: 'Reflejos', icon: '👁', color: 'linear-gradient(90deg, #be185d, #f472b6)' },
    { key: 'Equilibrio', icon: '☯', color: 'linear-gradient(90deg, #4d7c0f, #a3e635)' },
    { key: 'Disciplina', icon: '🔱', color: 'linear-gradient(90deg, #a16207, #fde047)' }
  ];
  const total = statConfig.reduce((a, s) => a + appState.stats[s.key], 0);
  const medal = r => `<b class="medal rk-${r}">${r}</b>`;
  const gRank = getRank(Math.round(total / statConfig.length));
  document.getElementById('rank-seal').className = `seal rk-${gRank}`;
  document.getElementById('rank-letter').textContent = gRank;
  const previo = poderPrevio();
  const previoTxt = `Niveles previos: +${previo} PTS 📜`;
  document.getElementById('rank-pts').textContent = total + previo;
  document.getElementById('rank-prev').textContent = previoTxt;

  const unlocked = SKILLS.filter(k => skillUnlocked(k)).length;
  document.getElementById('sk-count').textContent = `Habilidades ${unlocked}/${SKILLS.length}`;
  const skList = document.getElementById('skills-list'), skScroll = skList.scrollTop;
  skList.innerHTML = SKILLS.map((k, i) => {
    const has = skillUnlocked(k);
    return `<button type="button" class="sk-item ${has ? '' : 'locked'}" onclick="openSkill(${i})">
      <span class="sk-type">${k.type}</span>
      <span class="sk-line"><span class="sk-name">${has ? '' : '🔒 '}[${k.name}]</span>${has ? '' : `<span class="sk-lv">NV. ${k.lv}</span>`}</span>
    </button>`;
  }).join('');
  skList.scrollTop = skScroll;

  document.getElementById('stats-list').innerHTML = statConfig.map(s => {
    const val = appState.stats[s.key];
    const pct = Math.min(100, Math.round((val / 999) * 100));
    const bump = window._lastStats && window._lastStats[s.key] < val ? 'bump' : '';
    return `<div class="st-row ${bump}">
      <span class="st-lab">${s.icon} ${s.key}</span>
      <div class="st-vb">
        <div class="st-v">${medal(getRank(val))}${val}</div>
        <i class="st-bar"><u style="width:${pct}%; background:${s.color};"></u></i>
      </div>
    </div>`;
  }).join('') + `<div class="st-row st-total">
      <span class="st-lab">✦ TOTAL</span>
      <div class="st-vb"><div class="st-v">${medal(gRank)}${total + previo}</div></div>
    </div>`;
  window._lastStats = { ...appState.stats };
}

function openArchive() {
  const hist = appState.poderAcumuladoNivelesAnteriores || [];
  const totalPrev = poderPrevio();
  document.getElementById('arch-sub').textContent = hist.length
    ? `Poder oculto sellado en ${hist.length} ${hist.length === 1 ? 'nivel anterior' : 'niveles anteriores'}: +${totalPrev} PTS`
    : 'Historial de actualizaciones de estado de América';

  const list = document.getElementById('arch-list');
  if (!hist.length) {
    list.innerHTML = `<div class="arch-empty">
      <strong>📜 Aún no hay niveles anteriores sellados.</strong><br><br>
      Estás forjando tu <strong>Nv. ${appState.level}</strong> actual. Cuando al menos una habilidad alcance <strong>Rango D (500+ PTS)</strong> y realices un <strong>Rank Up</strong>, las estadísticas exactas de este nivel quedarán grabadas aquí permanentemente.
    </div>`;
  } else {
    const keys = Object.keys(DEFAULT_STATE.stats);
    list.innerHTML = [...hist].reverse().map(item => {
      const attrs = item.atributos || {};
      const avg = Math.round(keys.reduce((a, k) => a + (attrs[k] || 0), 0) / keys.length);
      const gR = getRank(avg);
      const cells = keys.map(k => {
        const v = attrs[k] || 0, r = getRank(v);
        return `<div class="arch-stat"><span>${STAT_ICONS[k] || '✦'} ${k.slice(0, 4)}.</span><span><b class="medal2 rk-${r}">${r}</b>${v}</span></div>`;
      }).join('');
      return `<div class="arch-lv-box">
        <div class="arch-lv-head">
          <span>✦ NIVEL ${item.nivel} · RANGO GLOBAL [${gR}]</span>
          <span class="arch-lv-pts">+${item.puntos} PTS</span>
        </div>
        <div class="arch-grid">${cells}</div>
      </div>`;
    }).join('');
  }
  document.getElementById('archive-modal').classList.add('active');
  document.getElementById('archive-modal').classList.add('open');
  playTone(680, 0.1, 'triangle', 0.07);
}

function closeArchive() {
  const m = document.getElementById('archive-modal');
  m.classList.remove('active', 'open');
}

function renderAll() {
  renderWeek();
  renderQuests();
  renderFalna();
}

const canvas = document.getElementById('particles-canvas');
const ctx = canvas.getContext('2d');
let particles = [];

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

for (let i = 0; i < 34; i++) {
  particles.push({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: Math.random() * 1.7 + 0.5,
    vx: (Math.random() - 0.5) * 0.25,
    vy: -Math.random() * 0.4 - 0.15,
    alpha: Math.random() * 0.5 + 0.15
  });
}

function animateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    if (p.y < -5) { p.y = canvas.height + 5; p.x = Math.random() * canvas.width; }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(196, 181, 253, ${p.alpha})`;
    ctx.fill();
  });
  requestAnimationFrame(animateParticles);
}

/* ===== RESPALDO DE DATOS ===== */
const STATE_KEY = 'shinobiFalnaState_v3';
let toastTimer = null;

function showToast(msg, isError = false) {
  let t = document.getElementById('toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.className = 'toast' + (isError ? ' error' : '');
  void t.offsetWidth;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

const PHOTO_KEY = 'shinobiFotoPerfil';

function renderPhoto() {
  const saved = store.getItem(PHOTO_KEY) || '';
  const ok = saved.startsWith('data:image/');
  const img = document.getElementById('profile-photo');
  if (ok) img.src = saved; else img.removeAttribute('src');
  img.hidden = !ok;
  document.getElementById('photo-del').hidden = !ok;
  img.parentElement.classList.toggle('has-photo', ok);
}

let cropState = { img: null, zoom: 1, x: 0, y: 0, dragging: false, sx: 0, sy: 0 };

function drawCropPreview() {
  const { img, zoom } = cropState;
  if (!img) return;
  const cvs = document.getElementById('crop-canvas');
  const g = cvs.getContext('2d');
  const W = cvs.width, H = cvs.height;
  const baseScale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const sc = baseScale * zoom;
  const dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
  const maxX = Math.max(0, (dw - W) / 2), maxY = Math.max(0, (dh - H) / 2);
  cropState.x = Math.max(-maxX, Math.min(maxX, cropState.x));
  cropState.y = Math.max(-maxY, Math.min(maxY, cropState.y));

  g.fillStyle = '#0b0c12';
  g.fillRect(0, 0, W, H);
  g.drawImage(img, (W - dw) / 2 + cropState.x, (H - dh) / 2 + cropState.y, dw, dh);
  document.getElementById('crop-zoom-val').textContent = zoom.toFixed(1) + 'x';
}

function closeCropModal() {
  cropState.img = null;
  document.getElementById('crop-modal').classList.remove('open');
}

function uploadPhoto(ev) {
  const input = ev.target;
  const file = input.files && input.files[0];
  input.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onerror = () => { URL.revokeObjectURL(url); showToast('No se pudo abrir esa imagen (prueba JPG o PNG)', true); };
  img.onload = () => {
    URL.revokeObjectURL(url);
    cropState = { img, zoom: 1, x: 0, y: 0, dragging: false, sx: 0, sy: 0 };
    document.getElementById('crop-zoom').value = '1';
    drawCropPreview();
    document.getElementById('crop-modal').classList.add('open');
    playTone(680, 0.1, 'triangle', 0.07);
  };
  img.src = url;
}

function removePhoto() {
  store.removeItem(PHOTO_KEY);
  renderPhoto();
}

function exportProgress() {
  try {
    saveState();
    const data = {};
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      data[k] = store.getItem(k);
    }
    data[PHOTO_KEY] = data[PHOTO_KEY] || ''; // vacío = respaldo sin foto
    const payload = { app: 'senda-shinobi', version: 1, exportedAt: new Date().toISOString(), localStorage: data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'senda-shinobi-respaldo.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    playFanfare(false);
    showToast('✦ Respaldo exportado: senda-shinobi-respaldo.json');
  } catch (err) {
    showToast('No se pudo exportar el respaldo', true);
  }
}

function isValidState(o) {
  const num = v => typeof v === 'number' && Number.isFinite(v);
  return !!o && typeof o === 'object'
    && o.checks && typeof o.checks === 'object' && Array.isArray(o.checks.q1)
    && o.week && typeof o.week === 'object'
    && num(o.totalDays) && num(o.level)
    && o.stats && typeof o.stats === 'object' && Object.values(o.stats).every(num)
    && (o.poderAcumuladoNivelesAnteriores === undefined || (Array.isArray(o.poderAcumuladoNivelesAnteriores) && o.poderAcumuladoNivelesAnteriores.every(n => n && num(n.puntos))))
    && (o.prog === undefined || (typeof o.prog === 'object' && Object.values(o.prog).every(num)));
}

function importProgress(ev) {
  const input = ev.target;
  const file = input.files && input.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { showToast('El archivo es demasiado grande', true); input.value = ''; return; }
  const reader = new FileReader();
  reader.onerror = () => { showToast('No se pudo leer el archivo', true); input.value = ''; };
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      const savedStore = parsed && parsed.app === 'senda-shinobi' && parsed.localStorage;
      if (!savedStore || typeof savedStore[STATE_KEY] !== 'string') throw new Error('formato');
      const st = JSON.parse(savedStore[STATE_KEY]);
      if (!isValidState(st)) throw new Error('datos');

      Object.keys(savedStore).forEach(k => { if (typeof savedStore[k] === 'string') store.setItem(k, savedStore[k]); });
      if (savedStore[PHOTO_KEY] === '') store.removeItem(PHOTO_KEY);

      const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
      appState = { ...base, ...st,
        checks: { ...base.checks, ...st.checks },
        week: { ...base.week, ...st.week },
        stats: { ...base.stats, ...st.stats },
        prog: { ...base.prog, ...(st.prog || {}) },
        log: { days: (st.log && st.log.days) || {}, matches: (st.log && Array.isArray(st.log.matches)) ? st.log.matches : [] } };
      saveState();

      ['q6', 'q7', 'q8'].forEach(k => {
        const t = timers[k]; clearInterval(t.interval); t.running = false; t.round = 1;
        if (k === 'q6') { t.phase = 1; t.sec = q6Dur(); }
        if (k === 'q7') { t.phase = 'run'; t.sec = 45; }
        if (k === 'q8') { t.sec = 1800; }
      });
      prevDone = {}; prevCount = null; window._lastStats = null; window._lastLevel = undefined;
      renderAll();
      playFanfare(false);
      showToast('✦ Progreso restaurado correctamente');
    } catch (err) {
      showToast('Archivo inválido: no es un respaldo de Senda Shinobi', true);
    }
    input.value = '';
  };
  reader.readAsText(file);
}

/* ===== GUÍA RÁPIDA DE EJERCICIOS ===== */
const TIPS = {
  q1: [['🎯', 'Músculos Implicados', 'Pectoral mayor, deltoides anterior, tríceps y core profundo.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Manos bajo los hombros y codos a 45° del torso. Baja en 2 s controlados (fase excéntrica) hasta casi rozar el suelo y sube explosivo sin bloquear los codos.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Hundir la zona lumbar, abrir los codos a 90° (lesiona el hombro) o adelantar el cuello.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Potencia de empuje en choques cuerpo a cuerpo y amortiguación frontal al caer.', 'a'],
       ['🔥', 'Variante Avanzada (+20 reps)', 'Flexiones arqueadas o con palmada.', 'v']],
  q2: [['🎯', 'Músculos Implicados', 'Dorsal ancho, romboides, trapecio medio, deltoides posterior y bíceps.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Retrae las escápulas (junta los omóplatos) antes de tirar, lleva el pecho hacia el punto de apoyo manteniendo el cuerpo rígido y aguanta 1 s arriba.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Encoger los hombros hacia las orejas, doblar las muñecas o usar impulso de cadera.', 'x'],
       ['🥷', 'Aplicación Real (Fútbol y Control Corporal)', 'Corrige la postura frente a las flexiones, protege los hombros y mejora la fuerza de tracción.', 'a'],
       ['🔥', 'Variante Avanzada (+20 reps)', 'Remo a una mano o con pies elevados.', 'v']],
  q3: [['🎯', 'Músculos Implicados', 'Deltoides (anterior y medio), tríceps, trapecio superior y estabilizadores del core.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Aprieta glúteos y abdomen para evitar arquear la espalda baja; empuja en línea vertical metiendo ligeramente la cabeza al pasar el rostro y baja controlado.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Hiperextender la zona lumbar para ayudarte o abrir demasiado los codos hacia los lados.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Estabilidad y blindaje de hombros ante caídas o cargas aéreas en el fútbol.', 'a'],
       ['🔥', 'Variante Avanzada (+20 reps)', 'Flexiones en pica (Pike Push-ups).', 'v']],
  q4: [['🎯', 'Músculos Implicados', 'Bíceps braquial, braquial anterior y braquiorradial (antebrazo).', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Codos pegados a los costados sin moverse hacia adelante; sube en 1 s contrayendo fuerte y baja en 3 s completos sin dejar caer el peso.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Balancear el torso o mover los codos hacia adelante para hacer trampa.', 'x'],
       ['🥷', 'Aplicación Real (Fútbol y Control Corporal)', 'Fuerza de agarre, control de brazos y protección articular del codo.', 'a'],
       ['🔥', 'Variante Avanzada (+20 reps)', 'Curl concentrado o con pausa isométrica a 90°.', 'v']],
  q5: [['🎯', 'Músculos Implicados', 'Cuádriceps, glúteo mayor/medio, isquiotibiales y estabilizadores de tobillo.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Pies al ancho de hombros; baja llevando la cadera atrás y manteniendo las rodillas alineadas con la punta de los pies; empuja el suelo con todo el pie al subir.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Meter las rodillas hacia adentro (valgo de rodilla), levantar los talones o redondear la espalda baja.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Potencia de salto, estabilidad de rodilla en cambios de dirección y postura baja shinobi.', 'a'],
       ['🔥', 'Variante Avanzada (+20 reps)', 'Sentadilla búlgara o con salto explosivo.', 'v'],
       ['🥋', 'Ukemi (caída segura)', 'Si pierdes el equilibrio, no te aferres: da un paso. Si caes, mentón al pecho, rueda por el hombro y nunca apoyes la mano rígida.', 'u']],
  q6: [['🎯', 'Músculos Implicados', 'Recto abdominal, transverso, oblicuos, flexores de cadera y serrato anterior.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Hombros exactamente encima de las muñecas; en escaladores lleva las rodillas al pecho rápido sin que la cadera rebote arriba y abajo, y pasa directo a plancha isométrica apretando glúteos.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Elevar demasiado los glúteos (perder tensión abdominal) o contener la respiración.', 'x'],
       ['🥷', 'Aplicación Real (Fútbol y Control Corporal)', 'Resistencia del centro de gravedad (Tanden) y transferencia de fuerza entre tren inferior y superior.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Escaladores cruzados (rodilla al codo contrario) o plancha con toque alterno de hombro.', 'v'],
       ['🥋', 'Ukemi (caída segura)', 'Si pierdes la forma, baja las rodillas con control; si te desplomas, cae de lado sobre el antebrazo, nunca sobre muñecas bloqueadas.', 'u']],
  q7: [['🎯', 'Músculos Implicados', 'Isquiotibiales, glúteos, gemelos, cuádriceps y sistema cardiovascular anaeróbico.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Inclina el torso ligeramente hacia adelante en los primeros pasos (aceleración), bracea con energía a 90° y apoya sobre los metatarsos (punta del pie) con contactos cortos y explosivos en el suelo.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Correr erguido desde el primer metro, talonear fuerte o tensar los hombros y la mandíbula.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Velocidad de desmarque, recuperación defensiva en fútbol y capacidad de repetir esfuerzos máximos.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Salidas reactivas desde distintas posiciones (en cuclillas, sentado) o sprints en cuesta suave.', 'v'],
       ['🥋', 'Ukemi (caída segura)', 'Si tropiezas: no frenes con brazos rígidos. Mentón al pecho, espalda redondeada, rueda en diagonal por el hombro hasta la cadera opuesta, golpea el suelo con antebrazo y palma a ~45° y exhala al caer.', 'u']],
  q8: [['🎯', 'Área Cerebral Implicada', 'Corteza prefrontal, enfoque sostenido y memoria de trabajo.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Lee en un entorno sin notificaciones ni pantallas cercanas durante los 30 minutos continuos, manteniendo postura erguida y respiración nasal pausada.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Leer con distracciones del celular al lado o hacerlo con fatiga visual extrema sin buena luz.', 'x'],
       ['🥷', 'Aplicación Real (Fútbol y Control Corporal)', 'Disciplina mental, toma de decisiones bajo presión (Zanshin) y desarrollo constante de Inteligencia.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Lectura activa: escribe un resumen de 3 líneas por capítulo y alarga la sesión a 45–60 min con una pausa visual cada 15.', 'v']],
  q9: [['🎯', 'Músculos Implicados', 'Core, glúteo medio, estabilizadores de tobillo y musculatura del cuello y espalda.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Sobre colchoneta o césped: mentón al pecho, rueda en diagonal del hombro a la cadera opuesta. Luego 30 s en un pie con la rodilla suave, alternando la pierna.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Rodar sobre la cabeza o el cuello, apoyar la mano rígida o practicar sobre piso duro. Empieza desde cuclillas.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Caer sin lesionarte tras un choque y levantarte rápido para seguir la jugada.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Equilibrio con los ojos cerrados o recibiendo un balón en un pie.', 'v']],
  q10: [['🎯', 'Músculos Implicados', 'Gemelos, cuádriceps, aductores, estabilizadores de tobillo y core.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Calienta 3 min. Alterna toques con ambos pies, conducción entre conos y cambios de ritmo cortos. Mira al frente, no solo al balón.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Usar solo la pierna hábil, ir rígido sobre los talones o saltarte el calentamiento.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Primer control, regate y desmarque con el balón pegado.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Juggling alternando superficies o cambios de dirección a una señal.', 'v']],
  q11: [['🎯', 'Zonas Implicadas', 'Flexores de cadera, isquiotibiales, tobillos, columna torácica y hombros.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Movimientos lentos y amplios: círculos de cadera, rodilla a la pared y círculos de brazos. Respira por la nariz y no rebotes.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Forzar hasta sentir dolor, aguantar la respiración o hacerlo con prisa.', 'x'],
       ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Más rango para golpear el balón y recuperación entre días de carga.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Sentadilla profunda sostenida con rotación de tórax.', 'v']],
  q12: [['🎯', 'Zonas Implicadas', 'Diafragma, abdomen profundo y enfoque mental.', 'm'],
       ['⚙️', 'Ejecución y Tempo', 'Sentado y erguido: inhala 4 s por la nariz, sostén 4 s y exhala 8 s, llevando el aire al abdomen.', 'e'],
       ['⚠️', 'Errores Comunes a Evitar', 'Forzar la retención o respirar solo con el pecho. Si te mareas, vuelve a respirar normal. No lo hagas en el agua ni conduciendo.', 'x'],
       ['🥷', 'Aplicación Real (Fútbol y Control Corporal)', 'Bajar pulsaciones antes de un penal y mantener la calma bajo presión.', 'a'],
       ['🔥', 'Variante Avanzada (cuando domines la rutina)', 'Alarga a 10 min o practícalo después de entrenar para volver a la calma.', 'v']],
  q13: [['🎯', 'Músculos Implicados', 'Recto abdominal (porción inferior), transverso abdominal y flexores de cadera.', 'm'],
        ['⚙️', 'Ejecución y Tempo', 'Tumbado boca arriba con manos bajo los glúteos y zona lumbar pegada al suelo. Sube las piernas juntas en 1 s y baja en 3 s sin tocar el suelo.', 'e'],
        ['⚠️', 'Errores Comunes a Evitar', 'Despegar la espalda baja del piso al bajar las piernas (sobrecarga lumbar) o subir con impulso brusco.', 'x'],
        ['⚽', 'Aplicación Real (Fútbol y Control Corporal)', 'Potencia de golpeo del balón y estabilidad de cadera en carreras a máxima velocidad.', 'a'],
        ['🔥', 'Variante Avanzada (+20 reps)', 'Elevación de piernas con elevación de cadera arriba (Dragon Flag parcial) o colgado en barra.', 'v']],
  q14: [['🎯', 'Músculos Implicados', 'Oblicuos internos y externos, transverso abdominal y estabilizadores espinales.', 'm'],
        ['⚙️', 'Ejecución y Tempo', 'Sentado con el torso inclinado a 45° y espalda recta. Rota los hombros y el pecho de lado a lado (1 giro izq + 1 der = 1 rep) exhalando en cada giro.', 'e'],
        ['⚠️', 'Errores Comunes a Evitar', 'Mover solo los brazos sin girar el torso o encorvar demasiado la zona lumbar.', 'x'],
        ['🥷', 'Aplicación Real (Fútbol y Control Corporal)', 'Protección del balón ante cargas laterales, fintas de cintura y giros rápidos.', 'a'],
        ['🔥', 'Variante Avanzada (+20 reps)', 'Giros rusos con pies elevados en el aire o sosteniendo un balón/peso.', 'v']]
};
let tipEl = null, tipQid = null, tipTimeout = null;

function closeTips() {
  if (tipEl) { tipEl.remove(); tipEl = null; tipQid = null; }
  clearTimeout(tipTimeout);
}

function toggleTips(qid, ev) {
  const reopen = tipQid !== qid;
  closeTips();
  if (!reopen) return;
  const q = QUESTS_CONFIG.find(x => x.id === qid);
  const row = ev.currentTarget.closest('.quest-row').getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'tip-pop';
  el.innerHTML = `<div class="tip-head"><span>${q.icon} ${q.title.replace(/^\d+\. /, '')} · Guía rápida</span><button class="tip-close" onclick="closeTips()">✕</button></div>`
    + TIPS[qid].map(t => `<div class="tip-item ${t[3] ? 'tk-' + t[3] : ''} ${t[1].startsWith('Ukemi') ? 'ukemi' : ''}"><span class="tip-ico">${t[0]}</span><div><b>${t[1]}</b>${t[2]}</div></div>`).join('')
    + '<div class="tip-timer"></div>';
  const tipW = Math.min(Math.max(row.width, 340), innerWidth - 16);
  el.style.left = Math.max(8, Math.min(row.left, innerWidth - tipW - 8)) + 'px';
  el.style.width = tipW + 'px';
  el.style.visibility = 'hidden';
  document.body.appendChild(el);
  const h = el.offsetHeight;
  let top = row.bottom + 6;
  if (top + h > innerHeight - 8) top = row.top - h - 6;
  if (top < 8) top = Math.max(8, innerHeight - h - 8);
  el.style.top = top + 'px';
  el.style.visibility = '';
  tipEl = el; tipQid = qid;
  playTone(700, 0.08, 'sine', 0.05);
  tipTimeout = setTimeout(closeTips, 40000);
}

document.addEventListener('pointerdown', e => { if (tipEl && !tipEl.contains(e.target) && !e.target.closest('.tip-link')) closeTips(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeTips(); });

/* ===== ANÁLISIS CORPORAL SHINOBI ===== */
const RK_COLOR = { SS: '#fde047', SSS: '#fde047', S: '#f5c542', A: '#ef4444', B: '#a78bfa', C: '#60a5fa', D: '#d99a5b', E: '#cbd5e1', F: '#94a3b8', G: '#64748b', H: '#64748b', I: '#64748b' };
const BODY_ZONES = [
  { id: 'head', name: 'Cabeza / Enfoque', icon: '🧠', side: 'L', anchor: 'a-head', stats: ['Inteligencia', 'Reflejos', 'Disciplina'],
    msg: ['Enfoque en Desarrollo', 'Enfoque Estratégico Estable', 'Enfoque Estratégico Superior'], train: 'lectura, respiración y constancia diaria' },
  { id: 'arms', name: 'Brazos / Técnica', icon: '👊', side: 'L', anchor: 'a-arms', stats: ['Fuerza', 'Destreza'],
    msg: ['Potencia de Impacto en Desarrollo', 'Potencia de Impacto Normal', 'Potencia de Impacto Superior'], train: 'press militar, remo inclinado y curl' },
  { id: 'torso', name: 'Torso / Tanden', icon: '🌀', side: 'R', anchor: 'a-torso', stats: ['Resistencia', 'Equilibrio'],
    msg: ['Núcleo Inestable', 'Reserva de Aliento Estable • Núcleo en Forja', 'Reserva de Aliento Alta • Núcleo Firme'], train: 'planchas, escaladores y control respiratorio' },
  { id: 'legs', name: 'Piernas / Desplazamiento', icon: '🦵', side: 'R', anchor: 'a-legs', stats: ['Agilidad', 'Velocidad'],
    msg: ['Desplazamiento en Desarrollo', 'Desplazamiento Ágil y Explosivo', 'Desplazamiento de Élite'], train: 'sentadillas, zancadas y sprints' }
];
let bodyZones = [];

function hexRgb(c) { return [1, 3, 5].map(i => parseInt(c.substr(i, 2), 16)); }
function mixColor(c, base, t) { const a = hexRgb(c), b = hexRgb(base); return `rgb(${a.map((v, i) => Math.round(b[i] + (v - b[i]) * t)).join(',')})`; }
const nameList = arr => arr.length > 1 ? arr.slice(0, -1).join(', ') + ' y ' + arr[arr.length - 1] : arr[0];

function openBody() {
  const nb = document.getElementById('ninja-body-img'); if (nb && !nb.getAttribute('href') && window.NINJA_BODY_WEBP) nb.setAttribute('href', window.NINJA_BODY_WEBP);
  const S = appState.stats;
  bodyZones = BODY_ZONES.map(z => {
    const vals = z.stats.map(k => S[k]);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return { ...z, avg, rank: getRank(avg) };
  });

  const card = z => {
    const tier = z.avg < 150 ? 0 : z.avg < 500 ? 1 : 2;
    const rows = z.stats.map(k => { const v = S[k], r = getRank(v);
      return `<div class="bd-row"><span>${STAT_ICONS[k]} ${k}</span><span class="bd-v"><b class="medal2 rk-${r}">${r}</b>${v}</span></div>`; }).join('');
    return `<div class="bd-card" data-zone="${z.id}"><div class="bd-ch">${z.icon} ${z.name}</div>${rows}<div class="bd-cf">${z.msg[tier]}</div></div>`;
  };
  document.getElementById('bd-left').innerHTML = bodyZones.filter(z => z.side === 'L').map(card).join('');
  document.getElementById('bd-right').innerHTML = bodyZones.filter(z => z.side === 'R').map(card).join('');

  const sorted = [...bodyZones].sort((a, b) => b.avg - a.avg);
  const best = sorted[0], weak = sorted[sorted.length - 1];
  bodyZones.forEach(z => {
    const g = document.querySelector(`.bd-ninja .zone[data-zone="${z.id}"]`);
    const i = Math.min(1, 0.25 + z.avg / 650), col = RK_COLOR[z.rank];
    g.style.setProperty('--zc', col);
    g.style.setProperty('--zf', mixColor(col, '#14110a', 0.12 + 0.4 * i));
    g.style.setProperty('--zi', i.toFixed(2));
    g.classList.toggle('best', z === best);
    g.classList.toggle('weak', z === weak);
  });

  const avgs = bodyZones.map(z => z.avg), mean = avgs.reduce((a, b) => a + b, 0) / avgs.length;
  const sd = Math.sqrt(avgs.reduce((a, v) => a + (v - mean) ** 2, 0) / avgs.length);
  const balance = Math.max(0, Math.min(100, Math.round(100 * (1 - (mean ? sd / mean : 0)))));
  const top = [...best.stats].sort((a, b) => S[b] - S[a]).slice(0, 2);
  const low = [...weak.stats].sort((a, b) => S[a] - S[b])[0];
  const L = appState.level, rango = L <= 2 ? 'APRENDIZ' : L <= 4 ? 'ADEPTO' : L <= 6 ? 'VETERANO' : L <= 9 ? 'PRIMERA CLASE' : 'CUMBRE DE AMÉRICA';
  const subEl = document.querySelector('.bd-sub');
  if (subEl) subEl.textContent = `• RAMA: ${getObjetivoCfg().label.toUpperCase()} •`;

  document.getElementById('bd-state').textContent = `ESTADO: ${rango} • NV. ${L}${L >= MAX_LEVEL ? ' (MÁX)' : ''}`;
  document.getElementById('bd-bal-lbl').textContent = `BALANCE CORPORAL ${balance}%`;
  document.getElementById('bd-bal-fill').style.width = '0%';
  document.getElementById('bd-dtext').innerHTML =
    `• Zona más fuerte hoy: <b>${best.name}</b> (${nameList(top)}) &nbsp;•&nbsp; <span class="weakt">Punto débil a entrenar: <b>${weak.name}</b></span> — prioriza <b>${low}</b> con ${weak.train}.`;

  document.getElementById('body-modal').classList.add('active');
  requestAnimationFrame(() => { drawBodyLines(); document.getElementById('bd-bal-fill').style.width = balance + '%'; });
  [440, 587, 784].forEach((f, i) => setTimeout(() => playTone(f, 0.14, 'triangle', 0.08), i * 90));
}

function drawBodyLines() {
  const st = document.getElementById('bd-stage'), svg = document.getElementById('bd-lines');
  const R = st.getBoundingClientRect();
  svg.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`);
  svg.innerHTML = '';
  bodyZones.forEach(z => {
    const card = st.querySelector(`.bd-card[data-zone="${z.id}"]`), anc = document.getElementById(z.anchor);
    if (!card || !anc) return;
    const c = card.getBoundingClientRect(), a = anc.getBoundingClientRect();
    const x1 = (z.side === 'L' ? c.right : c.left) - R.left, y1 = c.top + 14 - R.top;
    const x2 = a.left + a.width / 2 - R.left, y2 = a.top + a.height / 2 - R.top;
    const xm = x1 + (x2 - x1) * 0.45;
    svg.insertAdjacentHTML('beforeend', `<g class="bd-line" data-zone="${z.id}" style="--lc:${RK_COLOR[z.rank]}"><path pathLength="1" d="M${x1} ${y1} H${xm} L${x2} ${y2}"/><circle cx="${x1}" cy="${y1}" r="3"/><circle cx="${x2}" cy="${y2}" r="3"/></g>`);
  });
}

function closeBody() { document.getElementById('body-modal').classList.remove('active'); }

document.getElementById('bd-stage').addEventListener('mouseover', e => {
  const t = e.target.closest('[data-zone]'), id = t ? t.dataset.zone : null;
  document.querySelectorAll('#bd-stage [data-zone]').forEach(el => el.classList.toggle('hl', el.dataset.zone === id));
});
document.getElementById('bd-stage').addEventListener('mouseleave', () => document.querySelectorAll('#bd-stage .hl').forEach(el => el.classList.remove('hl')));
window.addEventListener('resize', () => { if (document.getElementById('body-modal').classList.contains('active')) drawBodyLines(); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  closeBody();
  closeLog();
  closeModal();
  closeReset();
  closeRankUpModal();
  closeArchive();
  closeCropModal();
  closePhotoViewer();
  closeShareCard();
});

/* ===== GENERADOR DE TARJETA FALNA PNG (ESTILO NOVELA LIGERA v2.0) ===== */
let shareCardDataUrl = '';

function wrapCanvasText(g, text, x, y, maxW, lineH, maxLines = 2) {
  const words = String(text).split(' ');
  let line = '', lines = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (g.measureText(test).width > maxW && line) {
      lines++;
      if (lines >= maxLines) { g.fillText(line + '…', x, y); return; }
      g.fillText(line, x, y);
      line = words[i];
      y += lineH;
    } else {
      line = test;
    }
  }
  if (line) g.fillText(line, x, y);
}

function getCardTierTheme(level, gRank) {
  if (level >= 9 || gRank === 'SS' || gRank === 'SSS') {
    return {
      tierName: 'CUMBRE DE AMÉRICA',
      borderMain: '#b45309',
      borderSub: '#7e22ce',
      accent: '#7e22ce',
      aura1: 'rgba(168, 85, 247, 0.24)',
      aura2: 'rgba(234, 179, 8, 0.22)',
      sealA: '#7e22ce',
      sealB: '#3b0764',
      sealRing: '#fde047',
      mythic: true
    };
  }
  if (level >= 6 || gRank === 'A' || gRank === 'S') {
    return {
      tierName: 'PRIMERA CLASE',
      borderMain: '#9a6b16',
      borderSub: '#b91c1c',
      accent: '#991b1b',
      aura1: 'rgba(217, 119, 6, 0.22)',
      aura2: 'rgba(185, 28, 28, 0.14)',
      sealA: '#b91c1c',
      sealB: '#450a0a',
      sealRing: '#fde047',
      mythic: false
    };
  }
  if (level >= 4 || gRank === 'B' || gRank === 'C') {
    return {
      tierName: 'VETERANO DE AMÉRICA',
      borderMain: '#5b21b6',
      borderSub: '#8a6a2a',
      accent: '#5b21b6',
      aura1: 'rgba(124, 58, 237, 0.18)',
      aura2: 'rgba(212, 175, 55, 0.14)',
      sealA: '#6d28d9',
      sealB: '#2e1065',
      sealRing: '#ddd6fe',
      mythic: false
    };
  }
  return {
    tierName: level >= 3 ? 'ADEPTO' : 'APRENDIZ',
    borderMain: '#6e5d43',
    borderSub: '#5b6a26',
    accent: '#5b6a26',
    aura1: 'rgba(91, 106, 38, 0.13)',
    aura2: 'rgba(138, 106, 42, 0.12)',
    sealA: '#5b6a26',
    sealB: '#27300e',
    sealRing: '#e5d4a1',
    mythic: false
  };
}

function drawCornerFiligree(g, x, y, sx, sy, color) {
  g.save();
  g.translate(x, y);
  g.scale(sx, sy);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 34);
  g.lineTo(0, 0);
  g.lineTo(34, 0);
  g.stroke();
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(6, 24);
  g.lineTo(6, 6);
  g.lineTo(24, 6);
  g.stroke();
  g.beginPath();
  g.moveTo(11, 6);
  g.lineTo(15, 11);
  g.lineTo(11, 16);
  g.lineTo(7, 11);
  g.closePath();
  g.fill();
  g.restore();
}

function drawMagicWatermark(g, cx, cy, r, color) {
  g.save();
  g.strokeStyle = color;
  g.lineWidth = 1.2;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([5, 6]);
  g.beginPath();
  g.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r * 0.84), cy + Math.sin(a) * (r * 0.84));
    g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    g.stroke();
  }
  g.restore();
}
function drawRankGlyph(g, rank, x, y, size) {
  g.save();
  g.font = `900 ${size}px Cinzel, Georgia, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const hw = size * (rank.length >= 3 ? 0.95 : rank.length === 2 ? 0.72 : 0.48);

  if (rank === 'SSS') {
    const grd = g.createLinearGradient(x - hw, y - size * 0.3, x + hw, y + size * 0.3);
    grd.addColorStop(0, '#ff3b30');
    grd.addColorStop(0.18, '#ff9500');
    grd.addColorStop(0.34, '#fde047');
    grd.addColorStop(0.50, '#34c759');
    grd.addColorStop(0.68, '#38bdf8');
    grd.addColorStop(0.84, '#a855f7');
    grd.addColorStop(1, '#ff2d55');
    g.shadowColor = 'rgba(168, 85, 247, 0.65)';
    g.shadowBlur = 7;
    g.fillStyle = grd;
  } else if (rank === 'SS') {
    const grd = g.createLinearGradient(x - hw, y - size * 0.3, x + hw, y + size * 0.3);
    grd.addColorStop(0, '#0c4a6e');
    grd.addColorStop(0.28, '#0284c7');
    grd.addColorStop(0.50, '#bae6fd');
    grd.addColorStop(0.72, '#0284c7');
    grd.addColorStop(1, '#0c4a6e');
    g.shadowColor = 'rgba(56, 189, 248, 0.65)';
    g.shadowBlur = 6;
    g.fillStyle = grd;
  } else if (rank === 'S') {
    const grd = g.createLinearGradient(x - hw, y - size * 0.3, x + hw, y + size * 0.3);
    grd.addColorStop(0, '#78350f');
    grd.addColorStop(0.28, '#d97706');
    grd.addColorStop(0.50, '#fef08a');
    grd.addColorStop(0.72, '#d97706');
    grd.addColorStop(1, '#78350f');
    g.shadowColor = 'rgba(234, 179, 8, 0.65)';
    g.shadowBlur = 6;
    g.fillStyle = grd;
  } else if (rank === 'A') {
    const grd = g.createLinearGradient(x - hw, y - size * 0.3, x + hw, y + size * 0.3);
    grd.addColorStop(0, '#7f1d1d');
    grd.addColorStop(0.28, '#dc2626');
    grd.addColorStop(0.50, '#fca5a5');
    grd.addColorStop(0.72, '#dc2626');
    grd.addColorStop(1, '#7f1d1d');
    g.shadowColor = 'rgba(220, 38, 38, 0.55)';
    g.shadowBlur = 5;
    g.fillStyle = grd;
  } else {
    g.fillStyle = '#3b2a14';
  }

  if (['A', 'S', 'SS', 'SSS'].includes(rank)) {
    g.lineWidth = 1.1;
    g.strokeStyle = 'rgba(28, 12, 42, 0.55)';
    g.strokeText(rank, x, y);
  }
  g.fillText(rank, x, y);
  g.restore();
}

function drawGlobalSealBadge(g, rank, cx, cy, r) {
  g.save();
  // Aro exterior punteado brillante para S, SS y SSS
  if (['S', 'SS', 'SSS'].includes(rank)) {
    g.save();
    g.strokeStyle = rank === 'SS' ? '#38bdf8' : '#eab308';
    g.lineWidth = 1.2;
    g.setLineDash([3, 3]);
    g.beginPath();
    g.arc(cx, cy, r + 4.5, 0, Math.PI * 2);
    g.stroke();
    g.restore();
  }

  // Fondo del medallon (identico a .seal.rk-A / rk-S / rk-SS / rk-SSS)
  if (rank === 'SSS') {
    if (typeof g.createConicGradient === 'function') {
      const cGrd = g.createConicGradient(0, cx, cy);
      cGrd.addColorStop(0, '#ff3b30');
      cGrd.addColorStop(0.16, '#ff9500');
      cGrd.addColorStop(0.33, '#fde047');
      cGrd.addColorStop(0.50, '#34c759');
      cGrd.addColorStop(0.67, '#38bdf8');
      cGrd.addColorStop(0.84, '#a855f7');
      cGrd.addColorStop(1, '#ff3b30');
      g.fillStyle = cGrd;
    } else {
      const lGrd = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      lGrd.addColorStop(0, '#ff3b30');
      lGrd.addColorStop(0.35, '#fde047');
      lGrd.addColorStop(0.7, '#38bdf8');
      lGrd.addColorStop(1, '#a855f7');
      g.fillStyle = lGrd;
    }
    g.shadowColor = 'rgba(217, 70, 239, 0.75)';
    g.shadowBlur = 12;
  } else if (rank === 'SS') {
    const grd = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
    grd.addColorStop(0, '#ffffff');
    grd.addColorStop(0.42, '#7dd3fc');
    grd.addColorStop(0.78, '#0284c7');
    grd.addColorStop(1, '#0c4a6e');
    g.fillStyle = grd;
    g.shadowColor = 'rgba(56, 189, 248, 0.8)';
    g.shadowBlur = 11;
  } else if (rank === 'S') {
    const grd = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
    grd.addColorStop(0, '#fef08a');
    grd.addColorStop(0.55, '#d97706');
    grd.addColorStop(1, '#78350f');
    g.fillStyle = grd;
    g.shadowColor = 'rgba(250, 204, 21, 0.8)';
    g.shadowBlur = 10;
  } else if (rank === 'A') {
    const grd = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
    grd.addColorStop(0, '#ef4444');
    grd.addColorStop(0.58, '#991b1b');
    grd.addColorStop(1, '#450a0a');
    g.fillStyle = grd;
    g.shadowColor = 'rgba(239, 68, 68, 0.7)';
    g.shadowBlur = 9;
  } else {
    const grd = g.createRadialGradient(cx, cy - r * 0.2, 2, cx, cy, r);
    grd.addColorStop(0, '#3a2f18');
    grd.addColorStop(1, '#0d0a05');
    g.fillStyle = grd;
  }

  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.fill();

  // Velo central suave en SSS para que resalten las letras arcoiris
  if (rank === 'SSS') {
    const veil = g.createRadialGradient(cx, cy, 2, cx, cy, r);
    veil.addColorStop(0, 'rgba(15, 10, 30, 0.78)');
    veil.addColorStop(0.68, 'rgba(25, 15, 50, 0.52)');
    veil.addColorStop(1, 'rgba(25, 15, 50, 0.12)');
    g.fillStyle = veil;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  }

  // Doble borde dorado / celestial
  g.shadowBlur = 0;
  const ringCol = rank === 'SS' ? '#e0f2fe' : ['A', 'S', 'SSS'].includes(rank) ? '#fde047' : '#cbd5e1';
  g.strokeStyle = ringCol;
  g.lineWidth = 2.2;
  g.beginPath();
  g.arc(cx, cy, r, 0, Math.PI * 2);
  g.stroke();

  g.lineWidth = 0.9;
  g.beginPath();
  g.arc(cx, cy, r - 3, 0, Math.PI * 2);
  g.stroke();

  // Letra interna con el mismo degradado
  const fSize = rank.length >= 3 ? 13.5 : rank.length === 2 ? 17 : 21;
  if (['A', 'S', 'SS', 'SSS'].includes(rank)) {
    drawRankGlyph(g, rank, cx, cy + 1, fSize);
  } else {
    g.fillStyle = '#e2e8f0';
    g.font = `900 ${fSize}px Cinzel, Georgia, serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(rank, cx, cy + 1);
  }
  g.restore();
}

function drawSectionHeader(g, titleEs, titleEn, x, y, w, accentColor) {
  g.textAlign = 'left';
  g.fillStyle = '#241c11';
  g.font = '900 17px Cinzel, Georgia, serif';
  g.fillText(titleEs, x, y);
  const esW = g.measureText(titleEs).width;

  g.fillStyle = accentColor;
  g.font = 'italic 700 12px Georgia, serif';
  g.fillText(`  [ ${titleEn} ]`, x + esW + 4, y);

  g.strokeStyle = accentColor;
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(x, y + 6);
  g.lineTo(x + w, y + 6);
  g.stroke();
}

function buildShareCardCanvas(photoImg) {
  const W = 1280, H = 760;
  const cvs = document.createElement('canvas');
  cvs.width = W; cvs.height = H;
  const g = cvs.getContext('2d');

  // Datos actuales
  const statKeys = ['Fuerza', 'Resistencia', 'Destreza', 'Agilidad', 'Inteligencia', 'Velocidad', 'Reflejos', 'Equilibrio', 'Disciplina'];
  const statBarColors = {
    Fuerza: '#dc2626', Resistencia: '#0d9488', Destreza: '#0284c7',
    Agilidad: '#d97706', Inteligencia: '#7c3aed', Velocidad: '#0891b2',
    Reflejos: '#db2777', Equilibrio: '#65a30d', Disciplina: '#ca8a04'
  };
  const totalActual = statKeys.reduce((a, k) => a + (appState.stats[k] || 0), 0);
  const previo = poderPrevio();
  const totalGlobal = totalActual + previo;
  const gRank = getRank(Math.round(totalActual / statKeys.length));
  const { cur: streakCur, best: streakBest } = computeStreaks();
  const matchesCount = (appState.log && Array.isArray(appState.log.matches)) ? appState.log.matches.length : 0;
  const theme = getCardTierTheme(appState.level, gRank);

  // Atributo estrella (el mas alto)
  let bestKey = statKeys[0];
  statKeys.forEach(k => { if ((appState.stats[k] || 0) > (appState.stats[bestKey] || 0)) bestKey = k; });

  // 1. Papel editorial crema/marfil de novela ligera + aura epica segun rango
  const paper = g.createLinearGradient(0, 0, W, H);
  paper.addColorStop(0, '#fcfaf2');
  paper.addColorStop(0.55, '#f6f0de');
  paper.addColorStop(1, '#eadfc4');
  g.fillStyle = paper;
  g.fillRect(0, 0, W, H);

  // Resplandor epico detras del retrato y de la tabla de estatus
  const auraRight = g.createRadialGradient(990, 440, 30, 990, 440, 340);
  auraRight.addColorStop(0, theme.aura1);
  auraRight.addColorStop(0.6, theme.aura2);
  auraRight.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = auraRight;
  g.fillRect(620, 40, 640, 700);

  const auraLeft = g.createRadialGradient(140, 150, 10, 140, 150, 260);
  auraLeft.addColorStop(0, theme.aura2);
  auraLeft.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = auraLeft;
  g.fillRect(20, 20, 500, 350);

  // Marca de agua circular arcana de Orario en el fondo
  drawMagicWatermark(g, 990, 470, 225, 'rgba(138, 106, 42, 0.14)');
  drawMagicWatermark(g, 404, 150, 145, 'rgba(138, 106, 42, 0.09)');

  // Marco editorial doble + filigranas en las 4 esquinas
  g.strokeStyle = theme.borderMain;
  g.lineWidth = 2.5;
  g.strokeRect(18, 18, W - 36, H - 36);
  g.strokeStyle = theme.borderSub;
  g.lineWidth = 1;
  g.strokeRect(25, 25, W - 50, H - 50);

  drawCornerFiligree(g, 28, 28, 1, 1, theme.borderMain);
  drawCornerFiligree(g, W - 28, 28, -1, 1, theme.borderMain);
  drawCornerFiligree(g, 28, H - 28, 1, -1, theme.borderMain);
  drawCornerFiligree(g, W - 28, H - 28, -1, -1, theme.borderMain);

  // ================= COLUMNA IZQUIERDA (ESTILO NOVELA LIGERA EPICA) =================
  const LX = 46, LW = 716;

  // --- 1. SECCION ESTATUS [Status] ---
  drawSectionHeader(g, 'ESTATUS', 'Status', LX, 56, LW, theme.accent);

  const stY = 70, stH = 142;
  g.fillStyle = 'rgba(255, 255, 255, 0.78)';
  g.fillRect(LX, stY, LW, stH);
  g.strokeStyle = '#3b2e1e';
  g.lineWidth = 1.5;
  g.strokeRect(LX, stY, LW, stH);

  // Celda izquierda: Lv. X epico + Sello lacrado de Rango Global
  const lvW = 156;
  g.beginPath();
  g.moveTo(LX + lvW, stY);
  g.lineTo(LX + lvW, stY + stH);
  g.stroke();

  g.save();
  g.textAlign = 'center';
  g.font = '900 34px Cinzel, Georgia, serif';
  if (appState.level >= 10) {
    const lvGrd = g.createLinearGradient(LX + 20, stY + 20, LX + lvW - 20, stY + 55);
    lvGrd.addColorStop(0, '#dc2626');
    lvGrd.addColorStop(0.3, '#eab308');
    lvGrd.addColorStop(0.65, '#0284c7');
    lvGrd.addColorStop(1, '#9333ea');
    g.fillStyle = lvGrd;
  } else if (appState.level >= 5) {
    g.fillStyle = '#6b21a8';
  } else {
    g.fillStyle = '#241c11';
  }
  g.fillText(`Lv.${appState.level}`, LX + lvW / 2, stY + 42);
  g.restore();

  // Medallon de Rango Global identico al Registro Divino (A, S, SS, SSS rainbow)
  drawGlobalSealBadge(g, gRank, LX + lvW / 2, stY + 84, 24);

  g.fillStyle = '#3b2a14';
  g.textAlign = 'center';
  g.font = '800 12px Cinzel, Georgia, serif';
  g.fillText(`${totalGlobal} PTS`, LX + lvW / 2, stY + 126);

  // Cuadricula 5x2 con micro-barras de progreso y estrella en el atributo mas alto
  const gridX = LX + lvW, gridW = LW - lvW;
  const cols = 5, rows = 2;
  const cellW = gridW / cols, cellH = stH / rows;
  const cells = [
    ...statKeys.map(k => ({ key: k, label: k, val: appState.stats[k] || 0, rk: getRank(appState.stats[k] || 0), star: k === bestKey })),
    { key: 'Previos', label: 'Previos', val: `+${previo}`, rk: gRank, isPrev: true }
  ];

  cells.forEach((c, idx) => {
    const col = idx % cols, row = Math.floor(idx / cols);
    const cx = gridX + col * cellW, cy = stY + row * cellH;
    g.strokeStyle = '#6e5d43';
    g.lineWidth = 1;
    g.strokeRect(cx, cy, cellW, cellH);

    // Banda superior de etiqueta
    g.fillStyle = c.star ? 'rgba(234, 179, 8, 0.28)' : 'rgba(110, 93, 67, 0.12)';
    g.fillRect(cx + 1, cy + 1, cellW - 2, 21);
    g.beginPath();
    g.moveTo(cx, cy + 22);
    g.lineTo(cx + cellW, cy + 22);
    g.stroke();

    g.fillStyle = c.star ? '#78350f' : '#2d2418';
    g.font = '800 10.5px Cinzel, Georgia, serif';
    g.textAlign = 'center';
    g.fillText(c.star ? `* ${c.label}` : c.label, cx + cellW / 2, cy + 15);

    // Solo Rango y Numero bien separados y centrados (estilo Status / novela ligera)
    const valStr = String(c.val);
    const rkSize = c.rk.length >= 3 ? 15 : c.rk.length === 2 ? 17 : 20;
    const valSize = valStr.length >= 5 ? 14.5 : 16.5;

    g.save();
    g.font = `900 ${rkSize}px Cinzel, Georgia, serif`;
    const rkW = g.measureText(c.rk).width;
    g.font = `800 ${valSize}px Cinzel, Georgia, serif`;
    const valW = g.measureText(valStr).width;
    const gapRv = 8;
    const startX = cx + (cellW - (rkW + gapRv + valW)) / 2;
    const midY = cy + 22 + (cellH - 22) / 2;

    drawRankGlyph(g, c.rk, startX + rkW / 2, midY, rkSize);
    g.fillStyle = '#1f1912';
    g.font = `800 ${valSize}px Cinzel, Georgia, serif`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(valStr, startX + rkW + gapRv, midY + 1);
    g.restore();
  });

  // --- 2. SECCION DOMINIO DEL TAO [Tao] ---
  drawSectionHeader(g, 'DOMINIO DEL TAO', 'Tao', LX, 246, LW, theme.accent);

  const taoY = 260, taoH = 40;
  g.fillStyle = 'rgba(255, 255, 255, 0.78)';
  g.fillRect(LX, taoY, LW, taoH);
  g.strokeStyle = '#3b2e1e';
  g.lineWidth = 1.5;
  g.strokeRect(LX, taoY, LW, taoH);

  const dDays = appState.totalDays;
  let ti = TAO_STAGES.length - 1;
  while (ti > 0 && dDays < TAO_STAGES[ti].at) ti--;
  const tCur = TAO_STAGES[ti], tNxt = TAO_STAGES[ti + 1];
  const tPct = tNxt ? Math.min(100, Math.floor(((dDays - tCur.at) / (tNxt.at - tCur.at)) * 100)) : 100;

  const taoSplit = LX + 215;
  g.beginPath();
  g.moveTo(taoSplit, taoY);
  g.lineTo(taoSplit, taoY + taoH);
  g.stroke();

  g.fillStyle = '#581c87';
  g.font = '900 13px Cinzel, Georgia, serif';
  g.textAlign = 'center';
  g.fillText(`ETAPA ${tCur.n}`, LX + 107, taoY + 25);

  g.fillStyle = '#1f1912';
  g.textAlign = 'left';
  g.font = '700 13px Georgia, serif';
  g.fillText(`${tCur.name} - Equilibrio Yin-Yang (${tPct}% | ${dDays} jornadas)`, taoSplit + 14, taoY + 25);

  // --- 3. SECCION HABILIDADES [Skill] ---
  const unlocked = SKILLS.filter(k => skillUnlocked(k));
  drawSectionHeader(g, `HABILIDADES (${unlocked.length}/${SKILLS.length})`, 'Skill', LX, 334, LW, theme.accent);

  const skStartY = 348;
  const maxShow = Math.min(unlocked.length, 4);
  const availH = H - skStartY - 38;
  const gap = 8;
  const blockH = Math.floor((availH - gap * (maxShow - 1)) / Math.max(1, maxShow));

  for (let i = 0; i < maxShow; i++) {
    const sk = unlocked[i];
    const by = skStartY + i * (blockH + gap);

    g.fillStyle = 'rgba(255, 255, 255, 0.78)';
    g.fillRect(LX, by, LW, blockH);
    g.strokeStyle = '#3b2e1e';
    g.lineWidth = 1.4;
    g.strokeRect(LX, by, LW, blockH);

    // Columna izquierda: Nombre de Habilidad
    const nameW = 225;
    g.beginPath();
    g.moveTo(LX + nameW, by);
    g.lineTo(LX + nameW, by + blockH);
    g.stroke();

    g.textAlign = 'center';
    g.fillStyle = theme.accent;
    g.font = '800 10px Cinzel, Georgia, serif';
    g.fillText(`${sk.type.toUpperCase()} · NV.${sk.lv}`, LX + nameW / 2, by + blockH / 2 - 11);

    g.fillStyle = '#241c11';
    g.font = '900 15px Cinzel, Georgia, serif';
    g.fillText(sk.name, LX + nameW / 2, by + blockH / 2 + 11);

    // Columna derecha dividida en 2 sub-filas finas
    const subH = blockH / 2;
    g.strokeStyle = 'rgba(110, 93, 67, 0.45)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(LX + nameW, by + subH);
    g.lineTo(LX + LW, by + subH);
    g.stroke();

    g.textAlign = 'left';
    g.fillStyle = '#1f1912';
    g.font = '500 12.5px Georgia, serif';
    wrapCanvasText(g, sk.desc, LX + nameW + 14, by + subH / 2 + 4, LW - nameW - 24, 15, 1);

    g.fillStyle = '#5a4a35';
    g.font = 'italic 12px Georgia, serif';
    const trainTxt = (i === maxShow - 1 && unlocked.length > maxShow)
      ? `Forja: ${sk.train.join(' · ')} (+${unlocked.length - maxShow} habilidades mas)`
      : `Forja: ${sk.train.join(' · ')}`;
    wrapCanvasText(g, trainTxt, LX + nameW + 14, by + subH + subH / 2 + 4, LW - nameW - 24, 15, 1);
  }

  // ================= COLUMNA DERECHA (RETRATO DE PORTADA Y DATOS LIMPIOS) =================
  const RX = 795, RW = W - RX - 44;

  // Nombre grande arriba a la derecha con subrayado ornamental
  g.textAlign = 'center';
  g.fillStyle = '#1f1912';
  g.font = '900 36px Cinzel, Georgia, serif';
  g.fillText(appState.name.toUpperCase(), RX + RW / 2, 72);

  g.strokeStyle = theme.borderMain;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(RX + 16, 84);
  g.lineTo(RX + RW - 16, 84);
  g.stroke();

  g.fillStyle = '#5a4a35';
  g.font = 'italic 700 13px Georgia, serif';
  g.fillText(`"${appState.alias}"`, RX + RW / 2, 104);

  // Lista limpia sin recuadros pesados (estilo Ottar)
  const infoLines = [
    `Pertenencia: América`,
    `Constitucion: ${getObjetivoCfg().label}`,
    `Racha Activa: ${streakCur} dias (Record: ${streakBest})`,
    `Jornadas: ${appState.totalDays}  -  Partidos: ${matchesCount}`,
    `Registro: ${isoDate(new Date())}`
  ];
  g.textAlign = 'left';
  g.fillStyle = '#241c11';
  g.font = '700 13.5px Georgia, serif';
  infoLines.forEach((line, i) => {
    g.fillText(line, RX + 22, 132 + i * 24);
  });

  // Retrato grande abajo a la derecha con marco epico
  const pSize = 382;
  const px = RX + (RW - pSize) / 2;
  const py = 278;

  // Halo detras del retrato
  g.save();
  g.shadowColor = theme.mythic ? 'rgba(168, 85, 247, 0.5)' : 'rgba(138, 106, 42, 0.35)';
  g.shadowBlur = 24;
  g.fillStyle = '#12131c';
  g.fillRect(px, py, pSize, pSize);
  g.restore();

  g.save();
  if (photoImg) {
    g.drawImage(photoImg, px, py, pSize, pSize);
  } else {
    const emb = g.createRadialGradient(px + pSize / 2, py + pSize / 2, 16, px + pSize / 2, py + pSize / 2, pSize * 0.72);
    emb.addColorStop(0, '#7f1d1d');
    emb.addColorStop(1, '#090a10');
    g.fillStyle = emb;
    g.fillRect(px, py, pSize, pSize);
    g.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    g.setLineDash([7, 7]);
    g.beginPath();
    g.arc(px + pSize / 2, py + pSize / 2, 142, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#f8fafc';
    g.font = '900 148px serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('忍', px + pSize / 2, py + pSize / 2 - 6);
    g.fillStyle = '#fde68a';
    g.font = '700 13px Cinzel, Georgia, serif';
    g.fillText('SENDA SHINOBI - AMÉRICA', px + pSize / 2, py + pSize - 22);
  }
  g.restore();

  // Doble borde ornamental del retrato
  g.strokeStyle = theme.borderMain;
  g.lineWidth = 2.5;
  g.strokeRect(px, py, pSize, pSize);
  g.strokeStyle = theme.borderSub;
  g.lineWidth = 1;
  g.strokeRect(px - 6, py - 6, pSize + 12, pSize + 12);

  // Placa de titulo de rango en la esquina superior izquierda del retrato
  const tagW = 196, tagH = 24;
  g.fillStyle = theme.sealB;
  g.fillRect(px - 6, py - 12, tagW, tagH);
  g.strokeStyle = theme.sealRing;
  g.lineWidth = 1.2;
  g.strokeRect(px - 6, py - 12, tagW, tagH);
  g.fillStyle = '#fef9c3';
  g.font = '800 10.5px Cinzel, Georgia, serif';
  g.textAlign = 'center';
  g.fillText(theme.tierName, px - 6 + tagW / 2, py + 4);

  // Pie de pagina discreto
  g.textAlign = 'right';
  g.fillStyle = '#6e5d43';
  g.font = 'italic 700 11px Georgia, serif';
  g.fillText('Senda Shinobi - Registro Físico de América', W - 36, H - 28);

  return cvs;
}

function openShareCard() {
  const saved = store.getItem(PHOTO_KEY) || '';
  const renderCard = img => {
    const cvs = buildShareCardCanvas(img);
    shareCardDataUrl = cvs.toDataURL('image/png');
    document.getElementById('share-card-img').src = shareCardDataUrl;
    document.getElementById('card-modal').classList.add('open');
    playTone(740, 0.12, 'triangle', 0.08);
  };
  if (saved.startsWith('data:image/')) {
    const img = new Image();
    img.onload = () => renderCard(img);
    img.onerror = () => renderCard(null);
    img.src = saved;
  } else {
    renderCard(null);
  }
}

function closeShareCard() {
  document.getElementById('card-modal').classList.remove('open');
}

document.getElementById('btn-download-card').onclick = () => {
  if (!shareCardDataUrl) return;
  const slug = (appState.name || 'shinobi').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'shinobi';
  const a = document.createElement('a');
  a.href = shareCardDataUrl;
  a.download = `estado-fisico-${slug}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  playFanfare(false);
  showToast(`✦ Tarjeta descargada: estado-fisico-${slug}.png`);
};

/* ===== BITÁCORA SHINOBI ===== */
function isoDate(d) { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }
function parseISO(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }

function logEvent(type) {
  const k = isoDate(new Date()), L = appState.log;
  if (!L.days[k]) L.days[k] = [];
  if (!L.days[k].includes(type)) L.days[k].push(type);
  if (type === 'futbol') L.matches.push({ d: k });
  appState.lastDecayDate = k;
}

/* Desgaste físico por inactividad (solo Lunes, Martes, Jueves y Viernes pasados sin registro) */
function applyInactivityDecay() {
  const todayKey = isoDate(new Date());
  const keys = Object.keys(appState.log.days).sort();
  if (!keys.length) {
    appState.lastDecayDate = todayKey;
    return;
  }
  const startFrom = appState.lastDecayDate && appState.lastDecayDate > keys[keys.length - 1]
    ? appState.lastDecayDate
    : keys[keys.length - 1];
  if (startFrom >= todayKey) return;

  let missed = 0;
  const d = parseISO(startFrom);
  d.setDate(d.getDate() + 1);
  while (isoDate(d) < todayKey) {
    const k = isoDate(d), dow = d.getDay();
    const isTrainingDay = dow === 1 || dow === 2 || dow === 4 || dow === 5;
    if (isTrainingDay && !appState.log.days[k]) missed++;
    d.setDate(d.getDate() + 1);
  }

  appState.lastDecayDate = todayKey;
  if (missed > 0) {
    const maxLoss = { Resistencia: 3, Agilidad: 3, Velocidad: 2, Fuerza: 2 };
    let totalLost = 0;
    for (let i = 0; i < missed; i++) {
      Object.entries(maxLoss).forEach(([stat, pts]) => {
        const floor = appState.level === 1 ? 40 : appState.level === 2 ? DEFAULT_STATE.stats[stat] : 60;
        const cur = appState.stats[stat];
        if (cur <= floor) return;
        const margin = cur - floor;
        const drop = margin < 15 ? 1 : Math.min(pts, Math.max(1, Math.round(pts * Math.min(1, margin / 60))));
        appState.stats[stat] = Math.max(floor, cur - drop);
        totalLost += cur - appState.stats[stat];
      });
    }
    saveState();
    if (totalLost > 0) {
      setTimeout(() => showToast(`⚠ Óxido Shinobi (${missed} ${missed === 1 ? 'día' : 'días'} sin entrenar): -${totalLost} PTS (frenado en base física)`, true), 700);
    }
  } else {
    saveState();
  }
}

/* Racha: días seguidos con registro. No la rompen: el miércoles (descanso), el fin de semana ni el día de hoy aún pendiente.
   Escudos de Racha (máx. 2): protegen la racha si faltas 1 día. Se gana +1 cada 7 días de racha real. */
function computeStreaks() {
  const days = appState.log.days, keys = Object.keys(days).sort();
  if (!keys.length) return { cur: 0, best: 0 };
  const todayKey = isoDate(new Date());
  let run = 0, best = 0;
  let freezesUsedThisRun = 0;
  const newlyProtected = [];

  for (let d = parseISO(keys[0]); isoDate(d) <= todayKey; d.setDate(d.getDate() + 1)) {
    const k = isoDate(d), dow = d.getDay();
    const hasLog = days[k];

    if (hasLog) {
      run++;
      best = Math.max(best, run);
      // Check for streak freeze reward at multiples of 7 (only on real streak days, not protected)
      if (run % 7 === 0 && appState.streakFreezes < 2) {
        appState.streakFreezes = Math.min(2, appState.streakFreezes + 1);
        showToast(`¡Has ganado +1 Escudo de Racha! (Total: ${appState.streakFreezes}/2)`, false);
        saveState();
      }
    }
    else if (dow === 3 || dow === 0 || dow === 6) {
      /* día libre (miércoles, sábado, domingo) - no rompe racha */
    }
    else if (k !== todayKey) {
      // Día de entrenamiento perdido
      if (appState.streakFreezes > 0 && run > 0 && !appState.protectedDays.includes(k)) {
        // Usar escudo de racha
        appState.streakFreezes--;
        appState.protectedDays.push(k);
        newlyProtected.push(k);
        freezesUsedThisRun++;
        // La racha NO se rompe
        showToast(`🛡️ Escudo activado: racha protegida el ${k}`, false);
        saveState();
      } else {
        run = 0;
      }
    }
  }

  return { cur: run, best, protectedToday: newlyProtected };
}

function openLog() {
  const { cur, best } = computeStreaks();
  const days = appState.log.days, matches = appState.log.matches;
  const todayKey = isoDate(new Date());
  const ini = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
  let dots = '';
  for (let i = 13; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    const k = isoDate(d), dow = d.getDay(), ev = days[k] || [];
    let cls = '', icon = '·';
    if (ev.includes('futbol')) { cls = 'fut'; icon = '⚽'; }
    else if (ev.length) { cls = 'ok'; icon = '✓'; }
    else if (dow === 3) icon = '☾';
    else if (k !== todayKey && dow !== 0 && dow !== 6) { cls = 'miss'; icon = '✕'; }
    dots += `<div class="log-dot ${cls} ${k === todayKey ? 'today' : ''}"><i>${icon}</i>${ini[dow]}</div>`;
  }
  const fmt = k => parseISO(k).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const list = matches.length
    ? `<div class="log-matches">${matches.map((m, i) => `<div class="log-match"><span>⚽ Partido #${i + 1} · ${fmt(m.d)}</span><span>+Agilidad +Resistencia</span></div>`).reverse().join('')}</div>`
    : `<div class="log-empty">Aún no registras partidos. Usa «⚽ Registrar Partido de Fútbol» y aparecerán aquí.</div>`;
  const sessions = Object.values(days).filter(e => e.includes('entreno')).length;

  document.getElementById('log-body').innerHTML = `
    <div class="log-streak">
      <span class="big">🔥 ${cur}</span>
      <span class="lbl">${cur === 1 ? 'DÍA' : 'DÍAS'} SEGUIDOS<br>SIN FALLAR<br><em>Mejor racha: ${best}</em></span>
    </div>
    <div class="log-sub">✦ ÚLTIMOS 14 DÍAS</div>
    <div class="log-dots">${dots}</div>
    <div class="log-counts">
      <div><b>${sessions}</b>Entrenos registrados</div>
      <div><b>${matches.length}</b>Partidos jugados</div>
      <div><b>${appState.totalDays}</b>Jornadas totales</div>
    </div>
    <div class="log-sub">⚽ HISTORIAL DE PARTIDOS</div>
    ${list}`;
  document.getElementById('log-modal').classList.add('active');
  playTone(660, 0.1, 'triangle', 0.07);
  setTimeout(() => playTone(880, 0.14, 'triangle', 0.07), 90);
}

function closeLog() { document.getElementById('log-modal').classList.remove('active'); }

let resetStep = 0;
function resetToStart() { resetStep = 1; showResetStep(); }
function showResetStep() {
  document.getElementById('reset-text').textContent = resetStep === 1
    ? '¿Crear nuevo aventurero y reiniciar datos? Se borrará tu progreso actual (exporta antes si quieres conservarlo).'
    : 'ÚLTIMA CONFIRMACIÓN: no se puede deshacer. Si quieres conservar tu progreso, cancela y usa antes "Exportar Progreso".';
  document.getElementById('reset-ok').textContent = resetStep === 1 ? 'Continuar' : 'Borrar todo';
  document.getElementById('reset-modal').classList.add('open');
}
function closeReset() { resetStep = 0; document.getElementById('reset-modal').classList.remove('open'); }
function confirmReset() {
  if (resetStep === 1) { resetStep = 2; showResetStep(); return; }
  if (resetStep !== 2) return;
  closeReset();
  doReset();
}
function doReset() {
  try {
    const rm = [];
    for (let i = 0; i < store.length; i++) { const k = store.key(i); if (/^shinobi/i.test(k)) rm.push(k); }
    rm.forEach(k => store.removeItem(k));
    appState = JSON.parse(JSON.stringify(DEFAULT_STATE)); appState.lastClaimDate = isoDate(new Date());
    saveState();
    ['q6', 'q7', 'q8'].forEach(k => {
      const t = timers[k]; clearInterval(t.interval); t.running = false; t.round = 1;
      if (k === 'q6') { t.phase = 1; t.sec = q6Dur(); }
      if (k === 'q7') { t.phase = 'run'; t.sec = 45; }
      if (k === 'q8') { t.sec = 1800; }
    });
    prevDone = {}; prevCount = null; window._lastStats = null; window._lastLevel = undefined;
    renderAll();
    openOnboarding();
  } catch (err) {
    showToast('No se pudo reiniciar el progreso', true);
  }
}

function openPhotoViewer() {
  const saved = store.getItem(PHOTO_KEY) || '';
  if (!saved.startsWith('data:image/')) {
    document.getElementById('photo-file').click();
    return;
  }
  document.getElementById('pv-img').src = saved;
  document.getElementById('pv-caption').textContent = `${appState.name.toUpperCase()} · «${appState.alias}»`;
  document.getElementById('photo-viewer').classList.add('open');
  playTone(680, 0.09, 'sine', 0.06);
}

function closePhotoViewer() {
  document.getElementById('photo-viewer').classList.remove('open');
}

document.getElementById('portrait-box').onclick = openPhotoViewer;
document.getElementById('pv-close-btn').onclick = closePhotoViewer;
document.getElementById('photo-viewer').onclick = e => { if (e.target.id === 'photo-viewer') closePhotoViewer(); };

document.getElementById('edit-name-btn').onclick = () => editIdentity('name');
document.getElementById('profile-name').onclick = () => openBody();
document.getElementById('profile-alias').onclick = () => editIdentity('alias');
document.getElementById('objetivo-select').onchange = e => setObjetivoFisico(e.target.value);
document.getElementById('rank-prev').onclick = () => openArchive();

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    applyInactivityDecay();
    renderAll();
  }
});

const INITIAL_PROFILES = {
  principiante: {
    level: 1,
    compacto:    { Fuerza: 45, Resistencia: 65, Destreza: 50, Agilidad: 80, Inteligencia: 60, Velocidad: 85, Reflejos: 75, Equilibrio: 45, Disciplina: 50 },
    potente:     { Fuerza: 85, Resistencia: 75, Destreza: 70, Agilidad: 45, Inteligencia: 55, Velocidad: 45, Reflejos: 50, Equilibrio: 65, Disciplina: 65 },
    equilibrado: { Fuerza: 62, Resistencia: 64, Destreza: 62, Agilidad: 62, Inteligencia: 62, Velocidad: 62, Reflejos: 62, Equilibrio: 60, Disciplina: 60 }
  },
  intermedio: {
    level: 2,
    compacto:    { Fuerza: 170, Resistencia: 250, Destreza: 175, Agilidad: 275, Inteligencia: 160, Velocidad: 280, Reflejos: 240, Equilibrio: 110, Disciplina: 110 },
    potente:     { Fuerza: 280, Resistencia: 265, Destreza: 235, Agilidad: 165, Inteligencia: 160, Velocidad: 160, Reflejos: 170, Equilibrio: 195, Disciplina: 140 },
    equilibrado: { Fuerza: 205, Resistencia: 215, Destreza: 200, Agilidad: 205, Inteligencia: 195, Velocidad: 205, Reflejos: 195, Equilibrio: 185, Disciplina: 165 }
  },
  avanzado: {
    level: 3,
    compacto:    { Fuerza: 280, Resistencia: 360, Destreza: 290, Agilidad: 395, Inteligencia: 260, Velocidad: 410, Reflejos: 375, Equilibrio: 230, Disciplina: 250 },
    potente:     { Fuerza: 410, Resistencia: 385, Destreza: 350, Agilidad: 270, Inteligencia: 260, Velocidad: 265, Reflejos: 275, Equilibrio: 315, Disciplina: 280 },
    equilibrado: { Fuerza: 325, Resistencia: 340, Destreza: 320, Agilidad: 325, Inteligencia: 310, Velocidad: 325, Reflejos: 315, Equilibrio: 305, Disciplina: 295 }
  }
};

const OB_DESCS = {
  compacto: '⚡ Especializado en potencia relativa, aceleración y fútbol. Inicia con mayor Velocidad, Agilidad y Reflejos.',
  potente: '⚔ Especializado en fuerza máxima, tensión mecánica y duelos físicos. Inicia con mayor Fuerza, Resistencia y Destreza.',
  equilibrado: '☯ Especializado en rendimiento híbrido completo. Inicia con todas las estadísticas físicas y mentales niveladas.'
};

function updateObDesc() {
  const goal = document.getElementById('ob-goal').value;
  const exp = document.getElementById('ob-exp').value;
  const prof = (INITIAL_PROFILES[exp] || INITIAL_PROFILES.intermedio)[goal];
  const top3 = Object.entries(prof).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} (${v})`).join(' · ');
  document.getElementById('ob-branch-desc').innerHTML = `${OB_DESCS[goal] || OB_DESCS.compacto}<br><strong>Destacadas al iniciar:</strong> ${top3}`;
}

function openOnboarding() {
  document.getElementById('ob-name').value = appState.name || 'Kael';
  document.getElementById('ob-alias').value = appState.alias || 'Implacable';
  // Use saved nivelInicial if available, otherwise deduce from level (backward compatibility)
  const expFromState = appState.nivelInicial || (appState.level === 1 ? 'principiante' : appState.level >= 3 ? 'avanzado' : 'intermedio');
  document.getElementById('ob-exp').value = expFromState;
  document.getElementById('ob-goal').value = appState.objetivoFisico || 'compacto';
  updateObDesc();
  document.getElementById('onboarding-modal').classList.add('active');
}

function finishOnboarding() {
  const rawName = document.getElementById('ob-name').value.replace(/[<>«»]/g, '').trim().slice(0, 22);
  const rawAlias = document.getElementById('ob-alias').value.replace(/[<>«»]/g, '').trim().slice(0, 36);
  const exp = document.getElementById('ob-exp').value;
  const goal = document.getElementById('ob-goal').value;

  appState.name = rawName || 'Kael';
  appState.alias = rawAlias || 'Implacable';
  appState.objetivoFisico = OBJETIVOS_CONFIG[goal] ? goal : 'compacto';
  appState.nivelInicial = exp; // Guardar nivel inicial elegido

  const pack = INITIAL_PROFILES[exp] || INITIAL_PROFILES.intermedio;
  appState.level = pack.level;
  appState.stats = { ...pack[appState.objetivoFisico] };
  appState.onboarded = true;

  saveState();
  document.getElementById('onboarding-modal').classList.remove('active');
  renderAll();
  sfxEpic();
  burst(innerWidth / 2, innerHeight / 2, 28, 130);
  showToast(`✦ Estado Físico grabado: ${appState.name} (Nv. ${appState.level})`);
}

const cropBox = document.getElementById('crop-box');
cropBox.onpointerdown = e => {
  cropState.dragging = true;
  cropState.sx = e.clientX - cropState.x;
  cropState.sy = e.clientY - cropState.y;
  cropBox.setPointerCapture(e.pointerId);
};
cropBox.onpointermove = e => {
  if (!cropState.dragging) return;
  cropState.x = e.clientX - cropState.sx;
  cropState.y = e.clientY - cropState.sy;
  drawCropPreview();
};
cropBox.onpointerup = () => { cropState.dragging = false; };
cropBox.onwheel = e => {
  e.preventDefault();
  const zEl = document.getElementById('crop-zoom');
  cropState.zoom = Math.max(1, Math.min(3, cropState.zoom + (e.deltaY < 0 ? 0.12 : -0.12)));
  zEl.value = cropState.zoom.toFixed(2);
  drawCropPreview();
};
document.getElementById('crop-zoom').oninput = e => {
  cropState.zoom = parseFloat(e.target.value) || 1;
  drawCropPreview();
};
document.getElementById('crop-cancel-btn').onclick = closeCropModal;
document.getElementById('crop-save-btn').onclick = () => {
  try {
    const cvs = document.getElementById('crop-canvas');
    store.setItem(PHOTO_KEY, cvs.toDataURL('image/jpeg', 0.84));
    closeCropModal();
    renderPhoto();
    playTone(760, 0.12, 'triangle', 0.08);
    showToast('✦ Retrato encuadrado y guardado');
  } catch (err) {
    showToast('No se pudo guardar el retrato', true);
  }
};

document.getElementById('ob-exp').onchange = updateObDesc;
document.getElementById('ob-goal').onchange = updateObDesc;
document.getElementById('ob-start-btn').onclick = finishOnboarding;

applyInactivityDecay();
updateSoundBtn();
renderAll();
animateParticles();

if (!appState.onboarded && appState.totalDays === 0 && Object.keys(appState.log.days).length === 0) {
  openOnboarding();
}


if (storeBlocked) setTimeout(() => showToast('Esta vista no permite guardar: abre el archivo en Chrome para conservar tu progreso', true), 800);

  // Registrar Service Worker (PWA)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js')
      .then(reg => console.log('[SW] Registrado:', reg.scope))
      .catch(err => console.warn('[SW] Fallo registro:', err));
  }


// ===== JUTSU DE VISION IA (CONTADOR CON CAMARA) =====
function closeVisionCoach() {
  if (window.ShinobiVision) ShinobiVision.stop();
  const modal = document.getElementById('vision-modal');
  if (modal) { modal.hidden = true; modal.style.display = 'none'; }
}

function openVisionCoach(baseId, targetId, isAsc) {
  const modal = document.getElementById('vision-modal');
  const titleEl = document.getElementById('vision-title');
  const statusEl = document.getElementById('vision-status');
  if (!modal) { alert('No se encontró #vision-modal en index.html'); return; }

  let targetReps = typeof repsFor === 'function' ? repsFor((appState.prog && appState.prog[baseId]) || 0) : 16;
  if (isAsc) {
    const ch = getAscensionChallenges(appState.level + 1).find(c => c.id === targetId);
    if (ch && ch.sub) {
      const m = ch.sub.match(/(\d+)\s*reps/i);
      if (m) targetReps = parseInt(m[1], 10);
    }
  }
  const rule = window.ShinobiVision ? ShinobiVision.getRule(baseId) : null;
  if (titleEl) titleEl.textContent = rule ? rule.name.toUpperCase() : 'SENSOR DE VISIÓN IA';
  modal.hidden = false;
  modal.style.display = 'flex';

  if (!window.ShinobiVision) {
    if (statusEl) statusEl.textContent = 'Error: vision.js no cargó.';
    return;
  }

  ShinobiVision.start({
    baseId,
    targetReps,
    onComplete: () => {
      closeVisionCoach();
      if (isAsc) {
        const arr = Array.isArray(appState.ascensionProgress[targetId]) ? appState.ascensionProgress[targetId] : new Array(false, false, false);
        const nextIdx = arr.findIndex(v => !v);
        toggleAscensionSet(targetId, nextIdx >= 0 ? nextIdx : 0);
      } else {
        const arr = appState.checks[targetId] || new Array(false, false, false);
        const nextIdx = arr.findIndex(v => !v);
        toggleSingleSet(targetId, nextIdx >= 0 ? nextIdx : 0);
      }
      if (typeof sfxTimerEnd === 'function') sfxTimerEnd();
    }
  });
}

window.openVisionCoach = openVisionCoach;
document.addEventListener('click', (e) => {
  if (e.target.closest('#btn-flip-vision')) { if (window.ShinobiVision && ShinobiVision.flipCamera) ShinobiVision.flipCamera(); return; }
  if (e.target.closest('#btn-close-vision') || e.target.closest('#btn-cancel-vision') || e.target.id === 'vision-modal') {
    closeVisionCoach();
    return;
  }
  const btn = e.target.closest('.btn-vision-cam');
  if (!btn) return;
  e.preventDefault();
  e.stopPropagation();
  const baseId = btn.getAttribute('data-base') || 'q1';
  const targetId = btn.getAttribute('data-target') || baseId;
  const isAsc = btn.getAttribute('data-asc') === '1';
  openVisionCoach(baseId, targetId, isAsc);
});
