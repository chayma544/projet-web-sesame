(function () {
  const $ = id => document.getElementById(id);
  const urlInput = $('url'), statusBox = $('status'), result = $('result');
  let blob = null, recorder = null, chunks = [], tick = null, secs = 0;

  // Follow the device's light or dark mode (Bootstrap 5.3 theme switch)
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const applyTheme = () => document.documentElement.setAttribute('data-bs-theme', media.matches ? 'dark' : 'light');
  applyTheme();
  media.addEventListener('change', applyTheme);

  // Remember the webhook URL
  try { urlInput.value = localStorage.getItem('n8nUrl') || ''; } catch (e) {}
  urlInput.addEventListener('change', () => {
    try { localStorage.setItem('n8nUrl', urlInput.value.trim()); } catch (e) {}
  });

  // Clear old messages when switching tabs
  $('tabs').addEventListener('shown.bs.tab', () => { setStatus(''); result.replaceChildren(); });

  // Helpers
  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }
  function setStatus(msg, type) {
    statusBox.replaceChildren();
    if (!msg) return;
    statusBox.append(el('div', msg, 'alert alert-' + (type || 'secondary') + ' mb-0'));
  }
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  // Voice recording
  $('rec').addEventListener('click', async () => {
    if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorder = new MediaRecorder(stream);
      chunks = []; secs = 0; $('timer').textContent = '0:00';
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        clearInterval(tick);
        stream.getTracks().forEach(t => t.stop());
        $('rec').classList.remove('on');
        $('rec').setAttribute('aria-label', 'Start recording');
        blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const p = $('player'); p.src = URL.createObjectURL(blob); p.hidden = false;
        $('sendVoice').disabled = false;
      };
      recorder.start();
      $('rec').classList.add('on');
      $('rec').setAttribute('aria-label', 'Stop recording');
      tick = setInterval(() => { secs++; $('timer').textContent = fmt(secs); }, 1000);
    } catch (e) {
      setStatus('Microphone access was blocked. Allow it in your browser, or upload an audio file instead.', 'danger');
    }
  });

  $('audioFile').addEventListener('change', e => {
    blob = e.target.files[0] || null;
    $('sendVoice').disabled = !blob;
    if (blob) { const p = $('player'); p.src = URL.createObjectURL(blob); p.hidden = false; }
  });
  $('pdfFile').addEventListener('change', e => { $('sendDoc').disabled = !e.target.files[0]; });

  // Send the file to n8n
  async function send(type, file, name, btn) {
    const url = urlInput.value.trim();
    if (!url) { setStatus('Paste your n8n webhook URL first.', 'warning'); return; }
    const fd = new FormData();
    fd.append('type', type);
    fd.append('file', file, name);
    btn.disabled = true;
    result.replaceChildren();
    setStatus('Working on it, this can take up to a minute...', 'info');
    try {
      const res = await fetch(url, { method: 'POST', body: fd });
      if (!res.ok) throw new Error('n8n answered with status ' + res.status + '. Check that the workflow is listening or active.');
      const data = await res.json();
      setStatus('Done.', 'success');
      type === 'voice' ? showTask(data) : showStudy(data);
    } catch (e) {
      setStatus(
        e.message.startsWith('n8n') ? e.message
          : 'Could not reach n8n. Check the URL, and that the Webhook node allows your origin (Options > Allowed Origins).',
        'danger'
      );
    } finally { btn.disabled = false; }
  }
  $('sendVoice').addEventListener('click', () => send('voice', blob, blob.name || 'note.webm', $('sendVoice')));
  $('sendDoc').addEventListener('click', () => {
    const f = $('pdfFile').files[0];
    send('document', f, f.name, $('sendDoc'));
  });

  // Show the created task
  function showTask(d) {
    const card = el('div', undefined, 'card result-card');
    const body = el('div', undefined, 'card-body');
    body.append(el('h5', 'Task created: ' + (d.title || 'untitled'), 'card-title'));
    body.append(el('p', 'Due: ' + (d.due_date || 'no date') + '  |  Priority: ' + (d.priority ?? 'none'), 'card-text mb-0'));
    card.append(body);
    result.append(card);
  }

  // Show notes and the interactive quiz
  function showStudy(d) {
    if (d.notes) {
      const card = el('div', undefined, 'card result-card mb-3');
      const body = el('div', undefined, 'card-body');
      body.append(el('h5', 'Study notes', 'card-title'));
      body.append(el('div', d.notes, 'notes-text'));
      card.append(body);
      result.append(card);
    }

    const quiz = Array.isArray(d.quiz) ? d.quiz : [];
    if (!quiz.length) return;

    const card = el('div', undefined, 'card result-card');
    const body = el('div', undefined, 'card-body');
    body.append(el('h5', 'Quiz (' + quiz.length + ' questions)', 'card-title'));

    let right = 0, done = 0;
    const score = el('div', '', 'mt-3');
    score.id = 'score';

    quiz.forEach((q, qi) => {
      const wrap = el('div', undefined, 'mt-4');
      wrap.append(el('p', (qi + 1) + '. ' + q.question, 'quiz-question mb-2'));
      const group = el('div', undefined, 'list-group');

      const btns = q.options.map((opt, oi) => {
        const b = el('button', opt, 'list-group-item list-group-item-action');
        b.type = 'button';
        b.addEventListener('click', () => {
          btns.forEach((x, xi) => {
            x.disabled = true;
            if (xi === q.correct_index) x.classList.add('list-group-item-success');
          });
          if (oi === q.correct_index) right++;
          else b.classList.add('list-group-item-danger');
          if (q.explanation) wrap.append(el('p', q.explanation, 'quiz-why'));
          if (++done === quiz.length) score.textContent = 'Score: ' + right + ' / ' + quiz.length;
        });
        group.append(b);
        return b;
      });

      wrap.append(group);
      body.append(wrap);
    });

    body.append(score);
    card.append(body);
    result.append(card);
  }
})();