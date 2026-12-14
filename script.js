/*
 * Student Free Tools Hub — eight everyday tools, zero backend.
 * CGPA/SGPA calculator + marks-needed planner · CGPA <-> percentage
 * converter · Percentage calculator · Attendance calculator ·
 * QR generator · Password generator (WebCrypto) · EMI calculator ·
 * Word counter. Inputs persist in localStorage (never passwords,
 * never word text beyond your own browser). QR images come from
 * api.qrserver.com.
 */
(function () {
  'use strict';

  var STORAGE_KEY = 'studentFreeToolsV1';

  function $(id) { return document.getElementById(id); }

  function loadStore() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var p = raw ? JSON.parse(raw) : {};
      return {
        cgpa: p.cgpa || null,
        attendance: p.attendance || null,
        emi: p.emi || null,
        pwOpts: p.pwOpts || null,
        convert: p.convert || null,
        planner: p.planner || null,
        percent: p.percent || null,
        wordText: typeof p.wordText === 'string' ? p.wordText : ''
      };
    } catch (e) {
      return { cgpa: null, attendance: null, emi: null, pwOpts: null, convert: null, planner: null, percent: null, wordText: '' };
    }
  }

  var store = loadStore();

  function saveStore() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(store)); } catch (e) { /* private mode */ }
  }

  var toastTimer = null;
  function showToast(message) {
    var toast = $('toast');
    toast.textContent = message;
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }

  function copyText(text, message) {
    function done() { showToast(message || 'Copied to clipboard.'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ignore */ }
    ta.remove();
  }

  function fmtMoney(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  /* ---------------- tabs ---------------- */

  var activeTool = 'cgpa';
  document.querySelectorAll('.tool-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      activeTool = tab.getAttribute('data-tool');
      document.querySelectorAll('.tool-tab').forEach(function (t) {
        t.classList.toggle('active', t === tab);
      });
      document.querySelectorAll('.tool-panel').forEach(function (panel) {
        panel.hidden = panel.id !== 'panel-' + activeTool;
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });

  /* ================================================================
     CGPA / SGPA calculator
     ================================================================ */

  var GRADE_SCALE = [
    { min: 90, letter: 'O', points: 10 },
    { min: 80, letter: 'A+', points: 9 },
    { min: 70, letter: 'A', points: 8 },
    { min: 60, letter: 'B+', points: 7 },
    { min: 50, letter: 'B', points: 6 },
    { min: 40, letter: 'C', points: 5 },
    { min: 0, letter: 'F', points: 0 }
  ];

  function marksToGrade(marks) {
    for (var i = 0; i < GRADE_SCALE.length; i++) {
      if (marks >= GRADE_SCALE[i].min) return GRADE_SCALE[i];
    }
    return GRADE_SCALE[GRADE_SCALE.length - 1];
  }

  function pointsToLetter(gp) {
    if (gp >= 9.5) return 'O';
    if (gp >= 8.5) return 'A+';
    if (gp >= 7.5) return 'A';
    if (gp >= 6.5) return 'B+';
    if (gp >= 5.5) return 'B';
    if (gp >= 4.5) return 'C';
    if (gp >= 4) return 'P';
    return 'F';
  }

  var cgpaState = store.cgpa || {
    mode: 'marks',
    rows: [
      { name: 'Mathematics', credits: 4, score: 85 },
      { name: 'Physics', credits: 4, score: 72 },
      { name: 'Computer Science', credits: 3, score: 91 },
      { name: 'English', credits: 2, score: 64 }
    ],
    prevCredits: 0,
    prevCgpa: 0
  };

  function saveCgpa() {
    store.cgpa = cgpaState;
    saveStore();
  }

  function renderSubjectRows() {
    var wrap = $('subjectRows');
    wrap.innerHTML = '';
    cgpaState.rows.forEach(function (row, idx) {
      var div = document.createElement('div');
      div.className = 'subject-row';

      var nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.value = row.name || '';
      nameInput.placeholder = 'Subject name';
      nameInput.setAttribute('aria-label', 'Subject name');
      nameInput.addEventListener('input', function () {
        cgpaState.rows[idx].name = nameInput.value;
        saveCgpa();
      });

      var creditInput = document.createElement('input');
      creditInput.type = 'number';
      creditInput.min = '0';
      creditInput.step = '0.5';
      creditInput.value = row.credits;
      creditInput.setAttribute('aria-label', 'Credits');
      creditInput.addEventListener('input', function () {
        cgpaState.rows[idx].credits = parseFloat(creditInput.value);
        saveCgpa();
        calculateCgpa();
      });

      var scoreInput = document.createElement('input');
      scoreInput.type = 'number';
      scoreInput.step = cgpaState.mode === 'marks' ? '1' : '0.1';
      scoreInput.min = '0';
      scoreInput.max = cgpaState.mode === 'marks' ? '100' : '10';
      scoreInput.value = row.score;
      scoreInput.setAttribute('aria-label', cgpaState.mode === 'marks' ? 'Marks out of 100' : 'Grade points out of 10');
      scoreInput.addEventListener('input', function () {
        cgpaState.rows[idx].score = parseFloat(scoreInput.value);
        saveCgpa();
        calculateCgpa();
      });

      var badge = document.createElement('span');
      badge.className = 'grade-badge';
      badge.setAttribute('data-grade-for', idx);

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'row-remove';
      remove.textContent = '✕';
      remove.setAttribute('aria-label', 'Remove subject');
      remove.addEventListener('click', function () {
        if (cgpaState.rows.length <= 1) {
          showToast('Keep at least one subject.');
          return;
        }
        cgpaState.rows.splice(idx, 1);
        saveCgpa();
        renderSubjectRows();
        calculateCgpa();
      });

      div.appendChild(nameInput);
      div.appendChild(creditInput);
      div.appendChild(scoreInput);
      div.appendChild(badge);
      div.appendChild(remove);
      wrap.appendChild(div);
    });
    $('scoreHead').textContent = cgpaState.mode === 'marks' ? 'Marks /100' : 'Grade points /10';
    $('modeMarksBtn').classList.toggle('active', cgpaState.mode === 'marks');
    $('modeGpBtn').classList.toggle('active', cgpaState.mode === 'gp');
  }

  function calculateCgpa() {
    var err = $('cgpaError');
    err.hidden = true;
    var totalCredits = 0;
    var weighted = 0;
    var valid = true;
    var invalidMsg = '';

    cgpaState.rows.forEach(function (row, idx) {
      var credits = Number(row.credits);
      var score = Number(row.score);
      var badge = document.querySelector('[data-grade-for="' + idx + '"]');
      var gp = NaN;
      var letter = '—';

      if (!Number.isFinite(credits) || credits <= 0) {
        valid = false;
        invalidMsg = 'Credits must be greater than 0 for every subject.';
      } else if (cgpaState.mode === 'marks') {
        if (!Number.isFinite(score) || score < 0 || score > 100) {
          valid = false;
          invalidMsg = 'Marks must be between 0 and 100.';
        } else {
          var g = marksToGrade(score);
          gp = g.points;
          letter = g.letter;
        }
      } else {
        if (!Number.isFinite(score) || score < 0 || score > 10) {
          valid = false;
          invalidMsg = 'Grade points must be between 0 and 10.';
        } else {
          gp = score;
          letter = pointsToLetter(score);
        }
      }

      if (badge) {
        badge.textContent = letter;
        badge.classList.toggle('bad', letter === 'F');
      }
      if (Number.isFinite(gp) && Number.isFinite(credits) && credits > 0) {
        weighted += credits * gp;
        totalCredits += credits;
      }
    });

    var sgpaEl = $('sgpaValue');
    var cgpaEl = $('cgpaValue');

    if (!valid || totalCredits <= 0) {
      sgpaEl.textContent = '—';
      cgpaEl.textContent = '—';
      $('sgpaSub').textContent = '';
      if (invalidMsg) {
        err.textContent = invalidMsg;
        err.hidden = false;
      }
      return (cgpaState.lastSgpa = null);
    }

    var sgpa = weighted / totalCredits;
    sgpaEl.textContent = sgpa.toFixed(2);
    $('sgpaSub').textContent = totalCredits + ' credits this semester';

    var prevCredits = Number(cgpaState.prevCredits) || 0;
    var prevCgpa = Number(cgpaState.prevCgpa) || 0;
    if (prevCredits > 0 && prevCgpa >= 0 && prevCgpa <= 10 && prevCgpa > 0) {
      var overall = (sgpa * totalCredits + prevCgpa * prevCredits) / (totalCredits + prevCredits);
      cgpaEl.textContent = overall.toFixed(2);
      $('cgpaSub').textContent = 'with ' + prevCredits + ' completed credits';
    } else {
      cgpaEl.textContent = sgpa.toFixed(2);
      $('cgpaSub').textContent = 'same as SGPA — add previous semesters to see overall';
    }
    var result = sgpa.toFixed(2);
    cgpaState.lastSgpa = result;
    return result;
  }

  $('addSubjectBtn').addEventListener('click', function () {
    cgpaState.rows.push({ name: '', credits: 3, score: cgpaState.mode === 'marks' ? 75 : 7.5 });
    saveCgpa();
    renderSubjectRows();
    calculateCgpa();
  });

  $('sampleSubjectsBtn').addEventListener('click', function () {
    cgpaState.mode = 'marks';
    cgpaState.rows = [
      { name: 'Mathematics', credits: 4, score: 85 },
      { name: 'Physics', credits: 4, score: 72 },
      { name: 'Computer Science', credits: 3, score: 91 },
      { name: 'English', credits: 2, score: 64 }
    ];
    saveCgpa();
    renderSubjectRows();
    calculateCgpa();
    showToast('Example subjects loaded.');
  });

  function setCgpaMode(mode) {
    if (cgpaState.mode === mode) return;
    cgpaState.rows = cgpaState.rows.map(function (row) {
      var s = Number(row.score);
      if (!Number.isFinite(s)) return row;
      var converted = mode === 'gp' ? marksToGrade(s).points : Math.round(s * 10);
      return { name: row.name, credits: row.credits, score: converted };
    });
    cgpaState.mode = mode;
    saveCgpa();
    renderSubjectRows();
    calculateCgpa();
  }
  $('modeMarksBtn').addEventListener('click', function () { setCgpaMode('marks'); });
  $('modeGpBtn').addEventListener('click', function () { setCgpaMode('gp'); });

  $('prevCredits').addEventListener('input', function (e) {
    cgpaState.prevCredits = parseFloat(e.target.value);
    saveCgpa();
    calculateCgpa();
  });
  $('prevCgpa').addEventListener('input', function (e) {
    cgpaState.prevCgpa = parseFloat(e.target.value);
    saveCgpa();
    calculateCgpa();
  });

  /* ================================================================
     Attendance calculator
     ================================================================ */

  var attState = store.attendance || { attended: 68, total: 80, target: 75 };

  function calculateAttendance() {
    var attended = Number($('attAttended').value);
    var total = Number($('attTotal').value);
    var target = Number($('attTarget').value);
    store.attendance = { attended: attended, total: total, target: target };
    saveStore();

    var pctEl = $('attPercent');
    var statusEl = $('attStatus');
    var needEl = $('attNeed');
    var skipEl = $('attSkip');

    if (!Number.isFinite(attended) || !Number.isFinite(total) || total <= 0 || attended < 0 || attended > total ||
        !Number.isFinite(target) || target <= 0 || target > 100) {
      pctEl.textContent = '—';
      statusEl.textContent = 'Check your numbers.';
      needEl.textContent = '—';
      skipEl.textContent = '—';
      $('attNeedSub').textContent = '';
      $('attSkipSub').textContent = '';
      return null;
    }

    var pct = (attended / total) * 100;
    var targetFrac = target / 100;
    pctEl.textContent = pct.toFixed(1) + '%';
    var meets = pct >= target;
    statusEl.innerHTML = meets
      ? '<span class="safe">At or above your ' + target + '% target ✓</span>'
      : '<span class="danger">Below your ' + target + '% target</span>';

    // Classes to attend consecutively to reach target: (a+x)/(t+x) >= p
    var needLabel = $('attNeedLabel');
    if (meets) {
      needLabel.textContent = 'Attend next to reach target';
      needEl.textContent = '0';
      $('attNeedSub').textContent = 'already there — nice!';
    } else if (target >= 100) {
      needLabel.textContent = 'Attend next to reach target';
      needEl.textContent = '∞';
      $('attNeedSub').textContent = '100% needs a perfect record from now on';
    } else {
      var need = Math.ceil((targetFrac * total - attended) / (1 - targetFrac));
      needLabel.textContent = 'Attend next to reach target';
      needEl.textContent = need;
      $('attNeedSub').textContent = need === 1 ? '1 class in a row' : need + ' classes in a row';
    }

    // Classes one can miss and stay >= target: a/(t+x) >= p  =>  x <= a/p - t
    var canMiss = Math.max(0, Math.floor(attended / targetFrac - total));
    skipEl.textContent = canMiss;
    $('attSkipSub').textContent = canMiss === 1 ? 'class safely' : 'classes safely';

    return pct;
  }

  ['attAttended', 'attTotal', 'attTarget'].forEach(function (id) {
    $(id).addEventListener('input', calculateAttendance);
  });

  /* ================================================================
     QR generator
     ================================================================ */

  var qrState = store.qr || { text: '', size: '512', color: '#111827', margin: '10' };
  var currentQrUrl = '';

  function qrImageUrl() {
    var text = $('qrText').value.trim();
    if (!text) return '';
    var size = $('qrSize').value;
    var color = $('qrColor').value.replace('#', '');
    var margin = $('qrMargin').value;
    return 'https://api.qrserver.com/v1/create-qr-code/?size=' + size + 'x' + size +
      '&margin=' + margin + '&color=' + color + '&data=' + encodeURIComponent(text);
  }

  function generateQr() {
    var url = qrImageUrl();
    var preview = $('qrPreview');
    if (!url) {
      preview.innerHTML = '<p class="muted">Type some text or a URL first.</p>';
      $('qrDownloadBtn').disabled = true;
      currentQrUrl = '';
      return;
    }
    preview.innerHTML = '';
    var img = document.createElement('img');
    img.src = url;
    img.alt = 'Generated QR code';
    img.width = 260;
    img.height = 260;
    var caption = document.createElement('p');
    caption.className = 'muted';
    caption.textContent = $('qrText').value.trim();
    preview.appendChild(img);
    preview.appendChild(caption);
    currentQrUrl = url;
    $('qrDownloadBtn').disabled = false;
    store.qr = {
      text: $('qrText').value,
      size: $('qrSize').value,
      color: $('qrColor').value,
      margin: $('qrMargin').value
    };
    saveStore();
  }

  $('qrGenerateBtn').addEventListener('click', generateQr);
  $('qrText').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') generateQr();
  });
  $('qrDownloadBtn').addEventListener('click', function () {
    if (!currentQrUrl) return;
    fetch(currentQrUrl)
      .then(function (r) { return r.blob(); })
      .then(function (blob) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'qr-code.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        showToast('QR code downloaded.');
      })
      .catch(function () {
        window.open(currentQrUrl, '_blank');
      });
  });

  /* ================================================================
     Password generator
     ================================================================ */

  var pwState = store.pwOpts || { length: 16, upper: true, lower: true, digits: true, symbols: true, excludeAmbiguous: false };

  function pwPool() {
    var pool = '';
    if (pwState.lower) pool += 'abcdefghijklmnopqrstuvwxyz';
    if (pwState.upper) pool += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    if (pwState.digits) pool += '0123456789';
    if (pwState.symbols) pool += '!@#$%^&*()-_=+[]{};:,.<>?';
    if (pwState.excludeAmbiguous) pool = pool.replace(/[lI1O0]/g, '');
    return pool;
  }

  function generatePassword() {
    var pool = pwPool();
    var out = $('pwOutput');
    var fill = $('pwStrengthFill');
    var text = $('pwStrengthText');
    if (!pool) {
      out.value = '';
      fill.style.width = '0%';
      text.textContent = 'Select at least one character type.';
      return '';
    }
    var len = Math.max(8, Math.min(64, Number(pwState.length) || 16));
    var arr = new Uint32Array(len);
    window.crypto.getRandomValues(arr);
    var limit = Math.floor(4294967296 / pool.length) * pool.length;
    var chars = [];
    var i = 0;
    while (chars.length < len) {
      var n = arr[i % arr.length];
      i++;
      if (n < limit) chars.push(pool[n % pool.length]);
      if (i % arr.length === 0) window.crypto.getRandomValues(arr);
    }
    var password = chars.join('');
    out.value = password;

    var bits = Math.round(len * Math.log2(pool.length));
    var pct = Math.min(100, Math.max(8, (bits / 128) * 100));
    fill.style.width = pct + '%';
    fill.style.background = bits < 45 ? '#e11d48' : bits < 70 ? '#f59e0b' : bits < 100 ? '#84cc16' : '#059669';
    text.textContent = '~' + bits + ' bits of entropy' +
      (bits >= 100 ? ' — excellent against brute force.' : bits >= 70 ? ' — good strength.' : bits >= 45 ? ' — okay, longer is better.' : ' — weak, make it longer.');
    return password;
  }

  function syncPwControls() {
    $('pwLength').value = pwState.length;
    $('pwLengthVal').textContent = pwState.length;
    $('pwUpper').checked = !!pwState.upper;
    $('pwLower').checked = !!pwState.lower;
    $('pwDigits').checked = !!pwState.digits;
    $('pwSymbols').checked = !!pwState.symbols;
    $('pwAmbiguous').checked = !!pwState.excludeAmbiguous;
  }

  function savePwOpts() {
    pwState = {
      length: Number($('pwLength').value),
      upper: $('pwUpper').checked,
      lower: $('pwLower').checked,
      digits: $('pwDigits').checked,
      symbols: $('pwSymbols').checked,
      excludeAmbiguous: $('pwAmbiguous').checked
    };
    store.pwOpts = pwState;
    saveStore();
    $('pwLengthVal').textContent = pwState.length;
  }

  $('pwLength').addEventListener('input', savePwOpts);
  ['pwUpper', 'pwLower', 'pwDigits', 'pwSymbols', 'pwAmbiguous'].forEach(function (id) {
    $(id).addEventListener('change', savePwOpts);
  });
  $('pwGenerateBtn').addEventListener('click', function () {
    savePwOpts();
    if (generatePassword()) showToast('New password generated.');
  });
  $('pwCopyBtn').addEventListener('click', function () {
    var v = $('pwOutput').value;
    if (v) copyText(v, 'Password copied.');
    else showToast('Generate a password first.');
  });

  /* ================================================================
     EMI calculator
     ================================================================ */

  var emiState = store.emi || { amount: 500000, rate: 9.5, years: 5 };

  function fmtMoney(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function drawEmiDonut(principal, interest) {
    var canvas = $('emiDonut');
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var size = 170;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    var ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, size, size);

    var total = principal + interest;
    var cx = size / 2, cy = size / 2, r = size * 0.36;
    ctx.lineWidth = r * 0.42;

    // interest arc (rose) starting at top
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (total > 0 ? (interest / total) * Math.PI * 2 : 0));
    ctx.strokeStyle = '#e11d48';
    ctx.stroke();

    // principal arc (sky) continuing
    var startA = -Math.PI / 2 + (total > 0 ? (interest / total) * Math.PI * 2 : 0);
    ctx.beginPath();
    ctx.arc(cx, cy, r, startA, startA + (total > 0 ? (principal / total) * Math.PI * 2 : 0));
    ctx.strokeStyle = '#0284c7';
    ctx.stroke();

    ctx.fillStyle = '#16324a';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(total > 0 ? '₹' + Math.round(total).toLocaleString('en-IN') : '₹0', cx, cy + 2);
    ctx.font = '11px Arial';
    ctx.fillStyle = '#64808f';
    ctx.fillText('total payable', cx, cy + 20);

    var legend = $('emiLegend');
    legend.innerHTML = '';
    [
      ['Principal', principal, '#0284c7'],
      ['Interest', interest, '#e11d48']
    ].forEach(function (row) {
      var li = document.createElement('li');
      var sw = document.createElement('i');
      sw.className = 'swatch';
      sw.style.background = row[2];
      var label = document.createElement('span');
      label.textContent = row[0];
      var amt = document.createElement('b');
      amt.textContent = fmtMoney(row[1]);
      li.appendChild(sw);
      li.appendChild(label);
      li.appendChild(amt);
      legend.appendChild(li);
    });
  }

  function calculateEmi() {
    var P = Number($('emiAmount').value);
    var annual = Number($('emiRate').value);
    var years = Number($('emiYears').value);
    store.emi = { amount: P, rate: annual, years: years };
    saveStore();

    var monthlyEl = $('emiMonthly');
    if (!Number.isFinite(P) || P <= 0 || !Number.isFinite(annual) || annual < 0 ||
        !Number.isFinite(years) || years <= 0) {
      monthlyEl.textContent = '—';
      $('emiInterest').textContent = '—';
      $('emiTotal').textContent = '—';
      $('emiMonthlySub').textContent = 'Check your inputs.';
      drawEmiDonut(0, 0);
      return null;
    }

    var r = annual / 1200;
    var n = Math.round(years * 12);
    var emi = r === 0 ? P / n : (P * r) / (1 - Math.pow(1 + r, -n));
    var total = emi * n;
    var interest = total - P;

    monthlyEl.textContent = fmtMoney(emi);
    $('emiMonthlySub').textContent = 'per month for ' + n + ' months';
    $('emiInterest').textContent = fmtMoney(interest);
    $('emiTotal').textContent = fmtMoney(total);
    drawEmiDonut(P, interest);
    return emi;
  }

  ['emiAmount', 'emiRate', 'emiYears'].forEach(function (id) {
    $(id).addEventListener('input', calculateEmi);
  });

  /* ================================================================
     Word counter
     ================================================================ */

  var SAMPLE_TEXT = 'The quick brown fox jumps over the lazy dog. ' +
    'Writing every day is the fastest way to improve. ' +
    'Start small, stay consistent, and your words will get sharper with every paragraph you write.';

  function calculateWords() {
    var text = $('wordText').value;
    store.wordText = text;
    saveStore();

    var words = text.trim() ? text.trim().split(/\s+/).filter(Boolean) : [];
    var chars = text.length;
    var charsNoSpaces = text.replace(/\s/g, '').length;
    var sentences = text.trim()
      ? text.split(/[.!?]+/).map(function (s) { return s.trim(); }).filter(Boolean).length
      : 0;
    var paragraphs = text.trim()
      ? text.split(/\n\s*\n/).filter(function (p) { return p.trim(); }).length
      : 0;
    var readingSec = Math.round((words.length / 200) * 60);
    var longest = words.reduce(function (best, w) {
      var clean = w.replace(/[^A-Za-z0-9'-]/g, '');
      return clean.length > best.length ? clean : best;
    }, '');

    $('wsWords').textContent = words.length;
    $('wsChars').textContent = chars;
    $('wsCharsNoSpaces').textContent = charsNoSpaces;
    $('wsSentences').textContent = sentences;
    $('wsParagraphs').textContent = paragraphs;
    $('wsReading').textContent = words.length === 0 ? '0 sec' :
      (readingSec < 60 ? readingSec + ' sec' : (Math.round((readingSec / 60) * 10) / 10) + ' min');
    $('wsAvgSentence').textContent = sentences ? Math.round(words.length / sentences) : 0;
    $('wsLongest').textContent = longest || '—';
  }

  $('wordText').addEventListener('input', calculateWords);
  $('wordSampleBtn').addEventListener('click', function () {
    $('wordText').value = SAMPLE_TEXT;
    calculateWords();
    showToast('Sample text loaded.');
  });
  $('wordClearBtn').addEventListener('click', function () {
    $('wordText').value = '';
    calculateWords();
  });
  $('wordCopyBtn').addEventListener('click', function () {
    if ($('wordText').value) copyText($('wordText').value, 'Text copied.');
    else showToast('Nothing to copy yet.');
  });

  /* ================================================================
     Marks-needed planner (inside CGPA panel)
     Needed SGPA = (Target*(done+sem) - Current*done) / sem
     ================================================================ */

  var plannerState = store.planner || { current: 8.0, target: 8.3, done: 60, sem: 20 };

  function calculatePlanner() {
    var current = Number($('planCurrent').value);
    var target = Number($('planTarget').value);
    var done = Number($('planDoneCredits').value);
    var sem = Number($('planSemCredits').value);
    store.planner = { current: current, target: target, done: done, sem: sem };
    saveStore();

    var sgpaEl = $('planNeededSgpa');
    var marksEl = $('planNeededMarks');
    var valid = Number.isFinite(current) && current >= 0 && current <= 10 &&
      Number.isFinite(target) && target >= 0 && target <= 10 &&
      Number.isFinite(done) && done >= 0 &&
      Number.isFinite(sem) && sem > 0;
    if (!valid) {
      sgpaEl.textContent = '—';
      marksEl.textContent = '—';
      $('planNeededSub').textContent = 'Check your numbers.';
      $('planNeededMarksSub').textContent = 'using CGPA × 9.5 as a rough guide';
      return null;
    }

    var needed = (target * (done + sem) - current * done) / sem;
    if (needed <= 0) {
      sgpaEl.textContent = '0.00';
      $('planNeededSub').textContent = 'Target already secured mathematically';
      marksEl.textContent = '0%';
      $('planNeededMarksSub').textContent = 'nothing needed this semester';
    } else if (needed > 10) {
      var best = (current * done + 10 * sem) / (done + sem);
      sgpaEl.textContent = needed.toFixed(2);
      $('planNeededSub').textContent = 'Not possible — best reachable overall CGPA is ' + best.toFixed(2);
      marksEl.textContent = '—';
      $('planNeededMarksSub').textContent = 'target is out of reach this semester';
    } else {
      sgpaEl.textContent = needed.toFixed(2);
      $('planNeededSub').textContent = pointsToLetter(needed) + ' average grade point needed';
      marksEl.textContent = (needed * 9.5).toFixed(1) + '%';
      $('planNeededMarksSub').textContent = 'approx. average marks (needed SGPA × 9.5)';
    }
    return needed;
  }

  ['planCurrent', 'planTarget', 'planDoneCredits', 'planSemCredits'].forEach(function (id) {
    $(id).addEventListener('input', calculatePlanner);
  });

  /* ================================================================
     CGPA <-> percentage converter
     mult: % = CGPA * 9.5 | vtu: % = (CGPA - 0.75) * 9.5
     ================================================================ */

  var convState = store.convert || { mode: 'cgpa', value: 8.5, formula: 'mult' };
  var lastConvPlain = '';

  function numLabel(n) {
    return String(Math.round(Number(n) * 100) / 100);
  }

  function calculateConverter() {
    var mode = convState.mode;
    var formula = $('convFormula').value;
    convState.formula = formula;
    var v = Number($('convValue').value);
    convState.value = v;
    store.convert = convState;
    saveStore();

    $('convModeCgpaBtn').classList.toggle('active', mode === 'cgpa');
    $('convModePctBtn').classList.toggle('active', mode === 'pct');
    $('convInputLabel').textContent = mode === 'cgpa' ? 'CGPA (0–10)' : 'Percentage (0–100)';
    $('convValue').placeholder = mode === 'cgpa' ? '8.5' : '76';
    $('convResultLabel').textContent = mode === 'cgpa' ? 'Your percentage' : 'Your CGPA';

    var resultEl = $('convResult');
    var subEl = $('convSub');
    lastConvPlain = '';
    $('convShareBtn').href = 'https://wa.me/?text=';

    var inRange = mode === 'cgpa'
      ? (Number.isFinite(v) && v >= 0 && v <= 10)
      : (Number.isFinite(v) && v >= 0 && v <= 100);
    if (!inRange) {
      resultEl.textContent = '—';
      subEl.textContent = mode === 'cgpa' ? 'Enter a CGPA between 0 and 10.' : 'Enter a percentage between 0 and 100.';
      return null;
    }

    var result, formulaText, resultText, plainInput, extra = '';
    if (mode === 'cgpa') {
      plainInput = 'CGPA ' + numLabel(v);
      if (formula === 'vtu') {
        formulaText = 'Percentage = (CGPA − 0.75) × 9.5';
        result = (v - 0.75) * 9.5;
        if (result < 0) {
          resultText = '0.00%';
          resultEl.textContent = resultText;
          subEl.textContent = formulaText + ' — below 0.75 CGPA this formula does not apply.';
          lastConvPlain = plainInput + ' = ' + resultText + ' (' + formulaText + ')';
          $('convShareBtn').href = 'https://wa.me/?text=' + encodeURIComponent('My conversion: ' + lastConvPlain + ' — via Student Free Tools Hub');
          return 0;
        }
      } else {
        formulaText = 'Percentage = CGPA × 9.5';
        result = v * 9.5;
      }
      resultText = result.toFixed(2) + '%';
    } else {
      plainInput = 'Percentage ' + numLabel(v) + '%';
      if (formula === 'vtu') {
        formulaText = 'CGPA = (Percentage ÷ 9.5) + 0.75';
        result = v / 9.5 + 0.75;
      } else {
        formulaText = 'CGPA = Percentage ÷ 9.5';
        result = v / 9.5;
        if (result > 10) extra = ' — above 10, your university may cap it at 10';
      }
      resultText = result.toFixed(2);
    }

    resultEl.textContent = resultText;
    subEl.textContent = formulaText + extra;
    lastConvPlain = plainInput + ' = ' + resultText + ' (' + formulaText + ')';
    $('convShareBtn').href = 'https://wa.me/?text=' + encodeURIComponent('My conversion: ' + lastConvPlain + ' — via Student Free Tools Hub');
    return result;
  }

  $('convModeCgpaBtn').addEventListener('click', function () {
    convState.mode = 'cgpa';
    calculateConverter();
  });
  $('convModePctBtn').addEventListener('click', function () {
    convState.mode = 'pct';
    calculateConverter();
  });
  $('convValue').addEventListener('input', calculateConverter);
  $('convFormula').addEventListener('change', calculateConverter);
  $('convCopyBtn').addEventListener('click', function () {
    if (lastConvPlain) copyText(lastConvPlain, 'Conversion copied.');
    else showToast('Enter a value first.');
  });

  /* ================================================================
     Percentage calculator (marks % + increase/decrease)
     ================================================================ */

  var pctState = store.percent || { obtained: 456, total: 500, old: 400, new: 456 };

  function divisionLabel(p) {
    if (p >= 75) return 'Distinction range';
    if (p >= 60) return 'First division range';
    if (p >= 50) return 'Second division range';
    if (p >= 40) return 'Pass range';
    return 'Below pass range';
  }

  function calculatePercent() {
    var obtained = Number($('pctObtained').value);
    var total = Number($('pctTotal').value);
    var oldV = Number($('chgOld').value);
    var newV = Number($('chgNew').value);
    store.percent = { obtained: obtained, total: total, old: oldV, new: newV };
    saveStore();

    if (Number.isFinite(obtained) && Number.isFinite(total) && total > 0 && obtained >= 0 && obtained <= total) {
      var p = (obtained / total) * 100;
      $('pctValue').textContent = p.toFixed(1) + '%';
      $('pctGradeSub').textContent = divisionLabel(p) + ' (approx.)';
      $('pctFraction').textContent = numLabel(obtained) + ' / ' + numLabel(total);
    } else {
      $('pctValue').textContent = '—';
      $('pctGradeSub').textContent = (Number.isFinite(obtained) && Number.isFinite(total) && obtained > total)
        ? 'Obtained marks cannot be more than total marks.'
        : 'Enter obtained and total marks.';
      $('pctFraction').textContent = '—';
    }

    if (Number.isFinite(oldV) && oldV > 0 && Number.isFinite(newV) && newV >= 0) {
      var change = ((newV - oldV) / oldV) * 100;
      $('chgValue').textContent = (change > 0 ? '+' : '') + change.toFixed(1) + '%';
      $('chgSub').textContent = change > 0
        ? 'increase from ' + numLabel(oldV) + ' to ' + numLabel(newV)
        : (change < 0 ? 'decrease from ' + numLabel(oldV) + ' to ' + numLabel(newV) : 'no change');
    } else {
      $('chgValue').textContent = '—';
      $('chgSub').textContent = 'Old value must be greater than 0.';
    }
  }

  ['pctObtained', 'pctTotal', 'chgOld', 'chgNew'].forEach(function (id) {
    $(id).addEventListener('input', calculatePercent);
  });

  $('pctCopyBtn').addEventListener('click', function () {
    var lines = [];
    if ($('pctValue').textContent !== '—') {
      lines.push('Percentage: ' + $('pctValue').textContent + ' (' + $('pctFraction').textContent + ' marks)');
    }
    if ($('chgValue').textContent !== '—') {
      lines.push('Change: ' + $('chgValue').textContent + ' — ' + $('chgSub').textContent);
    }
    if (lines.length) copyText(lines.join('\n'), 'Results copied.');
    else showToast('Enter values first.');
  });

  /* ---------------- init ---------------- */

  // CGPA
  $('prevCredits').value = cgpaState.prevCredits || '';
  $('prevCgpa').value = cgpaState.prevCgpa || '';
  renderSubjectRows();
  calculateCgpa();

  // Attendance
  $('attAttended').value = attState.attended;
  $('attTotal').value = attState.total;
  $('attTarget').value = attState.target;
  calculateAttendance();

  // QR
  if (qrState.text) $('qrText').value = qrState.text;
  if (qrState.size) $('qrSize').value = qrState.size;
  if (qrState.color) $('qrColor').value = qrState.color;
  if (qrState.margin) $('qrMargin').value = qrState.margin;
  if (qrState.text) generateQr();

  // Password
  syncPwControls();
  generatePassword();

  // EMI
  $('emiAmount').value = emiState.amount;
  $('emiRate').value = emiState.rate;
  $('emiYears').value = emiState.years;
  calculateEmi();

  // Word counter
  if (store.wordText) $('wordText').value = store.wordText;
  calculateWords();

  // Marks-needed planner
  $('planCurrent').value = plannerState.current;
  $('planTarget').value = plannerState.target;
  $('planDoneCredits').value = plannerState.done;
  $('planSemCredits').value = plannerState.sem;
  calculatePlanner();

  // CGPA <-> percentage converter
  $('convValue').value = convState.value;
  $('convFormula').value = convState.formula || 'mult';
  calculateConverter();

  // Percentage calculator
  $('pctObtained').value = pctState.obtained;
  $('pctTotal').value = pctState.total;
  $('chgOld').value = pctState.old;
  $('chgNew').value = pctState.new;
  calculatePercent();

  /* Offline support (PWA): register the service worker over http(s). */
  if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline is a bonus, never fatal */ });
    });
  }

  /* Test/automation hook */
  window.StudentTools = {
    getState: function () {
      return {
        activeTool: activeTool,
        sgpa: cgpaState.lastSgpa || null,
        attendancePercent: $('attPercent').textContent,
        emiMonthly: $('emiMonthly').textContent,
        plannerNeeded: $('planNeededSgpa').textContent,
        plannerSub: $('planNeededSub').textContent,
        convertResult: $('convResult').textContent,
        percentValue: $('pctValue').textContent,
        changeValue: $('chgValue').textContent
      };
    }
  };
})();
