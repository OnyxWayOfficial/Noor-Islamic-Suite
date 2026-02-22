(() => {
  const el = id => document.getElementById(id);
  let userLat = 6.5244, userLon = 3.3792; 
  let countdownInterval;

  // --- 1. ADHAN AUDIO CONFIGURATION ---
  const adhanLibrary = {
    'Fajr': new Audio('https://www.islamcan.com/audio/adhan/azan2.mp3'),
    'Dhuhr': new Audio('https://www.islamcan.com/audio/adhan/azan1.mp3'),
    'Asr': new Audio('https://www.islamcan.com/audio/adhan/azan1.mp3'),
    'Maghrib': new Audio('https://www.islamcan.com/audio/adhan/azan3.mp3'),
    'Isha': new Audio('https://www.islamcan.com/audio/adhan/azan1.mp3')
  };

  // --- 2. AUTHENTIC ADKHAR DATA ---
  const adkharData = {
    morning: [
      { ar: "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ", en: "We have reached the morning and at this very time unto Allah belongs all sovereignty.", trans: "Asbahna wa-asbahal-mulku lillah" },
      { ar: "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ", en: "O Allah, by You we enter the morning and by You we enter the evening.", trans: "Allahumma bika asbahna wa bika amsayna" }
    ],
    evening: [
      { ar: "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ وَالْحَمْدُ لِلَّهِ", en: "We have reached the evening and at this very time unto Allah belongs all sovereignty.", trans: "Amsayna wa-amsayal-mulku lillah" },
      { ar: "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ", en: "O Ever Living, O Self-Subsisting, by Your mercy I seek help.", trans: "Ya Hayyu Ya Qayyum bi-rahmatika astagheeth" }
    ],
    prayer: [
      { ar: "أَسْتَغْفِرُ اللهَ (ثَلَاثَاً)", en: "I seek Allah's forgiveness (3 times).", trans: "Astaghfirullah (x3)" },
      { ar: "اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ", en: "O Allah, You are Peace and from You comes Peace.", trans: "Allahumma Antas-Salam" }
    ],
    bedtime: [
      { ar: "بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا", en: "In Your name, O Allah, I die and I live.", trans: "Bismika Allahumma amutu wa ahya" }
    ]
  };

  // --- 3. NASA DIAL-A-MOON API ---
  async function updateMoonImage() {
    try {
      const now = new Date();
      // NASA spec: YYYY-MM-DDTHH:00
      const timestamp = now.toISOString().split(':')[0] + ':00';
      const res = await fetch(`https://svs.gsfc.nasa.gov/api/dialamoon/${timestamp}`);
      const data = await res.json();
      if (el('moon-image')) el('moon-image').src = data.image.url;
    } catch (e) { console.error("Moon Image API Error"); }
  }

  // --- 4. ASTRO CALCULATIONS (SUNCALC) ---
  function updateAstro() {
    if (typeof SunCalc === 'undefined') return;
    const now = new Date();
    const st = SunCalc.getTimes(now, userLat, userLon);
    const mt = SunCalc.getMoonTimes(now, userLat, userLon);
    const mi = SunCalc.getMoonIllumination(now);
    const mp = SunCalc.getMoonPosition(now, userLat, userLon);
    const sp = SunCalc.getPosition(now, userLat, userLon);

    const fmt = d => d ? d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) : '--:--';

    if (el('sunrise')) el('sunrise').textContent = fmt(st.sunrise);
    if (el('sunset')) el('sunset').textContent = fmt(st.sunset);
    if (el('sunbest')) el('sunbest').textContent = fmt(st.solarNoon);
    if (el('moonrise')) el('moonrise').textContent = fmt(mt.rise);
    if (el('moonset')) el('moonset').textContent = fmt(mt.set);
    if (el('moon-illum')) el('moon-illum').textContent = Math.round(mi.fraction * 100) + "%";

    if (el('sun-live')) el('sun-live').textContent = `Alt: ${Math.round(sp.altitude*(180/Math.PI))}° | Dir: ${Math.round(sp.azimuth*(180/Math.PI)+180)}°`;
    if (el('moon-live')) el('moon-live').textContent = `Alt: ${Math.round(mp.altitude*(180/Math.PI))}° | Dir: ${Math.round(mp.azimuth*(180/Math.PI)+180)}°`;
  }

  // --- 5. PRAYER TIMES & COUNTDOWN ---
  async function fetchPrayers() {
    const method = localStorage.getItem('prayer_method') || '2';
    try {
      const res = await fetch(`https://api.aladhan.com/v1/timings?latitude=${userLat}&longitude=${userLon}&method=${method}`);
      const j = await res.json();
      const t = j.data.timings;
      
      const order = [
        {k:'Imsak', l:'Sahoor'}, {k:'Fajr', l:'Fajr'}, {k:'Sunrise', l:'Sunrise'}, 
        {k:'Dhuhr', l:'Dhuhr'}, {k:'Asr', l:'Asr'}, {k:'Maghrib', l:'Iftar'}, {k:'Isha', l:'Isha'}
      ];
      
      el('prayer-grid-container').innerHTML = order.map(p => `
        <div class="prayer-bubble"><strong>${p.l}</strong><div class="p-time">${t[p.k]}</div></div>
      `).join('');
      
      startCountdown(t);
    } catch (e) { console.error("Prayer Error"); }
  }

  function startCountdown(timings) {
    if (countdownInterval) clearInterval(countdownInterval);
    const pNames = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
    
    countdownInterval = setInterval(() => {
      const now = new Date();
      let next = null;

      for (let name of pNames) {
        const [h, m] = timings[name].split(':');
        const d = new Date(); d.setHours(h, m, 0, 0);
        if (d > now) { next = { name, time: d }; break; }
      }

      if (!next) {
        const [h, m] = timings['Fajr'].split(':');
        const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0);
        next = { name: 'Fajr', time: d };
      }

      const diff = next.time - now;
      if (diff <= 1000 && diff > 0) {
        const audioToPlay = adhanLibrary[next.name];
        if (audioToPlay) audioToPlay.play().catch(e => console.log("Audio blocked"));
      }

      const hh = Math.floor(diff / 3600000).toString().padStart(2,'0');
      const mm = Math.floor((diff % 3600000) / 60000).toString().padStart(2,'0');
      const ss = Math.floor((diff % 60000) / 1000).toString().padStart(2,'0');
      
      el('next-prayer-countdown').textContent = `${hh}:${mm}:${ss}`;
      el('next-prayer-name').textContent = next.name;
    }, 1000);
  }

  // --- 6. QURAN (ALL 114 SURAHS) ---
  async function initQuran() {
    try {
      const res = await fetch('https://api.alquran.cloud/v1/surah');
      const j = await res.json();
      const render = (f = "") => {
        el('surah-buttons').innerHTML = j.data
          .filter(s => s.englishName.toLowerCase().includes(f.toLowerCase()))
          .map(s => `<button class="surah-list-item" onclick="openSurah(${s.number}, '${s.englishName}')"><small>${s.number}</small> ${s.englishName}</button>`).join('');
      };
      el('surah-search').oninput = e => render(e.target.value);
      render();
    } catch(e) {}
  }

  window.openSurah = async (id, name) => {
    el('surah-placeholder').style.display = 'none';
    el('surah-content-area').classList.remove('hidden');
    el('surah-title').textContent = name;
    el('surah-text').innerHTML = "Loading...";
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${id}/editions/quran-simple,en.asad`);
    const j = await res.json();
    el('surah-text').innerHTML = j.data[0].ayahs.map((a, i) => `
      <div class="ayah"><p class="ar">${a.text} ﴿${a.numberInSurah}﴾</p><p class="en">${j.data[1].ayahs[i].text}</p></div>
    `).join('');
    el('surah-view-container').scrollTop = 0;
  };

  // --- 7. THEME & SETTINGS ---
  function applyTheme(mode) {
    const isDark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', isDark);
  }

  async function loadSettings() {
    const savedTheme = localStorage.getItem('theme') || 'system';
    if(el('theme-select')) el('theme-select').value = savedTheme;
    applyTheme(savedTheme);

    try {
      const res = await fetch('https://api.aladhan.com/v1/methods');
      const j = await res.json();
      const sel = el('calc-method');
      if (sel) {
        sel.innerHTML = Object.entries(j.data).map(([key, m]) => 
          `<option value="${m.id || key}">${m.name || m.Method}</option>`
        ).join('');
        sel.value = localStorage.getItem('prayer_method') || '2';
      }
    } catch (e) { console.error("Methods failed"); }
  }

  // --- 8. INITIALIZATION ---
  function init() {
    loadSettings();
    initQuran();
    updateMoonImage();
    
    // Adkhar setup
    const renderAdkhar = (cat) => {
      el('adkhar-list').innerHTML = adkharData[cat].map(i => `
        <div class="adkhar-card">
          <p class="ar" style="font-size:1.4rem; text-align:right;">${i.ar}</p>
          <p class="trans" style="color:var(--accent); font-style:italic;">${i.trans}</p>
          <p class="en">${i.en}</p>
        </div>
      `).join('');
    };
    document.querySelectorAll('.adkhar-btn').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.adkhar-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderAdkhar(btn.dataset.cat);
      };
    });
    renderAdkhar('morning');

    // Navigation Tabs
    document.querySelectorAll('.tab').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('.tab').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.panel').forEach(p => p.classList.add('hidden'));
        btn.classList.add('active');
        el(btn.dataset.tab).classList.remove('hidden');
      };
    });

    // Real-time Clock and Astro
    setInterval(() => {
      if (el('local-time')) el('local-time').textContent = new Date().toLocaleTimeString([], { hour12: false });
      updateAstro();
    }, 1000);

    // Save Settings
    el('save-settings').onclick = () => { 
        localStorage.setItem('prayer_method', el('calc-method').value); 
        localStorage.setItem('theme', el('theme-select').value);
        location.reload(); 
    };

    // Geolocation
    navigator.geolocation.getCurrentPosition(p => { 
        userLat = p.coords.latitude; userLon = p.coords.longitude; 
        fetchPrayers(); 
    }, () => fetchPrayers());
  }

  init();
})();