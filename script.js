/* =========================================================
   Jurnal Sholat
   ========================================================= */

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- Navigasi halaman ---------- */
$$('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.nav-btn').forEach(b => b.classList.remove('active'));
    $$('.page').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    $('#' + btn.dataset.page).classList.add('active');
    window.scrollTo({ top: 0 });
    if (btn.dataset.page === 'jurnal') renderJurnal();
  });
});

/* ---------- Penyimpanan aman ---------- */
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};

/* =========================================================
   LOKASI
   ========================================================= */
let lokasi = store.get('lokasi') || { lat: -6.2088, lng: 106.8456, nama: 'Jakarta' };
const KABAH = { lat: 21.422487, lng: 39.826206 };

async function namaDariKoordinat(lat, lng) {
  try {
    const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=id`);
    const d = await r.json();
    return d.city || d.locality || d.principalSubdivision || 'Lokasi Saya';
  } catch { return 'Lokasi Saya'; }
}

function ambilLokasi() {
  if (!navigator.geolocation) return alert('Perangkat tidak mendukung GPS.');
  $('#namaLokasi').textContent = 'Mencari…';
  navigator.geolocation.getCurrentPosition(async pos => {
    const { latitude: lat, longitude: lng } = pos.coords;
    lokasi = { lat, lng, nama: await namaDariKoordinat(lat, lng) };
    store.set('lokasi', lokasi);
    mulaiLokasi();
  }, () => {
    alert('Izin lokasi ditolak. Menggunakan lokasi terakhir/default (Jakarta).');
    $('#namaLokasi').textContent = lokasi.nama;
  }, { enableHighAccuracy: true, timeout: 12000 });
}

function mulaiLokasi() {
  $('#namaLokasi').textContent = lokasi.nama;
  muatJadwal();
  hitungKiblat();
}
$('#btnLokasi').addEventListener('click', ambilLokasi);

/* =========================================================
   JADWAL SHOLAT
   ========================================================= */
const NAMA_SHOLAT = [
  ['Fajr', 'Subuh'], ['Sunrise', 'Terbit'], ['Dhuhr', 'Dzuhur'],
  ['Asr', 'Ashar'], ['Maghrib', 'Maghrib'], ['Isha', 'Isya']
];
let jadwalHariIni = null;
let timerHitung = null;

$('#tanggal').textContent = new Date().toLocaleDateString('id-ID', {
  weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
});

async function muatJadwal() {
  const d = new Date();
  const tgl = `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
  const kunci = `jadwal_${tgl}_${lokasi.lat.toFixed(2)}_${lokasi.lng.toFixed(2)}`;
  let data = store.get(kunci);

  if (!data) {
    try {
      // method=20 → Kementerian Agama RI
      const r = await fetch(`https://api.aladhan.com/v1/timings/${tgl}?latitude=${lokasi.lat}&longitude=${lokasi.lng}&method=20`);
      const j = await r.json();
      data = j.data.timings;
      store.set(kunci, data);
    } catch {
      $('#countdown').textContent = 'Gagal memuat jadwal. Periksa koneksi internet.';
      return;
    }
  }
  jadwalHariIni = data;
  renderJadwal();
  jalankanHitungMundur();
  renderJurnal();
}

const bersih = t => t.split(' ')[0]; // buang "(WIB)"

function waktuKeDate(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0);
  return d;
}

function sholatBerikutnya() {
  const now = new Date();
  const wajib = NAMA_SHOLAT.filter(([k]) => k !== 'Sunrise');
  for (const [k, n] of wajib) {
    const w = waktuKeDate(bersih(jadwalHariIni[k]));
    if (w > now) return { key: k, nama: n, waktu: w };
  }
  // Setelah Isya → Subuh besok
  const w = waktuKeDate(bersih(jadwalHariIni.Fajr));
  w.setDate(w.getDate() + 1);
  return { key: 'Fajr', nama: 'Subuh', waktu: w };
}

function renderJadwal() {
  const next = sholatBerikutnya();
  $('#listJadwal').innerHTML = NAMA_SHOLAT.map(([k, n]) => `
    <li class="${k === next.key ? 'now' : ''}">
      <span>${n}</span><span class="time">${bersih(jadwalHariIni[k])}</span>
    </li>`).join('');
}

function jalankanHitungMundur() {
  clearInterval(timerHitung);
  const tick = () => {
    const next = sholatBerikutnya();
    const sisa = Math.max(0, next.waktu - new Date());
    const h = Math.floor(sisa / 3600000);
    const m = Math.floor((sisa % 3600000) / 60000);
    const s = Math.floor((sisa % 60000) / 1000);
    $('#nextName').textContent = next.nama;
    $('#nextTime').textContent = bersih(jadwalHariIni[next.key]);
    $('#countdown').textContent = `${h} jam ${m} menit ${s} detik lagi`;
    if (sisa < 1000) { renderJadwal(); }
  };
  tick();
  timerHitung = setInterval(tick, 1000);
}

/* =========================================================
   AL-QUR'AN — SURAT PENDEK (Al-Fatihah + Juz 30)
   ========================================================= */
let daftarSurat = [
  { nomor: 1, namaLatin: 'Al-Fatihah', nama: 'الفاتحة', arti: 'Pembukaan', jumlahAyat: 7, tempatTurun: 'Makkiyah' },
  { nomor: 78, namaLatin: "An-Naba'", nama: 'النبأ', arti: 'Berita Besar', jumlahAyat: 40, tempatTurun: 'Makkiyah' },
  { nomor: 79, namaLatin: "An-Nazi'at", nama: 'النازعات', arti: 'Yang Mencabut', jumlahAyat: 46, tempatTurun: 'Makkiyah' },
  { nomor: 80, namaLatin: "'Abasa", nama: 'عبس', arti: 'Ia Bermuka Masam', jumlahAyat: 42, tempatTurun: 'Makkiyah' },
  { nomor: 81, namaLatin: 'At-Takwir', nama: 'التكوير', arti: 'Menggulung', jumlahAyat: 29, tempatTurun: 'Makkiyah' },
  { nomor: 82, namaLatin: 'Al-Infithar', nama: 'الإنفطار', arti: 'Terbelah', jumlahAyat: 19, tempatTurun: 'Makkiyah' },
  { nomor: 83, namaLatin: 'Al-Muthaffifin', nama: 'المطففين', arti: 'Orang-orang Curang', jumlahAyat: 36, tempatTurun: 'Makkiyah' },
  { nomor: 84, namaLatin: 'Al-Insyiqaq', nama: 'الإنشقاق', arti: 'Terbelah', jumlahAyat: 25, tempatTurun: 'Makkiyah' },
  { nomor: 85, namaLatin: 'Al-Buruj', nama: 'البروج', arti: 'Gugusan Bintang', jumlahAyat: 22, tempatTurun: 'Makkiyah' },
  { nomor: 86, namaLatin: 'At-Thariq', nama: 'الطارق', arti: 'Yang Datang di Malam Hari', jumlahAyat: 17, tempatTurun: 'Makkiyah' },
  { nomor: 87, namaLatin: "Al-A'la", nama: 'الأعلى', arti: 'Yang Paling Tinggi', jumlahAyat: 19, tempatTurun: 'Makkiyah' },
  { nomor: 88, namaLatin: 'Al-Ghasyiyah', nama: 'الغاشية', arti: 'Hari Pembalasan', jumlahAyat: 26, tempatTurun: 'Makkiyah' },
  { nomor: 89, namaLatin: 'Al-Fajr', nama: 'الفجر', arti: 'Fajar', jumlahAyat: 30, tempatTurun: 'Makkiyah' },
  { nomor: 90, namaLatin: 'Al-Balad', nama: 'البلد', arti: 'Negeri', jumlahAyat: 20, tempatTurun: 'Makkiyah' },
  { nomor: 91, namaLatin: 'Asy-Syams', nama: 'الشمس', arti: 'Matahari', jumlahAyat: 15, tempatTurun: 'Makkiyah' },
  { nomor: 92, namaLatin: 'Al-Lail', nama: 'الليل', arti: 'Malam', jumlahAyat: 21, tempatTurun: 'Makkiyah' },
  { nomor: 93, namaLatin: 'Adh-Dhuha', nama: 'الضحى', arti: 'Waktu Dhuha', jumlahAyat: 11, tempatTurun: 'Makkiyah' },
  { nomor: 94, namaLatin: 'Asy-Syarh', nama: 'الشرح', arti: 'Kelapangan', jumlahAyat: 8, tempatTurun: 'Makkiyah' },
  { nomor: 95, namaLatin: 'At-Tin', nama: 'التين', arti: 'Buah Tin', jumlahAyat: 8, tempatTurun: 'Makkiyah' },
  { nomor: 96, namaLatin: "Al-'Alaq", nama: 'العلق', arti: 'Segumpal Darah', jumlahAyat: 19, tempatTurun: 'Makkiyah' },
  { nomor: 97, namaLatin: 'Al-Qadr', nama: 'القدر', arti: 'Kemuliaan', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 98, namaLatin: 'Al-Bayyinah', nama: 'البينة', arti: 'Bukti Nyata', jumlahAyat: 8, tempatTurun: 'Madaniyah' },
  { nomor: 99, namaLatin: 'Az-Zalzalah', nama: 'الزلزلة', arti: 'Guncangan', jumlahAyat: 8, tempatTurun: 'Madaniyah' },
  { nomor: 100, namaLatin: "Al-'Adiyat", nama: 'العاديات', arti: 'Kuda Perang yang Berlari Kencang', jumlahAyat: 11, tempatTurun: 'Makkiyah' },
  { nomor: 101, namaLatin: "Al-Qari'ah", nama: 'القارعة', arti: 'Hari Kiamat', jumlahAyat: 11, tempatTurun: 'Makkiyah' },
  { nomor: 102, namaLatin: 'At-Takatsur', nama: 'التكاثر', arti: 'Bermegah-megahan', jumlahAyat: 8, tempatTurun: 'Makkiyah' },
  { nomor: 103, namaLatin: "Al-'Asr", nama: 'العصر', arti: 'Masa', jumlahAyat: 3, tempatTurun: 'Makkiyah' },
  { nomor: 104, namaLatin: 'Al-Humazah', nama: 'الهمزة', arti: 'Pengumpat', jumlahAyat: 9, tempatTurun: 'Makkiyah' },
  { nomor: 105, namaLatin: 'Al-Fil', nama: 'الفيل', arti: 'Gajah', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 106, namaLatin: 'Quraisy', nama: 'قريش', arti: 'Suku Quraisy', jumlahAyat: 4, tempatTurun: 'Makkiyah' },
  { nomor: 107, namaLatin: "Al-Ma'un", nama: 'الماعون', arti: 'Barang-barang Berguna', jumlahAyat: 7, tempatTurun: 'Makkiyah' },
  { nomor: 108, namaLatin: 'Al-Kautsar', nama: 'الكوثر', arti: 'Nikmat yang Banyak', jumlahAyat: 3, tempatTurun: 'Makkiyah' },
  { nomor: 109, namaLatin: 'Al-Kafirun', nama: 'الكافرون', arti: 'Orang-orang Kafir', jumlahAyat: 6, tempatTurun: 'Makkiyah' },
  { nomor: 110, namaLatin: 'An-Nasr', nama: 'النصر', arti: 'Pertolongan', jumlahAyat: 3, tempatTurun: 'Madaniyah' },
  { nomor: 111, namaLatin: 'Al-Lahab', nama: 'المسد', arti: 'Gejolak Api', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 112, namaLatin: 'Al-Ikhlas', nama: 'الإخلاص', arti: 'Ikhlas', jumlahAyat: 4, tempatTurun: 'Makkiyah' },
  { nomor: 113, namaLatin: 'Al-Falaq', nama: 'الفلق', arti: 'Waktu Subuh', jumlahAyat: 5, tempatTurun: 'Makkiyah' },
  { nomor: 114, namaLatin: 'An-Nas', nama: 'الناس', arti: 'Manusia', jumlahAyat: 6, tempatTurun: 'Makkiyah' }
];

function muatSurat() {
  renderSurat(daftarSurat);
  $('#statusSurat').textContent = `${daftarSurat.length} surat tersedia (Al-Fatihah & Juz 30)`;
}

function renderSurat(arr) {
  $('#listSurat').innerHTML = arr.map(s => `
    <li data-no="${s.nomor}">
      <div class="no">${s.nomor}</div>
      <div class="s-info"><b>${s.namaLatin}</b><small>${s.arti} • ${s.jumlahAyat} ayat • ${s.tempatTurun}</small></div>
      <div class="s-ar">${s.nama}</div>
    </li>`).join('');
}

$('#cariSurat').addEventListener('input', e => {
  const q = e.target.value.trim().toLowerCase();
  renderSurat(daftarSurat.filter(s =>
    s.namaLatin.toLowerCase().includes(q) || s.arti.toLowerCase().includes(q) || String(s.nomor) === q));
});

$('#listSurat').addEventListener('click', e => {
  const li = e.target.closest('li[data-no]');
  if (li) bukaSurat(+li.dataset.no);
});

// Ambil ayat: coba eQuran.id dulu, kalau gagal pakai Al-Quran Cloud
async function ambilAyat(no) {
  try {
    const r = await fetch(`https://equran.id/api/v2/surat/${no}`);
    if (!r.ok) throw new Error('equran gagal');
    const d = (await r.json()).data;
    return d.ayat.map(a => ({ no: a.nomorAyat, ar: a.teksArab, latin: a.teksLatin, arti: a.teksIndonesia }));
  } catch (e1) {
    const r = await fetch(`https://api.alquran.cloud/v1/surah/${no}/editions/quran-uthmani,en.transliteration,id.indonesian`);
    if (!r.ok) throw new Error('cadangan gagal');
    const [ar, lat, id] = (await r.json()).data;
    // buang bismillah yang menempel di ayat 1 (kecuali Al-Fatihah)
    const potong = (t, i) => (no !== 1 && i === 0) ? t.split(' ').slice(4).join(' ') : t;
    return ar.ayahs.map((a, i) => ({
      no: a.numberInSurah,
      ar: potong(a.text, i),
      latin: potong(lat.ayahs[i].text, i),
      arti: id.ayahs[i].text
    }));
  }
}

async function bukaSurat(no) {
  const meta = daftarSurat.find(s => s.nomor === no);
  $('#mJudul').textContent = `${meta.namaLatin} (${meta.nama})`;
  $('#mSub').textContent = `${meta.arti} • ${meta.jumlahAyat} ayat`;
  $('#mIsi').innerHTML = '<p class="note">Memuat ayat…</p>';
  $('#modal').classList.add('show');
  document.body.style.overflow = 'hidden';

  try {
    const kunci = 'ayat_v2_' + no;
    let ayat = store.get(kunci);
    if (!ayat) {
      ayat = await ambilAyat(no);
      store.set(kunci, ayat);
    }
    const bismillah = (no !== 1 && no !== 9) ? '<div class="bismillah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : '';
    $('#mIsi').innerHTML = bismillah + ayat.map(a => `
      <article class="ayat">
        <div class="row"><span class="badge">${a.no}</span></div>
        <div class="ar">${a.ar}</div>
        <div class="latin">${a.latin}</div>
        <div class="arti">${a.arti}</div>
      </article>`).join('');
  } catch {
    $('#mIsi').innerHTML = '<p class="note">Gagal memuat ayat. Periksa koneksi internet lalu coba lagi.</p>';
  }
}

/* ---------- Tombol kembali pada detail surat ---------- */
function tutupSurat() {
  $('#modal').classList.remove('show');
  document.body.style.overflow = '';
}
$('#modal').addEventListener('click', e => {
  if (e.target.closest('#tutup')) tutupSurat();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') tutupSurat();
});

/* =========================================================
   DOA (data lokal, bisa dibaca offline)
   ========================================================= */
const DOA = {
  harian: [
    { judul: 'Doa Bangun Tidur', ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
      latin: "Alhamdu lillaahil ladzii ahyaanaa ba'da maa amaatanaa wa ilaihin nusyuur.",
      arti: 'Segala puji bagi Allah yang telah menghidupkan kami setelah mematikan kami, dan kepada-Nya kami akan dibangkitkan.' },
    { judul: 'Doa Sebelum Tidur', ar: 'بِاسْمِكَ اللَّهُمَّ أَحْيَا وَبِاسْمِكَ أَمُوتُ',
      latin: 'Bismikallaahumma ahyaa wa bismika amuut.',
      arti: 'Dengan nama-Mu ya Allah, aku hidup dan dengan nama-Mu aku mati.' },
    { judul: 'Doa Sebelum Makan', ar: 'اللَّهُمَّ بَارِكْ لَنَا فِيمَا رَزَقْتَنَا وَقِنَا عَذَابَ النَّارِ',
      latin: "Allaahumma baarik lanaa fiimaa razaqtanaa wa qinaa 'adzaaban naar.",
      arti: 'Ya Allah, berkahilah rezeki yang Engkau berikan kepada kami dan peliharalah kami dari siksa neraka.' },
    { judul: 'Doa Sesudah Makan', ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا وَجَعَلَنَا مُسْلِمِينَ',
      latin: "Alhamdu lillaahil ladzii ath'amanaa wa saqaanaa wa ja'alanaa muslimiin.",
      arti: 'Segala puji bagi Allah yang telah memberi kami makan dan minum serta menjadikan kami orang-orang muslim.' },
    { judul: 'Doa Masuk Kamar Mandi', ar: 'اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ',
      latin: "Allaahumma innii a'uudzu bika minal khubutsi wal khabaa-its.",
      arti: 'Ya Allah, aku berlindung kepada-Mu dari setan laki-laki dan setan perempuan.' },
    { judul: 'Doa Keluar Kamar Mandi', ar: 'غُفْرَانَكَ',
      latin: 'Ghufraanaka.', arti: 'Aku memohon ampunan-Mu.' },
    { judul: 'Doa Naik Kendaraan', ar: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ',
      latin: "Subhaanalladzii sakhkhara lanaa haadzaa wa maa kunnaa lahu muqriniin, wa innaa ilaa rabbinaa lamunqalibuun.",
      arti: 'Maha Suci Allah yang telah menundukkan semua ini bagi kami, padahal kami sebelumnya tidak mampu menguasainya, dan sesungguhnya kepada Tuhan kamilah kami akan kembali.' },
    { judul: 'Doa Untuk Kedua Orang Tua', ar: 'رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ وَارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا',
      latin: 'Rabbighfirlii wa liwaalidayya warhamhumaa kamaa rabbayaanii shaghiiraa.',
      arti: 'Ya Tuhanku, ampunilah aku dan kedua orang tuaku, dan sayangilah mereka sebagaimana mereka menyayangiku di waktu kecil.' },
    { judul: 'Doa Sebelum Belajar', ar: 'رَبِّ زِدْنِي عِلْمًا وَارْزُقْنِي فَهْمًا',
      latin: "Rabbi zidnii 'ilmaa warzuqnii fahmaa.",
      arti: 'Ya Tuhanku, tambahkanlah ilmu kepadaku dan berilah aku pemahaman.' },
    { judul: 'Doa Masuk Masjid', ar: 'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
      latin: 'Allaahummaftah lii abwaaba rahmatik.', arti: 'Ya Allah, bukakanlah untukku pintu-pintu rahmat-Mu.' },
    { judul: 'Doa Keluar Masjid', ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
      latin: "Allaahumma innii as-aluka min fadhlik.", arti: 'Ya Allah, sesungguhnya aku memohon kepada-Mu sebagian karunia-Mu.' }
  ],
  sholat: [
    { judul: 'Doa Setelah Wudhu', ar: 'أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ',
      latin: "Asyhadu allaa ilaaha illallaahu wahdahu laa syariika lah, wa asyhadu anna Muhammadan 'abduhu wa rasuuluh.",
      arti: 'Aku bersaksi bahwa tidak ada tuhan selain Allah Yang Maha Esa, tiada sekutu bagi-Nya, dan aku bersaksi bahwa Muhammad adalah hamba dan utusan-Nya.' },
    { judul: 'Doa Setelah Adzan', ar: 'اللَّهُمَّ رَبَّ هَذِهِ الدَّعْوَةِ التَّامَّةِ وَالصَّلَاةِ الْقَائِمَةِ آتِ مُحَمَّدًا الْوَسِيلَةَ وَالْفَضِيلَةَ وَابْعَثْهُ مَقَامًا مَحْمُودًا الَّذِي وَعَدْتَهُ',
      latin: "Allaahumma rabba haadzihid da'watit taammah, wash shalaatil qaa-imah, aati Muhammadanil wasiilata wal fadhiilah, wab'atshu maqaamam mahmuudanil ladzii wa'adtah.",
      arti: 'Ya Allah, Tuhan seruan yang sempurna ini dan sholat yang akan didirikan, berilah Nabi Muhammad wasilah dan keutamaan, dan tempatkanlah beliau di tempat terpuji yang telah Engkau janjikan.' },
    { judul: 'Doa Iftitah (Ringkas)', ar: 'اللَّهُ أَكْبَرُ كَبِيرًا وَالْحَمْدُ لِلَّهِ كَثِيرًا وَسُبْحَانَ اللَّهِ بُكْرَةً وَأَصِيلًا',
      latin: "Allaahu akbaru kabiiraa, walhamdu lillaahi katsiiraa, wa subhaanallaahi bukratan wa ashiilaa.",
      arti: 'Allah Maha Besar dengan sebesar-besarnya, segala puji bagi Allah dengan pujian yang banyak, dan Maha Suci Allah pada waktu pagi dan petang.' },
    { judul: "Bacaan Ruku'", ar: 'سُبْحَانَ رَبِّيَ الْعَظِيمِ وَبِحَمْدِهِ',
      latin: "Subhaana rabbiyal 'azhiimi wa bihamdih.", arti: 'Maha Suci Tuhanku Yang Maha Agung dan dengan memuji-Nya.' },
    { judul: "Bacaan I'tidal", ar: 'سَمِعَ اللَّهُ لِمَنْ حَمِدَهُ، رَبَّنَا لَكَ الْحَمْدُ',
      latin: "Sami'allaahu liman hamidah. Rabbanaa lakal hamd.",
      arti: 'Allah mendengar siapa yang memuji-Nya. Wahai Tuhan kami, bagi-Mu segala puji.' },
    { judul: 'Bacaan Sujud', ar: 'سُبْحَانَ رَبِّيَ الْأَعْلَى وَبِحَمْدِهِ',
      latin: "Subhaana rabbiyal a'laa wa bihamdih.", arti: 'Maha Suci Tuhanku Yang Maha Tinggi dan dengan memuji-Nya.' },
    { judul: 'Duduk di Antara Dua Sujud', ar: 'رَبِّ اغْفِرْ لِي وَارْحَمْنِي وَاجْبُرْنِي وَارْفَعْنِي وَارْزُقْنِي وَاهْدِنِي وَعَافِنِي وَاعْفُ عَنِّي',
      latin: "Rabbighfirlii warhamnii wajburnii warfa'nii warzuqnii wahdinii wa 'aafinii wa'fu 'annii.",
      arti: 'Ya Tuhanku, ampunilah aku, sayangilah aku, cukupkanlah kekuranganku, angkatlah derajatku, berilah aku rezeki, tunjukilah aku, sehatkanlah aku, dan maafkanlah aku.' },
    { judul: 'Tasyahud Akhir', ar: 'التَّحِيَّاتُ لِلَّهِ وَالصَّلَوَاتُ وَالطَّيِّبَاتُ، السَّلَامُ عَلَيْكَ أَيُّهَا النَّبِيُّ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ، السَّلَامُ عَلَيْنَا وَعَلَى عِبَادِ اللَّهِ الصَّالِحِينَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللَّهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللَّهِ',
      latin: "At-tahiyyaatu lillaahi wash-shalawaatu wath-thayyibaat, assalaamu 'alaika ayyuhan-nabiyyu wa rahmatullaahi wa barakaatuh, assalaamu 'alainaa wa 'alaa 'ibaadillaahish-shaalihiin, asyhadu allaa ilaaha illallaah, wa asyhadu anna Muhammadan rasuulullaah.",
      arti: 'Segala penghormatan, sholat, dan kebaikan hanya milik Allah. Semoga keselamatan, rahmat Allah, dan berkah-Nya tercurah kepadamu wahai Nabi. Semoga keselamatan tercurah kepada kami dan hamba-hamba Allah yang saleh. Aku bersaksi tiada tuhan selain Allah dan aku bersaksi bahwa Muhammad adalah utusan Allah.' },
    { judul: 'Istighfar & Dzikir Setelah Sholat', ar: 'أَسْتَغْفِرُ اللَّهَ (٣×) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
      latin: "Astaghfirullaah (3x). Allaahumma antas-salaam wa minkas-salaam, tabaarakta yaa dzal jalaali wal ikraam.",
      arti: 'Aku memohon ampun kepada Allah. Ya Allah, Engkaulah Yang Maha Sejahtera, dari-Mu kesejahteraan, Maha Suci Engkau wahai Pemilik keagungan dan kemuliaan.' }
  ]
};

function renderDoa(kat) {
  $('#listDoa').innerHTML = DOA[kat].map(d => `
    <li class="acc-item">
      <button class="acc-head">${d.judul}</button>
      <div class="acc-body">
        <div class="ar">${d.ar}</div>
        <div class="latin">${d.latin}</div>
        <div class="arti">${d.arti}</div>
      </div>
    </li>`).join('');
}
$('#listDoa').addEventListener('click', e => {
  const head = e.target.closest('.acc-head');
  if (head) head.parentElement.classList.toggle('open');
});
$$('.seg-btn').forEach(b => b.addEventListener('click', () => {
  $$('.seg-btn').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  renderDoa(b.dataset.kat);
}));

/* =========================================================
   ARAH KIBLAT
   ========================================================= */
let sudutKiblat = 0;
const rad = d => d * Math.PI / 180;
const deg = r => r * 180 / Math.PI;

function hitungKiblat() {
  const φ1 = rad(lokasi.lat), φ2 = rad(KABAH.lat);
  const Δλ = rad(KABAH.lng - lokasi.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  sudutKiblat = (deg(Math.atan2(y, x)) + 360) % 360;
  $('#derajat').textContent = sudutKiblat.toFixed(1) + '° dari Utara';
  $('#qiblaArrow').style.transform = `rotate(${sudutKiblat}deg)`;
}

let kompasAktif = false;
function aturKompas(heading) {
  $('#dial').style.transform = `rotate(${-heading}deg)`;
  const selisih = Math.abs(((sudutKiblat - heading + 540) % 360) - 180);
  $('#compass').classList.toggle('aligned', 180 - selisih < 5 || selisih > 175);
  const arah = (sudutKiblat - heading + 360) % 360;
  $('#infoKiblat').textContent = (arah < 5 || arah > 355)
    ? '✅ HP Anda sudah menghadap kiblat'
    : `Putar HP ${arah <= 180 ? 'ke kanan' : 'ke kiri'} sampai ikon 🕋 berada di atas`;
}

function onOrientasi(e) {
  let heading = null;
  if (typeof e.webkitCompassHeading === 'number') heading = e.webkitCompassHeading; // iOS
  else if (e.alpha != null) heading = 360 - e.alpha;                                // Android
  if (heading != null) aturKompas(heading);
}

$('#btnKompas').addEventListener('click', async () => {
  if (kompasAktif) return;
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const izin = await DeviceOrientationEvent.requestPermission();
      if (izin !== 'granted') return alert('Izin sensor ditolak.');
    }
    const ev = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
    window.addEventListener(ev, onOrientasi, true);
    kompasAktif = true;
    $('#btnKompas').textContent = 'Kompas Aktif ✓';
  } catch {
    alert('Sensor kompas tidak tersedia di perangkat ini. Gunakan sudut derajat di atas dengan kompas lain.');
  }
});

/* =========================================================
   ADZAN OTOMATIS (Subuh memakai suara berbeda)
   ========================================================= */
const audioBiasa = $('#audioAdzan');
const audioSubuh = $('#audioAdzanSubuh');
let adzanAktif = store.get('adzanAktif') === true;
let audioSiap = false;
let ctxAudio = null;
let hariAktif = new Date().toDateString();
const sudahAdzan = new Set();

function perbaruiTombolAdzan() {
  const b = $('#btnAdzan');
  b.textContent = adzanAktif ? '🔔 Adzan: Aktif' : '🔕 Adzan: Mati';
  b.classList.toggle('on', adzanAktif);
}

// Browser hanya mengizinkan suara setelah pengguna mengklik/mengetuk sesuatu
async function bukaKunciAudio() {
  try {
    if (!ctxAudio) ctxAudio = new (window.AudioContext || window.webkitAudioContext)();
    if (ctxAudio.state === 'suspended') await ctxAudio.resume();
  } catch {}
  if (audioSiap) return;
  for (const a of [audioBiasa, audioSubuh]) {
    try {
      a.muted = true;
      await a.play();
      a.pause();
      a.currentTime = 0;
    } catch {}
    a.muted = false;
  }
  audioSiap = true;
}

// Nada cadangan kalau semua file mp3 tidak ditemukan
function bipCadangan() {
  if (!ctxAudio) return;
  [0, 0.6, 1.2].forEach(t => {
    const o = ctxAudio.createOscillator();
    const g = ctxAudio.createGain();
    o.frequency.value = 660;
    g.gain.value = 0.2;
    o.connect(g); g.connect(ctxAudio.destination);
    o.start(ctxAudio.currentTime + t);
    o.stop(ctxAudio.currentTime + t + 0.4);
  });
}

async function mainkan(el) {
  el.currentTime = 0;
  await el.play();
}

async function bunyiAdzan(nama, subuh = false) {
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(`Waktu ${nama} telah tiba`, { body: `Untuk wilayah ${lokasi.nama} dan sekitarnya` });
    }
  } catch {}

  hentikanAdzan();
  $('#btnStopAdzan').hidden = false;

  // Subuh: coba adzan-subuh.mp3, kalau gagal pakai adzan.mp3, kalau gagal lagi pakai bip
  const urutan = subuh ? [audioSubuh, audioBiasa] : [audioBiasa];
  for (const el of urutan) {
    try { await mainkan(el); return; } catch {}
  }
  bipCadangan();
  setTimeout(() => { $('#btnStopAdzan').hidden = true; }, 2000);
}

function hentikanAdzan() {
  [audioBiasa, audioSubuh].forEach(a => { a.pause(); a.currentTime = 0; });
  $('#btnStopAdzan').hidden = true;
}
[audioBiasa, audioSubuh].forEach(a =>
  a.addEventListener('ended', () => { $('#btnStopAdzan').hidden = true; }));

// Cek tiap detik apakah waktu sholat sudah masuk
function cekAdzan() {
  const sekarang = new Date();

  // Ganti hari → muat ulang jadwal
  if (sekarang.toDateString() !== hariAktif) {
    hariAktif = sekarang.toDateString();
    sudahAdzan.clear();
    muatJadwal();
    return;
  }
  if (!adzanAktif || !jadwalHariIni) return;

  for (const [k, n] of NAMA_SHOLAT) {
    if (k === 'Sunrise') continue; // terbit bukan waktu sholat wajib
    const selisih = sekarang - waktuKeDate(bersih(jadwalHariIni[k]));
    if (selisih >= 0 && selisih < 60000 && !sudahAdzan.has(k)) {
      sudahAdzan.add(k);
      bunyiAdzan(n, k === 'Fajr');   // Fajr = Subuh → suara berbeda
    }
  }
}
setInterval(cekAdzan, 1000);

$('#btnAdzan').addEventListener('click', async () => {
  adzanAktif = !adzanAktif;
  store.set('adzanAktif', adzanAktif);
  perbaruiTombolAdzan();
  if (adzanAktif) {
    await bukaKunciAudio();
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  } else {
    hentikanAdzan();
  }
});

$('#btnTesAdzan').addEventListener('click', async () => {
  await bukaKunciAudio();
  bunyiAdzan('Tes', false);
});

$('#btnTesSubuh').addEventListener('click', async () => {
  await bukaKunciAudio();
  bunyiAdzan('Subuh (tes)', true);
});

$('#btnStopAdzan').addEventListener('click', hentikanAdzan);

// Kalau adzan sebelumnya aktif, buka kunci audio lagi pada klik pertama setelah halaman dibuka
document.addEventListener('click', () => { if (adzanAktif) bukaKunciAudio(); }, { once: true });

perbaruiTombolAdzan();

/* =========================================================
   JURNAL SHOLAT (dengan menu dropdown)
   ========================================================= */
const SHOLAT_WAJIB = [['Fajr', 'Subuh'], ['Dhuhr', 'Dzuhur'], ['Asr', 'Ashar'], ['Maghrib', 'Maghrib'], ['Isha', 'Isya']];
const STATUS_SHOLAT = [['jamaah', 'Berjamaah'], ['sendiri', 'Sendiri'], ['qadha', 'Qadha']];
const IKON_STATUS = { jamaah: '🕌', sendiri: '🙂', qadha: '⏳' };
const NAMA_STATUS = { jamaah: 'Berjamaah', sendiri: 'Sendiri', qadha: 'Qadha' };

let jurnal = store.get('jurnal') || {};
let tglJurnal = new Date();
tglJurnal.setHours(0, 0, 0, 0);

const kunciTgl = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hariIniJ = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const simpanJurnal = () => store.set('jurnal', jurnal);
const skorHari = key => SHOLAT_WAJIB.filter(([k]) => (jurnal[key] || {})[k]).length;

function hitungStreak() {
  const d = hariIniJ();
  if (skorHari(kunciTgl(d)) < 5) d.setDate(d.getDate() - 1); // hari ini belum lengkap → mulai dari kemarin
  let n = 0;
  while (skorHari(kunciTgl(d)) === 5) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

function renderJurnal() {
  const key = kunciTgl(tglJurnal);
  const data = jurnal[key] || {};
  const hariIni = hariIniJ();
  const adalahHariIni = tglJurnal.getTime() === hariIni.getTime();

  // Header tanggal
  const label = tglJurnal.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
  $('#jTanggal').textContent = adalahHariIni ? `Hari ini • ${label}` : label;
  $('#jNext').disabled = adalahHariIni;

  // Progress
  const skor = skorHari(key);
  $('#jProgress').textContent = `${skor} / 5 sholat`;
  $('#jBarIsi').style.width = (skor / 5 * 100) + '%';

  // Daftar sholat (dengan menu dropdown)
  $('#jList').innerHTML = SHOLAT_WAJIB.map(([k, nama]) => {
    const waktu = (adalahHariIni && jadwalHariIni) ? bersih(jadwalHariIni[k]) : '';
    const st = data[k];
    return `
      <li class="j-row ${st ? 'selesai' : ''}">
        <div class="j-head">
          <div class="j-nama"><b>${nama}</b><small>${waktu}</small></div>
          <div class="j-dd">
            <button class="j-pilih ${st || ''}">${st ? IKON_STATUS[st] + ' ' + NAMA_STATUS[st] : 'Pilih status'} <span>▾</span></button>
            <div class="j-menu" hidden>
              ${STATUS_SHOLAT.map(([s, n]) =>
                `<button class="j-item ${st === s ? 'aktif' : ''}" data-k="${k}" data-s="${s}">
                   <span>${IKON_STATUS[s]} ${n}</span>${st === s ? '<i>✓</i>' : ''}
                 </button>`).join('')}
              ${st ? `<button class="j-item hapus" data-k="${k}" data-s="">✖ Hapus</button>` : ''}
            </div>
          </div>
        </div>
      </li>`;
  }).join('');

  // Catatan (jangan timpa kalau sedang diketik)
  if (document.activeElement !== $('#jCatatan')) $('#jCatatan').value = data.catatan || '';

  // Statistik
  $('#jStreak').textContent = hitungStreak();
  let total = 0;
  const hariMinggu = [];
  for (let i = 6; i >= 0; i--) {
    const d = hariIniJ(); d.setDate(d.getDate() - i);
    const s = skorHari(kunciTgl(d));
    total += s;
    hariMinggu.push({ d, s });
  }
  $('#jTotal').textContent = total;

  // Grafik 7 hari
  $('#jMinggu').innerHTML = hariMinggu.map(({ d, s }) => `
    <div class="j-hari ${s === 5 ? 'penuh' : ''} ${d.getTime() === tglJurnal.getTime() ? 'pilih' : ''}" data-tgl="${kunciTgl(d)}">
      <div class="kolom" style="height:${Math.max(6, s / 5 * 100)}%"></div>
      <small>${d.toLocaleDateString('id-ID', { weekday: 'short' })}</small>
    </div>`).join('');
}

// Menu dropdown status sholat
function tutupMenuJurnal() {
  $$('.j-menu').forEach(m => { m.hidden = true; });
  $$('.j-row.buka').forEach(r => r.classList.remove('buka'));
}

$('#jList').addEventListener('click', e => {
  const pilih = e.target.closest('.j-pilih');
  const item = e.target.closest('.j-item');

  if (pilih) {                                  // buka / tutup menu
    const menu = pilih.nextElementSibling;
    const mauBuka = menu.hidden;
    tutupMenuJurnal();
    if (mauBuka) {
      menu.hidden = false;
      pilih.closest('.j-row').classList.add('buka');
    }
    return;
  }

  if (item) {                                   // pilih status
    const key = kunciTgl(tglJurnal);
    jurnal[key] = jurnal[key] || {};
    jurnal[key][item.dataset.k] = item.dataset.s || null;
    simpanJurnal();
    renderJurnal();
  }
});

// Klik di luar menu → menu tertutup
document.addEventListener('click', e => {
  if (!e.target.closest('.j-dd')) tutupMenuJurnal();
});

// Catatan harian
$('#jCatatan').addEventListener('input', e => {
  const key = kunciTgl(tglJurnal);
  jurnal[key] = jurnal[key] || {};
  jurnal[key].catatan = e.target.value;
  simpanJurnal();
});

// Pindah hari
$('#jPrev').addEventListener('click', () => { tglJurnal.setDate(tglJurnal.getDate() - 1); renderJurnal(); });
$('#jNext').addEventListener('click', () => {
  if (tglJurnal < hariIniJ()) { tglJurnal.setDate(tglJurnal.getDate() + 1); renderJurnal(); }
});

// Klik kolom grafik → buka hari itu
$('#jMinggu').addEventListener('click', e => {
  const el = e.target.closest('.j-hari');
  if (!el) return;
  const [y, m, d] = el.dataset.tgl.split('-').map(Number);
  tglJurnal = new Date(y, m - 1, d);
  renderJurnal();
});

/* =========================================================
   INISIALISASI (harus di paling bawah)
   ========================================================= */
renderDoa('harian');
muatSurat();
renderJurnal();
mulaiLokasi();
if (!store.get('lokasi')) ambilLokasi(); // minta izin lokasi saat pertama kali

/* =========================================================
   TEMA TERANG / GELAP
   ========================================================= */
const TEMA = [
  { id: 'auto',  label: '🌓 Otomatis' },
  { id: 'light', label: '☀️ Terang' },
  { id: 'dark',  label: '🌙 Gelap' }
];
let temaAktif = store.get('tema') || 'auto';

function terapkanTema() {
  const root = document.documentElement;
  if (temaAktif === 'auto') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', temaAktif);

  $('#btnTema').textContent = TEMA.find(t => t.id === temaAktif).label;

  // Warna bar browser di HP
  const gelapSistem = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const gelap = temaAktif === 'dark' || (temaAktif === 'auto' && gelapSistem);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', gelap ? '#0c1615' : '#0f766e');
}

$('#btnTema').addEventListener('click', () => {
  const i = TEMA.findIndex(t => t.id === temaAktif);
  temaAktif = TEMA[(i + 1) % TEMA.length].id;
  store.set('tema', temaAktif);
  terapkanTema();
});

terapkanTema();