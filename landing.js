(() => {
  'use strict';

  const THEME_KEY = 'incubator-theme';
  const DEFAULT_TELEGRAM = 'https://t.me/nikabargin';
  let activeTelegramUrl = DEFAULT_TELEGRAM;

  /* ========================================================================
     1. DARK MODE TOGGLE (synced with lab.html via localStorage['incubator-theme'])
     ======================================================================== */
  function getSystemScheme() {
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function getStoredScheme() {
    try {
      const value = localStorage.getItem(THEME_KEY);
      return value === 'light' || value === 'dark' ? value : null;
    } catch {
      return null;
    }
  }

  function applyColorScheme(stored) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (stored === 'light' || stored === 'dark') {
      if (meta) meta.setAttribute('content', stored);
      document.documentElement.dataset.theme = stored;
    } else {
      if (meta) meta.setAttribute('content', 'light dark');
      delete document.documentElement.dataset.theme;
    }
  }

  function initThemeToggle() {
    applyColorScheme(getStoredScheme());

    const toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const stored = getStoredScheme();
        const system = getSystemScheme();
        const rendered = stored || system;
        const target = rendered === 'dark' ? 'light' : 'dark';

        if (target === system) {
          try {
            localStorage.removeItem(THEME_KEY);
          } catch {}
          applyColorScheme(null);
        } else {
          try {
            localStorage.setItem(THEME_KEY, target);
          } catch {}
          applyColorScheme(target);
        }
      });
    }

    window.addEventListener('storage', (event) => {
      if (event.key === THEME_KEY) {
        const next = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
        applyColorScheme(next);
      }
    });
  }

  /* ========================================================================
     2. HELPERS
     ======================================================================== */
  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && value !== undefined && value !== null) {
      el.textContent = String(value);
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeExternalUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return null;
    try {
      const parsed = new URL(raw.trim());
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.href;
      }
    } catch {}
    return null;
  }

  function normalizeAssetPath(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return './assets/avatar.jpg';
    const clean = raw.trim();
    if (clean.startsWith('./') || clean.startsWith('/')) return clean;
    return './' + clean;
  }

  /* ========================================================================
     3. PUBLIC DATA LOADING & HYDRATION (zero-dependency, file:// & http:// safe)
     ======================================================================== */
  async function loadPublicData() {
    if (window.__PRODLABS_PUBLIC__ && typeof window.__PRODLABS_PUBLIC__ === 'object') {
      return window.__PRODLABS_PUBLIC__;
    }
    const protocol = window.location && window.location.protocol;
    if (protocol === 'http:' || protocol === 'https:') {
      try {
        const response = await fetch('./data/projects.public.json', { cache: 'no-store' });
        if (response.ok) {
          return await response.json();
        }
      } catch {}
    }
    return null;
  }

  function hydrateHeroAndProofs(data) {
    const meta = data.meta || {};
    const counts = meta.counts || {};
    const lock = meta.tripleLock || {};
    const network = data.network || {};

    if (network.contact && safeExternalUrl(network.contact.telegram)) {
      activeTelegramUrl = safeExternalUrl(network.contact.telegram);
    }

    const btcBlock = lock.btcBlockHeight ? `#${lock.btcBlockHeight}` : '#977917';
    const shaShort = lock.snapshotSha256Short || '41f5b79a…4a53';
    const tsaProvider = lock.rfc3161Provider || 'FreeTSA';
    const total = Number.isFinite(counts.total) ? counts.total : 34;
    const stack = Number.isFinite(counts.stack) ? counts.stack : 14;
    const momentum = Number.isFinite(counts.momentum) ? counts.momentum : 3;
    const stealth = Number.isFinite(counts.stealth) ? counts.stealth : 23;

    setText(
      'hero-status-text',
      `Сеть активна · LAB #01 кипит сейчас · Тройной замок BTC ${btcBlock}`
    );
    setText('stat-total', total);
    setText('stat-active', `${stack} + ${momentum}`);
    setText('stat-stealth', stealth);
    setText('stat-btc', btcBlock);

    const stampEl = document.getElementById('hero-lock-stamp');
    if (stampEl) {
      stampEl.textContent = '';
      stampEl.append(
        el('span', '', `SSH ed25519 · ${tsaProvider} · BTC ${btcBlock}`),
        el('span', 'hash-chip', shaShort)
      );
    }

    document.querySelectorAll('[data-bind-btc-ticker]').forEach((node) => {
      node.textContent = `ТРОЙНОЙ ЗАМОК BTC ${btcBlock}`;
    });

    setText('concept-lock-badge', `BTC ${btcBlock}`);
    setText('concept-lock-proof', `Подтверждён блок ${btcBlock} · SHA-256: ${shaShort}`);
    setText('process-lock-title', `Bitcoin блок ${btcBlock}`);
    setText('process-lock-meta', `SSH ed25519 · RFC 3161 ${tsaProvider} · SHA-256 ${shaShort}`);
    setText('footer-lock-line', `Тройной замок · SSH ed25519 · RFC 3161 ${tsaProvider} · Bitcoin блок ${btcBlock}`);
    setText('footer-hash-line', `SHA-256: ${shaShort}`);
    setText('showcase-all-link', `Вся витрина Lab #01 (${total}) →`);

    // Hero live pulse feed (strictly publicText)
    const feedEl = document.getElementById('hero-pulse-feed');
    if (feedEl && Array.isArray(network.livePulse) && network.livePulse.length > 0) {
      const items = network.livePulse.slice(0, 3);
      feedEl.textContent = '';
      for (const item of items) {
        const li = el('li', 'pulse-feed-item');
        li.append(
          el('span', 'pulse-feed-tag mono', item.tag || 'Пульс'),
          el('p', '', item.publicText || item.text || '')
        );
        feedEl.append(li);
      }
    }
  }

  function hydrateLabsGrid(data) {
    const grid = document.getElementById('labs-grid');
    const nodes = data.network && Array.isArray(data.network.nodes) ? data.network.nodes : null;
    if (!grid || !nodes || nodes.length === 0) return;

    const counts = (data.meta && data.meta.counts) || {};
    const lock = (data.meta && data.meta.tripleLock) || {};
    const btcBlock = lock.btcBlockHeight ? `#${lock.btcBlockHeight}` : '#977917';
    const profileBio =
      (data.profile && data.profile.bio) ||
      'Собираю странные, своеобразные и полезные продукты: от headless e-commerce и каталогов до игр и AI-инструментов.';

    grid.textContent = '';

    for (const node of nodes) {
      const isActive = node.status === 'active' && !node.isStub;
      const card = el('article', `lab-card ${isActive ? 'lab-card--active' : 'lab-card--stub'} reveal`);

      // Header
      const header = el('div', 'lab-card-header');
      header.append(el('span', 'lab-code mono', node.code || 'LAB'));

      const statusBadge = el(
        'span',
        `lab-status ${isActive ? 'lab-status--live' : 'lab-status--stub'} mono`
      );
      const dot = el('span', isActive ? 'pulse-dot pulse-dot--sm' : 'stub-dot');
      dot.setAttribute('aria-hidden', 'true');
      statusBadge.append(dot, document.createTextNode(isActive ? (node.statusLabel || 'Кипит сейчас') : 'Скоро в сети'));
      header.append(statusBadge);
      card.append(header);

      // Identity
      const identity = el('div', 'lab-card-identity');
      if (isActive && node.photo) {
        const frame = el('figure', 'lab-avatar-frame');
        const img = document.createElement('img');
        img.src = normalizeAssetPath(node.photo);
        img.alt = node.photoAlt || `Портрет ${node.name}`;
        img.width = 96;
        img.height = 96;
        img.style.objectPosition = node.photoPosition || '46% 45%';
        frame.append(img);
        identity.append(frame);
      } else {
        const monogram = el('div', 'lab-monogram');
        monogram.setAttribute('aria-hidden', 'true');
        const initial = (node.name || '?').trim().charAt(0).toUpperCase();
        monogram.append(el('span', '', initial));
        identity.append(monogram);
      }

      const info = document.createElement('div');
      info.append(
        el('h3', 'lab-name', node.name || 'Узел'),
        el('p', 'lab-handle mono', node.handle || (isActive ? '@nikabargin' : 'скоро в сети')),
        el('p', 'lab-role', node.role || 'Билдер сети')
      );
      identity.append(info);
      card.append(identity);

      // Description
      const descText = isActive
        ? profileBio
        : node.stubNote ||
          'Личная лаборатория со своим визуальным языком, фишками и живой витриной готовится к выходу в сеть Ready Labs.';
      card.append(el('p', 'lab-desc', descText));

      // Specialties tags
      if (Array.isArray(node.specialties) && node.specialties.length > 0) {
        const ul = el('ul', 'tag-list');
        ul.setAttribute('role', 'list');
        for (const tag of node.specialties.slice(0, 4)) {
          ul.append(el('li', '', tag));
        }
        card.append(ul);
      }

      // Live metrics OR honest stub blueprint box
      if (isActive) {
        const dl = el('dl', 'lab-metrics mono');
        dl.setAttribute('aria-label', `Показатели ${node.code || 'лаборатории'}`);
        const metrics = [
          ['Всего', counts.total ?? 34],
          ['В стеке', counts.stack ?? 14],
          ['Разгон', counts.momentum ?? 3],
          ['Стелс', counts.stealth ?? 23],
        ];
        for (const [label, val] of metrics) {
          const wrap = document.createElement('div');
          wrap.append(el('dt', '', label), el('dd', 'tabular', val));
          dl.append(wrap);
        }
        card.append(dl);
      } else {
        const schematic = el('div', 'lab-stub-schematic mono');
        schematic.append(el('span', '', 'СТАТУС: ЗАГЛУШКА · МАНИФЕСТ ГОТОВИТСЯ'));
        card.append(schematic);
      }

      // Footer
      const footer = el('div', 'lab-card-footer');
      if (isActive) {
        footer.append(el('span', 'lab-proof mono', `Тройной замок · BTC ${btcBlock}`));
        const link = el('a', 'lab-card-cta');
        link.href = node.labUrl || './lab.html#lab';
        link.append(document.createTextNode('Открыть лабораторию '));
        const arrow = el('span', '', '→');
        arrow.setAttribute('aria-hidden', 'true');
        link.append(arrow);
        footer.append(link);
      } else {
        footer.append(el('span', 'lab-proof mono', 'Слот зарезервирован'));
        const btn = el('button', 'lab-stub-action', 'Позвать в связку →');
        btn.type = 'button';
        btn.setAttribute('command', 'show-modal');
        btn.setAttribute('commandfor', 'brief-dialog');
        btn.dataset.openBrief = '';
        btn.dataset.briefPreset = 'Сложный R&D / инструмент';
        btn.dataset.briefTrack = `Связка с участием узла ${node.name} (${node.code})`;
        footer.append(btn);
      }
      card.append(footer);

      grid.append(card);
    }
  }

  function hydrateShowcase(data) {
    const grid = document.getElementById('showcase-grid');
    const projects = Array.isArray(data.projects) ? data.projects : null;
    if (!grid || !projects || projects.length === 0) return;

    const lock = (data.meta && data.meta.tripleLock) || {};
    const btcBlock = lock.btcBlockHeight ? `#${lock.btcBlockHeight}` : '#977917';

    // Select 4 flagship public projects strictly from public feed
    const preferredPublicIds = [
      'bbr-shop',
      'albom-kozh',
      'generator-igr-pod-zadachu',
      'sait-kastoma',
    ];
    const selectedPublic = [];
    for (const id of preferredPublicIds) {
      const match = projects.find((p) => p.id === id && p.visibility === 'public');
      if (match) selectedPublic.push(match);
    }
    if (selectedPublic.length < 4) {
      for (const p of projects) {
        if (
          p.visibility === 'public' &&
          !p.isPlaceholder &&
          !selectedPublic.includes(p)
        ) {
          selectedPublic.push(p);
          if (selectedPublic.length >= 4) break;
        }
      }
    }

    // Select 1 demonstrative stealth project (strictly codename + publicTeaser, NEVER private names)
    const stealthCard =
      projects.find((p) => p.visibility === 'stealth' && p.codename === 'Project Zeta') ||
      projects.find((p) => p.visibility === 'stealth');

    const cards = [...selectedPublic.slice(0, 4)];
    if (stealthCard) cards.push(stealthCard);

    if (cards.length === 0) return;
    grid.textContent = '';

    for (const project of cards) {
      const isStealth = project.visibility === 'stealth';
      const isMomentum = project.status === 'momentum';
      const article = el(
        'article',
        `project-card${isStealth ? ' project-card--stealth' : ''} reveal`
      );

      // Top bar
      const top = el('div', 'project-card-top mono');
      const badgeClass = isStealth
        ? 'project-badge project-badge--stealth'
        : isMomentum
          ? 'project-badge project-badge--momentum'
          : 'project-badge project-badge--stack';
      const badgeLabel = isStealth
        ? 'Стелс-режим · Запечатано'
        : isMomentum
          ? 'В разгоне · Приоритет'
          : project.repoUrl
            ? 'Запущен · Open-Source'
            : 'Запущен · Стек';
      top.append(
        el('span', badgeClass, badgeLabel),
        el('span', 'project-num', project.number ? `#${project.number}` : '')
      );
      article.append(top);

      // Title & summary (strict privacy guard: stealth uses ONLY codename + publicTeaser)
      const displayTitle = isStealth
        ? (project.codename || 'Stealth Project')
        : (project.title || project.codename || 'Проект');
      const displayBody = isStealth
        ? (project.publicTeaser || 'Название и механики скрыты в клиентском Стелс-сейфе под Тройным замком.')
        : (project.summary || project.publicTeaser || '');

      article.append(el('h3', '', displayTitle), el('p', '', displayBody));

      if (isStealth) {
        const lockRow = el('div', 'stealth-lock-row mono');
        lockRow.append(
          el('span', '', `AES-256-GCM · BTC ${btcBlock}`),
          el('span', '', 'Только владелец / NDA')
        );
        article.append(lockRow);
      } else {
        const foot = el('div', 'project-card-foot');
        const tagsSource =
          Array.isArray(project.highlights) && project.highlights.length > 0
            ? project.highlights.slice(0, 3)
            : Array.isArray(project.tags)
              ? project.tags.slice(0, 3)
              : [];

        if (tagsSource.length > 0) {
          const ul = el('ul', 'tag-list');
          ul.setAttribute('role', 'list');
          for (const item of tagsSource) {
            ul.append(el('li', '', item));
          }
          foot.append(ul);
        }

        const safeUrl = safeExternalUrl(project.liveUrl);
        if (safeUrl) {
          const link = el('a', 'project-live-link');
          link.href = safeUrl;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          const host = new URL(safeUrl).host.replace(/^www\./, '');
          link.textContent = `${host} ↗`;
          foot.append(link);
        }
        article.append(foot);
      }

      grid.append(article);
    }
  }

  /* ========================================================================
     4. NATIVE <dialog closedby="any"> BRIEF BUILDER + FALLBACKS
     ======================================================================== */
  let supportsDisplayTransitionCache;
  function canTransitionDisplay() {
    if (supportsDisplayTransitionCache !== undefined) return supportsDisplayTransitionCache;
    if (!window.CSS || !window.CSS.supports || !window.CSS.supports('transition-behavior', 'allow-discrete') || !document.body) {
      return false;
    }
    const probe = document.createElement('div');
    probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = 'none';
    supportsDisplayTransitionCache = getComputedStyle(probe).display === 'block';
    probe.remove();
    return supportsDisplayTransitionCache;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS && window.CSS.supports && window.CSS.supports('overlay', 'auto') && canTransitionDisplay());
  }

  async function closeTopLayer(dialog) {
    if (!dialog || !dialog.open) return;
    if (!supportsTopLayerExit()) {
      dialog.setAttribute('data-closing', '');
      const animations = typeof dialog.getAnimations === 'function'
        ? dialog.getAnimations({ subtree: true })
        : [];
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((resolve) => setTimeout(resolve, 400)),
        ]);
      }
      if (!dialog.hasAttribute('data-closing')) return;
      dialog.removeAttribute('data-closing');
    }
    dialog.close();
  }

  function initBriefDialog() {
    const dialog = document.getElementById('brief-dialog');
    const form = document.getElementById('brief-form');
    const previewEl = document.getElementById('brief-preview-text');
    const telegramLink = document.getElementById('brief-telegram-link');
    const copyBtn = document.getElementById('brief-copy-btn');
    const copyStatus = document.getElementById('brief-copy-status');
    const trackInput = document.getElementById('brief-track');
    const detailsInput = document.getElementById('brief-details');
    const contactInput = document.getElementById('brief-contact');
    const ndaCheckbox = document.getElementById('brief-nda');

    if (!dialog || !form) return;

    function composeBriefText() {
      const typeRadio = form.querySelector('input[name="briefType"]:checked');
      const stageRadio = form.querySelector('input[name="briefStage"]:checked');
      const typeVal = typeRadio ? typeRadio.value : '0→1 MVP / AI-продукт';
      const stageVal = stageRadio ? stageRadio.value : 'Только идея';
      const trackVal = trackInput ? trackInput.value.trim() : '';
      const detailsVal = detailsInput ? detailsInput.value.trim() : '';
      const contactVal = contactInput ? contactInput.value.trim() : '';
      const needNda = ndaCheckbox ? ndaCheckbox.checked : false;

      const lines = [
        'Привет, Ready Labs! Хочу обсудить проект.',
        `• Направление: ${typeVal}`,
        `• Стадия: ${stageVal}`,
      ];
      if (trackVal) lines.push(`• Формат: ${trackVal}`);
      if (needNda) lines.push('• Приватность: Нужен NDA / Стелс-режим с первого сообщения');
      if (detailsVal) lines.push(`• Задача: ${detailsVal}`);
      if (contactVal) lines.push(`• Контакт: ${contactVal}`);
      return lines.join('\n');
    }

    function updateBriefPreview() {
      const text = composeBriefText();
      if (previewEl) previewEl.textContent = text;
      if (telegramLink) {
        const base = activeTelegramUrl.replace(/\/$/, '');
        telegramLink.href = `${base}?text=${encodeURIComponent(text)}`;
      }
    }

    function applyTriggerPreset(trigger) {
      if (!trigger) return;
      const preset = trigger.dataset.briefPreset;
      const track = trigger.dataset.briefTrack;
      if (preset) {
        const radios = form.querySelectorAll('input[name="briefType"]');
        for (const radio of radios) {
          if (radio.value === preset) {
            radio.checked = true;
            break;
          }
        }
      }
      if (trackInput && track) {
        trackInput.value = track;
      }
      updateBriefPreview();
    }

    // Event delegation so dynamically rendered lab stub buttons also work cleanly
    document.addEventListener('click', (event) => {
      const openTrigger = event.target.closest('[data-open-brief]');
      if (openTrigger) {
        applyTriggerPreset(openTrigger);
        // Close mobile menu if open
        closeMobileMenu();
        // Use native Invoker Commands when available; fallback if unsupported or not opened
        if (!('commandForElement' in HTMLButtonElement.prototype)) {
          if (!dialog.open) {
            dialog.removeAttribute('data-closing');
            dialog.showModal();
          }
        } else {
          queueMicrotask(() => {
            if (!dialog.open) {
              dialog.removeAttribute('data-closing');
              dialog.showModal();
            }
          });
        }
        return;
      }

      const closeTrigger = event.target.closest('[data-close-dialog]');
      if (closeTrigger && dialog.open) {
        closeTopLayer(dialog);
      }
    });

    // Clear closing flag on native invoker open too
    dialog.addEventListener('toggle', () => {
      if (dialog.open) {
        dialog.removeAttribute('data-closing');
        updateBriefPreview();
      }
    });

    // Animated exit on Esc / light-dismiss when top-layer exit fallback is needed
    dialog.addEventListener('cancel', (event) => {
      if (!supportsTopLayerExit()) {
        event.preventDefault();
        closeTopLayer(dialog);
      }
    });

    // Reset returnValue on close per dialog guide
    dialog.addEventListener('close', () => {
      dialog.removeAttribute('data-closing');
      dialog.returnValue = '';
      if (copyStatus) copyStatus.textContent = '';
    });

    // Light-dismiss fallback for browsers without closedBy support (e.g. Safari)
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e)) {
          closeTopLayer(dialog);
        }
        pressedOutside = false;
      });
    }

    form.addEventListener('input', updateBriefPreview);
    form.addEventListener('change', updateBriefPreview);
    form.addEventListener('submit', (e) => e.preventDefault());

    if (copyBtn) {
      let resetTimer = null;
      copyBtn.addEventListener('click', async () => {
        const text = composeBriefText();
        let copied = false;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try {
            await navigator.clipboard.writeText(text);
            copied = true;
          } catch {}
        }
        if (!copied) {
          try {
            const temp = document.createElement('textarea');
            temp.value = text;
            temp.style.cssText = 'position:fixed;opacity:0;pointer-events:none;';
            dialog.appendChild(temp);
            temp.select();
            copied = document.execCommand('copy');
            temp.remove();
          } catch {}
        }

        if (copyStatus) {
          copyStatus.textContent = copied ? 'Скопировано ✓' : 'Выделите текст выше';
        }
        copyBtn.textContent = copied ? 'Скопировано ✓' : 'Скопировать бриф';
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          copyBtn.textContent = 'Скопировать бриф';
          if (copyStatus) copyStatus.textContent = '';
        }, 2500);
      });
    }

    updateBriefPreview();
  }

  /* ========================================================================
     5. MOBILE MENU, TICKER PAUSE (WCAG 2.2.2), FAQ EXPAND/COLLAPSE ALL
     ======================================================================== */
  function closeMobileMenu() {
    const btn = document.getElementById('mobile-menu-toggle');
    const panel = document.getElementById('mobile-nav-panel');
    if (btn && panel && !panel.hidden) {
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
  }

  function initMobileMenu() {
    const btn = document.getElementById('mobile-menu-toggle');
    const panel = document.getElementById('mobile-nav-panel');
    if (!btn || !panel) return;

    btn.addEventListener('click', () => {
      const nextOpen = panel.hidden;
      panel.hidden = !nextOpen;
      btn.setAttribute('aria-expanded', String(nextOpen));
    });

    panel.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        closeMobileMenu();
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !panel.hidden) {
        closeMobileMenu();
        btn.focus();
      }
    });
  }

  function initTickerControl() {
    const band = document.querySelector('.ticker-band');
    const toggle = document.getElementById('ticker-toggle');
    if (!band || !toggle) return;

    toggle.addEventListener('click', () => {
      const paused = band.classList.toggle('is-paused');
      toggle.textContent = paused ? 'Пуск' : 'Пауза';
    });
  }

  function initFaqAccordionToggle() {
    const accordion = document.getElementById('faq-accordion');
    const toggleAllBtn = document.getElementById('faq-toggle-all');
    if (!accordion || !toggleAllBtn) return;

    const syncButtonState = () => {
      const items = accordion.querySelectorAll(':scope > details');
      const allOpen = items.length > 0 && Array.prototype.every.call(items, (d) => d.open);
      toggleAllBtn.setAttribute('aria-expanded', String(allOpen));
    };

    toggleAllBtn.addEventListener('click', () => {
      const expand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
      for (const details of accordion.querySelectorAll(':scope > details')) {
        details.open = expand;
      }
      syncButtonState();
    });

    // toggle does not bubble, hence capture (per accordion guide)
    accordion.addEventListener(
      'toggle',
      (event) => {
        if (event.target instanceof HTMLDetailsElement) {
          syncButtonState();
        }
      },
      { capture: true }
    );

    syncButtonState();
  }

  /* ========================================================================
     6. BULLETPROOF PROGRESSIVE SCROLL REVEAL (zero elements stuck at opacity: 0)
     ======================================================================== */
  function initScrollReveal() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const targets = Array.from(document.querySelectorAll('.reveal'));
    if (targets.length === 0) return;

    const pending = new Set();
    const viewportH = window.innerHeight || 900;

    for (const node of targets) {
      const rect = node.getBoundingClientRect();
      if (rect.top > viewportH * 0.96) {
        node.classList.add('reveal-pending');
        pending.add(node);
      }
    }

    if (pending.size === 0) return;

    const revealNode = (node) => {
      node.classList.add('is-revealed');
      pending.delete(node);
    };

    const sweepVisible = () => {
      if (pending.size === 0) return;
      const vh = window.innerHeight || 900;
      for (const node of Array.from(pending)) {
        const rect = node.getBoundingClientRect();
        // Reveal anything entering viewport OR already scrolled past above the fold
        if (rect.top <= vh + 110 || rect.bottom <= vh + 40) {
          revealNode(node);
        }
      }
    };

    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting || entry.boundingClientRect.top <= (window.innerHeight || 900)) {
              revealNode(entry.target);
              observer.unobserve(entry.target);
            }
          }
        },
        { rootMargin: '0px 0px 100px 0px', threshold: 0.01 }
      );

      for (const node of pending) {
        observer.observe(node);
      }
    } else {
      for (const node of Array.from(pending)) {
        revealNode(node);
      }
      return;
    }

    let rafId = 0;
    const scheduleSweep = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        sweepVisible();
      });
    };

    window.addEventListener('scroll', scheduleSweep, { passive: true });
    window.addEventListener('resize', scheduleSweep, { passive: true });
    window.addEventListener('hashchange', scheduleSweep);
    sweepVisible();
  }

  /* ========================================================================
     7. BOOTSTRAP
     ======================================================================== */
  async function boot() {
    initThemeToggle();
    initMobileMenu();
    initTickerControl();
    initFaqAccordionToggle();

    const data = await loadPublicData();
    if (data) {
      hydrateHeroAndProofs(data);
      hydrateLabsGrid(data);
      hydrateShowcase(data);
    }

    initBriefDialog();
    initScrollReveal();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
