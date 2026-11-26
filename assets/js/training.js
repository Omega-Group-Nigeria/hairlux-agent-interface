/**
 * Training Centre: short modules, each a video with notes and a quick quiz.
 * The list shows progress; ?id=<module> opens one module: watch, read, quiz.
 * The server marks the quiz (the answers never reach this page).
 */
(async function () {
  'use strict';
  if (!UI.shell()) return;
  var $ = UI.$, esc = UI.esc;
  var box = $('#content');
  var data = null;

  function status(p, hasQuiz) {
    if (p.passed) return '<span class="badge ok">Completed' + (p.bestScore !== null && hasQuiz ? ' · ' + p.bestScore + '%' : '') + '</span>';
    if (p.attempts) return '<span class="badge warn">Best ' + (p.bestScore || 0) + '% · try again</span>';
    if (p.watched) return '<span class="badge gold">Watched · take the quiz</span>';
    return '<span class="badge">Not started</span>';
  }

  function list() {
    var pct = data.total ? Math.round((data.completed / data.total) * 100) : 0;
    box.innerHTML = '<div class="card"><div class="card-head"><h2>Your progress</h2><span class="small muted">' + data.completed + ' of ' + data.total + ' completed</span></div>' +
      '<div class="progress' + (pct === 100 ? ' done' : '') + '"><div style="width:' + pct + '%"></div></div>' +
      '<p class="small muted mt-2 mb-0">Watch each short video, then take the quick quiz. These help you find customers, sell well and earn your bonus every day.</p></div>' +
      (data.data.length ? data.data.map(function (m, i) {
        return '<a class="card training-item" href="training.html?id=' + encodeURIComponent(m.id) + '">' +
          '<div class="training-num">' + (i + 1) + '</div><div class="grow"><div class="row between"><strong>' + esc(m.title) + '</strong>' + status(m.progress, m.questions.length > 0) + '</div>' +
          (m.summary ? '<div class="small muted mt-1">' + esc(m.summary) + '</div>' : '') + '</div></a>';
      }).join('') : '<div class="card"><p class="muted mb-0">Training videos are on their way. Check back soon.</p></div>');
  }

  async function markWatched(m) {
    if (m.progress.watched) return;
    try { await AgentApi.request('/agent/training/' + m.id + '/watched', { method: 'POST' }); m.progress.watched = true; } catch (e) { /* not important */ }
  }

  function moduleView(m, idx) {
    var video = m.embedUrl
      ? '<div class="video-wrap"><iframe src="' + esc(m.embedUrl) + '" title="' + esc(m.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen loading="lazy"></iframe></div>'
      : m.videoPlayUrl ? '<div class="video-wrap"><video id="vid" src="' + esc(m.videoPlayUrl) + '" controls playsinline preload="metadata"></video></div>' : '';
    var quiz = m.questions.length
      ? '<div class="card" id="quiz"><div class="card-head"><h2>Quick quiz</h2><span class="small muted">Pass mark ' + m.passMark + '%</span></div>' +
        '<form id="q-form" novalidate>' + m.questions.map(function (q, i) {
          return '<fieldset class="quiz-q" data-q="' + i + '"><legend><span class="muted">' + (i + 1) + '.</span> ' + esc(q.prompt) + '</legend>' +
            q.options.map(function (o, j) {
              return '<label class="check quiz-opt"><input type="radio" name="q' + i + '" value="' + j + '"> <span>' + esc(o) + '</span></label>';
            }).join('') + '</fieldset>';
        }).join('') +
        '<div class="error-text hidden" id="q-error"></div><div id="q-result"></div>' +
        '<div class="row end"><button class="btn btn-gold" id="q-submit" data-busy="Checking">Submit answers</button></div></form></div>'
      : '<div class="card"><p class="mb-0">' + (m.progress.passed ? 'You have completed this module.' : 'This module has no quiz. Watch the video and it is marked complete.') + '</p></div>';
    var next = data.data[idx + 1];
    box.innerHTML = '<p class="small"><a href="training.html">All modules</a></p>' +
      '<div class="card"><div class="small muted">Module ' + (idx + 1) + ' of ' + data.data.length + '</div><h2 class="mt-1">' + esc(m.title) + '</h2>' +
      (m.summary ? '<p class="muted">' + esc(m.summary) + '</p>' : '') + video +
      (m.embedUrl ? '<div class="row end mt-2"><button class="btn btn-outline btn-sm" id="btn-watched">' + (m.progress.watched ? 'Watched' : 'I have watched it') + '</button></div>' : '') +
      (m.contentHtml ? '<div class="rich mt-3">' + UI.richText(m.contentHtml) + '</div>' : '') + '</div>' + quiz +
      (next ? '<div class="row end"><a class="btn btn-outline btn-sm" href="training.html?id=' + encodeURIComponent(next.id) + '">Next: ' + esc(next.title) + '</a></div>' : '');

    var vid = $('#vid');
    if (vid) vid.addEventListener('ended', function () { markWatched(m); });
    var wb = $('#btn-watched');
    if (wb) wb.addEventListener('click', async function () { await markWatched(m); wb.textContent = 'Watched'; if (!m.questions.length) UI.toast('Module completed.', 'ok'); });
    if (!m.embedUrl && !m.videoPlayUrl) markWatched(m);
    if (!m.questions.length && !m.embedUrl && m.videoPlayUrl && vid) { /* completed on "ended" */ }

    var form = $('#q-form');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#q-error');
      err.classList.add('hidden');
      var answers = m.questions.map(function (_q, i) { var c = form.querySelector('input[name="q' + i + '"]:checked'); return c ? Number(c.value) : null; });
      if (answers.some(function (a) { return a === null; })) { err.textContent = 'Answer every question.'; err.classList.remove('hidden'); return; }
      UI.busy($('#q-submit'), async function () {
        try {
          var r = await AgentApi.request('/agent/training/' + m.id + '/quiz', { method: 'POST', json: { answers: answers } });
          UI.$all('.quiz-q', form).forEach(function (fs, i) { fs.classList.toggle('right', r.correct[i]); fs.classList.toggle('wrong', !r.correct[i]); });
          $('#q-result').innerHTML = r.passed
            ? '<div class="alert ok"><strong>Passed: ' + r.score + '%</strong>Well done. This module is complete.' + (next ? ' On to the next one.' : '') + '</div>'
            : '<div class="alert warn"><strong>' + r.score + '%: not passed yet</strong>You need ' + r.passMark + '%. The questions marked in red need another look: watch the video again and try once more.</div>';
          m.progress.attempts = r.attempts; m.progress.bestScore = r.bestScore; m.progress.passed = r.everPassed;
          $('#q-result').scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
      });
    });
  }

  try {
    data = await AgentApi.request('/agent/training');
    var id = UI.params().get('id');
    var idx = id ? data.data.findIndex(function (m) { return m.id === id; }) : -1;
    if (idx >= 0) { $('#page-title').textContent = data.data[idx].title; moduleView(data.data[idx], idx); }
    else list();
  } catch (e) { box.innerHTML = '<div class="alert bad">' + esc(e.message) + '</div>'; }
})();
