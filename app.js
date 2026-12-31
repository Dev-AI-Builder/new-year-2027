(() => {
  'use strict';

  /* ==========================================================================
     Configuration & Message Presets
     ========================================================================== */

  const KNOWN_REPO_BASES = new Set(['new-year-2027', 'happy-new-year-2027']);
  const RESERVED_SLUGS = new Set(['index.html', '404.html', 'favicon.svg', 'style.css', 'app.js', 'og-preview.jpg']);

  const MESSAGE_PRESETS = [
    'May the year ahead bring quiet peace, unexpected joy, and the courage to chase everything that lights you up.',
    'Wishing you twelve months filled with laughter, bright memories, good health, and celebrations worth remembering.',
    'Here is to new horizons, bold dreams, and the clarity to turn every fresh morning of 2027 into something meaningful.',
    'Wishing you a joyful, peaceful, and radiant New Year 2027!'
  ];

  /* ==========================================================================
     Base Path & Clean URL Routing
     Supports both root (<user>.github.io/<name>) and project repo
     (<user>.github.io/new-year-2027/<name>), plus ?to= and #Name links.
     ========================================================================== */

  function detectBasePath() {
    const { hostname, pathname } = window.location;
    const segments = pathname.split('/').filter(Boolean);
    if (hostname.endsWith('.github.io') && segments.length > 0 && KNOWN_REPO_BASES.has(segments[0].toLowerCase())) {
      return `/${segments[0]}/`;
    }
    return '/';
  }

  const BASE_PATH = detectBasePath();
  const BASE_ORIGIN_URL = `${window.location.origin}${BASE_PATH}`;

  function cleanDisplayName(raw) {
    if (!raw) return '';
    return raw.replace(/\s+/g, ' ').trim().slice(0, 60);
  }

  function decodeSlugToName(slug) {
    if (!slug) return '';
    try {
      const decoded = decodeURIComponent(slug.replace(/\+/g, ' '));
      return cleanDisplayName(decoded.replace(/[-_]+/g, ' '));
    } catch {
      return cleanDisplayName(slug.replace(/[-_]+/g, ' '));
    }
  }

  function encodeNameToSlug(name) {
    const cleaned = cleanDisplayName(name);
    if (!cleaned) return '';
    // Keep Unicode letters/numbers & readable separators; spaces become hyphens
    const hyphenated = cleaned.replace(/\s+/g, '-');
    return hyphenated
      .split('')
      .map((ch) => (/[A-Za-z0-9\-._~']/.test(ch) ? ch : encodeURIComponent(ch)))
      .join('');
  }

  function parseInitialState() {
    const params = new URLSearchParams(window.location.search);
    let recipient = '';
    let sender = cleanDisplayName(params.get('from') || '');
    let messageIndex = 0;
    let customMessage = '';

    const rawMsg = params.get('msg');
    if (rawMsg !== null) {
      if (/^[0-3]$/.test(rawMsg)) {
        messageIndex = Number(rawMsg);
      } else {
        customMessage = rawMsg.trim().slice(0, 240);
      }
    }

    // 1. Check redirect path passed by 404.html (?__p=/Name)
    const redirectedPath = params.get('__p');
    if (redirectedPath) {
      const rawSlug = redirectedPath.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
      if (rawSlug && !RESERVED_SLUGS.has(rawSlug.toLowerCase())) {
        recipient = decodeSlugToName(rawSlug);
      }
      // Restore clean query params (if any) and put /<name> back in the address bar
      const cleanParams = new URLSearchParams(params);
      cleanParams.delete('__p');
      const cleanSearch = cleanParams.toString();
      const restoredUrl = `${BASE_PATH}${encodeNameToSlug(decodeSlugToName(rawSlug))}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
      try {
        window.history.replaceState(null, '', restoredUrl);
      } catch {
        // Ignore history restriction on unusual origins (e.g. file://)
      }
    }

    // 2. Direct path segment (works on SPA dev servers and after replaceState)
    if (!recipient && window.location.protocol !== 'file:') {
      const relative = window.location.pathname.startsWith(BASE_PATH)
        ? window.location.pathname.slice(BASE_PATH.length)
        : '';
      const pathSeg = relative.replace(/^\/+|\/+$/g, '').split('/')[0] || '';
      if (pathSeg && !RESERVED_SLUGS.has(pathSeg.toLowerCase())) {
        recipient = decodeSlugToName(pathSeg);
      }
    }

    // 3. Query params (?to=Name or ?name=Name)
    if (!recipient) {
      recipient = cleanDisplayName(params.get('to') || params.get('name') || '');
    }

    // 4. Hash fragment (#Name)
    if (!recipient && window.location.hash.length > 1) {
      const hashText = window.location.hash.slice(1);
      if (!hashText.includes('=') && !hashText.startsWith('editor')) {
        recipient = decodeSlugToName(hashText);
      }
    }

    return {
      recipient,
      sender,
      messageIndex,
      message: customMessage || MESSAGE_PRESETS[messageIndex]
    };
  }

  function buildShareUrl({ recipient, sender, message, messageIndex, format }) {
    const cleanedName = cleanDisplayName(recipient);
    const cleanedSender = cleanDisplayName(sender);
    const cleanedMessage = (message || '').trim();
    const isDefaultPreset = cleanedMessage === MESSAGE_PRESETS[0] || cleanedMessage === '';
    const presetIdx = MESSAGE_PRESETS.indexOf(cleanedMessage);

    const extra = new URLSearchParams();
    if (cleanedSender) extra.set('from', cleanedSender);
    if (!isDefaultPreset) {
      if (presetIdx >= 0) {
        extra.set('msg', String(presetIdx));
      } else if (cleanedMessage) {
        extra.set('msg', cleanedMessage);
      }
    } else if (messageIndex > 0) {
      extra.set('msg', String(messageIndex));
    }

    if (format === 'query') {
      const qp = new URLSearchParams();
      if (cleanedName) qp.set('to', cleanedName);
      extra.forEach((v, k) => qp.set(k, v));
      const qs = qp.toString();
      return `${BASE_ORIGIN_URL}${qs ? `?${qs}` : ''}`;
    }

    // Clean path URL: https://<host>/<base><Name>
    const slug = encodeNameToSlug(cleanedName);
    const qs = extra.toString();
    return `${BASE_ORIGIN_URL}${slug}${qs ? `?${qs}` : ''}`;
  }

  /* ==========================================================================
     DOM References & Application State
     ========================================================================== */

  const state = {
    ...parseInitialState(),
    format: 'path'
  };

  const els = {
    brandLink: document.getElementById('brand-link'),
    eyebrow: document.getElementById('greeting-eyebrow'),
    recipientDisplay: document.getElementById('recipient-display'),
    messageDisplay: document.getElementById('message-display'),
    senderDisplay: document.getElementById('sender-display'),
    countdownPanel: document.getElementById('countdown-panel'),
    celebrationNote: document.getElementById('celebration-note'),
    cdDays: document.getElementById('cd-days'),
    cdHours: document.getElementById('cd-hours'),
    cdMinutes: document.getElementById('cd-minutes'),
    cdSeconds: document.getElementById('cd-seconds'),
    toggleMotionBtn: document.getElementById('toggle-motion-btn'),
    toggleMotionLabel: document.getElementById('toggle-motion-label'),
    launchBurstBtn: document.getElementById('launch-burst-btn'),
    skyHint: document.getElementById('sky-hint'),

    editorDialog: document.getElementById('editor-dialog'),
    previewName: document.getElementById('preview-name'),
    previewMessage: document.getElementById('preview-message'),
    previewSender: document.getElementById('preview-sender'),
    recipientInput: document.getElementById('recipient-input'),
    senderInput: document.getElementById('sender-input'),
    messageInput: document.getElementById('message-input'),
    presetChips: [...document.querySelectorAll('.preset-chip')],
    fmtPathBtn: document.getElementById('fmt-path-btn'),
    fmtQueryBtn: document.getElementById('fmt-query-btn'),
    shareUrlOutput: document.getElementById('share-url-output'),
    urlFormatHint: document.getElementById('url-format-hint'),
    applyPreviewBtn: document.getElementById('apply-preview-btn'),
    whatsappShareLink: document.getElementById('whatsapp-share-link'),
    nativeShareBtn: document.getElementById('native-share-btn'),

    batchNamesInput: document.getElementById('batch-names-input'),
    batchCount: document.getElementById('batch-count'),
    batchCopyBuffer: document.getElementById('batch-copy-buffer'),
    batchList: document.getElementById('batch-list')
  };

  if (els.brandLink) {
    els.brandLink.href = BASE_PATH;
  }

  /* ==========================================================================
     Render Hero Greeting
     ========================================================================== */

  function renderHero(data) {
    const hasName = Boolean(cleanDisplayName(data.recipient));
    if (hasName) {
      els.recipientDisplay.textContent = cleanDisplayName(data.recipient);
      document.title = `Happy New Year 2027, ${cleanDisplayName(data.recipient)}!`;
    } else {
      els.recipientDisplay.textContent = '2027';
      document.title = 'Happy New Year 2027';
    }

    els.messageDisplay.textContent = data.message || MESSAGE_PRESETS[0];

    const senderClean = cleanDisplayName(data.sender);
    if (senderClean) {
      els.senderDisplay.textContent = `— With warmth, from ${senderClean}`;
      els.senderDisplay.hidden = false;
    } else {
      els.senderDisplay.hidden = true;
    }
  }

  renderHero(state);

  /* ==========================================================================
     Live 2027 Countdown
     ========================================================================== */

  const TARGET_TIME = new Date(2027, 0, 1, 0, 0, 0).getTime();
  let midnightTriggered = false;

  function pad2(n) {
    return String(Math.max(0, n)).padStart(2, '0');
  }

  function updateCountdown() {
    const diff = TARGET_TIME - Date.now();
    if (diff <= 0) {
      els.countdownPanel.hidden = true;
      els.celebrationNote.hidden = false;
      els.eyebrow.textContent = 'WELCOME TO 2027';
      if (!midnightTriggered) {
        midnightTriggered = true;
        if (fireworks) fireworks.launchVolley(5);
      }
      return;
    }

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    els.cdDays.textContent = pad2(days);
    els.cdHours.textContent = pad2(hours);
    els.cdMinutes.textContent = pad2(minutes);
    els.cdSeconds.textContent = pad2(seconds);
  }

  /* ==========================================================================
     Copy Button Pattern (Modern Web Guidance: copy-button)
     Uses Invoker Commands (--copy) with graceful click fallback,
     Async Clipboard API + legacy fallback, and accessible live status tip.
     ========================================================================== */

  const copyTimers = new WeakMap();
  let lastAnnouncement = '';

  function legacyCopy(text) {
    const previousFocus = document.activeElement;
    const field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', '');
    field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field);
    field.select();
    try {
      return document.execCommand('copy');
    } finally {
      field.remove();
      previousFocus?.focus({ preventScroll: true });
    }
  }

  function reportCopy(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(copyTimers.get(button));
    button.removeAttribute('data-copied');
    button.removeAttribute('data-failed');

    let message = ok ? 'Copied' : 'Copy failed';
    if (message === lastAnnouncement) message += '\u00A0';
    lastAnnouncement = message;

    if (tip) tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    if (tip) requestAnimationFrame(() => { tip.textContent = message; });

    copyTimers.set(button, setTimeout(() => {
      button.removeAttribute('data-copied');
      button.removeAttribute('data-failed');
      if (tip) tip.textContent = '';
    }, 2000));
  }

  async function performCopy(button, text) {
    if (!text) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else if (!legacyCopy(text)) {
        throw new Error('Clipboard unavailable');
      }
      reportCopy(button, true);
    } catch {
      try {
        if (legacyCopy(text)) {
          reportCopy(button, true);
          return;
        }
      } catch {
        // fall through to failure report
      }
      reportCopy(button, false);
    }
  }

  function handleCopyCommand(button, target) {
    const text = target.matches('input, textarea') ? target.value : target.innerText.trim();
    performCopy(button, text);
  }

  // Register exactly one path (native CommandEvent or fallback click listener)
  if ('CommandEvent' in window) {
    document.addEventListener('command', (event) => {
      if (event.command === '--copy') {
        handleCopyCommand(event.source, event.target);
      }
    }, true);
  } else {
    document.addEventListener('click', (event) => {
      if (event.defaultPrevented) return;
      const modalTrigger = event.target.closest('button[command="show-modal"][commandfor]');
      if (modalTrigger) {
        const dlg = document.getElementById(modalTrigger.getAttribute('commandfor'));
        if (dlg && typeof dlg.showModal === 'function') dlg.showModal();
        return;
      }
      const copyBtn = event.target.closest('button[command="--copy"][commandfor]');
      if (copyBtn) {
        const target = document.getElementById(copyBtn.getAttribute('commandfor'));
        if (target) handleCopyCommand(copyBtn, target);
      }
    });
  }

  /* ==========================================================================
     Native <dialog closedby="any"> Light-Dismiss Fallback
     ========================================================================== */

  if (els.editorDialog && !('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    els.editorDialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e, els.editorDialog);
    });
    els.editorDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e, els.editorDialog)) {
        els.editorDialog.close();
      }
    });
  }

  /* ==========================================================================
     Auto Link Editor Logic
     ========================================================================== */

  function syncEditorFromState() {
    els.recipientInput.value = state.recipient;
    els.senderInput.value = state.sender;
    els.messageInput.value = state.message;
    updatePresetChips();
    updateEditorOutputs();
  }

  function updatePresetChips() {
    const current = els.messageInput.value.trim();
    els.presetChips.forEach((chip) => {
      const idx = Number(chip.dataset.preset);
      chip.setAttribute('aria-pressed', String(current === MESSAGE_PRESETS[idx]));
    });
  }

  function updateEditorOutputs() {
    const draft = {
      recipient: els.recipientInput.value,
      sender: els.senderInput.value,
      message: els.messageInput.value.trim() || MESSAGE_PRESETS[0],
      messageIndex: Math.max(0, MESSAGE_PRESETS.indexOf(els.messageInput.value.trim())),
      format: state.format
    };

    const nameClean = cleanDisplayName(draft.recipient);
    const senderClean = cleanDisplayName(draft.sender);

    els.previewName.textContent = nameClean || 'Friend';
    els.previewMessage.textContent = draft.message;
    if (senderClean) {
      els.previewSender.textContent = `— With warmth, from ${senderClean}`;
      els.previewSender.hidden = false;
    } else {
      els.previewSender.hidden = true;
    }

    const generatedUrl = buildShareUrl(draft);
    els.shareUrlOutput.value = generatedUrl;

    // Update format toggle state & helper hint
    els.fmtPathBtn.setAttribute('aria-pressed', String(state.format === 'path'));
    els.fmtQueryBtn.setAttribute('aria-pressed', String(state.format === 'query'));

    const greetingIntro = nameClean
      ? `Happy New Year 2027, ${nameClean}! I made a special wish page for you:`
      : 'Happy New Year 2027! Open this greeting card I made for you:';
    const waText = `${greetingIntro}\n${generatedUrl}`;
    els.whatsappShareLink.href = `https://wa.me/?text=${encodeURIComponent(waText)}`;

    updateBatchLinks();
  }

  function updateBatchLinks() {
    const rawLines = els.batchNamesInput.value.split(/\r?\n/);
    const names = rawLines.map(cleanDisplayName).filter(Boolean);

    els.batchCount.textContent = `${names.length} ${names.length === 1 ? 'link' : 'links'} ready`;

    const allLines = [];
    const items = names.map((name) => {
      const url = buildShareUrl({
        recipient: name,
        sender: els.senderInput.value,
        message: els.messageInput.value.trim() || MESSAGE_PRESETS[0],
        messageIndex: Math.max(0, MESSAGE_PRESETS.indexOf(els.messageInput.value.trim())),
        format: state.format
      });
      allLines.push(`${name}: ${url}`);

      const li = document.createElement('li');
      li.className = 'batch-item';

      const meta = document.createElement('div');
      meta.className = 'batch-item-meta';

      const nameEl = document.createElement('span');
      nameEl.className = 'batch-item-name';
      nameEl.textContent = name;

      const urlEl = document.createElement('span');
      urlEl.className = 'batch-item-url';
      urlEl.textContent = url;

      meta.append(nameEl, urlEl);

      const copyWrap = document.createElement('span');
      copyWrap.className = 'copy-wrap';

      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn btn-subtle btn-sm batch-copy-btn copy-button';
      copyBtn.textContent = 'Copy';
      copyBtn.setAttribute('aria-label', `Copy link for ${name}`);
      copyBtn.addEventListener('click', () => performCopy(copyBtn, url));

      const tip = document.createElement('span');
      tip.className = 'copy-tip';
      tip.setAttribute('role', 'status');

      copyWrap.append(copyBtn, tip);
      li.append(meta, copyWrap);
      return li;
    });

    els.batchCopyBuffer.value = allLines.join('\n');
    els.batchList.replaceChildren(...items);
  }

  // Wire up Auto Editor inputs
  els.recipientInput.addEventListener('input', updateEditorOutputs);
  els.senderInput.addEventListener('input', updateEditorOutputs);
  els.messageInput.addEventListener('input', () => {
    updatePresetChips();
    updateEditorOutputs();
  });
  els.batchNamesInput.addEventListener('input', updateBatchLinks);

  els.presetChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const idx = Number(chip.dataset.preset);
      els.messageInput.value = MESSAGE_PRESETS[idx];
      updatePresetChips();
      updateEditorOutputs();
    });
  });

  els.fmtPathBtn.addEventListener('click', () => {
    state.format = 'path';
    updateEditorOutputs();
  });

  els.fmtQueryBtn.addEventListener('click', () => {
    state.format = 'query';
    updateEditorOutputs();
  });

  els.applyPreviewBtn.addEventListener('click', () => {
    state.recipient = cleanDisplayName(els.recipientInput.value);
    state.sender = cleanDisplayName(els.senderInput.value);
    state.message = els.messageInput.value.trim() || MESSAGE_PRESETS[0];
    renderHero(state);

    const previewUrl = buildShareUrl({
      ...state,
      messageIndex: Math.max(0, MESSAGE_PRESETS.indexOf(state.message))
    });
    if (window.location.protocol !== 'file:') {
      try {
        const parsed = new URL(previewUrl);
        window.history.replaceState(null, '', `${parsed.pathname}${parsed.search}`);
      } catch {
        // Ignore invalid history update
      }
    }
    els.editorDialog.close();
    if (fireworks) fireworks.launchVolley(3);
  });

  // Enable Web Share API button where supported
  if (typeof navigator.share === 'function') {
    els.nativeShareBtn.hidden = false;
    els.nativeShareBtn.addEventListener('click', async () => {
      const nameClean = cleanDisplayName(els.recipientInput.value);
      const url = els.shareUrlOutput.value;
      try {
        await navigator.share({
          title: nameClean ? `Happy New Year 2027, ${nameClean}!` : 'Happy New Year 2027',
          text: nameClean
            ? `A personalized New Year 2027 greeting for ${nameClean}`
            : 'Wishing you a joyful New Year 2027!',
          url
        });
      } catch {
        // User canceled share sheet
      }
    });
  }

  // Ensure returnValue is reset cleanly on close
  els.editorDialog.addEventListener('close', () => {
    els.editorDialog.returnValue = '';
  });

  syncEditorFromState();

  /* ==========================================================================
     Interactive Champagne Fireworks Canvas Engine
     Physically inspired bursts with willow trails, twinkling stars,
     gentle ambient bokeh, and full reduced-motion + Pause/Play support.
     ========================================================================== */

  class FireworksSky {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = 0;
      this.height = 0;
      this.stars = [];
      this.shells = [];
      this.particles = [];
      this.rafId = null;
      this.lastTime = 0;
      this.autoTimer = 0;
      this.prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.running = !this.prefersReduced;

      // Curated champagne, pearl, rose-gold, amber & soft teal palette (no purple/violet)
      this.palettes = [
        ['#fff8ea', '#f5d996', '#e6c373'],
        ['#fff4e0', '#f4b6a6', '#e6c373'],
        ['#fff8ee', '#f6a94e', '#d68c45'],
        ['#f4fafc', '#a9dce3', '#f2d99d']
      ];

      this.resize();
      window.addEventListener('resize', () => this.resize());

      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      mq.addEventListener('change', (e) => {
        this.prefersReduced = e.matches;
        if (e.matches && this.running) {
          this.pause();
          updateMotionButton();
        }
      });

      canvas.addEventListener('pointerdown', (e) => {
        const rect = canvas.getBoundingClientRect();
        this.launchTo(e.clientX - rect.left, e.clientY - rect.top);
        if (!this.running) this.ensureBurstLoop();
      });

      this.drawStaticSky();
      if (this.running) {
        this.start();
        // Tasteful welcoming opening burst
        setTimeout(() => { if (this.running) this.launchVolley(2); }, 350);
      }
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.createStars();
      if (!this.running) this.drawStaticSky();
    }

    createStars() {
      const count = Math.min(95, Math.max(40, Math.floor((this.width * this.height) / 14000)));
      this.stars = Array.from({ length: count }, () => ({
        x: Math.random() * this.width,
        y: Math.random() * (this.height * 0.78),
        r: Math.random() * 1.35 + 0.35,
        baseAlpha: Math.random() * 0.45 + 0.22,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: Math.random() * 1.2 + 0.4
      }));
    }

    drawStars(timeSec) {
      const { ctx } = this;
      for (const s of this.stars) {
        const twinkle = this.running
          ? 0.72 + 0.28 * Math.sin(timeSec * s.twinkleSpeed + s.twinklePhase)
          : 1;
        ctx.fillStyle = `rgba(255, 245, 224, ${s.baseAlpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawStaticSky() {
      this.ctx.clearRect(0, 0, this.width, this.height);
      this.drawStars(0);
    }

    launchTo(targetX, targetY) {
      const startX = this.width * (0.2 + Math.random() * 0.6);
      const startY = this.height + 8;
      const dx = targetX - startX;
      const dy = targetY - startY;
      const duration = 0.62 + Math.random() * 0.25;
      const gravity = 280;
      const palette = this.palettes[Math.floor(Math.random() * this.palettes.length)];

      this.shells.push({
        x: startX,
        y: startY,
        vx: dx / duration,
        vy: (dy - 0.5 * gravity * duration * duration) / duration,
        life: 0,
        maxLife: duration,
        palette,
        trail: []
      });
    }

    launchRandom() {
      const marginX = this.width * 0.1;
      const x = marginX + Math.random() * (this.width - marginX * 2);
      const y = this.height * (0.14 + Math.random() * 0.34);
      this.launchTo(x, y);
    }

    launchVolley(count = 3) {
      for (let i = 0; i < count; i++) {
        setTimeout(() => {
          this.launchRandom();
          if (!this.running) this.ensureBurstLoop();
        }, i * 190);
      }
    }

    explode(x, y, palette) {
      const isWillow = Math.random() < 0.42;
      const count = isWillow ? 64 : 52;
      const baseSpeed = isWillow ? 135 : 175;

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const speed = baseSpeed * (0.48 + Math.random() * 0.62);
        const color = palette[Math.floor(Math.random() * palette.length)];
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1,
          decay: isWillow ? 0.48 + Math.random() * 0.25 : 0.72 + Math.random() * 0.38,
          size: isWillow ? 1.9 : 2.1,
          gravity: isWillow ? 92 : 128,
          drag: isWillow ? 0.968 : 0.958,
          color,
          history: []
        });
      }

      // Soft inner core bloom
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        alpha: 0.55,
        decay: 2.1,
        size: 56,
        gravity: 0,
        drag: 1,
        color: palette[0],
        isGlow: true,
        history: []
      });
    }

    step(timestamp) {
      if (!this.lastTime) this.lastTime = timestamp;
      const dt = Math.min(0.05, (timestamp - this.lastTime) / 1000);
      this.lastTime = timestamp;
      const timeSec = timestamp / 1000;

      const { ctx } = this;
      // Clear cleanly so the rich CSS radial sky gradient shines through
      ctx.clearRect(0, 0, this.width, this.height);
      this.drawStars(timeSec);

      if (this.running) {
        this.autoTimer += dt;
        if (this.autoTimer > 1.85 + Math.random() * 1.1) {
          this.autoTimer = 0;
          this.launchRandom();
          if (Math.random() < 0.32) {
            setTimeout(() => { if (this.running) this.launchRandom(); }, 280);
          }
        }
      }

      // Update & draw rising shells
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const sh = this.shells[i];
        sh.trail.push({ x: sh.x, y: sh.y });
        if (sh.trail.length > 7) sh.trail.shift();

        sh.life += dt;
        sh.vy += 280 * dt;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;

        // Draw rising ember trail
        ctx.beginPath();
        for (let t = 0; t < sh.trail.length; t++) {
          const p = sh.trail[t];
          if (t === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = 'rgba(245, 217, 150, 0.52)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        ctx.fillStyle = '#fff8ea';
        ctx.beginPath();
        ctx.arc(sh.x, sh.y, 2, 0, Math.PI * 2);
        ctx.fill();

        if (sh.life >= sh.maxLife) {
          this.explode(sh.x, sh.y, sh.palette);
          this.shells.splice(i, 1);
        }
      }

      // Update & draw burst sparks
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        if (p.isGlow) {
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
          grad.addColorStop(0, `rgba(255, 244, 212, ${p.alpha * 0.48})`);
          grad.addColorStop(1, 'rgba(255, 244, 212, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          p.alpha -= p.decay * dt;
          if (p.alpha <= 0) this.particles.splice(i, 1);
          continue;
        }

        p.history.push({ x: p.x, y: p.y });
        if (p.history.length > 5) p.history.shift();

        const dragFactor = Math.pow(p.drag, dt * 60);
        p.vx *= dragFactor;
        p.vy = p.vy * dragFactor + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= p.decay * dt;

        if (p.alpha <= 0) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        if (p.history.length > 1) {
          ctx.beginPath();
          ctx.moveTo(p.history[0].x, p.history[0].y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.72;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      if (this.running || this.shells.length > 0 || this.particles.length > 0) {
        this.rafId = requestAnimationFrame((ts) => this.step(ts));
      } else {
        this.rafId = null;
        this.lastTime = 0;
        this.drawStaticSky();
      }
    }

    ensureBurstLoop() {
      if (this.rafId === null) {
        this.lastTime = 0;
        this.rafId = requestAnimationFrame((ts) => this.step(ts));
      }
    }

    start() {
      this.running = true;
      this.autoTimer = 0.6;
      this.ensureBurstLoop();
    }

    pause() {
      this.running = false;
      if (this.rafId !== null && this.shells.length === 0 && this.particles.length === 0) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
        this.lastTime = 0;
        this.drawStaticSky();
      }
    }
  }

  const fireworksCanvas = document.getElementById('fireworks-canvas');
  const fireworks = fireworksCanvas ? new FireworksSky(fireworksCanvas) : null;

  function updateMotionButton() {
    if (!fireworks) return;
    const isPaused = !fireworks.running;
    els.toggleMotionBtn.setAttribute('data-paused', String(isPaused));
    els.toggleMotionLabel.textContent = isPaused ? 'Play' : 'Pause';
    els.toggleMotionBtn.setAttribute(
      'aria-label',
      isPaused ? 'Play fireworks animation' : 'Pause fireworks animation'
    );
  }

  updateMotionButton();

  els.toggleMotionBtn.addEventListener('click', () => {
    if (!fireworks) return;
    if (fireworks.running) {
      fireworks.pause();
    } else {
      fireworks.start();
      fireworks.launchVolley(2);
    }
    updateMotionButton();
  });

  els.launchBurstBtn.addEventListener('click', () => {
    if (!fireworks) return;
    fireworks.launchVolley(4);
  });

  // Start countdown timer after fireworks is initialized
  updateCountdown();
  setInterval(updateCountdown, 1000);
})();
