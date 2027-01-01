(function () {
  const $ = id => document.getElementById(id);
  const statusBox = $('status'), result = $('result'), root = document.documentElement;
  let audioBlob = null, pdfFile = null, recorder = null, chunks = [], tick = null, secs = 0;

  // ---------- Helpers ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  }
  const icon = name => el('i', undefined, 'bi bi-' + name);
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  function toast(msg, kind) {
    const t = el('div', undefined, 'toast align-items-center text-bg-' + (kind || 'dark') + ' border-0');
    t.setAttribute('role', 'alert');
    const row = el('div', undefined, 'd-flex');
    const close = el('button', undefined, 'btn-close btn-close-white me-2 m-auto');
    close.type = 'button'; close.setAttribute('data-bs-dismiss', 'toast'); close.setAttribute('aria-label', 'Close');
    row.append(el('div', msg, 'toast-body'), close); t.append(row);
    $('toasts').append(t);
    t.addEventListener('hidden.bs.toast', () => t.remove());
    new bootstrap.Toast(t, { delay: 3500 }).show();
  }

  // ---------- Theme ----------
  function setTheme(t) {
    root.setAttribute('data-bs-theme', t); store.set('theme', t);
    $('themeBtn').replaceChildren(icon(t === 'dark' ? 'sun' : 'moon-stars'));
  }
  setTheme(store.get('theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('themeBtn').addEventListener('click', () => setTheme(root.getAttribute('data-bs-theme') === 'dark' ? 'light' : 'dark'));

  // ---------- Settings ----------
  const urlIn = $('url'), demoSw = $('demo');
  urlIn.value = store.get('url', ''); demoSw.checked = store.get('demo', true);
  $('demoNote').hidden = !demoSw.checked;
  urlIn.addEventListener('input', () => store.set('url', urlIn.value.trim()));
  demoSw.addEventListener('change', () => { store.set('demo', demoSw.checked); $('demoNote').hidden = !demoSw.checked; toast(demoSw.checked ? 'Demo mode on' : 'Using your n8n workflow'); });

  $('tabs').addEventListener('shown.bs.tab', () => { statusBox.replaceChildren(); result.replaceChildren(); });

  // ---------- Demo data (used when demo mode is on) ----------
  const DEMO = {
    voice: { title: 'Revise chapter 3 of databases', due_date: '2026-12-30', priority: 2 },
    document: {
      notes: 'SUMMARY\nA relational database stores data in tables made of rows and columns. SQL is the language used to query it.\n\nKEY CONCEPTS\n- Table: a set of rows with the same columns\n- Primary key: a column that identifies each row\n- Foreign key: a column that links to another table\n\nDEFINITIONS\nNormalization: organizing data to reduce repetition.\n\nEXAMPLE\nA Students table and a Courses table linked by an Enrollments table.',
      quiz: [
        { question: 'What does a primary key do?', options: ['Identifies each row', 'Encrypts the table', 'Links two databases', 'Sorts the columns'], correct_index: 0, explanation: 'A primary key uniquely identifies every row in a table.' },
        { question: 'Which language queries relational databases?', options: ['HTML', 'SQL', 'CSS', 'JSON'], correct_index: 1, explanation: 'SQL (Structured Query Language) is the standard.' },
        { question: 'What is a foreign key?', options: ['A backup key', 'A column linking to another table', 'A password', 'A duplicate row'], correct_index: 1, explanation: 'It references the primary key of another table.' },
        { question: 'Why normalize data?', options: ['To make it slower', 'To reduce repetition', 'To delete tables', 'To hide columns'], correct_index: 1, explanation: 'Normalization removes redundancy and keeps data consistent.' }
      ]
    }
  };

  // ---------- Drop zones ----------
  function dropzone(zone, input, onFile) {
    zone.addEventListener('click', () => input.click());
    zone.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    ['dragenter', 'dragover'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => { e.preventDefault(); zone.classList.remove('over'); }));
    zone.addEventListener('drop', e => { if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); });
    input.addEventListener('change', () => { if (input.files[0]) onFile(input.files[0]); });
  }
  function setAudio(f) {
    audioBlob = f; $('audioName').textContent = f.name || 'Recorded note';
    const p = $('player'); p.src = URL.createObjectURL(f); p.hidden = false; $('sendVoice').disabled = false;
  }
  dropzone($('zoneAudio'), $('audioFile'), setAudio);
  dropzone($('zoneDoc'), $('pdfFile'), f => {
    if (f.type !== 'application/pdf') { toast('Please choose a PDF file.', 'danger'); return; }
    pdfFile = f; $('docName').textContent = f.name; $('sendDoc').disabled = false;
  });

  // ---------- Recording ----------
  let recBusy = false; // true while the microphone is opening or closing
  function recButton(on, label) {
    const btn = $('rec');
    btn.classList.toggle('on', on);
    btn.setAttribute('aria-label', label);
    btn.replaceChildren(icon(on ? 'stop-fill' : 'mic-fill'));
  }
  $('rec').addEventListener('click', async () => {
    if (recBusy) return;
    if (recorder && recorder.state === 'recording') { // second click: stop only
      recBusy = true; clearInterval(tick); recorder.stop(); return;
    }
    recBusy = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorder = new MediaRecorder(stream); chunks = []; secs = 0; $('timer').textContent = '0:00';
      recorder.ondataavailable = e => chunks.push(e.data);
      recorder.onstop = () => {
        clearInterval(tick); stream.getTracks().forEach(t => t.stop());
        recButton(false, 'Record again');
        setAudio(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }));
        recBusy = false;
      };
      recorder.start(); recButton(true, 'Stop recording');
      clearInterval(tick);
      tick = setInterval(() => { secs++; $('timer').textContent = fmt(secs); }, 1000);
      recBusy = false;
    } catch (e) { recBusy = false; toast('Microphone blocked. Allow it in your browser or upload an audio file.', 'danger'); }
  });

  // ---------- Loading and errors ----------
  function loading(type) {
    const msgs = type === 'voice'
      ? ['Transcribing your voice...', 'Extracting the task...', 'Saving it...']
      : ['Reading your PDF...', 'Writing study notes...', 'Building your quiz...'];
    let i = 0;
    const card = el('div', undefined, 'card glass p-3 fade-up');
    const msg = el('div', msgs[0], 'mb-2 fw-semibold');
    const pb = el('div', undefined, 'progress');
    pb.append(el('div', undefined, 'progress-bar progress-bar-striped progress-bar-animated bg-warning w-100'));
    card.append(msg, pb); statusBox.replaceChildren(card);
    const t = setInterval(() => { i = (i + 1) % msgs.length; msg.textContent = msgs[i]; }, 2500);
    return () => { clearInterval(t); statusBox.replaceChildren(); };
  }
  function showError(msg) { statusBox.replaceChildren(el('div', msg, 'alert alert-danger mb-0')); }

  // ---------- Send to n8n (or demo) ----------
  async function run(type, file, btn) {
    const url = urlIn.value.trim(), demo = demoSw.checked;
    if (!demo && !url) { showError('Demo mode is off but no n8n URL is set. Open Settings and paste your webhook URL.'); return; }
    btn.disabled = true; result.replaceChildren();
    const stop = loading(type);
    try {
      let data;
      if (demo) { await sleep(2500); data = DEMO[type]; }
      else {
        const fd = new FormData(); fd.append('type', type); fd.append('file', file, file.name || 'note.webm');
        const res = await fetch(url, { method: 'POST', body: fd });
        if (!res.ok) {
          let detail = '';
          try { detail = (await res.json()).error || ''; } catch (e) {}
          throw new Error('n8n answered with status ' + res.status + '. ' + (detail || 'Is the workflow listening or active?'));
        }
        data = await res.json();
      }
      stop();
      if (demo) toast('Demo mode: showing sample results', 'secondary');
      type === 'voice' ? showTask(data) : showStudy(data, file.name || 'Course');
      result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (e) {
      stop();
      showError(e.message.startsWith('n8n') ? e.message : 'Could not reach n8n. Check the URL in Settings and the Webhook node CORS option (Allowed Origins).');
    } finally { btn.disabled = false; }
  }
  $('sendVoice').addEventListener('click', () => run('voice', audioBlob, $('sendVoice')));
  $('sendDoc').addEventListener('click', () => run('document', pdfFile, $('sendDoc')));

  // ---------- Results ----------
  const PRIORITY = { 1: 'Low', 2: 'Medium', 3: 'High', 4: 'Urgent' };

  function showTask(d) {
    const card = el('div', undefined, 'card result-card fade-up');
    const body = el('div', undefined, 'card-body');
    const h = el('h5', undefined, 'card-title'); h.append(icon('check-circle-fill text-success me-2'), document.createTextNode(d.title || 'Untitled task'));
    const meta = el('div', undefined, 'd-flex gap-2 flex-wrap');
    meta.append(el('span', 'Due: ' + (d.due_date || 'no date'), 'badge text-bg-secondary'), el('span', 'Priority: ' + (PRIORITY[d.priority] || d.priority || 'none'), 'badge text-bg-warning'));
    body.append(h, meta); card.append(body); result.append(card);
    addHist({ kind: 'Task', title: d.title || 'Untitled task', result: PRIORITY[d.priority] || '-' });
  }

  function showStudy(d, name) {
    if (d.notes) {
      const card = el('div', undefined, 'card result-card mb-3 fade-up');
      const body = el('div', undefined, 'card-body');
      const head = el('div', undefined, 'd-flex justify-content-between align-items-center mb-2');
      const copy = el('button', undefined, 'btn btn-outline-secondary btn-sm'); copy.type = 'button';
      copy.append(icon('clipboard me-1'), document.createTextNode('Copy'));
      copy.addEventListener('click', () => navigator.clipboard.writeText(d.notes).then(() => toast('Notes copied', 'success')).catch(() => toast('Copy failed', 'danger')));
      head.append(el('h5', 'Study notes', 'card-title mb-0'), copy);
      body.append(head, el('div', d.notes, 'notes-text')); card.append(body); result.append(card);
    }
    const quiz = Array.isArray(d.quiz) ? d.quiz : [];
    if (!quiz.length) return;
    const card = el('div', undefined, 'card result-card fade-up'), box = el('div', undefined, 'card-body');
    card.append(box); result.append(card); renderQuiz(box, quiz, name);
  }

  function renderQuiz(box, quiz, name) {
    box.replaceChildren(el('h5', 'Quiz (' + quiz.length + ' questions)', 'card-title'));
    const pb = el('div', undefined, 'progress mb-3'), bar = el('div', undefined, 'progress-bar bg-warning');
    bar.style.width = '0%'; pb.append(bar); box.append(pb);
    let right = 0, done = 0; const end = el('div', undefined, 'mt-4');

    quiz.forEach((q, qi) => {
      const wrap = el('div', undefined, 'mt-4'), group = el('div', undefined, 'list-group');
      wrap.append(el('p', (qi + 1) + '. ' + q.question, 'quiz-question mb-2'));
      const btns = q.options.map((opt, oi) => {
        const b = el('button', opt, 'list-group-item list-group-item-action'); b.type = 'button';
        b.addEventListener('click', () => {
          btns.forEach((x, xi) => { x.disabled = true; if (xi === q.correct_index) x.classList.add('list-group-item-success'); });
          if (oi === q.correct_index) right++; else b.classList.add('list-group-item-danger');
          if (q.explanation) wrap.append(el('p', q.explanation, 'quiz-why'));
          bar.style.width = (++done / quiz.length * 100) + '%';
          if (done === quiz.length) finish();
        });
        group.append(b); return b;
      });
      wrap.append(group); box.append(wrap);
    });
    box.append(end);

    function finish() {
      const pct = right / quiz.length;
      const msg = pct >= 0.8 ? 'Amazing work! 🎉' : pct >= 0.5 ? 'Nice job! Take a quick look at the ones you missed 💪' : 'Good try! Read the notes once more, then have another go 🌱';
      const retry = el('button', undefined, 'btn btn-dark mt-2'); retry.type = 'button';
      retry.append(icon('arrow-repeat me-1'), document.createTextNode('Try again'));
      retry.addEventListener('click', () => renderQuiz(box, quiz, name));
      end.append(el('h4', 'Score: ' + right + ' / ' + quiz.length, 'fw-bold'), el('p', msg, 'mb-2'), retry);
      end.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      addHist({ kind: 'Quiz', title: name, result: right + ' / ' + quiz.length, pct: Math.round(pct * 100) });
    }
  }

  // ---------- History ----------
  let hist = store.get('hist', []);
  function addHist(item) {
    item.date = new Date().toLocaleString();
    hist.unshift(item); hist = hist.slice(0, 30); store.set('hist', hist); renderHist();
  }
  function renderHist() {
    const body = $('histBody'); body.replaceChildren();
    hist.forEach(h => {
      const tr = el('tr'), badge = el('span', h.kind, 'badge text-bg-' + (h.kind === 'Quiz' ? 'warning' : 'secondary'));
      const typeTd = el('td'); typeTd.append(badge);
      tr.append(el('td', h.date, 'small'), typeTd, el('td', h.title), el('td', h.result, 'fw-semibold')); body.append(tr);
    });
    const quizzes = hist.filter(h => h.kind === 'Quiz');
    $('statTasks').textContent = hist.filter(h => h.kind === 'Task').length;
    $('statQuiz').textContent = quizzes.length;
    $('statBest').textContent = quizzes.length ? Math.max(...quizzes.map(q => q.pct)) + '%' : '-';
    $('histEmpty').hidden = hist.length > 0;
  }
  $('clearHist').addEventListener('click', () => { hist = []; store.set('hist', hist); renderHist(); toast('History cleared'); });
  renderHist();
})();