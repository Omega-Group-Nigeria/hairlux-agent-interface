/** Announcements from Hairlux (rich text: bold, lists, links, headings), newest first. */
(async function () {
  'use strict';
  if (!UI.shell()) return;
  var $ = UI.$, esc = UI.esc;
  var page = 1;
  var items = [];

  async function load(more) {
    if (!more) { page = 1; items = []; }
    var r = await AgentApi.request('/agent/announcements?page=' + page + '&limit=10');
    items = items.concat(r.data);
    $('#list').innerHTML = items.length ? items.map(function (a) {
      return '<article class="card announcement"><div class="small muted">' + esc(UI.dateTime(a.publishedAt)) + '</div>' +
        '<h2>' + esc(a.title) + '</h2><div class="rich">' + UI.richText(a.bodyHtml) + '</div></article>';
    }).join('') : '<div class="card"><p class="muted mb-0">No announcements yet. News, targets and tips from Hairlux will show here.</p></div>';
    $('#btn-more').classList.toggle('hidden', r.meta.page >= r.meta.totalPages);
  }

  $('#btn-more').addEventListener('click', function () { page++; load(true).catch(function (e) { UI.toast(e.message, 'bad'); }); });
  try { await load(); } catch (e) { $('#list').innerHTML = '<div class="alert bad">' + esc(e.message) + '</div>'; }
})();
