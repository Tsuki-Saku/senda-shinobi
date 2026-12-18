(function () {
  const VISION_RULES = {
    q1:  { name: 'Planchas', pose: 'De perfil (cuerpo completo)', mode: 'angle', pts: new Array(11, 13, 15), alt: new Array(12, 14, 16), down: 95, up: 158 },
    q2:  { name: 'Remo Inclinado', pose: 'De perfil con tronco inclinado', mode: 'angle', pts: new Array(11, 13, 15), alt: new Array(12, 14, 16), down: 85, up: 150 },
    q3:  { name: 'Press Militar', pose: 'De frente o perfil', mode: 'angle', pts: new Array(11, 13, 15), alt: new Array(12, 14, 16), down: 95, up: 160 },
    q4:  { name: 'Curl de Bíceps', pose: 'De perfil (brazo visible)', mode: 'angle', pts: new Array(11, 13, 15), alt: new Array(12, 14, 16), down: 60, up: 148 },
    q5:  { name: 'Sentadillas / Zancadas', pose: 'De perfil (piernas visibles)', mode: 'angle', pts: new Array(23, 25, 27), alt: new Array(24, 26, 28), down: 100, up: 162 },
    q6:  { name: 'Escaladores', pose: 'De perfil en posición plancha', mode: 'climber' },
    q13: { name: 'Elevación de Piernas', pose: 'Acostado de perfil', mode: 'angle', pts: new Array(11, 23, 27), alt: new Array(12, 24, 28), down: 105, up: 158 },
    q14: { name: 'Giros Rusos', pose: 'Sentado de frente', mode: 'twist' }
  };

  const CONNECTIONS = new Array(
    new Array(11,12), new Array(11,13), new Array(13,15), new Array(12,14), new Array(14,16),
    new Array(11,23), new Array(12,24), new Array(23,24), new Array(23,25), new Array(25,27), new Array(24,26), new Array(26,28)
  );

  const CDN_PKG = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

  let landmarker = null;
  let currentFacing = 'user';
  let lastStartOpts = null;
  let stream = null;
  let rafId = null;

  function calcAngle(a, b, c) {
    const rad = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
    let deg = Math.abs((rad * 180) / Math.PI);
    if (deg > 180) deg = 360 - deg;
    return deg;
  }

  function bestTriplet(lm, p1, p2) {
    const s1 = (lm[p1[0]]?.visibility || 0) + (lm[p1[1]]?.visibility || 0) + (lm[p1[2]]?.visibility || 0);
    const s2 = (lm[p2[0]]?.visibility || 0) + (lm[p2[1]]?.visibility || 0) + (lm[p2[2]]?.visibility || 0);
    const chosen = s1 >= s2 ? p1 : p2;
    if ((lm[chosen[1]]?.visibility || 0) < 0.45) return null;
    return new Array(lm[chosen[0]], lm[chosen[1]], lm[chosen[2]]);
  }

  async function ensureModel(statusEl) {
    if (landmarker) return landmarker;
    if (statusEl) statusEl.textContent = 'Cargando Jutsu de Visión IA (solo la primera vez)...';
    const visionMod = await import(CDN_PKG + '/+esm');
    const fileset = await visionMod.FilesetResolver.forVisionTasks(CDN_PKG + '/wasm');
    landmarker = await visionMod.PoseLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
      runningMode: 'VIDEO',
      numPoses: 1
    });
    return landmarker;
  }

  function drawSkeleton(ctx, w, h, lm) {
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#a855f7';
    CONNECTIONS.forEach(pair => {
      const a = lm[pair[0]], b = lm[pair[1]];
      if (!a || !b || (a.visibility || 0) < 0.45 || (b.visibility || 0) < 0.45) return;
      ctx.beginPath();
      ctx.moveTo(a.x * w, a.y * h);
      ctx.lineTo(b.x * w, b.y * h);
      ctx.stroke();
    });
    const joints = new Array(11,12,13,14,15,16,23,24,25,26,27,28);
    joints.forEach(idx => {
      const p = lm[idx];
      if (!p || (p.visibility || 0) < 0.45) return;
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function processRep(rule, lm, state, onRep) {
    if (rule.mode === 'angle') {
      const tri = bestTriplet(lm, rule.pts, rule.alt);
      if (!tri) return 'Colócate completo frente a la cámara';
      const ang = calcAngle(tri[0], tri[1], tri[2]);
      if (ang <= rule.down && state.stage !== 'down') {
        state.stage = 'down';
        return '¡Bien! Ahora extiende completo';
      }
      if (ang >= rule.up && state.stage === 'down') {
        state.stage = 'up';
        onRep();
        return '¡Repetición válida!';
      }
      return state.stage === 'down' ? 'Sube / extiende...' : 'Baja / flexiona para contar';
    }
    if (rule.mode === 'climber') {
      if ((lm[25]?.visibility || 0) < 0.45 || (lm[26]?.visibility || 0) < 0.45) return 'Enfoca tu cuerpo de perfil';
      const diff = lm[25].x - lm[26].x;
      if (diff > 0.08 && state.side !== 'L') { state.side = 'L'; onRep(); return '¡Rodilla izquierda!'; }
      if (diff < -0.08 && state.side !== 'R') { state.side = 'R'; onRep(); return '¡Rodilla derecha!'; }
      return 'Alterna rodillas al pecho';
    }
    if (rule.mode === 'twist') {
      if ((lm[15]?.visibility || 0) < 0.45 || (lm[23]?.visibility || 0) < 0.45) return 'Siéntate de frente a la cámara';
      const handsX = (lm[15].x + lm[16].x) / 2;
      const hipX = (lm[23].x + lm[24].x) / 2;
      if (handsX - hipX > 0.07 && state.side !== 'R') { state.side = 'R'; onRep(); return '¡Giro derecho!'; }
      if (hipX - handsX > 0.07 && state.side !== 'L') { state.side = 'L'; onRep(); return '¡Giro izquierdo!'; }
      return 'Gira torso de lado a lado';
    }
    return '';
  }

  window.ShinobiVision = {
    isSupported(baseId) { return Boolean(VISION_RULES[baseId]); },
    flipCamera() { currentFacing = currentFacing === 'user' ? 'environment' : 'user'; if (lastStartOpts) this.start(lastStartOpts); },
    getRule(baseId) { return VISION_RULES[baseId] || null; },
    async start({ baseId, targetReps, onComplete }) {
      const rule = VISION_RULES[baseId];
      if (!rule) return;
      this.stop();

      const video = document.getElementById('vision-video');
      const canvas = document.getElementById('vision-canvas');
      const statusEl = document.getElementById('vision-status');
      const countEl = document.getElementById('vision-count');
      const poseEl = document.getElementById('vision-pose-tip');
      if (!video || !canvas) return;

      const repState = { count: 0, stage: 'up', side: null, finished: false, lastRepAt: 0 };
      lastStartOpts = { baseId, targetReps, onComplete };
      const stageBox = document.querySelector('.vision-stage');
      if (stageBox) stageBox.classList.toggle('rear-cam', currentFacing === 'environment');
      if (poseEl) poseEl.textContent = 'Posición: ' + rule.pose;
      if (countEl) countEl.textContent = '0 / ' + targetReps;

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Abre la app en http://localhost:8080 o GitHub Pages (HTTPS).');
        }
        if (statusEl) statusEl.textContent = 'Pidiendo permiso de cámara...';
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: currentFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false
          });
        } catch (e1) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        video.srcObject = stream;
        await video.play();

        await ensureModel(statusEl);

        const ctx = canvas.getContext('2d');
        let lastTs = -1;

        const loop = () => {
          if (!stream) return;
          if (video.videoWidth && canvas.width !== video.videoWidth) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const st = document.querySelector('.vision-stage');
            if (st) st.style.setProperty('--cam-ar', video.videoWidth + ' / ' + video.videoHeight);
          }
          const now = performance.now();
          if (video.currentTime !== lastTs && landmarker) {
            lastTs = video.currentTime;
            const res = landmarker.detectForVideo(video, now);
            if (res.landmarks && res.landmarks[0]) {
              const lm = res.landmarks[0];
              drawSkeleton(ctx, canvas.width, canvas.height, lm);
              const hint = processRep(rule, lm, repState, () => {
                if (repState.finished) return;
                const tNow = performance.now();
                if (tNow - repState.lastRepAt < 350) return;
                repState.lastRepAt = tNow;
                repState.count++;
                if (countEl) countEl.textContent = repState.count + ' / ' + targetReps;
                if (typeof playTone === 'function') playTone(880, 0.11, 'triangle', 0.12);
                if (repState.count >= targetReps) {
                  repState.finished = true;
                  if (statusEl) statusEl.textContent = '¡SERIE COMPLETADA!';
                  setTimeout(() => {
                    this.stop();
                    if (typeof onComplete === 'function') onComplete();
                  }, 650);
                }
              });
              if (!repState.finished && statusEl) statusEl.textContent = hint;
            } else {
              ctx.clearRect(0, 0, canvas.width, canvas.height);
              if (!repState.finished && statusEl) statusEl.textContent = 'Buscando silueta en cámara...';
            }
          }
          rafId = requestAnimationFrame(loop);
        };
        rafId = requestAnimationFrame(loop);
      } catch (err) {
        if (statusEl) statusEl.textContent = 'Error: ' + (err.message || err);
      }
    },
    stop() {
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
      }
      const video = document.getElementById('vision-video');
      if (video) video.srcObject = null;
    }
  };
})();