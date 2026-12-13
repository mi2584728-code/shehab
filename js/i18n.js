/* ============================================================
   شهاب — i18n.js
   كل نصوص الواجهة بالعربي (الأساس) والإنجليزي (اختياري).
   التبديل بيغيّر lang و dir وكل عنصر فيه data-i18n.
   ============================================================ */
(function (SH) {
  'use strict';

  const S = {
    ar: {
      'title.game': 'شهاب — العب الآن',
      'brand.sub': 'لعبة ثلاثية الأبعاد في المتصفح',
      'loading': 'بيتم التحميل…',
      'loading.meshes': 'بناء الأشكال…',
      'loading.shader': 'تجهيز الشيدر…',
      'loading.audio': 'تجهيز الصوت…',
      'menu.play': 'ابدأ الرحلة',
      'menu.how': 'طريقة اللعب',
      'menu.settings': 'الإعدادات',
      'menu.achievements': 'الإنجازات',
      'menu.stats': 'إحصائياتي',
      'menu.best': 'أفضل نتيجة',
      'menu.tagline': 'عدّي بين الكواكب، لمّ التراب النجمي، ووصل للشمس قبل ما دروعك تخلص.',
      'hud.score': 'النقاط',
      'hud.distance': 'المسافة',
      'hud.speed': 'السرعة',
      'hud.shields': 'الدروع',
      'hud.combo': 'كومبو',
      'hud.best': 'الأفضل',
      'hud.pause': 'إيقاف',
      'hud.meter': 'م',
      'hud.kmh': 'كم/س',
      'pause.title': 'وقفة صغيرة',
      'pause.resume': 'كمّل',
      'pause.restart': 'من الأول',
      'pause.menu': 'القائمة',
      'over.title': 'خلصت الدروع',
      'over.reason.rock': 'خبطت في صخرة',
      'over.reason.barrier': 'الحاجز محتاج قفزة',
      'over.reason.arch': 'البوابة محتاجة انزلاق',
      'over.reason.drone': 'الدرون خبطك',
      'over.reason.laser': 'الليزر قطعك',
      'over.score': 'النقاط',
      'over.distance': 'المسافة',
      'over.bestcombo': 'أطول كومبو',
      'over.time': 'الوقت',
      'over.retry': 'حاول تاني',
      'over.menu': 'القائمة',
      'over.record': 'رقم قياسي جديد!',
      'win.title': 'وصلت للشمس!',
      'win.sub': 'شهاب كامل عدّى من غير ما يطفى.',
      'win.again': 'العب تاني',
      'win.share': 'انسخ نتيجتك',
      'win.copied': 'اتنسخت!',
      'how.title': 'طريقة اللعب',
      'how.move': 'تنقل بين الحارات',
      'how.move.d': 'الأسهم يمين/شمال، أو A و D، أو اسحب بإصبعك.',
      'how.jump': 'قفز',
      'how.jump.d': 'مسافة أو ↑، أو اسحب لفوق. بيتخطى الحواجز المنخفضة.',
      'how.slide': 'انزلاق',
      'how.slide.d': '↓ أو S، أو اسحب لتحت. بيعدّيك تحت البوابات العالية.',
      'how.collect': 'لمّ التراب النجمي',
      'how.collect.d': 'كل كرة بتزوّد الكومبو والنقاط. الكومبو بيقع لو سبتها ٣ ثواني.',
      'how.power': 'الباور أب',
      'how.power.d': 'مغناطيس، تباطؤ، مضاعف نقاط، درع إضافي، ودروع مؤقتة.',
      'how.goal': 'الهدف',
      'how.goal.d': 'توصل ٣٥٠٠ متر قبل ما الدروع التلاتة تخلص.',
      'how.close': 'تمام',
      'set.title': 'الإعدادات',
      'set.sound': 'الصوت',
      'set.music': 'الموسيقى',
      'set.volume': 'مستوى الصوت',
      'set.quality': 'الجودة',
      'set.quality.high': 'عالية',
      'set.quality.balanced': 'متوازنة',
      'set.quality.fast': 'سريعة',
      'set.lang': 'اللغة',
      'set.motion': 'تقليل الحركة',
      'set.haptics': 'اهتزاز الموبايل',
      'set.palette': 'نمط الألوان',
      'set.palette.neon': 'نيون',
      'set.palette.contrast': 'تباين عالي',
      'set.back': 'رجوع',
      'ach.title': 'الإنجازات',
      'ach.locked': 'مقفول',
      'ach.progress': 'مفتوح',
      'stats.title': 'إحصائياتي',
      'stats.games': 'عدد الجولات',
      'stats.best': 'أفضل نتيجة',
      'stats.distance': 'إجمالي المسافة',
      'stats.combo': 'أطول كومبو',
      'stats.wins': 'مرات الفوز',
      'stats.time': 'وقت اللعب',
      'stats.records': 'أفضل ٥ نتائج',
      'stats.empty': 'لسه مفيش نتائج',
      'stats.reset': 'مسح البيانات',
      'stats.reset.confirm': 'متأكد؟ هتمسح كل النتائج والإنجازات.',
      'err.webgl': 'متصفحك مش بيدعم WebGL، جرّب كروم أو سفاري حديث.',
      'err.hint': 'لو المشكلة مستمرة، شغّل اللعبة على متصفح تاني.',
      'touch.hint': 'اسحب للتحكم',
      'unit.sec': 'ث',
      'level.up': 'مرحلة جديدة',
      'stage.1': 'حزام الكويكبات',
      'stage.2': 'السديم البنفسجي',
      'stage.3': 'طريق الشمس',
      'share.text': 'لعبت شهاب ووصلت {score} نقطة و{km} متر. جرّب تكسر رقمي.'
    },
    en: {
      'title.game': 'Shehab — Play',
      'brand.sub': 'A 3D game in your browser',
      'loading': 'Loading…',
      'loading.meshes': 'Building meshes…',
      'loading.shader': 'Preparing shaders…',
      'loading.audio': 'Preparing audio…',
      'menu.play': 'Start the run',
      'menu.how': 'How to play',
      'menu.settings': 'Settings',
      'menu.achievements': 'Achievements',
      'menu.stats': 'My stats',
      'menu.best': 'Best score',
      'menu.tagline': 'Thread between planets, collect stardust, and reach the sun before your shields run out.',
      'hud.score': 'Score',
      'hud.distance': 'Distance',
      'hud.speed': 'Speed',
      'hud.shields': 'Shields',
      'hud.combo': 'Combo',
      'hud.best': 'Best',
      'hud.pause': 'Pause',
      'hud.meter': 'm',
      'hud.kmh': 'km/h',
      'pause.title': 'Paused',
      'pause.resume': 'Resume',
      'pause.restart': 'Restart',
      'pause.menu': 'Menu',
      'over.title': 'Shields are gone',
      'over.reason.rock': 'You hit a rock',
      'over.reason.barrier': 'That barrier needs a jump',
      'over.reason.arch': 'That gate needs a slide',
      'over.reason.drone': 'A drone clipped you',
      'over.reason.laser': 'The laser cut you',
      'over.score': 'Score',
      'over.distance': 'Distance',
      'over.bestcombo': 'Best combo',
      'over.time': 'Time',
      'over.retry': 'Try again',
      'over.menu': 'Menu',
      'over.record': 'New record!',
      'win.title': 'You reached the sun!',
      'win.sub': 'A whole shooting star, still burning.',
      'win.again': 'Play again',
      'win.share': 'Copy your score',
      'win.copied': 'Copied!',
      'how.title': 'How to play',
      'how.move': 'Change lane',
      'how.move.d': 'Arrow keys or A/D, or swipe sideways.',
      'how.jump': 'Jump',
      'how.jump.d': 'Space or ↑, or swipe up. Clears low barriers.',
      'how.slide': 'Slide',
      'how.slide.d': '↓ or S, or swipe down. Fits under high gates.',
      'how.collect': 'Collect stardust',
      'how.collect.d': 'Each orb lifts your combo. Miss for 3 seconds and it drops.',
      'how.power': 'Power-ups',
      'how.power.d': 'Magnet, slow-mo, double score, extra shield and temporary invincibility.',
      'how.goal': 'Goal',
      'how.goal.d': 'Reach 3500 m before your three shields are gone.',
      'how.close': 'Got it',
      'set.title': 'Settings',
      'set.sound': 'Sound',
      'set.music': 'Music',
      'set.volume': 'Volume',
      'set.quality': 'Quality',
      'set.quality.high': 'High',
      'set.quality.balanced': 'Balanced',
      'set.quality.fast': 'Fast',
      'set.lang': 'Language',
      'set.motion': 'Reduce motion',
      'set.haptics': 'Phone vibration',
      'set.palette': 'Palette',
      'set.palette.neon': 'Neon',
      'set.palette.contrast': 'High contrast',
      'set.back': 'Back',
      'ach.title': 'Achievements',
      'ach.locked': 'Locked',
      'ach.progress': 'Unlocked',
      'stats.title': 'My stats',
      'stats.games': 'Runs played',
      'stats.best': 'Best score',
      'stats.distance': 'Total distance',
      'stats.combo': 'Best combo',
      'stats.wins': 'Wins',
      'stats.time': 'Play time',
      'stats.records': 'Top 5 scores',
      'stats.empty': 'No scores yet',
      'stats.reset': 'Clear data',
      'stats.reset.confirm': 'Sure? This clears every score and achievement.',
      'err.webgl': 'Your browser does not support WebGL. Try a recent Chrome or Safari.',
      'err.hint': 'If it keeps failing, open the game in another browser.',
      'touch.hint': 'Swipe to control',
      'unit.sec': 's',
      'level.up': 'New stage',
      'stage.1': 'Asteroid belt',
      'stage.2': 'Violet nebula',
      'stage.3': 'Road to the sun',
      'share.text': 'I scored {score} points and {km} m in Shehab. Try to beat me.'
    }
  };

  const I = {
    lang: 'ar',
    t(key, vars) {
      const dict = S[this.lang] || S.ar;
      let s = dict[key];
      if (s === undefined) s = S.ar[key];
      if (s === undefined) return key;
      if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
      return s;
    },
    setLang(lang) {
      this.lang = lang === 'en' ? 'en' : 'ar';
      const html = document.documentElement;
      html.lang = this.lang;
      html.dir = this.lang === 'en' ? 'ltr' : 'rtl';
      this.apply();
    },
    /* تحديث كل عنصر فيه data-i18n */
    apply(root) {
      const scope = root || document;
      const nodes = scope.querySelectorAll('[data-i18n]');
      for (let i = 0; i < nodes.length; i++) {
        const el = nodes[i];
        const key = el.getAttribute('data-i18n');
        const val = this.t(key);
        if (el.hasAttribute('data-i18n-attr')) {
          el.setAttribute(el.getAttribute('data-i18n-attr'), val);
        } else {
          el.textContent = val;
        }
      }
    }
  };

  SH.I18n = I;
  SH.STRINGS = S;
})(window.SH = window.SH || {});
