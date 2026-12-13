/* ============================================================
   شهاب — store.js
   الحفظ المحلي: الإعدادات، أفضل النتائج، الإنجازات، الإحصائيات.
   كله في localStorage بمفتاح واحد، مع قراءة آمنة لو المفتاح بايظ.
   ============================================================ */
(function (SH) {
  'use strict';

  const KEY = 'shehab.save.v1';

  const DEFAULTS = {
    settings: {
      sound: true, music: true, volume: 0.8,
      quality: 'balanced', lang: 'ar',
      reducedMotion: false, haptics: true, palette: 'neon'
    },
    stats: { games: 0, best: 0, bestCombo: 0, distance: 0, wins: 0, playtime: 0, orbs: 0 },
    achievements: {},
    records: []
  };

  /* الإنجازات: كل واحد ليه شرط حقيقي بيتقاس من الجولة أو من الإحصائيات */
  const ACH = [
    { id: 'first-run', ar: 'أول شرارة', en: 'First spark', dar: 'العب أول جولة.', den: 'Play your first run.', test: c => c.stats.games >= 1 },
    { id: 'first-win', ar: 'وصلت للشمس', en: 'Reached the sun', dar: 'كمّل ٣٥٠٠ متر.', den: 'Finish 3500 m.', test: c => c.stats.wins >= 1 },
    { id: 'combo-5', ar: 'كومبو ×٥', en: 'Combo x5', dar: 'اوصل الكومبو لـ ×٥.', den: 'Reach a x5 combo.', test: c => c.stats.bestCombo >= 5 },
    { id: 'combo-8', ar: 'كومبو ×٨', en: 'Combo x8', dar: 'اوصل الكومبو لـ ×٨.', den: 'Reach a x8 combo.', test: c => c.stats.bestCombo >= 8 },
    { id: 'score-5k', ar: '٥٠٠٠ نقطة', en: '5,000 points', dar: 'اجمع ٥٠٠٠ نقطة في جولة.', den: 'Score 5,000 in one run.', test: c => c.stats.best >= 5000 },
    { id: 'score-15k', ar: '١٥٠٠٠ نقطة', en: '15,000 points', dar: 'اجمع ١٥٠٠٠ نقطة في جولة.', den: 'Score 15,000 in one run.', test: c => c.stats.best >= 15000 },
    { id: 'distance-1k', ar: 'ألف متر', en: 'One kilometre', dar: 'عدّي ١٠٠٠ متر في جولة.', den: 'Travel 1,000 m in a run.', test: c => c.run && c.run.distance >= 1000 },
    { id: 'orbs-50', ar: 'جامع الغبار', en: 'Dust collector', dar: 'لمّ ٥٠ كرة تراب نجمي إجمالًا.', den: 'Collect 50 orbs overall.', test: c => c.stats.orbs >= 50 },
    { id: 'orbs-250', ar: 'سيد الغبار', en: 'Dust master', dar: 'لمّ ٢٥٠ كرة إجمالًا.', den: 'Collect 250 orbs overall.', test: c => c.stats.orbs >= 250 },
    { id: 'no-hit', ar: 'من غير خدش', en: 'Untouched', dar: 'عدّي ٨٠٠ متر من غير أي ضربة.', den: 'Travel 800 m without a hit.', test: c => c.run && c.run.distance >= 800 && c.run.hits === 0 },
    { id: 'power-5', ar: 'قوة خارقة', en: 'Powered up', dar: 'استخدم ٥ باور أب في جولة واحدة.', den: 'Use 5 power-ups in one run.', test: c => c.run && c.run.powers >= 5 },
    { id: 'gates-10', ar: 'عدّاء البوابات', en: 'Gate runner', dar: 'عدّي ١٠ بوابات في جولة.', den: 'Pass 10 gates in one run.', test: c => c.run && c.run.gates >= 10 },
    { id: 'games-10', ar: 'مدمن شهاب', en: 'Shehab regular', dar: 'العب ١٠ جولات.', den: 'Play 10 runs.', test: c => c.stats.games >= 10 },
    { id: 'distance-10k', ar: 'مسافر الفضاء', en: 'Space traveller', dar: 'عدّي ١٠ كيلومتر إجمالًا.', den: 'Travel 10 km overall.', test: c => c.stats.distance >= 10000 },
    { id: 'win-fast', ar: 'سرعة الضوء', en: 'Light speed', dar: 'كمّل اللعبة في أقل من ٩٥ ثانية.', den: 'Finish in under 95 seconds.', test: c => c.run && c.run.won && c.run.time < 95 }
  ];

  const Store = {
    data: null,
    ACH: ACH,

    load() {
      let raw = null;
      try { raw = window.localStorage.getItem(KEY); } catch (e) { raw = null; }
      let parsed = null;
      if (raw) { try { parsed = JSON.parse(raw); } catch (e) { parsed = null; } }
      const d = {
        settings: Object.assign({}, DEFAULTS.settings),
        stats: Object.assign({}, DEFAULTS.stats),
        achievements: {},
        records: []
      };
      if (parsed && typeof parsed === 'object') {
        if (parsed.settings) Object.assign(d.settings, parsed.settings);
        if (parsed.stats) Object.assign(d.stats, parsed.stats);
        if (parsed.achievements && typeof parsed.achievements === 'object') d.achievements = parsed.achievements;
        if (Array.isArray(parsed.records)) d.records = parsed.records.slice(0, 5);
      }
      this.data = d;
      return d;
    },

    save() {
      try { window.localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* التخزين ممكن يكون مقفول */ }
    },

    get settings() { return this.data.settings; },
    get stats() { return this.data.stats; },

    setSetting(k, v) {
      this.data.settings[k] = v;
      this.save();
    },

    /* بيضيف نتيجة ويحدّث الإحصائيات، ويرجّع {record:boolean, unlocked:[]} */
    finishRun(run) {
      const s = this.data.stats;
      s.games += 1;
      s.distance += Math.round(run.distance);
      s.orbs += run.orbs || 0;
      s.playtime += Math.round(run.time || 0);
      if (run.won) s.wins += 1;
      if (run.score > s.best) s.best = Math.round(run.score);
      if ((run.bestCombo || 0) > s.bestCombo) s.bestCombo = run.bestCombo || 0;
      const isRecord = run.score > 0 && (this.data.records.length < 5 || run.score > this.data.records[this.data.records.length - 1].score);
      if (run.score > 0) {
        this.data.records.push({
          score: Math.round(run.score),
          distance: Math.round(run.distance),
          combo: run.bestCombo || 0,
          won: !!run.won,
          date: Date.now()
        });
        this.data.records.sort((a, b) => b.score - a.score);
        this.data.records = this.data.records.slice(0, 5);
      }
      const unlocked = this.checkAchievements(run);
      this.save();
      return { record: isRecord, unlocked };
    },

    checkAchievements(run) {
      const out = [];
      const ctx = { run: run, stats: this.data.stats };
      for (let i = 0; i < ACH.length; i++) {
        const a = ACH[i];
        if (!this.data.achievements[a.id] && a.test(ctx)) {
          this.data.achievements[a.id] = Date.now();
          out.push(a.id);
        }
      }
      return out;
    },

    unlockedCount() { return Object.keys(this.data.achievements).length; },

    reset() {
      this.data = {
        settings: this.data.settings,   // الإعدادات بتفضل
        stats: Object.assign({}, DEFAULTS.stats),
        achievements: {},
        records: []
      };
      this.save();
    }
  };

  SH.Store = Store;
})(window.SH = window.SH || {});
