'use strict';

/*
  لو رافع ملفات MP3 فعلاً في مجلد assets/audio/ خليها true
  لو معندكش ملفات MP3 وبتعتمد على صوت المتصفح خليها false
*/
const USE_MP3 = true;

const TXT = {
  'welcome': 'أهلًا بيك يا بطل! إنت دلوقتي في الغابة . أصحابنا الحيوانات محتاجين مساعدتك عشان نفهم مشاعرنا ونتعامل معاها. جاهز نبدأ المغامرة؟',
  'stage-1': 'صاحبنا الاسد ده ذاكر كويس النهارده وعمل اللي عليه ومامته مبسوطه منه واديتله مكافأة تفتكر هو حاسس ب ايه',
  'stage-1-2': 'صاحبنا فلفل النهاردة. وهو بيمشي في الغابه, وقع علا شجرة واتعور في ركبته. تفتكر هو حاسس ب ايه؟',
  'stage-1-3': 'صاحبنا فلفول ,الاسد مسك لعبته اللي بيحبها وكسرها. تفتكر هو حاسس ب ايه؟؟',
  'stage-1-4': 'صاحبنا توتو الدبدوب .صحي من النوم لقى الأوضه ضلمه وبينادي على ماما مش بترد عليه. تفتكر هو حاسس ب ايه؟؟',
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
  muted: false,
  last: null,
  token: 0,
  player: new Audio(), // عنصر صوت واحد بنعيد استخدامه عشان يشتغل على الموبايل والآيفون
  unlocked: false,
  arVoice: null,

  initVoices() {
    try {
      const load = () => {
        const voices = speechSynthesis.getVoices();
        this.arVoice =
          voices.find(v => /^ar-EG/i.test(v.lang)) ||
          voices.find(v => /^ar/i.test(v.lang)) ||
          null;
      };
      load();
      speechSynthesis.onvoiceschanged = load;
    } catch (e) {}
  },

  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      // تشغيل صامت سريع لفك حظر الصوت على الموبايل
      if (this.player.paused && !this.player.src) {
        this.player.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
        const p = this.player.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) {}
  },

  stop() {
    this.token++;
    try {
      this.player.pause();
      this.player.currentTime = 0;
    } catch (e) {}
    try {
      if (speechSynthesis.speaking || speechSynthesis.pending) {
        speechSynthesis.cancel();
      }
    } catch (e) {}
  },

  say(key) {
    this.last = key;
    this.stop();
    if (this.muted) return;

    // لو مفيش ملفات MP3، شغّل صوت المتصفح مباشرة بدون انتظار 404
    if (!USE_MP3) {
      this.tts(TXT[key] || key);
      return;
    }

    const t = this.token;
    let fell = false;
    const fallback = () => {
      if (!fell && t === this.token) {
        fell = true;
        this.tts(TXT[key] || key);
      }
    };

    try {
      this.player.onerror = fallback;
      this.player.src = './assets/audio/' + key + '.mp3';
      const p = this.player.play();
      if (p && p.catch) {
        p.catch(err => {
          // لو المتصفح منع التشغيل التلقائي قبل أول ضغطة، ما تعملش fallback فاشل
          if (err && err.name === 'NotAllowedError') return;
          fallback();
        });
      }
    } catch (e) {
      fallback();
    }
  },

  tts(text) {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ar-EG';
      u.rate = 0.85;
      u.pitch = 1.1;
      if (this.arVoice) u.voice = this.arVoice;
      speechSynthesis.speak(u);
    } catch (e) {}
  },

  replay() {
    if (this.last) this.say(this.last);
  }
};

Snd.initVoices();
// فك حظر الصوت مع أول لمسة أو ضغطة للمستخدم في الصفحة
['click', 'touchstart'].forEach(ev =>
  document.addEventListener(ev, () => Snd.unlock(), { once: true })
);
