'use strict';
/* ===== نظام الصوت ===== 
   لإضافة تسجيل بشري: ضع ملف MP3 في assets/audio/ بنفس الاسم (مثل welcome.mp3).
   لو الملف غير موجود، تُقرأ الجملة تلقائيًا بصوت المتصفح (SpeechSynthesis).
   لتغيير الجملة المنطوقة عدّل الكائن TXT أدناه. */
const TXT = {
  'welcome': 'أهلًا بيك يا بطل! إنت دلوقتي في الغابة . أصحابنا الحيوانات محتاجين مساعدتك عشان نفهم مشاعرنا ونتعامل معاها. جاهز نبدأ المغامرة؟',
  'stage-1':' صاحبنا الاسد ده ذاكر كويس النهارده وعمل اللي عليه ومامته مبسوطه منه واديتله مكافأة تفتكر هو حاسس ب ايه',
'stage-1-2':' صاحبنا فلفل النهاردة. وهو بيمشي في الغابه, وقع علا شجرة واتعور في ركبته. تفتكر هو حاسس ب ايه؟',
'stage-1-3': 'صاحبنا فلفول ,الاسد مسك لعبته اللي بيحبها وكسرها. تفتكر هو حاسس ب ايه؟؟  ',
'stage-1-4': 'صاحبنا توتو الدبدوب .صحي من النوم لقى الأوضه ضلمه وبينادي على ماما مش بترد عليه. تفتكر هو حاسس ب ايه؟؟  ',


  'stage-2': 'فلفول متضايق جدًا. تفتكر نقدر نساعده إزاي؟',
  'stage-3': 'فلفل حزين عشان برجه وقع. نعمل إيه عشان نساعده؟',
  'stage-4': 'توتو سمع صوت غريب وخايف شوية. يعمل إيه عشان يحس بالأمان؟',
  'correct': 'برافو عليك! إنت جاوبت صح!',
  'try-again': 'تعالى نفكر سوا تاني. بص على وش صاحبنا كويس.',
  'breathing': 'خد نفس هادي من مناخيرك... وطلّعه براحة من بقك. براحة براحة.',
  'blocks': 'شوف! كلنا ساعدنا فلفل وبنينا البرج تاني. فلفل بقى مبسوط!',
  'brave': 'توتو راح لحد كبير بيحبه وحس بالأمان. طلب المساعدة تصرف شجاع!',
  'reward': 'شوف! الغابة بقت أحلى',
  'finish': 'عاش يا بطل! ساعدت أصحابك يفهموا مشاعرهم!'
};
const Snd = {
  muted: false, cur: null, last: null, token: 0,
  stop() { this.token++; try { if (this.cur) { this.cur.pause(); this.cur = null; } speechSynthesis.cancel(); } catch (e) {} },


  say(key) {
    this.last = key; this.stop();
    if (this.muted) return;
    const t = this.token; let fell = false;
    const fallback = () => { if (!fell && t === this.token) { fell = true; this.tts(TXT[key] || key); } };
    try {
      const a = new Audio('assets/audio/' + key + '.mp3');
      this.cur = a; a.onerror = fallback;
      const p = a.play(); if (p && p.catch) p.catch(fallback);
    } catch (e) { fallback(); }
  },
  tts(text) {
    try {
      const u = new SpeechSynthesisUtterance(text); u.lang = 'ar-EG'; u.rate = .85; u.pitch = 1.2;
      const v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang)); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* لا يوجد صوت: اللعبة تكمل عادي */ }
  },
  replay() { if (this.last) this.say(this.last); }
};
