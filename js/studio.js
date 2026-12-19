/* استوديو اللاعب — لوحة عشر أدوات على شاشة اللعب. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var open = false;

  function css() {
    var style = document.createElement('style');
    style.textContent = [
      '#shstudio-btn { position: fixed; left: 14px; bottom: 14px; z-index: 40; font: 700 12px/1 Tahoma, Arial; padding: 10px 14px; border-radius: 12px; cursor: pointer; color: #e8fbff; background: rgba(8, 24, 44, .85); border: 1px solid rgba(96, 214, 255, .45); }',
      '#shstudio { position: fixed; inset: 0; z-index: 41; display: none; background: rgba(4, 10, 22, .82); padding: 4vh 12px; overflow: auto; }',
      '#shstudio.on { display: block; }',
      '#shstudio .panel { max-width: 760px; margin: 0 auto; background: #0b1a30; color: #e8f4ff; border: 1px solid rgba(96, 214, 255, .3); border-radius: 18px; padding: 18px; font-family: Tahoma, Arial, sans-serif; }',
      '#shstudio h2 { margin: 0 0 4px; font-size: 18px; color: #7fe6ff; }',
      '#shstudio p.h { margin: 0 0 14px; font-size: 12.5px; color: #9fb8d0; line-height: 1.7; }',
      '#shstudio .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }',
      '#shstudio .box { background: rgba(255,255,255,.04); border: 1px solid rgba(96,214,255,.18); border-radius: 12px; padding: 12px; }',
      '#shstudio .box h3 { margin: 0 0 8px; font-size: 13px; color: #cfe9ff; }',
      '#shstudio .row { display: flex; justify-content: space-between; font-size: 13px; padding: 3px 0; color: #c8dced; }',
      '#shstudio button.b { font: 700 12px/1 Tahoma, Arial; padding: 8px 10px; border-radius: 9px; cursor: pointer; color: #04121f; background: #7fe6ff; border: 0; margin: 3px 3px 0 0; }',
      '#shstudio button.b.ghost { background: transparent; color: #7fe6ff; border: 1px solid rgba(127,230,255,.45); }',
      '#shstudio table { width: 100%; border-collapse: collapse; font-size: 12.5px; }',
      '#shstudio td, #shstudio th { text-align: right; padding: 4px 3px; border-bottom: 1px solid rgba(255,255,255,.08); }'
    ].join('\n');
    document.head.appendChild(style);
  }

  function stats() {
    var s = (window.SHEHAB && window.SHEHAB.stats && window.SHEHAB.stats()) || {};
    return [['جولات', s.games || 0], ['أفضل نتيجة', Math.round(s.best || 0)], ['أطول كومبو', s.bestCombo || 0], ['أطول مسافة', Math.round(s.distance || 0)], ['انتصارات', s.wins || 0], ['كرات جمعتها', s.orbs || 0]];
  }

  function records() {
    var r = (window.SHEHAB && window.SHEHAB.records && window.SHEHAB.records()) || [];
    if (!r.length) return '<p class="h">مفيش نتائج مسجلة لسه.</p>';
    return '<table><thead><tr><th>#</th><th>النتيجة</th><th>الكومبو</th><th>المسافة</th></tr></thead><tbody>' +
      r.slice(0, 8).map(function (row, index) {
        return '<tr><td>' + (index + 1) + '</td><td>' + Math.round(row.score || 0) + '</td><td>' + (row.combo || 0) + '</td><td>' + Math.round(row.distance || 0) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function paint() {
    var box = $('shstudio');
    box.innerHTML = '<div class="panel"><button class="b ghost" id="shs-close" style="float:left">إغلاق</button>' +
      '<h2>استوديو اللاعب</h2><p class="h">كل أدوات الجولة في مكان واحد: إحصائيات، أفضل النتائج، جودة الرسم، الصوت، والتصدير.</p>' +
      '<div class="grid">' +
      '<div class="box"><h3>إحصائياتك</h3>' + stats().map(function (row) { return '<div class="row"><span>' + row[0] + '</span><b>' + row[1] + '</b></div>'; }).join('') + '</div>' +
      '<div class="box"><h3>أفضل النتائج</h3>' + records() + '</div>' +
      '<div class="box"><h3>جودة الرسم</h3><p class="h">لو اللعبة بتهنج، نزّل الجودة.</p><button class="b" data-q="fast">سريعة</button><button class="b" data-q="balanced">متوازنة</button><button class="b" data-q="high">عالية</button></div>' +
      '<div class="box"><h3>الصوت</h3><p class="h">تشغيل أو كتم الموسيقى والمؤثرات.</p><button class="b" id="shs-sound">اقلب الصوت</button></div>' +
      '<div class="box"><h3>أداء الجهاز</h3><div id="shs-perf" class="row"><span>FPS</span><b>—</b></div></div>' +
      '<div class="box"><h3>الشاشة</h3><button class="b" id="shs-full">شاشة كاملة</button><button class="b ghost" id="shs-play">العب دلوقتي</button></div>' +
      '<div class="box"><h3>تصدير</h3><p class="h">نزّل إحصائياتك في ملف CSV.</p><button class="b ghost" id="shs-csv">نزّل CSV</button></div>' +
      '<div class="box"><h3>الاختصارات</h3><p class="h">الأسهم أو A/D للتوجيه · مسافة للقفز · P للإيقاف · M للكتم</p></div>' +
      '<div class="box"><h3>إعادة ضبط</h3><p class="h">تمسح النتائج والإحصائيات من الجهاز.</p><button class="b ghost" id="shs-reset">امسح التقدم</button></div>' +
      '</div></div>';

    $('shs-close').onclick = close;
    Array.prototype.forEach.call(box.querySelectorAll('[data-q]'), function (button) {
      button.onclick = function () {
        if (window.SHEHAB && window.SHEHAB.quality) window.SHEHAB.quality(button.getAttribute('data-q'));
        Array.prototype.forEach.call(button.parentNode.querySelectorAll('[data-q]'), function (b) { b.classList.add('ghost'); });
        button.classList.remove('ghost');
      };
    });
    $('shs-sound').onclick = function () {
      var audio = window.SH && window.SH.Audio;
      if (!audio) return;
      var muted = audio.sfxOn === false;
      if (audio.setSfx) audio.setSfx(muted);
      audio.sfxOn = muted;
      if (window.SH.Store && window.SH.Store.setSetting) window.SH.Store.setSetting('sound', muted);
    };
    $('shs-full').onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    };
    $('shs-play').onclick = function () {
      if (window.SHEHAB && window.SHEHAB.start) window.SHEHAB.start();
      close();
    };
    $('shs-csv').onclick = function () {
      var rows = [['الجولات', 'أفضل نتيجة', 'أطول كومبو', 'المسافة', 'انتصارات', 'كرات']].concat([stats().map(function (r) { return r[1]; })]);
      var text = '\ufeff' + rows.map(function (r) { return r.map(function (c) { return '"' + String(c) + '"'; }).join(','); }).join('\r\n');
      var blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'shehab-stats.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    };
    $('shs-reset').onclick = function () {
      if (!confirm('متأكد؟ هنمسح النتائج والإحصائيات من الجهاز.')) return;
      try {
        Object.keys(localStorage).forEach(function (key) {
          if (key.toLowerCase().indexOf('shehab') !== -1) localStorage.removeItem(key);
        });
      } catch (e) { }
      location.reload();
    };

    setInterval(function () {
      var perf = $('shs-perf');
      if (!perf || !window.SHEHAB || !window.SHEHAB.perf) return;
      var p = window.SHEHAB.perf();
      perf.innerHTML = '<span>FPS ' + p.fps + ' · ' + p.tris + ' مثلث</span><b>' + p.draws + ' رسمة</b>';
    }, 600);
    box.onclick = function (event) { if (event.target === box) close(); };
  }

  function show() { open = true; paint(); $('shstudio').classList.add('on'); }
  function close() { open = false; var box = $('shstudio'); if (box) box.classList.remove('on'); }

  function boot() {
    if ($('shstudio-btn')) return;
    css();
    var button = document.createElement('button');
    button.id = 'shstudio-btn';
    button.type = 'button';
    button.textContent = 'استوديو اللاعب';
    button.onclick = show;
    document.body.appendChild(button);
    var panel = document.createElement('div');
    panel.id = 'shstudio';
    document.body.appendChild(panel);
    document.addEventListener('keydown', function (event) { if (event.key === 'Escape' && open) close(); });
    if (new URLSearchParams(location.search).get('studio') === '1') setTimeout(show, 600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
