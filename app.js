(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'incubator-theme';
  const OWNER_EDITS_STORAGE_KEY = 'prodlabs-owner-edits-v2';
  const MOBILE_BREAKPOINT = 960;
  const CODENAME_POOL = [
    'Project Orion',
    'Project Vega',
    'Project Lyra',
    'Project Prism',
    'Project Zenith',
    'Project Orbit',
    'Project Vector',
    'Project Pulse',
    'Project Echo',
    'Project Nimbus',
    'Project Flux',
    'Project Apex',
  ];

  const state = {
    publicData: null,
    vaultEnvelope: null,
    unlockedVault: null, // Strictly in-memory decrypted vault JSON (never persisted to localStorage)
    guestPreview: false, // Owner toggled "Глазами гостя"
    dataSourceLabel: 'PUBLIC',
    ownerEdits: { overrides: {}, added: [], deletedIds: [] },

    activeData: null,
    projects: [],
    statusMap: new Map(),
    lifecycleMap: new Map(),
    categoryMap: new Map(),

    layer: 'lab', // 'network' | 'lab'
    mode: 'lab', // 'lab' | 'production' | 'work' | 'ideas' | 'gaps' | 'local'
    mobileTab: 'production', // 'network' | 'production' | 'work' | 'ideas' | 'gaps' | 'profile'
    productionSubfilter: 'all', // 'all' | 'в проде' | 'ждет редизайна' | 'нужен код'
    workSubfilter: 'all', // 'all' | 'в разработке' | 'архив · доработка' | 'на паузе'
    ideaSubfilter: 'all',
    localSubfilter: 'all', // 'all' | 'running' | 'stopped' | 'needs-stamp'
    categoryFilter: 'all',
    gapFilter: 'all',
    query: '',

    navList: [],
    activeProjectKey: null, // Matched via publicId || number || id across Guest/Owner flips
    isEditingInModal: false,
    addProgressTouched: false,
    authPendingAction: null,
    inquiryMode: 'client', // 'client' | 'creator'

    launcher: {
      eligible: false,
      online: false,
      port: null,
      token: null, // Strictly in-memory session token (fetched ONLY in Owner mode)
      configMissing: false,
      loading: false,
      sessionGen: 0,
      projects: [],
      byId: new Map(),
      snapshotHash: '',
      pollTimer: null,
      startingIds: new Set(),
      stoppingIds: new Set(),
      stampingIds: new Set(),
      pendingReadyIds: new Set(),
      pendingOtsCount: 0,
      upgradingOts: false,
      shutdownConfirmArmed: false,
      shutdownConfirmTimer: null,
      shuttingDown: false,
      logsCache: new Map(),
    },

    resetConfirmArmed: false,
    resetConfirmTimer: null,
    deleteConfirmArmed: false,
    deleteConfirmTimer: null,
    toastTimer: null,
    copyResetTimer: null,
    lastFocusedMap: new WeakMap(),
  };

  const dom = {
    // Top bar
    layerSwitcher: document.getElementById('layer-switcher'),
    switchLayerNetwork: document.getElementById('switch-layer-network'),
    switchLayerLab: document.getElementById('switch-layer-lab'),
    livePulsePill: document.getElementById('live-pulse-pill'),
    launcherStatusPill: document.getElementById('launcher-status-pill'),
    launcherPillLabel: document.getElementById('launcher-pill-label'),
    openAuth: document.getElementById('open-auth'),
    ownerControls: document.getElementById('owner-controls'),
    ownerLockBtn: document.getElementById('owner-lock-btn'),
    guestPreviewToggle: document.getElementById('guest-preview-toggle'),
    guestPreviewLabel: document.getElementById('guest-preview-label'),
    openInquiry: document.getElementById('open-inquiry'),
    openAddIdea: document.getElementById('open-add-idea'),
    openExport: document.getElementById('open-export'),
    unsavedBadge: document.getElementById('unsaved-badge'),
    themeToggle: document.getElementById('theme-toggle'),
    themeToggleLabel: document.getElementById('theme-toggle-label'),

    // Top-level views
    mainConsole: document.getElementById('main-console'),
    networkView: document.getElementById('network-view'),
    labView: document.getElementById('lab-view'),

    // Network view elements
    networkLockChip: document.getElementById('network-lock-chip'),
    networkTagline: document.getElementById('network-tagline'),
    networkPositioning: document.getElementById('network-positioning'),
    pulseModePill: document.getElementById('pulse-mode-pill'),
    networkPulseList: document.getElementById('network-pulse-list'),
    networkSourceBadge: document.getElementById('network-source-badge'),
    networkAboutBtn: document.getElementById('network-about-btn'),
    netStatNodes: document.getElementById('net-stat-nodes'),
    netStatProjects: document.getElementById('net-stat-projects'),
    netStatCollabs: document.getElementById('net-stat-collabs'),
    netStatStealth: document.getElementById('net-stat-stealth'),
    nodesCount: document.getElementById('nodes-count'),
    networkNodesGrid: document.getElementById('network-nodes-grid'),
    networkProjectsCount: document.getElementById('network-projects-count'),
    networkAllProjectsBtn: document.getElementById('network-all-projects-btn'),
    networkEcosystemStrip: document.getElementById('network-ecosystem-strip'),
    networkProjectsGrid: document.getElementById('network-projects-grid'),
    networkBody: document.getElementById('network-body'),

    // Lab left rail
    profilePhoto: document.getElementById('profile-photo'),
    avatarFallback: document.getElementById('avatar-fallback'),
    profileGreeting: document.getElementById('profile-greeting'),
    profileName: document.getElementById('profile-name'),
    profileRole: document.getElementById('profile-role'),
    profileTripleLockBtn: document.getElementById('profile-triple-lock-btn'),
    profileTripleLockLabel: document.getElementById('profile-triple-lock-label'),
    profileTripleLockHash: document.getElementById('profile-triple-lock-hash'),
    profileTagline: document.getElementById('profile-tagline'),
    profileBio: document.getElementById('profile-bio'),
    profileSkills: document.getElementById('profile-skills'),
    profileLinks: document.getElementById('profile-links'),
    profileHireBtn: document.getElementById('profile-hire-btn'),
    missingLinksSlot: document.getElementById('missing-links-slot'),
    missingLinksText: document.getElementById('missing-links-text'),
    radarList: document.getElementById('radar-list'),
    radarAllClear: document.getElementById('radar-all-clear'),
    mobileOpenAbout: document.getElementById('mobile-open-about'),
    mobileOpenAddIdea: document.getElementById('mobile-open-add-idea'),
    mobileOpenExport: document.getElementById('mobile-open-export'),
    mobileUnsavedBadge: document.getElementById('mobile-unsaved-badge'),
    dataSourceBadge: document.getElementById('data-source-badge'),
    railAboutLink: document.getElementById('rail-about-link'),

    // Lab workbench
    guestPreviewBanner: document.getElementById('guest-preview-banner'),
    exitGuestPreviewBtn: document.getElementById('exit-guest-preview-btn'),
    modeTabs: document.getElementById('mode-tabs'),
    modeTabLocal: document.getElementById('mode-tab-local'),
    mobileTabs: document.getElementById('mobile-tabs'),
    countNodes: document.querySelectorAll('[data-count]'),
    readinessBar: document.getElementById('readiness-bar'),
    readinessFill: document.getElementById('readiness-fill'),
    readinessPct: document.getElementById('readiness-pct'),
    activeFilterPill: document.getElementById('active-filter-pill'),
    activeFilterLabel: document.getElementById('active-filter-label'),
    searchInput: document.getElementById('project-search'),
    searchClear: document.getElementById('search-clear'),
    subfilterBar: document.getElementById('subfilter-bar'),
    subfilterPrimary: document.getElementById('subfilter-primary'),
    subfilterCategories: document.getElementById('subfilter-categories'),
    workbenchBody: document.getElementById('workbench-body'),
    workbenchContent: document.getElementById('workbench-content'),
    emptyState: document.getElementById('empty-state'),
    emptyTitle: document.getElementById('empty-title'),
    emptyText: document.getElementById('empty-text'),
    emptyReset: document.getElementById('empty-reset'),
    srStatus: document.getElementById('sr-status'),
    toast: document.getElementById('lab-toast'),

    // Auth modal
    authDialog: document.getElementById('auth-dialog'),
    authClose: document.getElementById('auth-close'),
    authCancel: document.getElementById('auth-cancel'),
    authForm: document.getElementById('auth-form'),
    authContextNote: document.getElementById('auth-context-note'),
    authVaultCounts: document.getElementById('auth-vault-counts'),
    authDemoBox: document.getElementById('auth-demo-box'),
    authFillDemo: document.getElementById('auth-fill-demo'),
    authPassphrase: document.getElementById('auth-passphrase'),
    authToggleVis: document.getElementById('auth-toggle-vis'),
    authError: document.getElementById('auth-error'),
    authSubmit: document.getElementById('auth-submit'),

    // Project Inspector modal
    projectDialog: document.getElementById('project-dialog'),
    projectDialogBody: document.getElementById('project-dialog-body'),
    dialogClose: document.getElementById('dialog-close'),
    dialogNumber: document.getElementById('dialog-number'),
    dialogStatus: document.getElementById('dialog-status'),
    dialogLifecycle: document.getElementById('dialog-lifecycle'),
    dialogCategory: document.getElementById('dialog-category'),
    dialogVisibilityBadge: document.getElementById('dialog-visibility-badge'),
    dialogCollabBadge: document.getElementById('dialog-collab-badge'),
    dialogLocalBadge: document.getElementById('dialog-local-badge'),
    dialogTitle: document.getElementById('dialog-title'),
    dialogCodenameSub: document.getElementById('dialog-codename-sub'),
    dialogLiveLinks: document.getElementById('dialog-live-links'),
    dialogProgressBox: document.getElementById('dialog-progress-box'),
    dialogProgressStatus: document.getElementById('dialog-progress-status'),
    dialogProgressBar: document.getElementById('dialog-progress-bar'),
    dialogProgressFill: document.getElementById('dialog-progress-fill'),
    dialogProgressPct: document.getElementById('dialog-progress-pct'),
    dialogPrivacyBar: document.getElementById('dialog-privacy-bar'),
    dialogPrivacyDesc: document.getElementById('dialog-privacy-desc'),
    dialogPrivacyStateLabel: document.getElementById('dialog-privacy-state-label'),
    dialogVisibilitySwitch: document.getElementById('dialog-visibility-switch'),
    dialogTripleLock: document.getElementById('dialog-triple-lock'),
    dialogLockProofId: document.getElementById('dialog-lock-proof-id'),
    dialogLockPills: document.getElementById('dialog-lock-pills'),
    dialogLauncherPanel: document.getElementById('dialog-launcher-panel'),
    dialogLauncherStatus: document.getElementById('dialog-launcher-status'),
    dialogLauncherDir: document.getElementById('dialog-launcher-dir'),
    dialogLauncherFramework: document.getElementById('dialog-launcher-framework'),
    dialogLauncherCmd: document.getElementById('dialog-launcher-cmd'),
    dialogLauncherError: document.getElementById('dialog-launcher-error'),
    dialogLauncherStart: document.getElementById('dialog-launcher-start'),
    dialogLauncherOpenUrl: document.getElementById('dialog-launcher-open-url'),
    dialogLauncherStop: document.getElementById('dialog-launcher-stop'),
    dialogLauncherOpenDir: document.getElementById('dialog-launcher-open-dir'),
    dialogLauncherStampBar: document.getElementById('dialog-launcher-stamp-bar'),
    dialogLauncherStampDate: document.getElementById('dialog-launcher-stamp-date'),
    dialogLauncherStampBadge: document.getElementById('dialog-launcher-stamp-badge'),
    dialogLauncherStampBtn: document.getElementById('dialog-launcher-stamp-btn'),
    dialogLauncherUpgradeBtn: document.getElementById('dialog-launcher-upgrade-btn'),
    dialogLauncherLogsDetails: document.getElementById('dialog-launcher-logs-details'),
    dialogLauncherLogsCount: document.getElementById('dialog-launcher-logs-count'),
    dialogLauncherLogsMeta: document.getElementById('dialog-launcher-logs-meta'),
    dialogLauncherLogsRefresh: document.getElementById('dialog-launcher-logs-refresh'),
    dialogLauncherLogsCode: document.getElementById('dialog-launcher-logs-code'),
    dialogGuestStealth: document.getElementById('dialog-guest-stealth'),
    guestStealthCollab: document.getElementById('guest-stealth-collab'),
    guestStealthTeaser: document.getElementById('guest-stealth-teaser'),
    stealthDiscussBtn: document.getElementById('stealth-discuss-btn'),
    stealthUnlockBtn: document.getElementById('stealth-unlock-btn'),
    dialogChecklistSection: document.getElementById('dialog-checklist-section'),
    dialogChecklist: document.getElementById('dialog-checklist'),
    toggleEditBtn: document.getElementById('toggle-edit-btn'),
    deleteProjectBtn: document.getElementById('delete-project-btn'),
    inspectorEditForm: document.getElementById('inspector-edit-form'),
    inspectorReadView: document.getElementById('inspector-read-view'),
    editTitle: document.getElementById('edit-title'),
    editCodename: document.getElementById('edit-codename'),
    editStatus: document.getElementById('edit-status'),
    editLifecycle: document.getElementById('edit-lifecycle'),
    editProgressField: document.getElementById('edit-progress-field'),
    editProgressRange: document.getElementById('edit-progress-range'),
    editProgressNumber: document.getElementById('edit-progress-number'),
    editCategory: document.getElementById('edit-category'),
    editVisibility: document.getElementById('edit-visibility'),
    editPublicTeaser: document.getElementById('edit-public-teaser'),
    editPrivateNotes: document.getElementById('edit-private-notes'),
    editSummaryLabel: document.getElementById('edit-summary-label'),
    editSummary: document.getElementById('edit-summary'),
    editLiveUrl: document.getElementById('edit-live-url'),
    editLiveUrls: document.getElementById('edit-live-urls'),
    editCollaborators: document.getElementById('edit-collaborators'),
    editOutcome: document.getElementById('edit-outcome'),
    editMechanics: document.getElementById('edit-mechanics'),
    editError: document.getElementById('edit-error'),
    cancelEditBtn: document.getElementById('cancel-edit-btn'),
    dialogPrivateNotesSection: document.getElementById('dialog-private-notes-section'),
    dialogPrivateNotes: document.getElementById('dialog-private-notes'),
    dialogTeaserSection: document.getElementById('dialog-teaser-section'),
    dialogTeaserText: document.getElementById('dialog-teaser-text'),
    dialogThesis: document.getElementById('dialog-thesis'),
    dialogOutcomeSection: document.getElementById('dialog-outcome-section'),
    dialogOutcome: document.getElementById('dialog-outcome'),
    dialogCollabsSection: document.getElementById('dialog-collabs-section'),
    dialogCollabsList: document.getElementById('dialog-collabs-list'),
    dialogTags: document.getElementById('dialog-tags'),
    dialogMechanicsSection: document.getElementById('dialog-mechanics-section'),
    dialogMechanicsList: document.getElementById('dialog-mechanics-list'),
    dialogReferencesSection: document.getElementById('dialog-references-section'),
    dialogReferencesList: document.getElementById('dialog-references-list'),
    dialogQuestionsSection: document.getElementById('dialog-questions-section'),
    dialogQuestionsList: document.getElementById('dialog-questions-list'),
    dialogNextStepSection: document.getElementById('dialog-next-step-section'),
    dialogNextStep: document.getElementById('dialog-next-step'),
    dialogSourceBox: document.getElementById('dialog-source-box'),
    dialogSourceLink: document.getElementById('dialog-source-link'),
    dialogCopyPath: document.getElementById('dialog-copy-path'),
    copyFeedback: document.getElementById('copy-feedback'),
    dialogPrev: document.getElementById('dialog-prev'),
    dialogPrevLabel: document.getElementById('dialog-prev-label'),
    dialogNext: document.getElementById('dialog-next'),
    dialogNextLabel: document.getElementById('dialog-next-label'),
    dialogPosition: document.getElementById('dialog-position'),

    // Inquiry modal
    inquiryDialog: document.getElementById('inquiry-dialog'),
    inquiryClose: document.getElementById('inquiry-close'),
    inquiryDialogTitle: document.getElementById('inquiry-dialog-title'),
    inquiryDialogSub: document.getElementById('inquiry-dialog-sub'),
    inquiryTabs: document.getElementById('inquiry-tabs'),
    inquiryTabClient: document.getElementById('inquiry-tab-client'),
    inquiryTabCreator: document.getElementById('inquiry-tab-creator'),
    inquiryForm: document.getElementById('inquiry-form'),
    inquiryTargetLabel: document.getElementById('inquiry-target-label'),
    inquiryTarget: document.getElementById('inquiry-target'),
    inquiryFormat: document.getElementById('inquiry-format'),
    inquiryBriefLabel: document.getElementById('inquiry-brief-label'),
    inquiryBriefHint: document.getElementById('inquiry-brief-hint'),
    inquiryBrief: document.getElementById('inquiry-brief'),
    inquiryBriefError: document.getElementById('inquiry-brief-error'),
    inquiryContact: document.getElementById('inquiry-contact'),
    inquiryPreviewText: document.getElementById('inquiry-preview-text'),
    inquiryCopyBtn: document.getElementById('inquiry-copy-btn'),
    inquiryTgLink: document.getElementById('inquiry-tg-link'),

    // Add Idea modal
    addIdeaDialog: document.getElementById('add-idea-dialog'),
    addIdeaClose: document.getElementById('add-idea-close'),
    addIdeaCancel: document.getElementById('add-idea-cancel'),
    addIdeaForm: document.getElementById('add-idea-form'),
    ideaTitleInput: document.getElementById('idea-title-input'),
    ideaTitleError: document.getElementById('idea-title-error'),
    ideaStatusInput: document.getElementById('idea-status-input'),
    ideaLifecycleInput: document.getElementById('idea-lifecycle-input'),
    ideaCategoryInput: document.getElementById('idea-category-input'),
    ideaProgressField: document.getElementById('idea-progress-field'),
    ideaProgressRange: document.getElementById('idea-progress-range'),
    ideaProgressNumber: document.getElementById('idea-progress-number'),
    ideaLiveUrlInput: document.getElementById('idea-live-url-input'),
    ideaLiveUrlsInput: document.getElementById('idea-live-urls-input'),
    ideaUrlError: document.getElementById('idea-url-error'),
    ideaStealthSwitch: document.getElementById('idea-stealth-switch'),
    addPrivacyDesc: document.getElementById('add-privacy-desc'),
    addPrivacyLabel: document.getElementById('add-privacy-label'),
    ideaCodenameInput: document.getElementById('idea-codename-input'),
    ideaTeaserInput: document.getElementById('idea-teaser-input'),
    ideaPrivateInput: document.getElementById('idea-private-input'),
    ideaPriorityInput: document.getElementById('idea-priority-input'),

    // About modal
    aboutDialog: document.getElementById('about-dialog'),
    aboutClose: document.getElementById('about-close'),
    aboutDialogTitle: document.getElementById('about-dialog-title'),
    aboutDialogSubtitle: document.getElementById('about-dialog-subtitle'),
    aboutPhoto: document.getElementById('about-photo'),
    aboutPhotoCaption: document.getElementById('about-photo-caption'),
    aboutHandle: document.getElementById('about-handle'),
    aboutRole: document.getElementById('about-role'),
    aboutTagline: document.getElementById('about-tagline'),
    aboutLinks: document.getElementById('about-links'),
    aboutProdlabsSection: document.getElementById('about-prodlabs-section'),
    aboutProdlabsTitle: document.getElementById('about-prodlabs-title'),
    aboutProdlabsParagraphs: document.getElementById('about-prodlabs-paragraphs'),
    aboutWhoTitle: document.getElementById('about-who-title'),
    aboutWhoParagraphs: document.getElementById('about-who-paragraphs'),
    aboutArsenalTitle: document.getElementById('about-arsenal-title'),
    aboutArsenalGrid: document.getElementById('about-arsenal-grid'),
    aboutWhyTitle: document.getElementById('about-why-title'),
    aboutWhyParagraphs: document.getElementById('about-why-paragraphs'),

    // Export modal
    exportDialog: document.getElementById('export-dialog'),
    exportClose: document.getElementById('export-close'),
    exportStatusText: document.getElementById('export-status-text'),
    downloadJsonBtn: document.getElementById('download-json-btn'),
    copyJsonBtn: document.getElementById('copy-json-btn'),
    resetLocalBtn: document.getElementById('reset-local-btn'),
    exportPreviewMeta: document.getElementById('export-preview-meta'),
    exportJsonPreview: document.getElementById('export-json-preview'),
  };

  /* ==================== HELPERS ==================== */

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function isOwnerActive() {
    return Boolean(state.unlockedVault) && !state.guestPreview;
  }

  function isLocalHttpOrigin() {
    const proto = window.location.protocol;
    const host = window.location.hostname;
    return proto === 'http:' && (host === '127.0.0.1' || host === 'localhost');
  }

  function canUseLauncherControls() {
    return Boolean(state.launcher.online) && isOwnerActive();
  }

  function pluralRu(n, one, few, many) {
    const mod10 = Math.abs(n) % 10;
    const mod100 = Math.abs(n) % 100;
    if (mod100 >= 11 && mod100 <= 14) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
  }

  function getLauncherRuntimeForProject(project) {
    if (!canUseLauncherControls() || !project) return null;
    const lid = project.localLauncherId || project.id;
    if (!lid) return null;
    return state.launcher.byId.get(lid) || null;
  }

  function getEffectiveRuntimeStatus(runtime) {
    if (!runtime) return 'stopped';
    if (state.launcher.stoppingIds.has(runtime.id)) return 'stopping';
    if (state.launcher.startingIds.has(runtime.id)) return 'starting';
    return runtime.status || 'stopped';
  }

  function getLaunchableProjects() {
    if (!canUseLauncherControls()) return [];
    return sortProjects(state.projects.filter((p) => Boolean(getLauncherRuntimeForProject(p))));
  }

  function countRunningLocalProjects() {
    if (!canUseLauncherControls()) return 0;
    let count = 0;
    for (const rt of state.launcher.byId.values()) {
      if (getEffectiveRuntimeStatus(rt) === 'running') count += 1;
    }
    return count;
  }

  function getProjectKey(project) {
    return project?.publicId || project?.number || project?.id || '';
  }

  function findProjectByKey(key) {
    if (!key) return null;
    return (
      state.projects.find((p) => p.publicId === key || p.id === key || p.number === key) || null
    );
  }

  function isSafeHttpUrl(raw) {
    if (typeof raw !== 'string' || !raw.trim()) return false;
    try {
      const parsed = new URL(raw.trim());
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function slugifyRu(text) {
    const map = {
      а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
      и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
      с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
      ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
    };
    const base = String(text || '')
      .toLowerCase()
      .split('')
      .map((ch) => (ch in map ? map[ch] : ch))
      .join('')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    return base || `idea-${Date.now()}`;
  }

  function suggestCodename() {
    const used = new Set(state.projects.map((p) => (p.codename || '').toLowerCase()));
    const available = CODENAME_POOL.find((name) => !used.has(name.toLowerCase()));
    if (available) return available;
    const nextNum = state.projects.length + 1;
    return `Project #${String(nextNum).padStart(2, '0')}`;
  }

  const DEFAULT_LIFECYCLE_BY_STATUS = {
    production: 'в проде',
    work: 'в разработке',
    momentum: 'разгон',
    idea: 'идея',
  };

  const DEFAULT_PROGRESS_BY_LIFECYCLE = {
    'в проде': 100,
    'нужен код': 90,
    'ждет редизайна': 85,
    'в разработке': 50,
    'архив · доработка': 50,
    'на паузе': 40,
    разгон: 20,
    идея: 10,
  };

  function resolveDeckStatus(lifecycleId) {
    const entry = state.lifecycleMap.get(lifecycleId);
    if (entry?.deckStatus) return entry.deckStatus;
    if (
      lifecycleId === 'в проде' ||
      lifecycleId === 'ждет редизайна' ||
      lifecycleId === 'нужен код' ||
      lifecycleId === 'запущен'
    ) {
      return 'production';
    }
    if (
      lifecycleId === 'в разработке' ||
      lifecycleId === 'архив · доработка' ||
      lifecycleId === 'на паузе' ||
      lifecycleId === 'в работе' ||
      lifecycleId === 'архив'
    ) {
      return 'work';
    }
    if (lifecycleId === 'разгон' || lifecycleId === 'валидация' || lifecycleId === 'концепт') {
      return 'momentum';
    }
    return 'idea';
  }

  function normalizeProjectStatus(project) {
    if (!project) return 'idea';
    if (
      project.status === 'production' ||
      project.status === 'work' ||
      project.status === 'momentum' ||
      project.status === 'idea'
    ) {
      return project.status;
    }
    return resolveDeckStatus(project.lifecycleStatus);
  }

  function clampProgress(value, fallback = 0) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.max(0, Math.min(100, Math.round(num)));
  }

  function getProjectProgress(project) {
    if (project && project.progress !== undefined && project.progress !== null && project.progress !== '') {
      const num = Number(project.progress);
      if (Number.isFinite(num)) return clampProgress(num);
    }
    const ls = project?.lifecycleStatus;
    if (ls && ls in DEFAULT_PROGRESS_BY_LIFECYCLE) {
      return DEFAULT_PROGRESS_BY_LIFECYCLE[ls];
    }
    const status = normalizeProjectStatus(project);
    if (status === 'production') return 100;
    if (status === 'work') return 50;
    if (status === 'momentum') return 20;
    return 10;
  }

  function getLifecycleLabel(lifecycleId) {
    if (!lifecycleId) return '';
    const entry = state.lifecycleMap.get(lifecycleId);
    if (entry?.label) return entry.label;
    return lifecycleId.charAt(0).toUpperCase() + lifecycleId.slice(1);
  }

  function getProgressTone(project) {
    const ls = project?.lifecycleStatus || '';
    const pct = getProjectProgress(project);
    const status = normalizeProjectStatus(project);

    if (ls === 'ждет редизайна' || ls === 'нужен код' || ls === 'архив · доработка') {
      return 'attention';
    }
    if ((ls === 'в проде' || status === 'production') && pct >= 100) {
      return 'live';
    }
    if (ls === 'на паузе') {
      return 'paused';
    }
    if (ls === 'в разработке' || status === 'work' || status === 'production') {
      return 'dev';
    }
    return 'idea';
  }

  function formatUrlHost(rawUrl) {
    try {
      const parsed = new URL(rawUrl.trim());
      const host = parsed.hostname.replace(/^www\./i, '');
      const cleanPath = parsed.pathname.replace(/\/+$/, '');
      if (host === 'github.com' && cleanPath && cleanPath !== '/') {
        return `${host}${cleanPath}`;
      }
      return host;
    } catch {
      return String(rawUrl || '').trim();
    }
  }

  function getProjectLiveUrls(project, { allowInGuestStealth = false } = {}) {
    if (!project) return [];
    const ownerActive = isOwnerActive();
    if (!allowInGuestStealth && !ownerActive && project.visibility === 'stealth') {
      return [];
    }

    const result = [];
    const seen = new Set();

    const addEntry = (rawUrl, rawLabel) => {
      if (!isSafeHttpUrl(rawUrl)) return;
      const url = rawUrl.trim();
      if (seen.has(url)) return;
      seen.add(url);
      const label = typeof rawLabel === 'string' && rawLabel.trim() ? rawLabel.trim() : formatUrlHost(url);
      result.push({ label, url });
    };

    if (Array.isArray(project.liveUrls)) {
      project.liveUrls.forEach((item) => {
        if (typeof item === 'string') {
          addEntry(item, '');
        } else if (item && typeof item === 'object') {
          addEntry(item.url, item.label);
        }
      });
    }

    if (project.liveUrl) {
      addEntry(project.liveUrl, '');
    }

    return result;
  }

  function parseLiveUrlsInput(primaryRaw, extraRaw, existingLiveUrls = []) {
    const existingLabelByUrl = new Map();
    if (Array.isArray(existingLiveUrls)) {
      existingLiveUrls.forEach((item) => {
        if (item && typeof item === 'object' && isSafeHttpUrl(item.url) && item.label) {
          existingLabelByUrl.set(item.url.trim(), item.label.trim());
        }
      });
    }

    const entries = [];
    const seen = new Set();

    const primary = String(primaryRaw || '').trim();
    if (primary) {
      if (!isSafeHttpUrl(primary)) {
        return {
          ok: false,
          error: 'Основная ссылка должна начинаться с https:// или http://',
          field: 'primary',
        };
      }
      seen.add(primary);
      entries.push({
        label: existingLabelByUrl.get(primary) || formatUrlHost(primary),
        url: primary,
      });
    }

    const lines = String(extraRaw || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      let label = '';
      let url = line;
      const sepIdx = line.indexOf('|');
      if (sepIdx !== -1) {
        label = line.slice(0, sepIdx).trim();
        url = line.slice(sepIdx + 1).trim();
      }
      if (!isSafeHttpUrl(url)) {
        return {
          ok: false,
          error: `Некорректная ссылка «${line}» — используйте формат https://… или Подпись | https://…`,
          field: 'extra',
        };
      }
      if (seen.has(url)) {
        if (label) {
          const prev = entries.find((e) => e.url === url);
          if (prev) prev.label = label;
        }
        continue;
      }
      seen.add(url);
      entries.push({
        label: label || existingLabelByUrl.get(url) || formatUrlHost(url),
        url,
      });
    }

    return {
      ok: true,
      liveUrl: entries[0]?.url || '',
      liveUrls: entries,
    };
  }

  function formatExtraLiveUrlsForEdit(project) {
    const all = getProjectLiveUrls(project, { allowInGuestStealth: true });
    if (all.length <= 1) return '';
    return all
      .slice(1)
      .map((item) => {
        const host = formatUrlHost(item.url);
        return item.label && item.label !== host ? `${item.label} | ${item.url}` : item.url;
      })
      .join('\n');
  }

  function extractReferenceItems(references) {
    if (!Array.isArray(references)) return [];
    const items = [];
    references.forEach((ref) => {
      if (typeof ref === 'string') {
        const trimmed = ref.trim();
        if (!trimmed) return;
        if (isSafeHttpUrl(trimmed)) {
          items.push({ title: formatUrlHost(trimmed), url: trimmed, note: '', isLinked: true });
        } else {
          items.push({ title: trimmed, url: '', note: '', isLinked: false });
        }
      } else if (ref && typeof ref === 'object') {
        const url = isSafeHttpUrl(ref.url) ? ref.url.trim() : '';
        const title = String(ref.title || '').trim() || (url ? formatUrlHost(url) : '');
        const note = String(ref.note || '').trim();
        if (!title && !note) return;
        items.push({ title: title || note, url, note: title ? note : '', isLinked: Boolean(url) });
      }
    });
    return items;
  }

  function syncProgressControl(rangeEl, numberEl, fieldEl, rawValue, { status, lifecycleStatus } = {}) {
    const pct = clampProgress(rawValue, 0);
    if (rangeEl) {
      rangeEl.value = String(pct);
      rangeEl.style.setProperty('--attr-min', rangeEl.min || '0');
      rangeEl.style.setProperty('--attr-max', rangeEl.max || '100');
      rangeEl.style.setProperty('--control-value', String(pct));
      rangeEl.setAttribute('aria-valuetext', `${pct}%`);
    }
    if (numberEl && document.activeElement !== numberEl) {
      numberEl.value = String(pct);
    } else if (numberEl && document.activeElement === numberEl) {
      // Keep user typing unobstructed; rangeEl stays synced
    }
    if (fieldEl) {
      fieldEl.dataset.tone = getProgressTone({ status, lifecycleStatus, progress: pct });
    }
    return pct;
  }

  const RU_STAMP_SHORT_FMT = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  const RU_STAMP_FULL_FMT = new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  function formatShortDate(isoDate) {
    if (!isoDate || isoDate.length < 10) return '';
    return `${isoDate.slice(8, 10)}.${isoDate.slice(5, 7)}`;
  }

  function formatStampDateTime(isoUtc, { full = false } = {}) {
    if (!isoUtc) return '';
    const d = new Date(isoUtc);
    if (Number.isNaN(d.getTime())) return formatShortDate(isoUtc);
    return (full ? RU_STAMP_FULL_FMT : RU_STAMP_SHORT_FMT).format(d);
  }

  function describeStampDelta(stamp) {
    if (!stamp) return null;
    if (stamp.lastStampError) {
      return { text: 'Ошибка штампа', tone: 'err', title: stamp.lastStampError };
    }
    if (!stamp.hasOwnStamp) {
      if (stamp.isGitRepo && stamp.dirtyCount > 0) {
        return {
          text: `${stamp.dirtyCount} ${pluralRu(stamp.dirtyCount, 'правка', 'правки', 'правок')}`,
          tone: 'warn',
          title: 'Есть незакоммиченные правки и нет собственного слепка проекта',
        };
      }
      return null;
    }
    const commits = stamp.commitsSinceStamp;
    const dirty = stamp.dirtyCount || 0;
    if (typeof commits === 'number' && commits > 0) {
      const text =
        dirty > 0
          ? `+${commits} комм. · ${dirty} прав.`
          : `+${commits} ${pluralRu(commits, 'коммит', 'коммита', 'коммитов')}`;
      return {
        text,
        tone: 'warn',
        title: `После последнего слепка появилось ${commits} новых коммитов${dirty > 0 ? ` и ${dirty} незакоммиченных правок` : ''}`,
      };
    }
    if (dirty > 0) {
      return {
        text: `+${dirty} ${pluralRu(dirty, 'правка', 'правки', 'правок')}`,
        tone: 'warn',
        title: `Есть ${dirty} незакоммиченных изменений в рабочей папке`,
      };
    }
    if (stamp.otsStatus === 'confirmed-btc' && stamp.btcBlockHeight) {
      return {
        text: `BTC #${stamp.btcBlockHeight} ✓`,
        tone: 'ok',
        title: `Слепок актуален и подтверждён в блоке Bitcoin #${stamp.btcBlockHeight}`,
      };
    }
    if (stamp.otsStatus === 'pending-btc') {
      return {
        text: 'Актуален · OTS…',
        tone: 'ok',
        title: 'Свежий слепок подписан SSH + RFC 3161; квитанция Bitcoin ожидает подтверждения блока (~1–2 ч)',
      };
    }
    return {
      text: 'Актуален ✓',
      tone: 'ok',
      title: 'С момента последнего слепка изменений не обнаружено',
    };
  }

  function showToast(message) {
    if (!dom.toast) return;
    window.clearTimeout(state.toastTimer);
    dom.toast.textContent = message;
    dom.toast.hidden = false;
    state.toastTimer = window.setTimeout(() => {
      dom.toast.hidden = true;
    }, 3400);
  }

  function announce(message) {
    if (dom.srStatus) {
      dom.srStatus.textContent = message;
    }
  }

  async function copyToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fallback below
      }
    }
    try {
      const helper = document.createElement('textarea');
      helper.value = text;
      helper.setAttribute('readonly', '');
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.appendChild(helper);
      helper.select();
      const ok = document.execCommand('copy');
      helper.remove();
      return ok;
    } catch {
      return false;
    }
  }

  /* ==================== ARIA VALIDATION & NATIVE SWITCH ENHANCEMENT ==================== */

  function setFieldError(inputEl, errorEl, message) {
    if (!inputEl || !errorEl) return;
    const errorId = inputEl.dataset.error || errorEl.id;
    const existingIds = (inputEl.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);

    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      inputEl.setAttribute('aria-invalid', 'true');
      inputEl.classList.add('user-invalid-fallback');
      if (errorId) existingIds.push(errorId);
    } else {
      errorEl.hidden = true;
      inputEl.setAttribute('aria-invalid', 'false');
      inputEl.classList.remove('user-invalid-fallback');
    }

    if (existingIds.length) {
      inputEl.setAttribute('aria-describedby', existingIds.join(' '));
    } else {
      inputEl.removeAttribute('aria-describedby');
    }
  }

  function enhanceNativeSwitches() {
    const supportsNativeSwitch = 'switch' in HTMLInputElement.prototype;
    document.querySelectorAll('input[type="checkbox"][switch]').forEach((input) => {
      if (!supportsNativeSwitch) {
        input.classList.add('is-fallback-switch');
        input.setAttribute('role', 'switch');
      }
      input.setAttribute('aria-checked', String(Boolean(input.checked)));
      input.addEventListener('change', () => {
        input.setAttribute('aria-checked', String(Boolean(input.checked)));
      });
    });
  }

  /* ==================== THEME (dark-mode-toggle) ==================== */

  function getSystemScheme() {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function getStoredTheme() {
    try {
      const val = localStorage.getItem(THEME_STORAGE_KEY);
      return val === 'light' || val === 'dark' ? val : null;
    } catch {
      return null;
    }
  }

  function applyColorScheme(storedOverride) {
    const meta = document.querySelector('meta[name="color-scheme"]');
    const resolved = storedOverride || getSystemScheme();

    if (meta) {
      meta.content = storedOverride || 'light dark';
    }

    if (storedOverride) {
      document.documentElement.dataset.theme = storedOverride;
    } else {
      delete document.documentElement.dataset.theme;
    }

    if (dom.themeToggle && dom.themeToggleLabel) {
      const isDark = resolved === 'dark';
      dom.themeToggle.setAttribute(
        'aria-label',
        isDark
          ? 'Включена тёмная тема. Переключить на светлую'
          : 'Включена светлая тема. Переключить на тёмную'
      );
      dom.themeToggle.title = isDark ? 'Включить светлую тему' : 'Включить тёмную тему';
      dom.themeToggleLabel.textContent = isDark ? 'Светлая' : 'Тёмная';
    }
  }

  function initTheme() {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    applyColorScheme(getStoredTheme());

    dom.themeToggle?.addEventListener('click', () => {
      const stored = getStoredTheme();
      const system = getSystemScheme();
      const currentRendered = stored || system;
      const target = currentRendered === 'dark' ? 'light' : 'dark';

      try {
        if (target === system) {
          localStorage.removeItem(THEME_STORAGE_KEY);
          applyColorScheme(null);
        } else {
          localStorage.setItem(THEME_STORAGE_KEY, target);
          applyColorScheme(target);
        }
      } catch {
        applyColorScheme(target);
      }
    });

    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', () => {
        if (!getStoredTheme()) {
          applyColorScheme(null);
        }
      });
    }

    window.addEventListener('storage', (event) => {
      if (event.key === THEME_STORAGE_KEY) {
        applyColorScheme(getStoredTheme());
      }
    });
  }

  /* ==================== DIALOG HELPERS (light-dismiss-a-dialog) ==================== */

  function bindDialogBehavior(dialog, onCloseCallback) {
    if (!dialog) return;

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pointerDownOutside = false;

      dialog.addEventListener('pointerdown', (event) => {
        if (event.target !== dialog) {
          pointerDownOutside = false;
          return;
        }
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        pointerDownOutside = !inside;
      });

      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog || !pointerDownOutside) {
          pointerDownOutside = false;
          return;
        }
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        pointerDownOutside = false;
        if (!inside) {
          dialog.close();
        }
      });
    }

    dialog.addEventListener('close', () => {
      if (typeof onCloseCallback === 'function') {
        onCloseCallback();
      }
      const trigger = state.lastFocusedMap.get(dialog);
      state.lastFocusedMap.delete(dialog);
      if (trigger && typeof trigger.focus === 'function' && document.contains(trigger)) {
        trigger.focus();
      }
    });
  }

  function openModal(dialog, triggerElement) {
    if (!dialog) return;
    if (!dialog.open) {
      state.lastFocusedMap.set(dialog, triggerElement || document.activeElement);
      dialog.showModal();
    }
  }

  /* ==================== WEB CRYPTO AES-256-GCM DECRYPTION ==================== */

  async function decryptVault(envelope, passphrase) {
    if (!envelope || typeof envelope !== 'object' || !envelope.ciphertext) {
      throw new Error('Это публичная витрина Ready Labs: приватный сейф намеренно отключён в онлайн-версии.');
    }
    if (!globalThis.crypto?.subtle) {
      throw new Error('Web Crypto SubtleCrypto недоступен в этом контексте браузера. Откройте сайт по https:// или http://localhost.');
    }
    const enc = new TextEncoder();
    const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(passphrase),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    const aesKey = await crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: fromB64(envelope.salt),
        iterations: envelope.iterations || 310000,
        hash: 'SHA-256',
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );

    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromB64(envelope.iv), tagLength: 128 },
      aesKey,
      fromB64(envelope.ciphertext)
    );

    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  /* ==================== DATA LOADING & OWNER EDITS ==================== */

  async function loadPublicAndEncryptedData() {
    const isFileProtocol = window.location.protocol === 'file:';
    let publicData = null;
    let vaultEnvelope = null;
    let sourceLabel = isFileProtocol ? 'file:// sync' : 'projects.public.json';

    if (!isFileProtocol) {
      try {
        const res = await fetch('./data/projects.public.json', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.projects)) {
            publicData = json;
          }
        }
      } catch {
        // Fallback to preloaded script
      }

      try {
        const res = await fetch('./data/vault.enc.json', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && json.ciphertext) {
            vaultEnvelope = json;
          }
        }
      } catch {
        // Fallback to preloaded script
      }
    }

    if (!publicData && window.__PRODLABS_PUBLIC__ && Array.isArray(window.__PRODLABS_PUBLIC__.projects)) {
      publicData = window.__PRODLABS_PUBLIC__;
      if (!isFileProtocol) sourceLabel = 'public-data.js';
    }

    if (!vaultEnvelope && window.__PRODLABS_ENC_VAULT__ && window.__PRODLABS_ENC_VAULT__.ciphertext) {
      vaultEnvelope = window.__PRODLABS_ENC_VAULT__;
    }

    if (!publicData) {
      throw new Error('Не удалось загрузить публичную витрину projects.public.json.');
    }

    return { publicData, vaultEnvelope, sourceLabel };
  }

  function readOwnerEdits() {
    // Strictly called ONLY after Owner unlock; never used in Guest mode
    try {
      const raw = localStorage.getItem(OWNER_EDITS_STORAGE_KEY);
      if (!raw) return { overrides: {}, added: [], deletedIds: [] };
      const parsed = JSON.parse(raw);
      return {
        overrides: parsed && typeof parsed.overrides === 'object' && parsed.overrides ? parsed.overrides : {},
        added: parsed && Array.isArray(parsed.added) ? parsed.added : [],
        deletedIds: parsed && Array.isArray(parsed.deletedIds) ? parsed.deletedIds : [],
      };
    } catch {
      return { overrides: {}, added: [], deletedIds: [] };
    }
  }

  function saveOwnerEdits() {
    if (!state.unlockedVault) return;
    try {
      localStorage.setItem(OWNER_EDITS_STORAGE_KEY, JSON.stringify(state.ownerEdits));
    } catch {
      // Non-critical if storage is restricted
    }
  }

  function getUnsavedCount() {
    if (!state.unlockedVault) return 0;
    return (
      Object.keys(state.ownerEdits.overrides || {}).length +
      (state.ownerEdits.added || []).length +
      (state.ownerEdits.deletedIds || []).length
    );
  }

  function rebuildActiveDataset() {
    const ownerMode = isOwnerActive();
    const base = ownerMode ? state.unlockedVault : state.publicData;
    state.activeData = base;

    state.statusMap.clear();
    state.lifecycleMap.clear();
    state.categoryMap.clear();

    (base?.statuses || []).forEach((st) => state.statusMap.set(st.id, st));
    (base?.lifecycleStatuses || []).forEach((ls) => state.lifecycleMap.set(ls.id, ls));
    (base?.categories || []).forEach((cat) => state.categoryMap.set(cat.id, cat));

    const baseProjects = Array.isArray(base?.projects) ? base.projects : [];

    if (!ownerMode) {
      // Guest mode OR Guest preview: strictly clean public feed, ZERO local overrides
      state.projects = baseProjects.map((item) => ({ ...item, _isLocal: false }));
      return;
    }

    const overrides = state.ownerEdits.overrides || {};
    const added = state.ownerEdits.added || [];
    const deletedSet = new Set(state.ownerEdits.deletedIds || []);

    const mergedBase = baseProjects
      .filter((item) => !deletedSet.has(item.id))
      .map((item) => {
        const patch = overrides[item.id];
        const combined = patch ? { ...item, ...patch, _isLocal: true } : { ...item, _isLocal: false };
        combined.status = normalizeProjectStatus(combined);
        return combined;
      });

    const mergedAdded = added
      .filter((item) => !deletedSet.has(item.id))
      .map((item) => {
        const patch = overrides[item.id];
        const combined = { ...item, ...(patch || {}), _isLocal: true, _isAdded: true };
        combined.status = normalizeProjectStatus(combined);
        return combined;
      });

    state.projects = [...mergedBase, ...mergedAdded];
  }

  function buildExportPrivatePayload() {
    if (!state.unlockedVault) return null;
    const today = new Date().toISOString().slice(0, 10);

    const cleanProjects = state.projects.map((p) => {
      const copy = { ...p };
      delete copy._isLocal;
      delete copy._isAdded;
      delete copy.publicId;
      delete copy.tripleLock;
      return copy;
    });

    const baseMeta = { ...(state.unlockedVault.meta || {}) };
    delete baseMeta.feed;
    delete baseMeta.schema;
    delete baseMeta.counts;
    delete baseMeta.tripleLock;
    baseMeta.updatedAt = today;

    return {
      meta: baseMeta,
      network: state.unlockedVault.network,
      profile: state.unlockedVault.profile,
      statuses: state.unlockedVault.statuses,
      lifecycleStatuses: state.unlockedVault.lifecycleStatuses,
      categories: state.unlockedVault.categories,
      projects: cleanProjects,
    };
  }

  /* ==================== LOCAL 1-CLICK LAUNCHER BRIDGE (127.0.0.1 ONLY) ==================== */

  function computeLauncherSnapshotHash(projectsList, pendingOtsCount = 0, upgradingOts = false) {
    const itemsPart = (projectsList || [])
      .map((p) => {
        const s = p.stamp || {};
        return [
          p.id,
          p.status,
          p.port,
          p.managed ? 1 : 0,
          p.logCount || 0,
          p.exitCode ?? '',
          p.lastError || '',
          s.proofId || '',
          s.stampedAtUtc || '',
          s.otsStatus || '',
          s.btcBlockHeight ?? '',
          s.commitsSinceStamp ?? '',
          s.dirtyCount ?? 0,
          s.stamping ? 1 : 0,
          s.lastStampError || '',
        ].join(':');
      })
      .join('|');
    return `${itemsPart}#ots:${pendingOtsCount}:${upgradingOts ? 1 : 0}`;
  }

  function renderLauncherStatusPill() {
    if (!dom.launcherStatusPill || !dom.launcherPillLabel) return;
    if (!state.launcher.online) {
      dom.launcherStatusPill.hidden = true;
      return;
    }

    const ownerActive = isOwnerActive();
    const runningCount = ownerActive ? countRunningLocalProjects() : 0;

    dom.launcherStatusPill.hidden = false;
    dom.launcherStatusPill.classList.toggle('is-guest-locked', !ownerActive);
    dom.launcherStatusPill.classList.toggle('has-running', ownerActive && runningCount > 0);

    if (!ownerActive) {
      dom.launcherPillLabel.textContent = 'ЛАУНЧЕР';
      dom.launcherStatusPill.title = state.unlockedVault
        ? 'Выйдите из «Глазами гостя», чтобы запускать локальные проекты'
        : 'Войдите как владелец, чтобы запускать локальные проекты';
      dom.launcherStatusPill.setAttribute(
        'aria-label',
        'Локальный лаунчер онлайн. Войдите как владелец, чтобы запускать локальные проекты'
      );
    } else if (runningCount > 0) {
      dom.launcherPillLabel.textContent = `ЛАУНЧЕР · ${runningCount}`;
      dom.launcherStatusPill.title = `Локальный лаунчер активен (запущено: ${runningCount}). Нажмите, чтобы открыть «Локальные»`;
      dom.launcherStatusPill.setAttribute(
        'aria-label',
        `Локальный лаунчер активен, запущено проектов: ${runningCount}. Открыть вкладку Локальные`
      );
    } else {
      dom.launcherPillLabel.textContent = 'ЛАУНЧЕР';
      dom.launcherStatusPill.title = 'Локальный лаунчер онлайн. Нажмите, чтобы открыть вкладку «Локальные»';
      dom.launcherStatusPill.setAttribute('aria-label', 'Локальный лаунчер онлайн. Открыть вкладку Локальные');
    }
  }

  function stopLauncherPolling() {
    if (state.launcher.pollTimer !== null) {
      window.clearInterval(state.launcher.pollTimer);
      state.launcher.pollTimer = null;
    }
  }

  function scheduleLauncherPoll() {
    stopLauncherPolling();
    if (!canUseLauncherControls() || document.visibilityState !== 'visible') return;
    state.launcher.pollTimer = window.setInterval(() => {
      if (canUseLauncherControls() && document.visibilityState === 'visible') {
        refreshLauncherProjects({ silent: true, forceRender: false });
      }
    }, 4000);
  }

  function handleLauncherVisibilityChange() {
    if (!canUseLauncherControls()) {
      stopLauncherPolling();
      return;
    }
    if (document.visibilityState === 'visible') {
      refreshLauncherProjects({ silent: true, forceRender: false });
      scheduleLauncherPoll();
    } else {
      stopLauncherPolling();
    }
  }

  function disarmLauncherShutdown({ updateDom = false } = {}) {
    if (state.launcher.shutdownConfirmTimer !== null) {
      window.clearTimeout(state.launcher.shutdownConfirmTimer);
      state.launcher.shutdownConfirmTimer = null;
    }
    const wasArmed = state.launcher.shutdownConfirmArmed;
    state.launcher.shutdownConfirmArmed = false;
    if (updateDom && wasArmed) {
      syncLauncherShutdownButtonInDom();
    }
  }

  function applyLauncherShutdownButtonState(btn) {
    if (!btn) return;
    const isBusy = Boolean(state.launcher.shuttingDown);
    const isArmed = !isBusy && Boolean(state.launcher.shutdownConfirmArmed);

    btn.classList.toggle('is-armed', isArmed || isBusy);
    btn.classList.toggle('is-busy', isBusy);

    if (isBusy) {
      btn.textContent = '… Выключаем';
      btn.setAttribute('aria-disabled', 'true');
      btn.title = 'Останавливаем фоновый лаунчер и дочерние серверы…';
      btn.setAttribute('aria-description', 'Останавливаем фоновый лаунчер и все запущенные локальные проекты');
      return;
    }

    btn.removeAttribute('aria-disabled');
    if (isArmed) {
      btn.textContent = 'Подтвердить выключение?';
      btn.title = 'Нажмите ещё раз в течение 4 секунд, чтобы остановить фоновый лаунчер и дочерние серверы';
      btn.setAttribute(
        'aria-description',
        'Нажмите ещё раз в течение 4 секунд, чтобы остановить фоновый лаунчер и все запущенные локальные проекты'
      );
      return;
    }

    btn.textContent = '';
    const icon = createEl('span', 'launcher-power-icon', '⏻');
    icon.setAttribute('aria-hidden', 'true');
    btn.appendChild(icon);
    btn.appendChild(document.createTextNode(' Выключить'));
    btn.title = 'Остановить фоновый лаунчер и все запущенные локальные проекты';
    btn.setAttribute('aria-description', 'Остановить фоновый лаунчер и все запущенные локальные проекты');
  }

  function syncLauncherShutdownButtonInDom() {
    const btn = dom.subfilterCategories?.querySelector('[data-launcher-shutdown]');
    if (btn) {
      applyLauncherShutdownButtonState(btn);
    }
  }

  function deactivateLauncherOwnerSession() {
    state.launcher.sessionGen += 1;
    state.launcher.loading = false;
    stopLauncherPolling();
    disarmLauncherShutdown();
    state.launcher.shuttingDown = false;
    state.launcher.token = null;
    state.launcher.projects = [];
    state.launcher.byId.clear();
    state.launcher.logsCache.clear();
    state.launcher.snapshotHash = '';
    state.launcher.startingIds.clear();
    state.launcher.stoppingIds.clear();
    state.launcher.stampingIds.clear();
    state.launcher.pendingReadyIds.clear();
    state.launcher.pendingOtsCount = 0;
    state.launcher.upgradingOts = false;
    if (dom.dialogLauncherLogsCode) {
      dom.dialogLauncherLogsCode.textContent = 'Логи пока пусты. Запустите проект, чтобы увидеть вывод сервера.';
    }
  }

  async function activateLauncherOwnerSession() {
    if (!canUseLauncherControls()) return;
    const gen = ++state.launcher.sessionGen;
    state.launcher.loading = true;

    try {
      await ensureLauncherToken(true, gen);
      if (!canUseLauncherControls() || gen !== state.launcher.sessionGen) return;

      await refreshLauncherProjects({ silent: true, forceRender: true, expectedGen: gen });
      if (!canUseLauncherControls() || gen !== state.launcher.sessionGen) return;

      scheduleLauncherPoll();
    } finally {
      if (gen === state.launcher.sessionGen) {
        state.launcher.loading = false;
      }
    }
  }

  async function ensureLauncherToken(forceRefresh = false, expectedGen = state.launcher.sessionGen) {
    if (!canUseLauncherControls()) return null;
    if (state.launcher.token && !forceRefresh) return state.launcher.token;
    try {
      const res = await fetch('/api/launcher/session', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      if (!canUseLauncherControls() || expectedGen !== state.launcher.sessionGen) return null;
      if (data?.ok && typeof data.token === 'string' && data.token) {
        state.launcher.token = data.token;
        return data.token;
      }
    } catch {
      // ignore network failure silently
    }
    return null;
  }

  async function launcherPost(path, { timeoutMs = 35_000 } = {}) {
    if (!canUseLauncherControls()) {
      return { ok: false, httpStatus: 403, body: { ok: false, error: 'Требуется режим владельца.' } };
    }
    const token = await ensureLauncherToken(false);
    if (!token) {
      return { ok: false, httpStatus: 0, body: { ok: false, error: 'Не удалось получить токен сессии лаунчера.' } };
    }

    const doFetch = async (tok) => {
      const fetchOpts = {
        method: 'POST',
        headers: { 'X-Launcher-Token': tok },
        cache: 'no-store',
      };
      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function' && timeoutMs > 0) {
        fetchOpts.signal = AbortSignal.timeout(timeoutMs);
      }
      const res = await fetch(path, fetchOpts);
      let body = null;
      try {
        body = await res.json();
      } catch {
        body = { ok: false, error: `HTTP ${res.status}` };
      }
      return { ok: res.ok, httpStatus: res.status, body };
    };

    try {
      let result = await doFetch(token);
      if (result.httpStatus === 403) {
        const refreshed = await ensureLauncherToken(true);
        if (refreshed) {
          result = await doFetch(refreshed);
        }
      }
      return result;
    } catch (err) {
      const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
      return {
        ok: false,
        httpStatus: 0,
        body: {
          ok: false,
          error: isTimeout
            ? 'Превышено время ожидания ответа лаунчера — проверьте логи проекта.'
            : 'Локальный лаунчер недоступен. Запустите Prod Labs.app или проверьте фоновый лаунчер.',
        },
      };
    }
  }

  function syncLauncherUiAfterStateChange({ refreshWorkbench = true } = {}) {
    renderLauncherStatusPill();
    renderTelemetryAndRadar();

    if (refreshWorkbench && canUseLauncherControls()) {
      const savedScroll = dom.workbenchBody ? dom.workbenchBody.scrollTop : 0;
      renderWorkbench();
      if (dom.workbenchBody) {
        dom.workbenchBody.scrollTop = savedScroll;
      }
    }

    if (dom.projectDialog?.open && state.activeProjectKey && !state.isEditingInModal) {
      const activeProject = findProjectByKey(state.activeProjectKey);
      if (activeProject) {
        renderInspectorLauncherPanel(activeProject);
        const rt = getLauncherRuntimeForProject(activeProject);
        if (rt && dom.dialogLauncherLogsDetails?.open) {
          fetchAndRenderProjectLogs(rt.id);
        }
      }
    }
  }

  async function refreshLauncherProjects({
    silent = true,
    forceRender = false,
    expectedGen = state.launcher.sessionGen,
  } = {}) {
    if (!canUseLauncherControls()) return;
    try {
      const res = await fetch('/api/projects', { cache: 'no-store' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!canUseLauncherControls() || expectedGen !== state.launcher.sessionGen) return;
      if (!data?.ok || !Array.isArray(data.projects)) {
        throw new Error('Malformed launcher payload');
      }

      const nextMap = new Map();
      const newlyReady = [];
      data.projects.forEach((item) => {
        if (!item?.id) return;
        nextMap.set(item.id, item);
        if (item.projectId && item.projectId !== item.id) {
          nextMap.set(item.projectId, item);
        }
        if (state.launcher.pendingReadyIds.has(item.id) && item.status === 'running') {
          state.launcher.pendingReadyIds.delete(item.id);
          newlyReady.push(item);
        }
      });

      const pendingOts = typeof data.pendingOtsCount === 'number' ? data.pendingOtsCount : 0;
      const upgradingOts = Boolean(data.upgradingOts);
      const nextHash = computeLauncherSnapshotHash(data.projects, pendingOts, upgradingOts);
      const changed = nextHash !== state.launcher.snapshotHash;
      state.launcher.projects = data.projects;
      state.launcher.byId = nextMap;
      state.launcher.pendingOtsCount = pendingOts;
      state.launcher.upgradingOts = upgradingOts;
      state.launcher.snapshotHash = nextHash;
      state.launcher.loading = false;

      if (newlyReady.length > 0 && canUseLauncherControls()) {
        const first = newlyReady[0];
        showToast(`● ${first.label || first.id} готов на :${first.port} — нажмите «:${first.port} ↗»`);
      }

      if (changed || forceRender) {
        syncLauncherUiAfterStateChange({ refreshWorkbench: canUseLauncherControls() });
      }
    } catch {
      if (expectedGen !== state.launcher.sessionGen) return;
      state.launcher.online = false;
      deactivateLauncherOwnerSession();
      if (state.mode === 'local') {
        state.mode = 'lab';
      }
      renderWorkbench();
      if (!silent) {
        showToast('Локальный лаунчер отключился');
      }
    }
  }

  async function initLauncherBridge() {
    if (!isLocalHttpOrigin()) return;
    state.launcher.eligible = true;

    try {
      // Guest mode strictly calls ONLY /api/launcher/health — never /session or /projects!
      const healthRes = await fetch('/api/launcher/health', { cache: 'no-store' });
      if (!healthRes.ok) return;
      const health = await healthRes.json();
      if (!health?.ok || health.mode !== 'local-launcher') return;

      state.launcher.online = true;
      state.launcher.port = health.port || null;
      state.launcher.configMissing = Boolean(health.configMissing);

      document.addEventListener('visibilitychange', handleLauncherVisibilityChange);
      renderLauncherStatusPill();

      if (isOwnerActive()) {
        await activateLauncherOwnerSession();
      }
    } catch {
      // Silently stay offline when running on static localhost server without launcher API
    }
  }

  async function startLocalProject(launcherId, { openTab = true } = {}) {
    if (!canUseLauncherControls() || !launcherId) return;
    if (state.launcher.startingIds.has(launcherId)) return;

    state.launcher.startingIds.add(launcherId);
    syncLauncherUiAfterStateChange({ refreshWorkbench: true });

    const result = await launcherPost(`/api/projects/${encodeURIComponent(launcherId)}/start`);
    state.launcher.startingIds.delete(launcherId);

    const body = result.body || {};
    const existing = state.launcher.byId.get(launcherId);

    if (Array.isArray(body.logs)) {
      state.launcher.logsCache.set(launcherId, {
        lines: body.logs,
        lastError: body.error || null,
        exitCode: body.exitCode ?? null,
      });
    }

    if (result.httpStatus === 200 && body.ok && body.status === 'running') {
      state.launcher.pendingReadyIds.delete(launcherId);
      if (existing) {
        existing.status = 'running';
        existing.managed = body.managed ?? true;
        existing.pid = body.pid ?? existing.pid;
        existing.lastError = null;
      }
      syncLauncherUiAfterStateChange({ refreshWorkbench: true });

      if (openTab && isSafeHttpUrl(body.url)) {
        const opened = window.open(body.url, '_blank', 'noopener');
        if (opened) {
          showToast(`▶ Запущен на :${body.port} — открыта новая вкладка`);
        } else {
          showToast(`▶ Готов на :${body.port} — нажмите «● :${body.port} ↗» (вкладка заблокирована браузером)`);
        }
      } else {
        showToast(`▶ Сервер запущен на :${body.port}`);
      }
    } else if (result.httpStatus === 202 && body.ok && body.pending) {
      state.launcher.pendingReadyIds.add(launcherId);
      if (existing) {
        existing.status = 'starting';
        existing.lastError = null;
      }
      syncLauncherUiAfterStateChange({ refreshWorkbench: true });
      showToast(`⏳ ${body.message || `Сервер прогревается на :${body.port}…`}`);
    } else {
      state.launcher.pendingReadyIds.delete(launcherId);
      if (existing) {
        existing.status = 'error';
        existing.lastError = body.error || 'Не удалось запустить сервер';
        existing.exitCode = body.exitCode ?? existing.exitCode;
      }
      syncLauncherUiAfterStateChange({ refreshWorkbench: true });
      showToast(`⚠ Ошибка запуска: ${body.error || 'проверьте логи проекта'}`);
    }

    await refreshLauncherProjects({ silent: true, forceRender: false });
  }

  async function stopLocalProject(launcherId) {
    if (!canUseLauncherControls() || !launcherId) return;
    if (state.launcher.stoppingIds.has(launcherId)) return;

    state.launcher.stoppingIds.add(launcherId);
    state.launcher.pendingReadyIds.delete(launcherId);
    syncLauncherUiAfterStateChange({ refreshWorkbench: true });

    const result = await launcherPost(`/api/projects/${encodeURIComponent(launcherId)}/stop`);
    state.launcher.stoppingIds.delete(launcherId);

    const body = result.body || {};
    const existing = state.launcher.byId.get(launcherId);
    if (existing && body.status) {
      existing.status = body.status;
      if (body.status === 'stopped') {
        existing.pid = null;
        existing.lastError = null;
      }
    }

    if (body.ok && body.managed === false && body.message) {
      showToast(`ℹ ${body.message}`);
    } else if (body.ok) {
      showToast('■ Локальный сервер остановлен');
    } else {
      showToast(`⚠ Не удалось остановить: ${body.error || 'ошибка лаунчера'}`);
    }

    await refreshLauncherProjects({ silent: true, forceRender: true });
  }

  async function openLocalProjectDir(launcherId) {
    if (!canUseLauncherControls() || !launcherId) return;
    const result = await launcherPost(`/api/projects/${encodeURIComponent(launcherId)}/open-dir`);
    const body = result.body || {};
    if (result.ok && body.ok) {
      showToast(`📁 Открыто в Finder: ${body.dirName || launcherId}`);
    } else {
      showToast(`⚠ ${body.error || 'Не удалось открыть папку в Finder'}`);
    }
  }

  async function stampLocalProject(launcherId) {
    if (!canUseLauncherControls() || !launcherId) return;
    if (state.launcher.stampingIds.has(launcherId)) return;

    state.launcher.stampingIds.add(launcherId);
    syncLauncherUiAfterStateChange({ refreshWorkbench: true });

    const result = await launcherPost(`/api/projects/${encodeURIComponent(launcherId)}/stamp`, {
      timeoutMs: 95_000,
    });
    state.launcher.stampingIds.delete(launcherId);

    const body = result.body || {};
    const existing = state.launcher.byId.get(launcherId);
    if (existing && body.stamp) {
      existing.stamp = body.stamp;
    }
    if (typeof body.pendingOtsCount === 'number') {
      state.launcher.pendingOtsCount = body.pendingOtsCount;
    }

    if (result.ok && body.ok && body.stamp?.proofId) {
      const targetProj = state.projects.find(
        (p) => p.localLauncherId === launcherId || p.id === launcherId
      );
      if (targetProj) {
        const s = body.stamp;
        targetProj.tripleLock = {
          protected: true,
          proofId: s.proofId,
          snapshotSha256: s.snapshotSha256 || '',
          snapshotSha256Short: s.snapshotSha256Short || '',
          sshSigned: true,
          sshFormat: 'ssh-ed25519',
          rfc3161Utc: s.stampedAtUtc || new Date().toISOString(),
          rfc3161DateShort: formatShortDate(s.stampedAtUtc || new Date().toISOString()),
          rfc3161Provider: 'FreeTSA',
          otsStatus: s.otsStatus || 'pending-btc',
          otsStatusLabel:
            s.otsStatus === 'confirmed-btc' && s.btcBlockHeight
              ? `Bitcoin блок #${s.btcBlockHeight}`
              : 'Ожидает блок Bitcoin',
          btcBlockHeight: s.btcBlockHeight || null,
        };
        if (dom.projectDialog?.open && state.activeProjectKey === getProjectKey(targetProj)) {
          renderTripleLockBox(targetProj.tripleLock);
        }
      }
      const timeLabel = formatStampDateTime(body.stamp.stampedAtUtc);
      showToast(`🔒 Слепок создан (${timeLabel}): ${body.stamp.proofId}`);
      announce(`Слепок проекта ${launcherId} создан: ${body.stamp.proofId}`);
    } else {
      showToast(`⚠ Ошибка слепка: ${body.error || 'проверьте логи проекта'}`);
    }

    syncLauncherUiAfterStateChange({ refreshWorkbench: true });
    await refreshLauncherProjects({ silent: true, forceRender: true });
  }

  async function upgradeAllLocalStamps() {
    if (!canUseLauncherControls() || state.launcher.upgradingOts) return;

    state.launcher.upgradingOts = true;
    syncLauncherUiAfterStateChange({ refreshWorkbench: true });

    const result = await launcherPost('/api/stamps/upgrade', { timeoutMs: 65_000 });
    state.launcher.upgradingOts = false;

    const body = result.body || {};
    if (typeof body.pendingOtsCount === 'number') {
      state.launcher.pendingOtsCount = body.pendingOtsCount;
    }

    if (result.ok && body.ok) {
      const rem = state.launcher.pendingOtsCount;
      showToast(
        rem === 0
          ? '⚡ Все Bitcoin-квитанции подтверждены в блокчейне ✓'
          : `⚡ Проверка Bitcoin завершена · в ожидании блока: ${rem}`
      );
    } else {
      showToast(`⚠ ${body.error || 'Не удалось проверить Bitcoin OTS'}`);
    }

    await refreshLauncherProjects({ silent: true, forceRender: true });
  }

  async function handleLauncherShutdownClick() {
    if (!canUseLauncherControls() || state.launcher.shuttingDown) return;

    if (!state.launcher.shutdownConfirmArmed) {
      disarmLauncherShutdown();
      state.launcher.shutdownConfirmArmed = true;
      syncLauncherShutdownButtonInDom();
      announce('Подтвердите выключение локального лаунчера повторным нажатием в течение 4 секунд.');
      state.launcher.shutdownConfirmTimer = window.setTimeout(() => {
        state.launcher.shutdownConfirmTimer = null;
        if (!state.launcher.shutdownConfirmArmed || state.launcher.shuttingDown) return;
        state.launcher.shutdownConfirmArmed = false;
        syncLauncherShutdownButtonInDom();
        announce('Выключение лаунчера отменено.');
      }, 4000);
      return;
    }

    const wasFocused = document.activeElement?.dataset?.launcherShutdown === 'true';
    disarmLauncherShutdown();
    state.launcher.shuttingDown = true;
    stopLauncherPolling();
    syncLauncherShutdownButtonInDom();

    const result = await launcherPost('/api/launcher/shutdown', { timeoutMs: 10_000 });
    const body = result.body || {};

    if (result.ok && body.ok) {
      state.launcher.online = false;
      state.launcher.port = null;
      state.launcher.shuttingDown = false;
      deactivateLauncherOwnerSession();
      document.removeEventListener('visibilitychange', handleLauncherVisibilityChange);

      if (state.mode === 'local') {
        state.mode = window.innerWidth < MOBILE_BREAKPOINT ? 'production' : 'lab';
      }
      renderWorkbench();

      if (dom.projectDialog?.open && state.activeProjectKey && !state.isEditingInModal) {
        const activeProject = findProjectByKey(state.activeProjectKey);
        if (activeProject) {
          renderInspectorLauncherPanel(activeProject);
        }
      }

      if (wasFocused) {
        const fallbackFocus =
          window.innerWidth >= MOBILE_BREAKPOINT
            ? dom.modeTabs?.querySelector('[data-mode="lab"]')
            : dom.workbench;
        fallbackFocus?.focus?.({ preventScroll: true });
      }

      showToast('⏻ Локальный лаунчер и дочерние серверы остановлены');
      announce('Локальный лаунчер и все дочерние серверы остановлены.');
      return;
    }

    state.launcher.shuttingDown = false;
    if (canUseLauncherControls()) {
      scheduleLauncherPoll();
      syncLauncherShutdownButtonInDom();
    }
    const errMsg = body.error || 'Не удалось остановить локальный лаунчер.';
    showToast(`⚠ ${errMsg}`);
    announce(`Ошибка остановки лаунчера: ${errMsg}`);
  }

  async function fetchAndRenderProjectLogs(launcherId) {
    if (!canUseLauncherControls() || !launcherId || !dom.dialogLauncherLogsCode) return;
    try {
      const res = await fetch(`/api/projects/${encodeURIComponent(launcherId)}/logs`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (!data?.ok) return;

      const lines = Array.isArray(data.lines) ? data.lines : [];
      state.launcher.logsCache.set(launcherId, {
        lines,
        lastError: data.lastError || null,
        exitCode: data.exitCode ?? null,
      });

      renderProjectLogsIntoDom(lines, data.lastError, data.exitCode);
    } catch {
      // ignore transient network error
    }
  }

  function renderProjectLogsIntoDom(lines, lastError, exitCode) {
    if (!dom.dialogLauncherLogsCode) return;
    const count = Array.isArray(lines) ? lines.length : 0;

    if (dom.dialogLauncherLogsCount) {
      dom.dialogLauncherLogsCount.textContent = `${count} ${pluralRu(count, 'строка', 'строки', 'строк')}`;
    }

    if (dom.dialogLauncherLogsMeta) {
      if (lastError) {
        dom.dialogLauncherLogsMeta.textContent = `Последняя ошибка: ${lastError}`;
      } else if (exitCode !== null && exitCode !== undefined) {
        dom.dialogLauncherLogsMeta.textContent = `Код выхода: ${exitCode} · последние 100 строк`;
      } else {
        dom.dialogLauncherLogsMeta.textContent = 'Последние 100 строк stdout / stderr';
      }
    }

    dom.dialogLauncherLogsCode.textContent =
      count > 0
        ? lines.join('\n')
        : 'Логи пока пусты. Запустите проект, чтобы увидеть вывод сервера.';

    const pre = dom.dialogLauncherLogsCode.parentElement;
    if (pre && count > 0) {
      pre.scrollTop = pre.scrollHeight;
    }
  }

  /* ==================== DETERMINISTIC GAP AUDIT ==================== */

  function auditProject(project) {
    const status = normalizeProjectStatus(project);
    const pct = getProjectProgress(project);
    const ls = project.lifecycleStatus || '';
    const isGuestStealth = !isOwnerActive() && project.visibility === 'stealth';
    const liveUrls = getProjectLiveUrls(project, { allowInGuestStealth: true });
    const hasLiveLink = liveUrls.length > 0;
    const hasRepoLink = isSafeHttpUrl(project.repoUrl);
    const hasLocalBinding = Boolean(project.localLauncherId);
    const hasCase = !project.isPlaceholder && Boolean((project.summary || project.thesis || '').trim());
    const hasOutcome = Boolean((project.outcome || '').trim());

    if (status === 'production') {
      const needsRedesign = ls === 'ждет редизайна';
      const needsCode = ls === 'нужен код';
      const isCleanLive = !needsRedesign && !needsCode && pct >= 100;
      const effectiveHasLink = hasLiveLink || isGuestStealth;
      const stateMissingBadge = needsRedesign
        ? 'Ждёт редизайна'
        : needsCode
        ? 'Нужен код'
        : 'Доработать до 100%';

      const checks = [
        {
          key: 'link',
          shortLabel: 'Домен',
          fullLabel: 'Рабочий домен в сети',
          done: effectiveHasLink,
          missingBadge: 'Нет домена',
        },
        {
          key: 'prod-state',
          shortLabel: isCleanLive ? 'В проде' : needsRedesign ? 'Редизайн' : needsCode ? 'Код' : `${pct}%`,
          fullLabel: 'Стабильно в проде на 100% (без редизайна / выгрузки кода)',
          done: isCleanLive,
          missingBadge: stateMissingBadge,
        },
        {
          key: 'case',
          shortLabel: 'Кейс',
          fullLabel: 'Описание кейса и итог',
          done: isGuestStealth || (hasCase && hasOutcome),
          missingBadge: 'Нет описания кейса',
        },
      ];

      const missing = checks.filter((c) => !c.done);
      const needsProdAction = needsRedesign || needsCode || !effectiveHasLink || pct < 100;
      return {
        checks,
        missing,
        hasGap: missing.length > 0,
        primaryGapText: missing[0]?.missingBadge || 'В проде · 100%',
        hasCase,
        hasLink: effectiveHasLink,
        hasOutcome,
        needsProdAction,
        isArchiveRework: false,
        workMissing: false,
        isRawUnexplored: false,
      };
    }

    if (status === 'work') {
      const isArchiveRework = ls === 'архив · доработка';
      const isPaused = ls === 'на паузе';
      const hasAnyLink = hasLiveLink || hasRepoLink || hasLocalBinding || isGuestStealth;

      const checks = [
        {
          key: 'case',
          shortLabel: 'Кейс',
          fullLabel: 'Описание проекта и текущего статуса',
          done: hasCase,
          missingBadge: 'Нет описания',
        },
        {
          key: 'link',
          shortLabel: 'Ссылка',
          fullLabel: 'Публичный домен, репозиторий или локальный лаунчер',
          done: hasAnyLink,
          missingBadge: 'Нет ссылки / репо',
        },
        {
          key: 'release',
          shortLabel: isArchiveRework ? 'Ре-релиз' : isPaused ? 'Пауза' : 'Релиз',
          fullLabel: isArchiveRework
            ? 'Доработать архив и выложить заново'
            : 'Довести проект до релиза в продакшн',
          done: !isArchiveRework && pct >= 100,
          missingBadge: isArchiveRework
            ? 'Архив к ре-релизу'
            : isPaused
            ? `На паузе · ${pct}%`
            : `В разработке · ${pct}%`,
        },
      ];

      const workMissing = !isArchiveRework && (!hasCase || !hasAnyLink);
      const missing = checks.filter((c) => {
        if (c.key === 'release') return isArchiveRework;
        return !c.done;
      });
      const hasGap = isArchiveRework || workMissing;

      return {
        checks,
        missing,
        hasGap,
        primaryGapText: isArchiveRework
          ? 'Архив к ре-релизу'
          : missing[0]?.missingBadge || (isPaused ? 'На паузе' : 'В разработке'),
        hasCase,
        hasLink: hasAnyLink,
        hasOutcome,
        needsProdAction: false,
        isArchiveRework,
        workMissing,
        isRawUnexplored: false,
      };
    }

    const hasThesis = !project.isPlaceholder && Boolean((project.thesis || project.summary || '').trim());
    const hasMechanics = Array.isArray(project.mechanics) && project.mechanics.length > 0;
    const hasQuestions = Array.isArray(project.validationQuestions) && project.validationQuestions.length > 0;

    const checks = [
      {
        key: 'thesis',
        shortLabel: 'Суть',
        fullLabel: 'Суть идеи и боль пользователя',
        done: hasThesis,
        missingBadge: 'Идея без разбора',
      },
      {
        key: 'mechanics',
        shortLabel: 'Механики',
        fullLabel: 'Ключевые механики',
        done: hasMechanics,
        missingBadge: 'Нет механик',
      },
      {
        key: 'questions',
        shortLabel: 'Валидация',
        fullLabel: 'Вопросы на валидацию без кода',
        done: hasQuestions,
        missingBadge: 'Нет вопросов',
      },
    ];

    const coreMissing = checks.filter((c) => (c.key === 'thesis' || c.key === 'mechanics') && !c.done);
    const isRawUnexplored = Boolean(project.isPlaceholder) || (status === 'idea' && !hasMechanics);
    const hasGap = isRawUnexplored;

    return {
      checks,
      missing: coreMissing,
      hasGap,
      primaryGapText: coreMissing[0]?.missingBadge || (status === 'momentum' ? 'В разгоне' : 'Разобрана'),
      hasCase: hasThesis,
      hasLink: hasLiveLink,
      hasOutcome,
      needsProdAction: false,
      isArchiveRework: false,
      workMissing: false,
      isRawUnexplored,
    };
  }

  function computeLabStats() {
    let productionCount = 0;
    let workCount = 0;
    let momentumCount = 0;
    let rawCount = 0;
    let gapsCount = 0;
    let stealthCount = 0;
    let collabCount = 0;

    let prodActionCount = 0;
    let archiveReworkCount = 0;
    let workMissingCount = 0;
    let ideasUnexplored = 0;

    let prodLiveCount = 0;
    let prodRedesignCount = 0;
    let prodNeedCodeCount = 0;

    let workDevCount = 0;
    let workArchiveCount = 0;
    let workPausedCount = 0;

    let progressSum = 0;

    state.projects.forEach((project) => {
      const status = normalizeProjectStatus(project);
      const ls = project.lifecycleStatus || '';
      const audit = auditProject(project);
      progressSum += getProjectProgress(project);

      if (project.visibility === 'stealth') stealthCount += 1;
      if (project.isCollab) collabCount += 1;

      if (status === 'production') {
        productionCount += 1;
        if (ls === 'ждет редизайна') prodRedesignCount += 1;
        else if (ls === 'нужен код') prodNeedCodeCount += 1;
        else prodLiveCount += 1;
        if (audit.needsProdAction) prodActionCount += 1;
      } else if (status === 'work') {
        workCount += 1;
        if (ls === 'архив · доработка') workArchiveCount += 1;
        else if (ls === 'на паузе') workPausedCount += 1;
        else workDevCount += 1;
        if (audit.isArchiveRework) archiveReworkCount += 1;
        if (audit.workMissing) workMissingCount += 1;
      } else if (status === 'momentum') {
        momentumCount += 1;
        if (audit.isRawUnexplored) ideasUnexplored += 1;
      } else {
        rawCount += 1;
        if (audit.isRawUnexplored) ideasUnexplored += 1;
      }

      if (audit.hasGap) gapsCount += 1;
    });

    const ideasTotal = momentumCount + rawCount;
    const total = state.projects.length;
    const readinessPct = total > 0 ? Math.round(progressSum / total) : 0;

    return {
      total,
      productionCount,
      workCount,
      stackCount: productionCount + workCount,
      momentumCount,
      rawCount,
      ideasTotal,
      gapsCount,
      stealthCount,
      collabCount,
      prodActionCount,
      archiveReworkCount,
      workMissingCount,
      ideasUnexplored,
      prodLiveCount,
      prodRedesignCount,
      prodNeedCodeCount,
      workDevCount,
      workArchiveCount,
      workPausedCount,
      readinessPct,
    };
  }

  /* ==================== FILTERING & SORTING ==================== */

  function matchesSearch(project, normalizedQuery) {
    if (!normalizedQuery) return true;
    const status = normalizeProjectStatus(project);
    const statusObj = state.statusMap.get(status);
    const catObj = state.categoryMap.get(project.category);
    const ownerMode = isOwnerActive();
    const liveUrls = getProjectLiveUrls(project);
    const refItems = extractReferenceItems(project.references);

    const fields = [
      project.number,
      `#${project.number}`,
      project.title,
      project.codename,
      project.summary,
      project.thesis,
      project.publicTeaser,
      project.outcome,
      project.lifecycleStatus,
      getLifecycleLabel(project.lifecycleStatus),
      `${getProjectProgress(project)}%`,
      project.repoUrl,
      statusObj?.label,
      catObj?.label,
      ...liveUrls.flatMap((u) => [u.label, u.url]),
      ...refItems.flatMap((r) => [r.title, r.url, r.note]),
      ...(project.tags || []),
      ...(project.highlights || []),
      ...(project.mechanics || []),
    ];

    if (ownerMode) {
      fields.push(project.privateNotes, project.collabLabel, ...(project.collaborators || []));
    } else if (project.publicCollabLabel) {
      fields.push(project.publicCollabLabel);
    }

    return fields
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  }

  function matchesGapFilter(project) {
    const status = normalizeProjectStatus(project);
    const audit = auditProject(project);
    if (!audit.hasGap) return false;
    if (state.gapFilter === 'prod-action') return status === 'production' && audit.needsProdAction;
    if (state.gapFilter === 'archive-rework') return status === 'work' && audit.isArchiveRework;
    if (state.gapFilter === 'work-missing') return status === 'work' && audit.workMissing;
    if (state.gapFilter === 'ideas-raw') {
      return (status === 'momentum' || status === 'idea') && audit.isRawUnexplored;
    }
    return true;
  }

  function sortProjects(list) {
    return [...list].sort((a, b) => {
      if (Boolean(a.priority) !== Boolean(b.priority)) {
        return a.priority ? -1 : 1;
      }
      return Number(a.number) - Number(b.number);
    });
  }

  /* ==================== RENDER: TOPBAR & LAYER SWITCH ==================== */

  function renderAuthAndTopbar() {
    const unlocked = Boolean(state.unlockedVault);
    const ownerActive = isOwnerActive();
    const unsaved = getUnsavedCount();

    document.body.dataset.authMode = ownerActive ? 'owner' : unlocked ? 'guest-preview' : 'guest';

    if (dom.openAuth) dom.openAuth.hidden = unlocked;
    if (dom.ownerControls) dom.ownerControls.hidden = !unlocked;
    if (dom.openExport) dom.openExport.hidden = !ownerActive;
    if (dom.mobileOpenExport) dom.mobileOpenExport.hidden = !ownerActive;

    if (dom.guestPreviewToggle && dom.guestPreviewLabel) {
      dom.guestPreviewToggle.setAttribute('aria-pressed', String(state.guestPreview));
      const previewText = state.guestPreview ? 'Вернуть владельца' : 'Глазами гостя';
      dom.guestPreviewLabel.textContent = previewText;
      dom.guestPreviewToggle.setAttribute('aria-label', previewText);
    }

    if (dom.guestPreviewBanner) {
      dom.guestPreviewBanner.hidden = !(unlocked && state.guestPreview);
    }

    [dom.unsavedBadge, dom.mobileUnsavedBadge].forEach((badge) => {
      if (!badge) return;
      badge.hidden = unsaved === 0 || !ownerActive;
      badge.textContent = String(unsaved);
    });

    if (dom.dataSourceBadge) {
      dom.dataSourceBadge.textContent = ownerActive
        ? `VAULT // AES-256`
        : `PUBLIC // ${state.dataSourceLabel}`;
    }

    if (dom.networkSourceBadge) {
      dom.networkSourceBadge.textContent = ownerActive
        ? 'READY LABS // VAULT'
        : 'READY LABS // PUBLIC';
    }

    renderLauncherStatusPill();
  }

  function renderLayerVisibility() {
    const isNetwork = state.layer === 'network';
    document.body.dataset.layer = state.layer;

    if (dom.networkView) dom.networkView.hidden = !isNetwork;
    if (dom.labView) dom.labView.hidden = isNetwork;

    dom.switchLayerNetwork?.setAttribute('aria-current', isNetwork ? 'page' : 'false');
    dom.switchLayerLab?.setAttribute('aria-current', !isNetwork ? 'page' : 'false');
  }

  /* ==================== RENDER: VIEW A — PROD LABS · СЕТЬ ==================== */

  function pickNetworkHighlightProjects() {
    // Curated 8-card highlight mix across 3 echelons: production, active work/collab, momentum & stealth
    const preferredNumbers = ['12', '07', '11', '06', '14', '02', '01', '25'];
    const picked = [];
    const seen = new Set();

    preferredNumbers.forEach((num) => {
      const found = state.projects.find((p) => p.number === num);
      if (found && !seen.has(found.number)) {
        picked.push(found);
        seen.add(found.number);
      }
    });

    for (const p of state.projects) {
      if (picked.length >= 8) break;
      if (!seen.has(p.number)) {
        picked.push(p);
        seen.add(p.number);
      }
    }
    return picked;
  }

  function renderNetworkView() {
    const data = state.activeData;
    const net = data?.network;
    if (!net) return;

    const stats = computeLabStats();
    const ownerActive = isOwnerActive();
    const lockMeta = data?.meta?.tripleLock || state.publicData?.meta?.tripleLock;

    if (dom.networkTagline) dom.networkTagline.textContent = net.tagline || '';
    if (dom.networkPositioning) dom.networkPositioning.textContent = net.positioning || '';

    if (dom.networkLockChip && lockMeta?.protected) {
      const isBtcOk = lockMeta.otsStatus === 'confirmed-btc' && lockMeta.btcBlockHeight;
      dom.networkLockChip.textContent = isBtcOk
        ? `🔒 Тройной замок · BTC #${lockMeta.btcBlockHeight} ✓`
        : `🔒 Тройной замок · ${lockMeta.rfc3161DateShort || '28.11'}`;
      dom.networkLockChip.title = `Proof ID: ${lockMeta.proofId} · SHA-256 ${lockMeta.snapshotSha256Short}`;
    }

    if (dom.pulseModePill) {
      dom.pulseModePill.textContent = ownerActive ? '🔓 VAULT LOG' : 'PUBLIC FEED';
      dom.pulseModePill.classList.toggle('is-owner', ownerActive);
    }

    // Live Pulse feed
    if (dom.networkPulseList) {
      dom.networkPulseList.textContent = '';
      const frag = document.createDocumentFragment();
      (net.livePulse || []).forEach((ev) => {
        const li = createEl('li', 'pulse-item');
        const meta = createEl('div', 'pulse-item-meta mono');
        meta.appendChild(createEl('span', '', formatShortDate(ev.date)));
        meta.appendChild(createEl('span', 'pulse-item-tag', ev.tag));
        li.appendChild(meta);

        const text = ownerActive ? ev.privateText || ev.publicText || ev.text : ev.publicText || ev.text;
        li.appendChild(createEl('p', 'pulse-item-text', text));
        frag.appendChild(li);
      });
      dom.networkPulseList.appendChild(frag);
    }

    // Telemetry strip
    const nodes = net.nodes || [];
    const activeNodes = nodes.filter((n) => n.status === 'active').length;
    const stubNodes = nodes.filter((n) => n.status === 'stub' || Boolean(n.isStub)).length;
    const openSlots = Math.max(0, nodes.length - activeNodes - stubNodes);

    if (dom.netStatNodes) {
      if (stubNodes > 0 && openSlots === 0) {
        dom.netStatNodes.textContent = `Узлы: ${activeNodes} активен · ${stubNodes} в сборке`;
      } else {
        dom.netStatNodes.textContent = `Узлы: ${activeNodes} активен · ${nodes.length - activeNodes} слота`;
      }
    }
    if (dom.netStatProjects) dom.netStatProjects.textContent = `Проектов: ${stats.total}`;
    if (dom.netStatCollabs) dom.netStatCollabs.textContent = `⇄ Коллаб: ${stats.collabCount}`;
    if (dom.netStatStealth) dom.netStatStealth.textContent = `🔒 Стелс: ${stats.stealthCount}`;
    if (dom.nodesCount) dom.nodesCount.textContent = `${activeNodes} / ${nodes.length}`;

    // Creator Nodes Grid
    if (dom.networkNodesGrid) {
      dom.networkNodesGrid.textContent = '';
      const frag = document.createDocumentFragment();

      nodes.forEach((node) => {
        const isActive = node.status === 'active';
        const isStub = !isActive && (node.status === 'stub' || Boolean(node.isStub));
        const cardClass = isActive
          ? 'node-card node-card--active'
          : isStub
          ? 'node-card node-card--open node-card--stub'
          : 'node-card node-card--open';
        const card = createEl('article', cardClass);

        const top = createEl('div', 'node-card-top');
        top.appendChild(createEl('span', 'node-code mono', node.code || 'LAB'));

        const pill = createEl(
          'span',
          `node-status-pill ${isActive ? 'node-status-pill--active' : 'node-status-pill--open'}`
        );
        if (isActive) {
          const dot = createEl('span', 'live-dot');
          dot.setAttribute('aria-hidden', 'true');
          pill.appendChild(dot);
        }
        pill.appendChild(
          document.createTextNode(
            node.statusLabel || (isActive ? 'Кипит сейчас' : isStub ? 'Заглушка · Скоро' : 'Слот открыт')
          )
        );
        top.appendChild(pill);
        card.appendChild(top);

        const identity = createEl('div', 'node-identity');
        if (isActive && node.photo) {
          const avatarWrap = createEl('div', 'node-avatar');
          const img = document.createElement('img');
          img.src = `./${node.photo}`;
          img.alt = node.photoAlt || `Портрет ${node.handle}`;
          img.width = 52;
          img.height = 52;
          img.decoding = 'async';
          if (node.photoPosition) img.style.objectPosition = node.photoPosition;
          avatarWrap.appendChild(img);
          identity.appendChild(avatarWrap);
        } else {
          const glyph = isStub ? String(node.name || '•').trim().charAt(0).toUpperCase() : '+';
          const slotBox = createEl(
            'div',
            `node-avatar-slot mono${isStub ? ' node-avatar-slot--stub' : ''}`,
            glyph
          );
          slotBox.setAttribute('aria-hidden', 'true');
          identity.appendChild(slotBox);
        }

        const idText = createEl('div', 'node-identity-text');
        idText.appendChild(createEl('h3', 'node-handle', isActive ? node.handle : node.name));
        idText.appendChild(createEl('p', 'node-role', node.role || ''));
        identity.appendChild(idText);
        card.appendChild(identity);

        if (isActive) {
          const metrics = createEl('div', 'node-metrics-row');
          metrics.appendChild(
            createEl(
              'span',
              'mini-chip mono',
              `${stats.productionCount} прод · ${stats.workCount} в работе · ${stats.ideasTotal} идей`
            )
          );
          if (lockMeta?.protected) {
            metrics.appendChild(
              createEl('span', 'triple-lock-chip mono', `🔒 Замок ${lockMeta.rfc3161DateShort || '28.11'}`)
            );
          }
          card.appendChild(metrics);
        } else if (isStub && node.stubNote) {
          card.appendChild(createEl('p', 'node-stub-note', node.stubNote));
        }

        const specs = createEl('div', 'node-specialties');
        (node.specialties || []).slice(0, 3).forEach((sp) => {
          specs.appendChild(createEl('span', 'mini-chip', sp));
        });
        card.appendChild(specs);

        const footer = createEl('div', 'node-card-footer');
        if (isActive) {
          const openLabBtn = createEl('button', 'btn-primary btn-compact', 'Открыть лабораторию #01 →');
          openLabBtn.type = 'button';
          openLabBtn.dataset.switchLayer = 'lab';
          footer.appendChild(openLabBtn);
        } else if (isStub) {
          const stubBtn = createEl('button', 'btn-secondary btn-compact', 'Обсудить связку →');
          stubBtn.type = 'button';
          const normalizedId = String(node.id || '').replace(/[^a-z0-9]/gi, '');
          stubBtn.dataset.openInquiry = normalizedId ? `client-${normalizedId}` : 'client';
          footer.appendChild(stubBtn);
        } else {
          const slotLabel = node.code === 'NODE #02' || node.id === 'node-02' ? 'Занять слот #02 →' : 'Занять слот #03 →';
          const joinBtn = createEl('button', 'btn-secondary btn-compact', slotLabel);
          joinBtn.type = 'button';
          joinBtn.dataset.openInquiry = node.id === 'node-02' ? 'creator-node02' : 'creator-node03';
          footer.appendChild(joinBtn);
        }
        card.appendChild(footer);
        frag.appendChild(card);
      });

      dom.networkNodesGrid.appendChild(frag);
    }

    // Ecosystem 3-Pillar Strip
    if (dom.networkEcosystemStrip) {
      dom.networkEcosystemStrip.textContent = '';
      const frag = document.createDocumentFragment();
      (net.ecosystemBlocks || []).forEach((block) => {
        const card = createEl('div', 'eco-card');
        const top = createEl('div', 'eco-card-top');
        const titlePrefix = block.id === 'triple-lock' ? '🔒 ' : '';
        top.appendChild(createEl('h3', 'eco-title', `${titlePrefix}${block.title}`));
        const badgeText =
          block.id === 'triple-lock' && lockMeta?.otsStatus === 'confirmed-btc' && lockMeta?.btcBlockHeight
            ? `BTC #${lockMeta.btcBlockHeight} ✓`
            : block.id === 'triple-lock' && lockMeta?.rfc3161DateShort
            ? `${lockMeta.rfc3161DateShort} · ${lockMeta.snapshotSha256Short}`
            : block.badge;
        top.appendChild(createEl('span', 'eco-badge mono', badgeText || ''));
        card.appendChild(top);
        card.appendChild(createEl('p', 'eco-desc', block.description || ''));
        frag.appendChild(card);
      });
      dom.networkEcosystemStrip.appendChild(frag);
    }

    // Highlighted Network & Collab Projects (8 tiles)
    const highlights = pickNetworkHighlightProjects();
    if (dom.networkProjectsCount) {
      dom.networkProjectsCount.textContent = `${highlights.length} из ${stats.total}`;
    }
    if (dom.networkAllProjectsBtn) {
      dom.networkAllProjectsBtn.textContent = `Все ${stats.total} ${pluralRu(
        stats.total,
        'проект',
        'проекта',
        'проектов'
      )} в Узле #01 →`;
    }

    if (dom.networkProjectsGrid) {
      dom.networkProjectsGrid.textContent = '';
      const frag = document.createDocumentFragment();

      highlights.forEach((project) => {
        const isStealth = project.visibility === 'stealth';
        const status = normalizeProjectStatus(project);
        const tile = createEl('button', `net-project-tile${isStealth ? ' is-stealth' : ''}`);
        tile.type = 'button';
        tile.dataset.status = status;
        tile.dataset.openProject = getProjectKey(project);

        const top = createEl('div', 'tile-top');
        top.appendChild(createEl('span', 'drop-number mono', `#${project.number}`));

        const badges = createEl('span', 'tile-top-right');
        if (project.isCollab) {
          badges.appendChild(createEl('span', 'collab-pill mono', '⇄ Коллаб'));
        }
        if (isStealth) {
          badges.appendChild(createEl('span', 'stealth-badge mono', ownerActive ? '🔒 СТЕЛС' : '🔒 STEALTH'));
        } else if (project.lifecycleStatus) {
          badges.appendChild(buildLifecyclePill(project));
        } else {
          badges.appendChild(createEl('span', 'tile-cat', state.categoryMap.get(project.category)?.label || ''));
        }
        top.appendChild(badges);
        tile.appendChild(top);

        tile.appendChild(createEl('span', 'net-project-title', project.title));
        tile.appendChild(buildProgressBar(project, { variant: 'compact' }));

        const subText =
          ownerActive && isStealth
            ? `снаружи: ${project.codename} · ${project.privateNotes || project.thesis || ''}`
            : project.publicTeaser || project.summary || project.thesis || '';
        tile.appendChild(createEl('span', 'net-project-sub', subText));

        const foot = createEl('div', 'net-project-foot mono');
        const collabLabel = ownerActive
          ? project.collabLabel || project.owner || '@nikabargin'
          : project.publicCollabLabel || project.owner || '@nikabargin';
        foot.appendChild(createEl('span', '', collabLabel));
        if (project.tripleLock?.protected) {
          foot.appendChild(createEl('span', 'lock-mini', `🔒 ${project.tripleLock.rfc3161DateShort || '28.11'}`));
        }
        tile.appendChild(foot);

        frag.appendChild(tile);
      });

      dom.networkProjectsGrid.appendChild(frag);
    }
  }

  /* ==================== RENDER: PROFILE & ABOUT ==================== */

  function renderProfile() {
    const profile = state.activeData?.profile;
    if (!profile) return;

    const lockMeta = state.activeData?.meta?.tripleLock || state.publicData?.meta?.tripleLock;

    if (dom.profileGreeting) dom.profileGreeting.textContent = profile.greeting || 'УЗЕЛ #01 · READY LABS';
    if (dom.profileName) dom.profileName.textContent = profile.handle || '@nikabargin';
    if (dom.profileRole) dom.profileRole.textContent = profile.roleBadge || 'Product Builder · 0→1 и AI';
    if (dom.profileTagline) dom.profileTagline.textContent = profile.tagline || '';
    if (dom.profileBio) dom.profileBio.textContent = profile.bio || '';

    if (dom.profilePhoto && profile.photo) {
      dom.profilePhoto.src = `./${profile.photo}`;
      dom.profilePhoto.alt = profile.photoAlt || 'Портрет автора';
      if (profile.photoPosition) dom.profilePhoto.style.objectPosition = profile.photoPosition;
    }

    if (lockMeta?.protected) {
      const isBtcOk = lockMeta.otsStatus === 'confirmed-btc' && lockMeta.btcBlockHeight;
      if (dom.profileTripleLockLabel) {
        dom.profileTripleLockLabel.textContent = `Тройной замок · ${lockMeta.rfc3161DateShort || '28.11'}`;
      }
      if (dom.profileTripleLockHash) {
        dom.profileTripleLockHash.textContent = isBtcOk
          ? `BTC #${lockMeta.btcBlockHeight} ✓`
          : lockMeta.snapshotSha256Short || 'SSH · TSA · BTC';
      }
    }

    if (dom.profileSkills) {
      dom.profileSkills.textContent = '';
      const frag = document.createDocumentFragment();
      (profile.skills || []).forEach((skill) => {
        frag.appendChild(createEl('li', 'skill-chip', skill));
      });
      dom.profileSkills.appendChild(frag);
    }

    if (dom.profileLinks) {
      dom.profileLinks.textContent = '';
      const frag = document.createDocumentFragment();
      (profile.links || []).forEach((link) => {
        if (!isSafeHttpUrl(link.url)) return;
        const a = createEl('a', 'profile-link-btn');
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.appendChild(createEl('span', 'profile-link-label', link.label));
        const arrow = createEl('span', 'profile-link-arrow', '↗');
        arrow.setAttribute('aria-hidden', 'true');
        a.appendChild(arrow);
        frag.appendChild(a);
      });
      dom.profileLinks.appendChild(frag);
    }

    if (dom.missingLinksSlot && dom.missingLinksText) {
      const missing = profile.missingLinks || [];
      if (missing.length > 0) {
        dom.missingLinksSlot.hidden = false;
        dom.missingLinksText.textContent = `${missing.map((m) => m.label).join(' · ')} — слоты пусты`;
      } else {
        dom.missingLinksSlot.hidden = true;
      }
    }

    renderAboutDialogContent(profile);
  }

  function renderAboutDialogContent(profile) {
    const m = profile.manifesto;
    if (!m) return;

    if (dom.aboutDialogTitle) dom.aboutDialogTitle.textContent = m.title || 'О продакте, подходе и Ready Labs';
    if (dom.aboutDialogSubtitle) dom.aboutDialogSubtitle.textContent = m.subtitle || '';
    if (dom.aboutPhoto && profile.photo) {
      dom.aboutPhoto.src = `./${profile.photo}`;
      dom.aboutPhoto.alt = profile.photoAlt || '';
    }
    if (dom.aboutPhotoCaption) dom.aboutPhotoCaption.textContent = profile.photoCaption || '';
    if (dom.aboutHandle) dom.aboutHandle.textContent = profile.handle || '@nikabargin';
    if (dom.aboutRole) dom.aboutRole.textContent = profile.roleBadge || '';
    if (dom.aboutTagline) dom.aboutTagline.textContent = profile.tagline || '';

    if (dom.aboutLinks) {
      dom.aboutLinks.textContent = '';
      (profile.links || []).forEach((link) => {
        if (!isSafeHttpUrl(link.url)) return;
        const a = createEl('a', 'btn-secondary btn-compact', `${link.label} ↗`);
        a.href = link.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        dom.aboutLinks.appendChild(a);
      });
      (profile.missingLinks || []).forEach((slot) => {
        dom.aboutLinks.appendChild(createEl('span', 'gap-badge', `${slot.label}: ${slot.hint}`));
      });
    }

    if (dom.aboutProdlabsSection && dom.aboutProdlabsTitle && dom.aboutProdlabsParagraphs) {
      const hasPL = Array.isArray(m.prodLabsParagraphs) && m.prodLabsParagraphs.length > 0;
      dom.aboutProdlabsSection.hidden = !hasPL;
      dom.aboutProdlabsTitle.textContent = m.prodLabsTitle || 'Зачем сеть Ready Labs';
      dom.aboutProdlabsParagraphs.textContent = '';
      (m.prodLabsParagraphs || []).forEach((text) => {
        dom.aboutProdlabsParagraphs.appendChild(createEl('p', '', text));
      });
    }

    if (dom.aboutWhoTitle) dom.aboutWhoTitle.textContent = m.whoTitle || 'Кто я и как работаю';
    if (dom.aboutWhoParagraphs) {
      dom.aboutWhoParagraphs.textContent = '';
      (m.whoParagraphs || []).forEach((text) => {
        dom.aboutWhoParagraphs.appendChild(createEl('p', '', text));
      });
    }

    if (dom.aboutArsenalTitle) dom.aboutArsenalTitle.textContent = m.arsenalTitle || 'Продуктовый арсенал';
    if (dom.aboutArsenalGrid) {
      dom.aboutArsenalGrid.textContent = '';
      const frag = document.createDocumentFragment();
      (m.arsenal || []).forEach((item) => {
        const li = createEl('li', 'arsenal-card');
        li.appendChild(createEl('strong', 'arsenal-title', item.title));
        if (item.term) li.appendChild(createEl('span', 'arsenal-term', item.term));
        li.appendChild(createEl('p', 'arsenal-text', item.text));
        frag.appendChild(li);
      });
      dom.aboutArsenalGrid.appendChild(frag);
    }

    if (dom.aboutWhyTitle) dom.aboutWhyTitle.textContent = m.whyLabTitle || 'Почему сайт выглядит как живая лаборатория';
    if (dom.aboutWhyParagraphs) {
      dom.aboutWhyParagraphs.textContent = '';
      (m.whyLabParagraphs || []).forEach((text) => {
        dom.aboutWhyParagraphs.appendChild(createEl('p', '', text));
      });
    }
  }

  /* ==================== RENDER: COUNTERS, RADAR & LAB TOOLBAR ==================== */

  function renderTelemetryAndRadar() {
    const stats = computeLabStats();

    if (dom.readinessBar) dom.readinessBar.setAttribute('aria-valuenow', String(stats.readinessPct));
    if (dom.readinessFill) dom.readinessFill.style.width = `${stats.readinessPct}%`;
    if (dom.readinessPct) dom.readinessPct.textContent = `${stats.readinessPct}%`;

    const localCount = getLaunchableProjects().length;
    if (dom.modeTabLocal) {
      dom.modeTabLocal.hidden = !canUseLauncherControls();
    }

    const mapCounts = {
      total: stats.total,
      production: stats.productionCount,
      work: stats.workCount,
      stack: stats.stackCount,
      ideasTotal: stats.ideasTotal,
      gaps: stats.gapsCount,
      local: localCount,
    };

    dom.countNodes.forEach((node) => {
      const key = node.dataset.count;
      if (key && key in mapCounts) {
        node.textContent = String(mapCounts[key]);
      }
    });

    if (dom.radarList) {
      dom.radarList.textContent = '';
      const rows = [
        {
          id: 'prod-action',
          label: 'Продакшн: редизайн / код',
          current: stats.prodActionCount,
          total: stats.productionCount,
        },
        {
          id: 'archive-rework',
          label: 'Архив к ре-релизу',
          current: stats.archiveReworkCount,
          total: stats.workCount,
        },
        {
          id: 'work-missing',
          label: 'В работе без ссылки/кейса',
          current: stats.workMissingCount,
          total: stats.workCount,
        },
        {
          id: 'ideas-raw',
          label: 'Идеи без разбора',
          current: stats.ideasUnexplored,
          total: stats.ideasTotal,
        },
      ];

      const frag = document.createDocumentFragment();
      rows.forEach((row) => {
        const btn = createEl('button', 'radar-row');
        btn.type = 'button';
        btn.dataset.radarFilter = row.id;
        const isActive = state.mode === 'gaps' && state.gapFilter === row.id;
        btn.setAttribute('aria-pressed', String(isActive));
        if (row.current === 0) btn.classList.add('is-done');

        const left = createEl('span', 'radar-row-left');
        const dot = createEl('span', 'radar-row-dot');
        dot.setAttribute('aria-hidden', 'true');
        left.appendChild(dot);
        left.appendChild(createEl('span', 'radar-row-label', row.label));

        btn.appendChild(left);
        btn.appendChild(createEl('span', 'radar-row-count mono', `${row.current} / ${row.total}`));
        frag.appendChild(btn);
      });
      dom.radarList.appendChild(frag);
    }

    if (dom.radarAllClear) {
      dom.radarAllClear.hidden = stats.gapsCount > 0;
    }
  }

  function renderToolbarState() {
    dom.modeTabs?.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mode === state.mode));
    });

    dom.mobileTabs?.querySelectorAll('[data-mobile-tab]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.mobileTab === state.mobileTab));
    });

    document.body.dataset.mobilePanel = state.mobileTab;

    if (dom.searchClear) {
      dom.searchClear.hidden = state.query.length === 0;
    }

    const radarNames = {
      'prod-action': 'Продакшн: редизайн / код',
      'archive-rework': 'Архив к ре-релизу',
      'work-missing': 'В работе без ссылки/кейса',
      'ideas-raw': 'Идеи без разбора',
    };
    const showActiveFilter = state.mode === 'gaps' && state.gapFilter !== 'all';
    if (dom.activeFilterPill && dom.activeFilterLabel) {
      dom.activeFilterPill.hidden = !showActiveFilter;
      if (showActiveFilter) {
        dom.activeFilterLabel.textContent = radarNames[state.gapFilter] || 'Фильтр';
      }
    }

    renderSubfilters();
  }

  function renderSubfilters() {
    if (!dom.subfilterBar || !dom.subfilterPrimary || !dom.subfilterCategories) return;
    const shutdownWasFocused =
      document.activeElement &&
      document.activeElement.dataset &&
      document.activeElement.dataset.launcherShutdown === 'true';
    dom.subfilterPrimary.textContent = '';
    dom.subfilterCategories.textContent = '';

    if (state.mode === 'production') {
      disarmLauncherShutdown();
      dom.subfilterBar.hidden = false;
      dom.subfilterBar.dataset.subfilterMode = 'production';
      dom.subfilterCategories.setAttribute('aria-label', 'Фильтр по категориям');
      const stats = computeLabStats();

      const prodPills = [
        { id: 'all', label: `Все (${stats.productionCount})` },
        { id: 'в проде', label: `В проде (${stats.prodLiveCount})` },
        { id: 'ждет редизайна', label: `Ждёт редизайна (${stats.prodRedesignCount})` },
        { id: 'нужен код', label: `Нужен код (${stats.prodNeedCodeCount})` },
      ];
      prodPills.forEach((item) => {
        const btn = createEl('button', 'sub-pill', item.label);
        btn.type = 'button';
        btn.dataset.prodSub = item.id;
        btn.setAttribute('aria-pressed', String(state.productionSubfilter === item.id));
        dom.subfilterPrimary.appendChild(btn);
      });

      const prodNote = createEl('span', 'subfilter-note mono', 'Живые проекты в сети со своими доменами');
      dom.subfilterCategories.appendChild(prodNote);
      return;
    }

    if (state.mode === 'work') {
      disarmLauncherShutdown();
      dom.subfilterBar.hidden = false;
      dom.subfilterBar.dataset.subfilterMode = 'work';
      dom.subfilterCategories.setAttribute('aria-label', 'Фильтр по категориям');
      const stats = computeLabStats();

      const workPills = [
        { id: 'all', label: `Все (${stats.workCount})` },
        { id: 'в разработке', label: `В разработке (${stats.workDevCount})` },
        { id: 'архив · доработка', label: `Архив · доработка (${stats.workArchiveCount})` },
        { id: 'на паузе', label: `На паузе (${stats.workPausedCount})` },
      ];
      workPills.forEach((item) => {
        const btn = createEl('button', 'sub-pill', item.label);
        btn.type = 'button';
        btn.dataset.workSub = item.id;
        btn.setAttribute('aria-pressed', String(state.workSubfilter === item.id));
        dom.subfilterPrimary.appendChild(btn);
      });

      const workNote = createEl('span', 'subfilter-note mono', 'Разработка, локальные сборки, пауза и архив');
      dom.subfilterCategories.appendChild(workNote);
      return;
    }

    if (state.mode === 'ideas') {
      disarmLauncherShutdown();
      dom.subfilterBar.hidden = false;
      dom.subfilterBar.dataset.subfilterMode = 'ideas';
      dom.subfilterCategories.setAttribute('aria-label', 'Фильтр по категориям');
      const stats = computeLabStats();

      const primaryItems = [
        { id: 'all', label: `Все (${stats.ideasTotal})` },
        { id: 'momentum', label: `Разгон (${stats.momentumCount})` },
        { id: 'idea', label: `Сырые (${stats.rawCount})` },
      ];
      primaryItems.forEach((item) => {
        const btn = createEl('button', 'sub-pill', item.label);
        btn.type = 'button';
        btn.dataset.ideaSub = item.id;
        btn.setAttribute('aria-pressed', String(state.ideaSubfilter === item.id));
        dom.subfilterPrimary.appendChild(btn);
      });

      const cats = [
        { id: 'all', label: 'Все категории' },
        ...(state.activeData?.categories || []),
      ];
      cats.forEach((cat) => {
        const btn = createEl('button', 'sub-pill', cat.label);
        btn.type = 'button';
        btn.dataset.catFilter = cat.id;
        btn.setAttribute('aria-pressed', String(state.categoryFilter === cat.id));
        dom.subfilterCategories.appendChild(btn);
      });
      return;
    }

    if (state.mode === 'gaps') {
      disarmLauncherShutdown();
      dom.subfilterBar.hidden = false;
      dom.subfilterBar.dataset.subfilterMode = 'gaps';
      const stats = computeLabStats();
      const gapPills = [
        { id: 'all', label: `Все пробелы (${stats.gapsCount})` },
        { id: 'prod-action', label: `Продакшн: редизайн / код (${stats.prodActionCount})` },
        { id: 'archive-rework', label: `Архив к ре-релизу (${stats.archiveReworkCount})` },
        { id: 'work-missing', label: `В работе без ссылки/кейса (${stats.workMissingCount})` },
        { id: 'ideas-raw', label: `Идеи без разбора (${stats.ideasUnexplored})` },
      ];
      gapPills.forEach((item) => {
        const btn = createEl('button', 'sub-pill', item.label);
        btn.type = 'button';
        btn.dataset.gapSub = item.id;
        btn.setAttribute('aria-pressed', String(state.gapFilter === item.id));
        dom.subfilterPrimary.appendChild(btn);
      });
      return;
    }

    if (state.mode === 'local' && canUseLauncherControls()) {
      dom.subfilterBar.hidden = false;
      dom.subfilterBar.dataset.subfilterMode = 'local';
      dom.subfilterCategories.setAttribute('aria-label', 'Управление локальным лаунчером');
      const launchable = getLaunchableProjects();
      let runningCount = 0;
      let stoppedCount = 0;
      let needsStampCount = 0;
      launchable.forEach((p) => {
        const rt = getLauncherRuntimeForProject(p);
        const st = getEffectiveRuntimeStatus(rt);
        if (st === 'running' || st === 'starting') runningCount += 1;
        else stoppedCount += 1;
        if (rt?.stamp?.needsStamp !== false) needsStampCount += 1;
      });

      const localPills = [
        { id: 'all', label: `Все локальные (${launchable.length})` },
        { id: 'running', label: `Запущены (${runningCount})` },
        { id: 'stopped', label: `Остановлены (${stoppedCount})` },
        { id: 'needs-stamp', label: `Нужен слепок (${needsStampCount})` },
      ];
      const pillNodes = localPills.map((item) => {
        const btn = createEl('button', 'sub-pill', item.label);
        btn.type = 'button';
        btn.dataset.localSub = item.id;
        btn.setAttribute('aria-pressed', String(state.localSubfilter === item.id));
        return btn;
      });
      dom.subfilterPrimary.replaceChildren(...pillNodes);

      const rightNodes = [];
      if (state.launcher.pendingOtsCount > 0 || state.launcher.upgradingOts) {
        const upBtn = createEl(
          'button',
          'launcher-upgrade-pill mono',
          state.launcher.upgradingOts
            ? '… Проверка Bitcoin'
            : `⚡ Проверить Bitcoin (${state.launcher.pendingOtsCount})`
        );
        upBtn.type = 'button';
        upBtn.disabled = state.launcher.upgradingOts;
        upBtn.dataset.launcherUpgradeOts = 'true';
        upBtn.title = 'Запустить node scripts/stamp.mjs upgrade --all для дожатия Bitcoin-квитанций';
        rightNodes.push(upBtn);
      }

      const note = createEl(
        'span',
        'subfilter-note mono',
        `127.0.0.1:${state.launcher.port || 4310}`
      );
      note.title = 'Локальный loopback-сервер · whitelist projects.local.json';
      rightNodes.push(note);

      const shutdownBtn = createEl('button', 'launcher-shutdown-pill');
      shutdownBtn.type = 'button';
      shutdownBtn.dataset.launcherShutdown = 'true';
      applyLauncherShutdownButtonState(shutdownBtn);
      rightNodes.push(shutdownBtn);

      dom.subfilterCategories.replaceChildren(...rightNodes);
      if (shutdownWasFocused) {
        shutdownBtn.focus({ preventScroll: true });
      }
      return;
    }

    disarmLauncherShutdown();
    delete dom.subfilterBar.dataset.subfilterMode;
    dom.subfilterBar.hidden = true;
  }

  /* ==================== CARD BUILDERS (LAB WORKBENCH) ==================== */

  function buildStatusBadge(statusId) {
    const normalized = statusId === 'stack' ? 'production' : statusId;
    const statusObj = state.statusMap.get(normalized);
    const label = statusObj ? statusObj.shortLabel || statusObj.label : normalized;
    const badge = createEl('span', `status-badge status-badge--${normalized}`);
    const dot = createEl('span', `status-dot status-dot--${normalized}`);
    dot.setAttribute('aria-hidden', 'true');
    badge.appendChild(dot);
    badge.appendChild(document.createTextNode(label));
    return badge;
  }

  function buildLifecyclePill(project) {
    const label = getLifecycleLabel(project?.lifecycleStatus);
    const pill = createEl('span', 'lifecycle-pill mono', label);
    pill.dataset.tone = getProgressTone(project);
    return pill;
  }

  function buildProgressBar(project, { variant = 'card' } = {}) {
    const pct = getProjectProgress(project);
    const tone = getProgressTone(project);
    const lsLabel = getLifecycleLabel(project?.lifecycleStatus);

    const wrap = createEl('div', `proj-progress proj-progress--${variant}`);
    wrap.dataset.tone = tone;

    const track = createEl('div', 'proj-progress-track');
    track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-label', `Готовность «${project?.title || 'проекта'}»`);
    track.setAttribute('aria-valuemin', '0');
    track.setAttribute('aria-valuemax', '100');
    track.setAttribute('aria-valuenow', String(pct));
    track.setAttribute('aria-valuetext', lsLabel ? `${pct}% · ${lsLabel}` : `${pct}%`);

    const fill = createEl('span', 'proj-progress-fill');
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    wrap.appendChild(track);

    const pctEl = createEl('span', 'proj-progress-pct mono', `${pct}%`);
    wrap.appendChild(pctEl);
    return wrap;
  }

  function buildCardDomainsRow(project, { includeRepo = false } = {}) {
    const ownerActive = isOwnerActive();
    const isGuestStealth = project.visibility === 'stealth' && !ownerActive;
    if (isGuestStealth) return null;

    const urls = getProjectLiveUrls(project);
    const showRepo =
      includeRepo &&
      isSafeHttpUrl(project.repoUrl) &&
      !urls.some((u) => u.url === project.repoUrl.trim());

    if (urls.length === 0 && !showRepo) return null;

    const row = createEl('div', 'card-domains');
    urls.forEach((item) => {
      const a = createEl('a', 'domain-link mono');
      a.href = item.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.dataset.externalLink = 'true';
      a.title = `Открыть ${item.url} в новой вкладке`;
      const hostShort = formatUrlHost(item.url);
      a.textContent = `${urls.length > 1 ? hostShort : item.label || hostShort} ↗`;
      row.appendChild(a);
    });

    if (showRepo) {
      const repoA = createEl('a', 'domain-link domain-link--repo mono', 'GitHub ↗');
      repoA.href = project.repoUrl.trim();
      repoA.target = '_blank';
      repoA.rel = 'noopener noreferrer';
      repoA.dataset.externalLink = 'true';
      repoA.title = `Открыть репозиторий ${project.repoUrl.trim()}`;
      row.appendChild(repoA);
    }

    return row;
  }

  function buildCardReferencesRow(project) {
    const ownerActive = isOwnerActive();
    if (project.visibility === 'stealth' && !ownerActive) return null;
    const refs = extractReferenceItems(project.references).filter((r) => r.isLinked);
    if (refs.length === 0) return null;

    const row = createEl('div', 'card-refs-row');
    refs.forEach((ref) => {
      const a = createEl('a', 'card-ref-link mono', `${ref.title} ↗`);
      a.href = ref.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.dataset.externalLink = 'true';
      a.title = ref.note ? `${ref.title} — ${ref.note}` : ref.url;
      row.appendChild(a);
    });
    return row;
  }

  function buildCardLauncherControls(project, runtime, variant = 'card') {
    if (!canUseLauncherControls() || !runtime) return null;

    const status = getEffectiveRuntimeStatus(runtime);
    const wrapClass =
      variant === 'compact' || variant === 'tiny'
        ? 'card-launch-controls card-launch-controls--compact'
        : variant === 'local'
        ? 'card-launch-controls card-launch-controls--lg'
        : 'card-launch-controls';
    const wrap = createEl('span', wrapClass);

    if (status === 'running') {
      const openLink = createEl('a', 'launch-btn launch-btn--running mono');
      openLink.href = isSafeHttpUrl(runtime.url) ? runtime.url : '#';
      openLink.target = '_blank';
      openLink.rel = 'noopener noreferrer';
      openLink.dataset.launcherOpenUrl = runtime.id;
      openLink.title = `Открыть ${runtime.url} в новой вкладке`;
      const dot = createEl('span', 'launch-live-dot');
      dot.setAttribute('aria-hidden', 'true');
      openLink.appendChild(dot);
      openLink.appendChild(document.createTextNode(`:${runtime.port} ↗`));
      wrap.appendChild(openLink);

      const stopBtn = createEl(
        'button',
        'launch-btn launch-btn--stop mono',
        variant === 'local' ? '■ Стоп' : '■'
      );
      stopBtn.type = 'button';
      stopBtn.dataset.launcherStop = runtime.id;
      stopBtn.setAttribute('aria-label', `Остановить ${project.title}`);
      stopBtn.title =
        runtime.managed === false
          ? `Порт :${runtime.port} занят внешним процессом`
          : `Остановить сервер ${project.title}`;
      wrap.appendChild(stopBtn);
      return wrap;
    }

    if (status === 'starting' || status === 'stopping') {
      const busyBtn = createEl('button', 'launch-btn launch-btn--starting mono');
      busyBtn.type = 'button';
      busyBtn.disabled = true;
      busyBtn.setAttribute('aria-busy', 'true');
      const spin = createEl('span', 'launch-spinner');
      spin.setAttribute('aria-hidden', 'true');
      busyBtn.appendChild(spin);
      busyBtn.appendChild(
        document.createTextNode(
          status === 'stopping' ? 'Стоп…' : variant === 'tiny' ? '…' : '… Старт'
        )
      );
      wrap.appendChild(busyBtn);

      if (status === 'starting' && variant === 'local') {
        const abortBtn = createEl('button', 'launch-btn launch-btn--stop mono', '■');
        abortBtn.type = 'button';
        abortBtn.dataset.launcherStop = runtime.id;
        abortBtn.setAttribute('aria-label', `Прервать запуск ${project.title}`);
        abortBtn.title = 'Остановить процесс';
        wrap.appendChild(abortBtn);
      }
      return wrap;
    }

    if (status === 'error') {
      const errBtn = createEl(
        'button',
        'launch-btn launch-btn--error mono',
        variant === 'tiny' ? '!' : '! Ошибка'
      );
      errBtn.type = 'button';
      errBtn.dataset.launcherErrorOpen = getProjectKey(project);
      errBtn.setAttribute('aria-label', `Ошибка запуска ${project.title}. Открыть логи`);
      errBtn.title = runtime.lastError || 'Открыть инспектор с логами ошибки';
      wrap.appendChild(errBtn);

      if (variant === 'local') {
        const retryBtn = createEl('button', 'launch-btn launch-btn--start mono', '▶ Повтор');
        retryBtn.type = 'button';
        retryBtn.dataset.launcherStart = runtime.id;
        retryBtn.title = `Повторить запуск на :${runtime.port}`;
        wrap.appendChild(retryBtn);
      }
      return wrap;
    }

    const startBtn = createEl(
      'button',
      'launch-btn launch-btn--start mono',
      variant === 'tiny' ? '▶' : '▶ Запустить'
    );
    startBtn.type = 'button';
    startBtn.dataset.launcherStart = runtime.id;
    startBtn.setAttribute('aria-label', `Запустить ${project.title} локально на порту ${runtime.port}`);
    startBtn.title = `Запустить локально (${runtime.dirName}) на :${runtime.port}`;
    wrap.appendChild(startBtn);
    return wrap;
  }

  function buildEchelonTile(project) {
    const ownerActive = isOwnerActive();
    const status = normalizeProjectStatus(project);
    const tone = getProgressTone(project);
    const isStealth = project.visibility === 'stealth';
    const isGuestStealth = isStealth && !ownerActive;
    const audit = auditProject(project);
    const runtime = getLauncherRuntimeForProject(project);

    const classes = ['stack-tile'];
    if (isStealth) classes.push('is-stealth-tile');
    if (audit.hasGap && !isGuestStealth && status === 'production') classes.push('has-gap');

    const card = createEl('article', classes.join(' '));
    card.dataset.status = status;
    card.dataset.tone = tone;

    const top = createEl('div', 'tile-top');
    const numText = project.priority ? `★ #${project.number}` : `#${project.number}`;
    top.appendChild(createEl('span', `drop-number mono${project.priority ? ' is-priority' : ''}`, numText));

    const right = createEl('span', 'tile-top-right');
    if (project.isCollab) {
      right.appendChild(createEl('span', 'collab-pill mono', '⇄ Коллаб'));
    }
    if (isStealth) {
      right.appendChild(createEl('span', 'stealth-badge mono', ownerActive ? '🔒 СТЕЛС' : '🔒 STEALTH'));
    } else if (project.lifecycleStatus) {
      right.appendChild(buildLifecyclePill(project));
    }
    top.appendChild(right);
    card.appendChild(top);

    const openBtn = createEl('button', 'tile-open-btn');
    openBtn.type = 'button';
    openBtn.dataset.openProject = getProjectKey(project);
    openBtn.appendChild(createEl('span', 'stack-tile-title', project.title));
    if (ownerActive && isStealth && project.codename) {
      openBtn.appendChild(createEl('span', 'stack-tile-sub mono', `снаружи: ${project.codename}`));
    }
    card.appendChild(openBtn);

    card.appendChild(buildProgressBar(project, { variant: 'compact' }));

    const domainsRow = buildCardDomainsRow(project, { includeRepo: false });
    if (domainsRow) {
      card.appendChild(domainsRow);
    }

    const bottom = createEl('div', 'stack-tile-bottom');
    if (runtime) {
      bottom.appendChild(buildCardLauncherControls(project, runtime, 'compact'));
    } else if (isStealth && project.lifecycleStatus) {
      bottom.appendChild(buildLifecyclePill(project));
    } else if (isGuestStealth) {
      bottom.appendChild(createEl('span', 'tile-cat mono', 'Стелс · Тройной замок'));
    } else {
      const catLabel = state.categoryMap.get(project.category)?.label || project.category;
      bottom.appendChild(createEl('span', 'tile-cat', catLabel));
    }

    const rightFlag = createEl('span', 'tile-top-right');
    if (project.tripleLock?.protected) {
      const lockSpan = createEl('span', 'lock-mini', '🔒');
      lockSpan.title =
        project.tripleLock.otsStatus === 'confirmed-btc' && project.tripleLock.btcBlockHeight
          ? `Тройной замок · BTC #${project.tripleLock.btcBlockHeight} ✓`
          : `Тройной замок · ${project.tripleLock.rfc3161DateShort || '28.11'}`;
      rightFlag.appendChild(lockSpan);
    }
    if (!isGuestStealth) {
      const flag = createEl(
        'span',
        `tile-gap-flag${audit.hasGap ? '' : ' is-ready'}`,
        audit.hasGap ? `+${Math.max(1, audit.missing.length)}` : '✓'
      );
      flag.title = audit.primaryGapText;
      rightFlag.appendChild(flag);
    }
    bottom.appendChild(rightFlag);

    card.appendChild(bottom);
    return card;
  }

  function buildMomentumDeckTile(project) {
    const runtime = getLauncherRuntimeForProject(project);
    const card = createEl('article', 'momentum-tile');

    const top = createEl('div', 'tile-top');
    top.appendChild(createEl('span', 'drop-number mono', `#${project.number}`));

    const badges = createEl('span', 'momentum-badges');
    if (project.priority) {
      badges.appendChild(createEl('span', 'priority-pill mono', 'ПРИОРИТЕТ #1'));
    }
    if (project.isCollab) {
      badges.appendChild(createEl('span', 'collab-pill mono', '⇄ Коллаб'));
    }
    const pill = createEl('span', 'momentum-pill');
    const dot = createEl('span', 'status-dot status-dot--momentum');
    dot.setAttribute('aria-hidden', 'true');
    pill.appendChild(dot);
    pill.appendChild(document.createTextNode('Разгон'));
    badges.appendChild(pill);
    top.appendChild(badges);
    card.appendChild(top);

    const openBtn = createEl('button', 'tile-open-btn');
    openBtn.type = 'button';
    openBtn.dataset.openProject = getProjectKey(project);
    openBtn.appendChild(createEl('span', 'momentum-title', project.title));
    card.appendChild(openBtn);

    card.appendChild(buildProgressBar(project, { variant: 'compact' }));
    card.appendChild(createEl('span', 'momentum-summary', project.summary || project.thesis || ''));

    const refsRow = buildCardReferencesRow(project);
    if (refsRow) {
      card.appendChild(refsRow);
    } else if (runtime) {
      const foot = createEl('div', 'stack-tile-bottom');
      foot.appendChild(buildCardLauncherControls(project, runtime, 'compact'));
      card.appendChild(foot);
    } else if (Array.isArray(project.highlights) && project.highlights.length > 0) {
      const chips = createEl('span', 'momentum-chips');
      project.highlights.slice(0, 3).forEach((text) => {
        chips.appendChild(createEl('span', 'mini-chip', text));
      });
      card.appendChild(chips);
    }

    return card;
  }

  function buildRawIdeaChipTile(project) {
    const ownerActive = isOwnerActive();
    const isStealth = project.visibility === 'stealth';
    const audit = auditProject(project);
    const explored = !audit.isRawUnexplored;
    const runtime = getLauncherRuntimeForProject(project);

    const classes = ['idea-chip-tile'];
    if (isStealth) {
      classes.push(ownerActive ? 'is-stealth-owner' : 'is-stealth-guest');
    } else if (explored) {
      classes.push('is-explored');
    }

    const card = createEl('article', classes.join(' '));
    card.title = isStealth
      ? ownerActive
        ? `${project.title} (снаружи: ${project.codename}) · Стелс`
        : `${project.codename} · Стелс-гипотеза под Тройным замком`
      : `${project.title} · Публичная идея`;

    const openBtn = createEl('button', 'tile-open-btn idea-chip-main');
    openBtn.type = 'button';
    openBtn.dataset.openProject = getProjectKey(project);

    const numText = project.priority ? `★ #${project.number}` : `#${project.number}`;
    openBtn.appendChild(createEl('span', `idea-chip-num mono${project.priority ? ' is-priority' : ''}`, numText));

    const textCol = createEl('span', 'idea-chip-text');
    textCol.appendChild(createEl('span', 'idea-chip-title', project.title));
    if (ownerActive && isStealth && project.codename) {
      textCol.appendChild(createEl('span', 'idea-chip-sub mono', `снаружи: ${project.codename}`));
    }
    textCol.appendChild(buildProgressBar(project, { variant: 'chip' }));
    openBtn.appendChild(textCol);
    card.appendChild(openBtn);

    const meta = createEl('span', 'idea-chip-meta');
    if (runtime) {
      meta.appendChild(buildCardLauncherControls(project, runtime, 'tiny'));
    } else {
      if (project.isCollab) {
        const col = createEl('span', 'collab-pill mono', '⇄');
        col.title = ownerActive ? project.collabLabel || 'Коллаборация' : project.publicCollabLabel || 'Коллаборация';
        meta.appendChild(col);
      }
      if (isStealth) {
        meta.appendChild(createEl('span', 'stealth-badge mono', ownerActive ? '🔒' : 'STEALTH'));
      } else if (project.tripleLock?.protected) {
        const lockIcon = createEl('span', 'lock-mini', '🔒');
        lockIcon.setAttribute('aria-hidden', 'true');
        meta.appendChild(lockIcon);
      }
    }
    card.appendChild(meta);
    return card;
  }

  function buildRichCard(project) {
    const ownerActive = isOwnerActive();
    const status = normalizeProjectStatus(project);
    const tone = getProgressTone(project);
    const isStealth = project.visibility === 'stealth';
    const isGuestStealth = isStealth && !ownerActive;
    const audit = auditProject(project);
    const runtime = getLauncherRuntimeForProject(project);

    const cardClasses = ['rich-card'];
    if (isStealth) cardClasses.push('is-stealth-card');
    if (audit.hasGap && !isGuestStealth) cardClasses.push('has-gap');

    const article = createEl('article', cardClasses.join(' '));
    article.dataset.status = status;
    article.dataset.tone = tone;

    const top = createEl('div', 'tile-top');
    top.appendChild(createEl('span', 'drop-number mono', `#${project.number}`));

    const right = createEl('span', 'tile-top-right');
    if (project.isCollab) {
      right.appendChild(createEl('span', 'collab-pill mono', '⇄ Коллаб'));
    }
    if (isStealth) {
      right.appendChild(createEl('span', 'stealth-badge mono', ownerActive ? '🔒 СТЕЛС' : '🔒 STEALTH'));
    }
    if (project.lifecycleStatus) {
      right.appendChild(buildLifecyclePill(project));
    } else {
      right.appendChild(buildStatusBadge(status));
    }
    top.appendChild(right);
    article.appendChild(top);

    const heading = createEl('h3', 'rich-card-title');
    const openBtn = createEl('button', 'card-open-btn', project.title);
    openBtn.type = 'button';
    openBtn.dataset.openProject = getProjectKey(project);
    heading.appendChild(openBtn);
    article.appendChild(heading);

    if (ownerActive && isStealth && project.codename) {
      article.appendChild(createEl('p', 'rich-card-codename mono', `снаружи: ${project.codename}`));
    }

    article.appendChild(buildProgressBar(project, { variant: 'card' }));

    const domainsRow = buildCardDomainsRow(project, { includeRepo: true });
    if (domainsRow) {
      article.appendChild(domainsRow);
    }

    const summaryText =
      isGuestStealth
        ? project.publicTeaser || project.summary || ''
        : project.summary || project.thesis || '';
    article.appendChild(createEl('p', 'rich-card-summary', summaryText));

    const refsRow = buildCardReferencesRow(project);
    if (refsRow) {
      article.appendChild(refsRow);
    }

    const strip = createEl('div', 'rich-card-gap-strip');
    if (project.priority) {
      strip.appendChild(createEl('span', 'priority-pill mono', 'ПРИОРИТЕТ #1'));
    }
    if (project.tripleLock?.protected) {
      const lockBadge =
        project.tripleLock.otsStatus === 'confirmed-btc' && project.tripleLock.btcBlockHeight
          ? `🔒 BTC #${project.tripleLock.btcBlockHeight}`
          : `🔒 Замок ${project.tripleLock.rfc3161DateShort || '28.11'}`;
      strip.appendChild(createEl('span', 'ready-badge mono', lockBadge));
    }
    if ((status === 'production' || status === 'work') && !isGuestStealth) {
      audit.checks.forEach((check) => {
        const pip = createEl('span', `pip${check.done ? ' is-filled' : ''}`);
        const dot = createEl('span', 'pip-dot');
        dot.setAttribute('aria-hidden', 'true');
        pip.appendChild(dot);
        pip.appendChild(document.createTextNode(check.shortLabel));
        strip.appendChild(pip);
      });
    } else if (audit.hasGap && !isGuestStealth) {
      strip.appendChild(createEl('span', 'gap-badge', audit.primaryGapText));
    }
    article.appendChild(strip);

    const footer = createEl('div', 'rich-card-footer');
    if (runtime) {
      footer.appendChild(buildCardLauncherControls(project, runtime, 'card'));
    } else {
      const catLabel = state.categoryMap.get(project.category)?.label || project.category;
      footer.appendChild(createEl('span', 'category-pill', catLabel));
    }
    const ctaText =
      isGuestStealth
        ? 'Стелс-карта ↗'
        : ownerActive && audit.hasGap
        ? 'Заполнить ↗'
        : 'Карточка ↗';
    footer.appendChild(createEl('span', 'card-cta', ctaText));
    article.appendChild(footer);

    return article;
  }

  function buildLocalProjectCard(project, runtime) {
    const isStealth = project.visibility === 'stealth';
    const status = getEffectiveRuntimeStatus(runtime);

    const article = createEl('article', 'rich-card local-project-card');
    article.dataset.runtime = status === 'stopping' ? 'starting' : status;

    const top = createEl('div', 'tile-top');
    top.appendChild(createEl('span', 'drop-number mono', `#${project.number}`));

    const right = createEl('span', 'tile-top-right');
    if (isStealth) {
      right.appendChild(createEl('span', 'stealth-badge mono', '🔒 СТЕЛС'));
    }

    const rtPill = createEl(
      'span',
      `local-runtime-pill mono${
        status === 'running'
          ? ' is-running'
          : status === 'starting' || status === 'stopping'
          ? ' is-starting'
          : status === 'error'
          ? ' is-error'
          : ''
      }`
    );
    rtPill.textContent =
      status === 'running'
        ? `● :${runtime.port}`
        : status === 'starting'
        ? `◌ :${runtime.port}`
        : status === 'stopping'
        ? '◌ стоп'
        : status === 'error'
        ? '⚠ ошибка'
        : `○ :${runtime.port}`;
    right.appendChild(rtPill);
    top.appendChild(right);
    article.appendChild(top);

    const heading = createEl('h3', 'rich-card-title');
    const openBtn = createEl('button', 'card-open-btn', project.title);
    openBtn.type = 'button';
    openBtn.dataset.openProject = getProjectKey(project);
    heading.appendChild(openBtn);
    article.appendChild(heading);

    if (isStealth && project.codename) {
      article.appendChild(createEl('p', 'rich-card-codename mono', `снаружи: ${project.codename}`));
    }

    article.appendChild(buildProgressBar(project, { variant: 'compact' }));

    const domainsRow = buildCardDomainsRow(project, { includeRepo: false });
    if (domainsRow) {
      article.appendChild(domainsRow);
    }

    const metaStrip = createEl('div', 'local-meta-strip');
    if (runtime.dirName) {
      metaStrip.appendChild(createEl('span', 'mini-chip mono', `📁 ${runtime.dirName}`));
    }
    if (runtime.framework) {
      metaStrip.appendChild(createEl('span', 'mini-chip', runtime.framework));
    }
    if (!runtime.dirExists) {
      metaStrip.appendChild(createEl('span', 'gap-badge', 'Папка не найдена'));
    }
    article.appendChild(metaStrip);

    if (runtime.commandPreview) {
      const cmdLine = createEl('p', 'local-cmd-line mono', runtime.commandPreview);
      cmdLine.title = runtime.commandPreview;
      article.appendChild(cmdLine);
    }

    // Stamp row: last per-project stamp date + delta + 1-click stamp button
    const stamp = runtime.stamp || null;
    const isStamping = state.launcher.stampingIds.has(runtime.id) || Boolean(stamp?.stamping);
    const hasOwnStamp = Boolean(stamp?.hasOwnStamp && stamp?.stampedAtUtc);
    const needsStamp = stamp ? Boolean(stamp.needsStamp) : true;

    const stampRowClass = [
      'local-stamp-row',
      hasOwnStamp && !needsStamp ? 'has-stamp' : 'needs-stamp',
    ].join(' ');
    const stampRow = createEl('div', stampRowClass);

    const stampMeta = createEl('div', 'local-stamp-meta');
    if (hasOwnStamp) {
      const dateEl = document.createElement('time');
      dateEl.className = 'local-stamp-date mono';
      dateEl.dateTime = stamp.stampedAtUtc;
      dateEl.textContent = `🔒 ${formatStampDateTime(stamp.stampedAtUtc)}`;
      dateEl.title = [
        `Последний слепок: ${stamp.proofId}`,
        `Дата: ${formatStampDateTime(stamp.stampedAtUtc, { full: true })}`,
        stamp.snapshotSha256Short ? `SHA-256: ${stamp.snapshotSha256Short}` : null,
        stamp.stampCount > 1 ? `Всего версий: ${stamp.stampCount}` : null,
      ]
        .filter(Boolean)
        .join('\n');
      stampMeta.appendChild(dateEl);
    } else {
      const noStampEl = createEl('span', 'local-stamp-date mono', '○ Нет своего слепка');
      noStampEl.title = stamp?.umbrellaStampedAtUtc
        ? `Пока защищён общим слепком Инкубатора (${formatStampDateTime(stamp.umbrellaStampedAtUtc)}). Нажмите «Запечатать», чтобы зафиксировать сам код проекта.`
        : 'Нажмите «Запечатать», чтобы зафиксировать слепок проекта Тройным замком.';
      stampMeta.appendChild(noStampEl);
    }

    const delta = describeStampDelta(stamp);
    if (delta) {
      const deltaEl = createEl('span', `local-stamp-delta is-${delta.tone} mono`, delta.text);
      deltaEl.title = delta.title;
      stampMeta.appendChild(deltaEl);
    }
    stampRow.appendChild(stampMeta);

    const stampBtn = createEl(
      'button',
      `launch-btn launch-btn--stamp mono${isStamping ? ' is-busy' : hasOwnStamp && !needsStamp ? ' is-fresh' : ''}`
    );
    stampBtn.type = 'button';
    stampBtn.disabled = isStamping || !runtime.dirExists;
    stampBtn.dataset.launcherStamp = runtime.id;
    if (isStamping) {
      stampBtn.setAttribute('aria-busy', 'true');
      const spin = createEl('span', 'launch-spinner');
      spin.setAttribute('aria-hidden', 'true');
      stampBtn.appendChild(spin);
      stampBtn.appendChild(document.createTextNode('Штамп…'));
    } else {
      stampBtn.textContent = hasOwnStamp ? '🔒 Обновить' : '🔒 Запечатать';
    }
    stampBtn.title = hasOwnStamp
      ? `Сделать новый слепок ${project.title} (Тройной замок)`
      : `Сделать первый слепок папки ${runtime.dirName} (SSH + RFC 3161 + Bitcoin OTS)`;
    stampRow.appendChild(stampBtn);
    article.appendChild(stampRow);

    const actions = createEl('div', 'local-card-actions');
    const mainActions = createEl('div', 'local-card-actions-main');
    mainActions.appendChild(buildCardLauncherControls(project, runtime, 'local'));
    actions.appendChild(mainActions);

    const subActions = createEl('div', 'local-card-actions-sub');
    const finderBtn = createEl('button', 'launch-btn launch-btn--subtle mono', 'Finder');
    finderBtn.type = 'button';
    finderBtn.dataset.launcherOpenDir = runtime.id;
    finderBtn.title = `Открыть папку ${runtime.dirName} в Finder`;
    subActions.appendChild(finderBtn);

    const logsBtn = createEl(
      'button',
      'launch-btn launch-btn--subtle mono',
      runtime.logCount > 0 ? `Логи (${runtime.logCount})` : 'Логи'
    );
    logsBtn.type = 'button';
    logsBtn.dataset.launcherLogsOpen = getProjectKey(project);
    logsBtn.title = 'Открыть инспектор с логами процесса';
    subActions.appendChild(logsBtn);

    actions.appendChild(subActions);
    article.appendChild(actions);

    return article;
  }

  /* ==================== RENDER: LAB WORKBENCH ==================== */

  function renderWorkbench() {
    if (state.mode === 'local' && !canUseLauncherControls()) {
      state.mode = window.innerWidth < MOBILE_BREAKPOINT ? 'production' : 'lab';
    }

    renderAuthAndTopbar();
    renderLayerVisibility();
    renderTelemetryAndRadar();
    renderToolbarState();
    renderNetworkView();

    if (!dom.workbenchContent || !dom.emptyState) return;
    dom.workbenchContent.textContent = '';

    const normalizedQuery = state.query.trim().toLowerCase();

    if (state.mode === 'lab') {
      renderLabSplitDeck(normalizedQuery);
    } else if (state.mode === 'production') {
      renderProductionExpanded(normalizedQuery);
    } else if (state.mode === 'work') {
      renderWorkExpanded(normalizedQuery);
    } else if (state.mode === 'ideas') {
      renderIdeasExpanded(normalizedQuery);
    } else if (state.mode === 'gaps') {
      renderGapsQueue(normalizedQuery);
    } else if (state.mode === 'local') {
      renderLocalDeck(normalizedQuery);
    }
  }

  function renderLabSplitDeck(normalizedQuery) {
    const productionItems = sortProjects(
      state.projects.filter((p) => normalizeProjectStatus(p) === 'production' && matchesSearch(p, normalizedQuery))
    );
    const workItems = sortProjects(
      state.projects.filter((p) => normalizeProjectStatus(p) === 'work' && matchesSearch(p, normalizedQuery))
    );
    const momentumItems = sortProjects(
      state.projects.filter((p) => normalizeProjectStatus(p) === 'momentum' && matchesSearch(p, normalizedQuery))
    );
    const rawItems = sortProjects(
      state.projects.filter((p) => normalizeProjectStatus(p) === 'idea' && matchesSearch(p, normalizedQuery))
    );

    const visibleAll = [...productionItems, ...workItems, ...momentumItems, ...rawItems];
    state.navList = visibleAll;

    if (visibleAll.length === 0) {
      showEmptyState('По этому запросу ничего не нашлось', 'Попробуйте другое слово или очистите поиск.');
      return;
    }

    dom.emptyState.hidden = true;
    const deck = createEl('div', 'split-deck');

    // ECHELON 1: В ПРОДАКШНЕ
    if (productionItems.length > 0 || !normalizedQuery) {
      const prodSection = createEl('section', 'deck-section deck-section--production');
      prodSection.setAttribute('aria-label', 'В продакшне — живые проекты в сети');

      const header = createEl('div', 'deck-header');
      const left = createEl('div', 'deck-header-left');
      const dot = createEl('span', 'status-dot status-dot--production');
      dot.setAttribute('aria-hidden', 'true');
      left.appendChild(dot);
      left.appendChild(createEl('h2', 'deck-title mono', '1 · В продакшне'));
      left.appendChild(createEl('span', 'deck-count mono', String(productionItems.length)));
      left.appendChild(
        createEl('span', 'deck-caption', 'Живые проекты в сети со своими доменами')
      );
      header.appendChild(left);

      const moreBtn = createEl('button', 'deck-action', 'Открыть продакшн →');
      moreBtn.type = 'button';
      moreBtn.dataset.switchMode = 'production';
      header.appendChild(moreBtn);
      prodSection.appendChild(header);

      const grid = createEl('div', 'echelon-grid--production');
      productionItems.forEach((p) => grid.appendChild(buildEchelonTile(p)));
      prodSection.appendChild(grid);
      deck.appendChild(prodSection);
    }

    // ECHELON 2: В РАБОТЕ / ЛОКАЛЬНО
    if (workItems.length > 0 || !normalizedQuery) {
      const workSection = createEl('section', 'deck-section deck-section--work');
      workSection.setAttribute('aria-label', 'В работе и локальные проекты');

      const header = createEl('div', 'deck-header');
      const left = createEl('div', 'deck-header-left');
      const dot = createEl('span', 'status-dot status-dot--work');
      dot.setAttribute('aria-hidden', 'true');
      left.appendChild(dot);
      left.appendChild(createEl('h2', 'deck-title mono', '2 · В работе / Локально'));
      left.appendChild(createEl('span', 'deck-count mono', String(workItems.length)));
      left.appendChild(
        createEl('span', 'deck-caption', 'В разработке, на локальном запуске, на паузе и в архиве к доработке')
      );
      header.appendChild(left);

      const moreBtn = createEl('button', 'deck-action', 'Открыть в работе →');
      moreBtn.type = 'button';
      moreBtn.dataset.switchMode = 'work';
      header.appendChild(moreBtn);
      workSection.appendChild(header);

      const grid = createEl('div', 'echelon-grid--work');
      workItems.forEach((p) => grid.appendChild(buildEchelonTile(p)));
      workSection.appendChild(grid);
      deck.appendChild(workSection);
    }

    // ECHELON 3: ИДЕИ (РАЗГОН + СЫРЫЕ)
    if (momentumItems.length > 0 || rawItems.length > 0 || !normalizedQuery) {
      const ownerActive = isOwnerActive();
      const stealthInRaw = rawItems.filter((p) => p.visibility === 'stealth').length;

      const ideasSection = createEl('section', 'deck-section deck-section--ideas');
      ideasSection.setAttribute('aria-label', 'Идеи — активный разгон и сырые гипотезы');

      const header = createEl('div', 'deck-header');
      const left = createEl('div', 'deck-header-left');
      const dot = createEl('span', 'status-dot status-dot--momentum');
      dot.setAttribute('aria-hidden', 'true');
      left.appendChild(dot);
      left.appendChild(createEl('h2', 'deck-title mono', '3 · Идеи'));
      left.appendChild(createEl('span', 'deck-count mono', String(momentumItems.length + rawItems.length)));
      left.appendChild(
        createEl(
          'span',
          'deck-caption',
          ownerActive
            ? `${momentumItems.length} в разгоне · ${stealthInRaw} стелс-идей расшифрованы в сейфе`
            : `${momentumItems.length} в разгоне · ${stealthInRaw} под Стелс-замком (кодовые имена)`
        )
      );
      header.appendChild(left);

      const moreBtn = createEl('button', 'deck-action', 'Все идеи →');
      moreBtn.type = 'button';
      moreBtn.dataset.switchMode = 'ideas';
      header.appendChild(moreBtn);
      ideasSection.appendChild(header);

      if (momentumItems.length > 0) {
        const mGrid = createEl('div', 'momentum-deck-grid');
        momentumItems.forEach((p) => mGrid.appendChild(buildMomentumDeckTile(p)));
        ideasSection.appendChild(mGrid);
      }

      const rawGrid = createEl('div', 'raw-ideas-grid');
      rawItems.forEach((p) => rawGrid.appendChild(buildRawIdeaChipTile(p)));

      if (!normalizedQuery) {
        const addTile = createEl('button', 'idea-add-tile', '+ Новая идея');
        addTile.type = 'button';
        addTile.dataset.triggerAddIdea = 'true';
        rawGrid.appendChild(addTile);
      }

      ideasSection.appendChild(rawGrid);
      deck.appendChild(ideasSection);
    }

    dom.workbenchContent.appendChild(deck);
  }

  function renderProductionExpanded(normalizedQuery) {
    const items = sortProjects(
      state.projects.filter((p) => {
        if (normalizeProjectStatus(p) !== 'production') return false;
        if (state.productionSubfilter !== 'all' && p.lifecycleStatus !== state.productionSubfilter) {
          return false;
        }
        return matchesSearch(p, normalizedQuery);
      })
    );
    state.navList = items;

    if (items.length === 0) {
      showEmptyState('В продакшне по этому фильтру пусто', 'Попробуйте переключить подстатус или очистить поиск.');
      return;
    }

    dom.emptyState.hidden = true;
    const grid = createEl('div', 'expanded-grid');
    items.forEach((p) => grid.appendChild(buildRichCard(p)));
    dom.workbenchContent.appendChild(grid);
  }

  function renderWorkExpanded(normalizedQuery) {
    const items = sortProjects(
      state.projects.filter((p) => {
        if (normalizeProjectStatus(p) !== 'work') return false;
        if (state.workSubfilter !== 'all' && p.lifecycleStatus !== state.workSubfilter) {
          return false;
        }
        return matchesSearch(p, normalizedQuery);
      })
    );
    state.navList = items;

    if (items.length === 0) {
      showEmptyState('В работе по этому фильтру пусто', 'Попробуйте переключить подстатус или очистить поиск.');
      return;
    }

    dom.emptyState.hidden = true;
    const grid = createEl('div', 'expanded-grid');
    items.forEach((p) => grid.appendChild(buildRichCard(p)));
    dom.workbenchContent.appendChild(grid);
  }

  function renderIdeasExpanded(normalizedQuery) {
    const items = sortProjects(
      state.projects.filter((p) => {
        const status = normalizeProjectStatus(p);
        if (status !== 'momentum' && status !== 'idea') return false;
        if (state.ideaSubfilter === 'momentum' && status !== 'momentum') return false;
        if (state.ideaSubfilter === 'idea' && status !== 'idea') return false;
        if (state.categoryFilter !== 'all' && p.category !== state.categoryFilter) return false;
        return matchesSearch(p, normalizedQuery);
      })
    );
    state.navList = items;

    if (items.length === 0) {
      showEmptyState('Идей с такими фильтрами нет', 'Сбросьте категорию или поисковый запрос.');
      return;
    }

    dom.emptyState.hidden = true;
    const grid = createEl('div', 'expanded-grid');
    items.forEach((p) => grid.appendChild(buildRichCard(p)));
    dom.workbenchContent.appendChild(grid);
  }

  function renderGapsQueue(normalizedQuery) {
    const ownerActive = isOwnerActive();
    const items = sortProjects(
      state.projects.filter((p) => matchesGapFilter(p) && matchesSearch(p, normalizedQuery))
    );
    state.navList = items;

    if (items.length === 0) {
      const hasSearch = normalizedQuery.length > 0 || state.gapFilter !== 'all';
      showEmptyState(
        hasSearch ? 'В этой группе пробелов нет' : 'Пробелов нет — витрина собрана',
        hasSearch
          ? 'Все карточки в выбранной категории заполнены или не подходят под поиск.'
          : 'Отличная работа: продакшн в порядке, архивы разобраны, кейсы и идеи описаны.'
      );
      return;
    }

    dom.emptyState.hidden = true;
    const queue = createEl('div', 'gaps-queue');

    items.forEach((project) => {
      const status = normalizeProjectStatus(project);
      const audit = auditProject(project);
      const isStealth = project.visibility === 'stealth';
      const row = createEl('article', 'gap-queue-row');

      const main = createEl('div', 'gap-queue-main');
      const head = createEl('div', 'gap-queue-head');
      head.appendChild(createEl('span', 'drop-number mono', `#${project.number}`));
      head.appendChild(buildStatusBadge(status));
      if (project.lifecycleStatus) {
        head.appendChild(buildLifecyclePill(project));
      }
      if (isStealth) {
        head.appendChild(createEl('span', 'stealth-badge mono', ownerActive ? '🔒 СТЕЛС' : '🔒 STEALTH'));
      }
      head.appendChild(createEl('h3', 'gap-queue-title', project.title));
      main.appendChild(head);

      const badges = createEl('div', 'rich-card-gap-strip');
      audit.missing.forEach((m) => {
        badges.appendChild(createEl('span', 'gap-badge', m.missingBadge));
      });
      if (audit.missing.length === 0 && audit.hasGap) {
        badges.appendChild(createEl('span', 'gap-badge', audit.primaryGapText));
      }
      main.appendChild(badges);
      row.appendChild(main);

      const rightBox = createEl('div', 'gap-queue-right');
      rightBox.appendChild(buildProgressBar(project, { variant: 'queue' }));

      const actionBtn = createEl(
        'button',
        `${ownerActive ? 'btn-primary' : 'btn-secondary'} btn-compact gap-queue-fill-btn`,
        ownerActive ? 'Заполнить →' : 'Открыть →'
      );
      actionBtn.type = 'button';
      if (ownerActive) {
        actionBtn.dataset.fillProject = getProjectKey(project);
      } else {
        actionBtn.dataset.openProject = getProjectKey(project);
      }
      rightBox.appendChild(actionBtn);
      row.appendChild(rightBox);

      queue.appendChild(row);
    });

    dom.workbenchContent.appendChild(queue);
  }

  function renderLocalDeck(normalizedQuery) {
    if (!canUseLauncherControls()) {
      state.mode = 'lab';
      renderLabSplitDeck(normalizedQuery);
      return;
    }

    const allLaunchable = getLaunchableProjects();
    const filtered = allLaunchable.filter((project) => {
      const rt = getLauncherRuntimeForProject(project);
      if (!rt) return false;
      const st = getEffectiveRuntimeStatus(rt);
      if (state.localSubfilter === 'running' && st !== 'running' && st !== 'starting') return false;
      if (state.localSubfilter === 'stopped' && (st === 'running' || st === 'starting')) return false;
      if (state.localSubfilter === 'needs-stamp' && rt.stamp?.needsStamp === false) return false;
      if (!normalizedQuery) return true;
      const extraMatch = [rt.dirName, rt.framework, String(rt.port), rt.commandPreview]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery);
      return extraMatch || matchesSearch(project, normalizedQuery);
    });

    state.navList = filtered;

    if (filtered.length === 0) {
      showEmptyState(
        state.launcher.loading
          ? 'Синхронизация с локальным лаунчером…'
          : state.launcher.configMissing
          ? 'Локальный конфиг projects.local.json не найден'
          : 'Подходящих локальных проектов нет',
        state.launcher.loading
          ? 'Проверяем порты и статусы проектов на 127.0.0.1…'
          : state.launcher.configMissing
          ? 'Создайте projects.local.json по шаблону projects.local.example.json в корне репозитория.'
          : 'Сбросьте фильтр статуса или поисковый запрос.'
      );
      return;
    }

    dom.emptyState.hidden = true;
    const grid = createEl('div', 'local-deck-grid');
    filtered.forEach((project) => {
      const rt = getLauncherRuntimeForProject(project);
      if (rt) grid.appendChild(buildLocalProjectCard(project, rt));
    });
    dom.workbenchContent.appendChild(grid);
  }

  function showEmptyState(title, text) {
    if (!dom.emptyState) return;
    dom.emptyState.hidden = false;
    if (dom.emptyTitle) dom.emptyTitle.textContent = title;
    if (dom.emptyText) dom.emptyText.textContent = text;
  }

  /* ==================== AUTH MODAL (WEB CRYPTO UNLOCK) ==================== */

  function openAuthModal(triggerElement, contextMessage = '', pendingAction = null) {
    if (!dom.authDialog || !dom.authForm) return;
    state.authPendingAction = pendingAction;
    dom.authForm.reset();
    setFieldError(dom.authPassphrase, dom.authError, '');

    if (dom.authPassphrase) {
      dom.authPassphrase.type = 'password';
    }
    if (dom.authToggleVis) {
      dom.authToggleVis.textContent = 'Показать';
      dom.authToggleVis.setAttribute('aria-pressed', 'false');
    }

    if (dom.authContextNote) {
      dom.authContextNote.hidden = !contextMessage;
      dom.authContextNote.textContent = contextMessage;
    }

    const env = state.vaultEnvelope;
    if (dom.authVaultCounts) {
      const totalCnt = env?.meta?.projectCount || state.publicData?.meta?.counts?.total || state.projects.length || 34;
      const stealthCnt = env?.meta?.stealthCount || state.publicData?.meta?.counts?.stealth || 19;
      dom.authVaultCounts.textContent = `${totalCnt} ${pluralRu(totalCnt, 'проект', 'проекта', 'проектов')} · ${stealthCnt} стелс`;
    }
    if (dom.authDemoBox) {
      dom.authDemoBox.hidden = !Boolean(env?.isDemoPassphrase);
    }

    openModal(dom.authDialog, triggerElement);
    dom.authPassphrase?.focus();
  }

  async function handleAuthSubmit(event) {
    event.preventDefault();
    const passphrase = dom.authPassphrase?.value || '';
    if (!passphrase.trim()) {
      setFieldError(dom.authPassphrase, dom.authError, 'Введите пароль от сейфа.');
      dom.authPassphrase?.focus();
      return;
    }

    setFieldError(dom.authPassphrase, dom.authError, '');
    if (dom.authSubmit) {
      dom.authSubmit.disabled = true;
      dom.authSubmit.textContent = 'Расшифровка…';
    }

    try {
      const decrypted = await decryptVault(state.vaultEnvelope, passphrase);
      if (!decrypted || !Array.isArray(decrypted.projects)) {
        throw new Error('Повреждённая структура сейфа.');
      }

      state.unlockedVault = decrypted;
      state.guestPreview = false;
      state.ownerEdits = readOwnerEdits();

      rebuildActiveDataset();
      renderProfile();
      if (state.launcher.online) {
        await activateLauncherOwnerSession();
      }
      renderWorkbench();

      const pending = state.authPendingAction;
      state.authPendingAction = null;
      dom.authDialog.close();

      showToast('🔓 Сейф расшифрован (AES-256-GCM) · Режим владельца активен');
      announce('Сейф владельца расшифрован. Приватные названия и заметки доступны.');

      if (typeof pending === 'function') {
        pending();
      } else if (dom.projectDialog?.open && state.activeProjectKey) {
        const refreshed = findProjectByKey(state.activeProjectKey);
        if (refreshed) renderProjectModal(refreshed, false);
      }
    } catch (err) {
      const msg =
        err?.name === 'OperationError'
          ? 'Неверный пароль: не удалось проверить подпись AES-256-GCM. Сейф остался закрыт.'
          : err?.message || 'Не удалось расшифровать сейф.';
      setFieldError(dom.authPassphrase, dom.authError, msg);
      dom.authPassphrase?.focus();
      dom.authPassphrase?.select();
    } finally {
      if (dom.authSubmit) {
        dom.authSubmit.disabled = false;
        dom.authSubmit.textContent = 'Расшифровать (AES-256-GCM)';
      }
    }
  }

  function lockOwnerVault() {
    state.unlockedVault = null;
    state.guestPreview = false;
    state.isEditingInModal = false;
    deactivateLauncherOwnerSession();
    if (state.mode === 'local') {
      state.mode = window.innerWidth < MOBILE_BREAKPOINT ? 'stack' : 'lab';
    }
    rebuildActiveDataset();
    renderProfile();
    renderWorkbench();

    if (dom.projectDialog?.open && state.activeProjectKey) {
      const refreshed = findProjectByKey(state.activeProjectKey);
      if (refreshed) renderProjectModal(refreshed, false);
    }

    showToast('🔒 Сейф закрыт и очищен из памяти · Включён гостевой режим');
    announce('Вы вышли в гостевой режим.');
  }

  function toggleGuestPreview(forceValue) {
    if (!state.unlockedVault) return;
    state.guestPreview = typeof forceValue === 'boolean' ? forceValue : !state.guestPreview;
    state.isEditingInModal = false;
    if (state.guestPreview) {
      deactivateLauncherOwnerSession();
      if (state.mode === 'local') {
        state.mode = window.innerWidth < MOBILE_BREAKPOINT ? 'production' : 'lab';
      }
    }
    rebuildActiveDataset();
    renderProfile();
    renderWorkbench();

    if (!state.guestPreview && state.launcher.online) {
      activateLauncherOwnerSession();
    }

    if (dom.projectDialog?.open && state.activeProjectKey) {
      const refreshed = findProjectByKey(state.activeProjectKey);
      if (refreshed) renderProjectModal(refreshed, false);
    }

    showToast(
      state.guestPreview
        ? '◉ Режим «Глазами гостя» — приватные названия скрыты'
        : '🔓 Возврат в режим владельца — сейф виден полностью'
    );
    announce(state.guestPreview ? 'Включён просмотр глазами гостя.' : 'Включён полный режим владельца.');
  }

  /* ==================== PROJECT INSPECTOR MODAL + PRIVACY TOGGLE ==================== */

  function populateList(sectionEl, listEl, items) {
    if (!sectionEl || !listEl) return;
    listEl.textContent = '';
    if (!Array.isArray(items) || items.length === 0) {
      sectionEl.hidden = true;
      return;
    }
    sectionEl.hidden = false;
    const frag = document.createDocumentFragment();
    items.forEach((item) => frag.appendChild(createEl('li', '', item)));
    listEl.appendChild(frag);
  }

  function renderReferencesList(sectionEl, listEl, references) {
    if (!sectionEl || !listEl) return;
    listEl.textContent = '';
    const items = extractReferenceItems(references);
    if (items.length === 0) {
      sectionEl.hidden = true;
      return;
    }
    sectionEl.hidden = false;
    const frag = document.createDocumentFragment();
    items.forEach((ref) => {
      const li = createEl('li', ref.isLinked ? 'is-reference-linked' : '');
      if (ref.isLinked && isSafeHttpUrl(ref.url)) {
        const a = createEl('a', 'reference-link', `${ref.title} ↗`);
        a.href = ref.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        li.appendChild(a);
        if (ref.note) {
          li.appendChild(createEl('span', 'reference-note', `— ${ref.note}`));
        }
      } else {
        li.textContent = ref.note ? `${ref.title} — ${ref.note}` : ref.title;
      }
      frag.appendChild(li);
    });
    listEl.appendChild(frag);
  }

  function renderTripleLockBox(tripleLock) {
    if (!dom.dialogTripleLock || !dom.dialogLockProofId || !dom.dialogLockPills) return;
    if (!tripleLock?.protected) {
      dom.dialogTripleLock.hidden = true;
      return;
    }

    dom.dialogTripleLock.hidden = false;
    dom.dialogLockProofId.textContent = tripleLock.proofId || '—';
    dom.dialogLockPills.textContent = '';

    const isBtcConfirmed = tripleLock.otsStatus === 'confirmed-btc';
    const btcLabel = isBtcConfirmed
      ? tripleLock.btcBlockHeight
        ? `Bitcoin OTS: Блок #${tripleLock.btcBlockHeight} ✓`
        : `Bitcoin OTS: ${tripleLock.otsStatusLabel || 'Подтверждён'} ✓`
      : `Bitcoin OTS: ${tripleLock.otsStatusLabel || 'ожидает блок'}`;

    const pills = [
      { label: tripleLock.sshSigned ? `SSH ${tripleLock.sshFormat || 'ed25519'} ✓` : 'SSH', ok: Boolean(tripleLock.sshSigned) },
      {
        label: tripleLock.rfc3161Utc
          ? `RFC 3161: ${tripleLock.rfc3161Utc.replace('T', ' ').replace('Z', ' UTC')} (${tripleLock.rfc3161Provider || 'TSA'})`
          : 'RFC 3161',
        ok: Boolean(tripleLock.rfc3161Utc),
      },
      {
        label: btcLabel,
        ok: isBtcConfirmed,
      },
      {
        label: `SHA-256: ${tripleLock.snapshotSha256Short || '—'}`,
        ok: false,
      },
    ];

    pills.forEach((item) => {
      dom.dialogLockPills.appendChild(createEl('span', `lock-detail-pill${item.ok ? ' is-ok' : ''}`, item.label));
    });
  }

  function renderInspectorLauncherPanel(project, { openLogs = false, resetDetails = false } = {}) {
    if (!dom.dialogLauncherPanel) return;

    const runtime = getLauncherRuntimeForProject(project);
    if (!runtime) {
      dom.dialogLauncherPanel.hidden = true;
      dom.dialogLauncherPanel.removeAttribute('data-launcher-id');
      if (dom.dialogLauncherLogsDetails) dom.dialogLauncherLogsDetails.open = false;
      return;
    }

    const status = getEffectiveRuntimeStatus(runtime);
    const visualStatus = status === 'stopping' ? 'starting' : status;

    dom.dialogLauncherPanel.hidden = false;
    dom.dialogLauncherPanel.dataset.launcherId = runtime.id;
    dom.dialogLauncherPanel.dataset.runtime = visualStatus;

    if (dom.dialogLauncherStatus) {
      dom.dialogLauncherStatus.className = `launcher-status-chip mono${
        status === 'running'
          ? ' is-running'
          : status === 'starting' || status === 'stopping'
          ? ' is-starting'
          : status === 'error'
          ? ' is-error'
          : ''
      }`;
      dom.dialogLauncherStatus.textContent =
        status === 'running'
          ? runtime.managed === false
            ? `● Запущен на :${runtime.port} (внешний)`
            : `● Запущен на :${runtime.port}`
          : status === 'starting'
          ? `◌ Запускается на :${runtime.port}…`
          : status === 'stopping'
          ? '◌ Останавливается…'
          : status === 'error'
          ? `⚠ Ошибка (:${runtime.port})`
          : `○ Остановлен (:${runtime.port})`;
    }

    if (dom.dialogLauncherDir) {
      dom.dialogLauncherDir.textContent = `📁 ${runtime.dirName || runtime.id}`;
    }

    if (dom.dialogLauncherFramework) {
      dom.dialogLauncherFramework.hidden = !runtime.framework;
      dom.dialogLauncherFramework.textContent = runtime.framework || '';
    }

    if (dom.dialogLauncherCmd) {
      dom.dialogLauncherCmd.hidden = !runtime.commandPreview;
      dom.dialogLauncherCmd.textContent = runtime.commandPreview || '';
      dom.dialogLauncherCmd.title = runtime.commandPreview || '';
    }

    if (dom.dialogLauncherError) {
      const errText =
        status === 'error'
          ? runtime.lastError || 'Процесс завершился с ошибкой — раскройте логи ниже.'
          : !runtime.dirExists
          ? `Локальная папка не найдена: ${runtime.dirName}`
          : '';
      dom.dialogLauncherError.hidden = !errText;
      dom.dialogLauncherError.textContent = errText;
    }

    if (dom.dialogLauncherStart) {
      const showStart = status === 'stopped' || status === 'error' || status === 'starting';
      dom.dialogLauncherStart.hidden = !showStart;
      dom.dialogLauncherStart.disabled = status === 'starting' || status === 'stopping';
      dom.dialogLauncherStart.textContent =
        status === 'starting'
          ? '… Запускается'
          : status === 'error'
          ? '▶ Запустить повторно'
          : '▶ Запустить и открыть';
    }

    if (dom.dialogLauncherOpenUrl) {
      const showUrl = status === 'running' && isSafeHttpUrl(runtime.url);
      dom.dialogLauncherOpenUrl.hidden = !showUrl;
      if (showUrl) {
        dom.dialogLauncherOpenUrl.href = runtime.url;
        dom.dialogLauncherOpenUrl.textContent = `↗ Открыть :${runtime.port}`;
      }
    }

    if (dom.dialogLauncherStop) {
      const showStop = status === 'running' || status === 'starting' || status === 'stopping';
      dom.dialogLauncherStop.hidden = !showStop;
      dom.dialogLauncherStop.disabled = status === 'stopping';
      dom.dialogLauncherStop.textContent = status === 'stopping' ? '… Остановка' : '■ Остановить';
    }

    // Per-project Triple-Lock stamp strip inside Inspector Launcher panel
    if (dom.dialogLauncherStampBar) {
      const stamp = runtime.stamp || null;
      const isStamping = state.launcher.stampingIds.has(runtime.id) || Boolean(stamp?.stamping);
      const hasOwnStamp = Boolean(stamp?.hasOwnStamp && stamp?.stampedAtUtc);
      const needsStamp = stamp ? Boolean(stamp.needsStamp) : true;

      dom.dialogLauncherStampBar.classList.toggle('has-stamp', hasOwnStamp && !needsStamp);
      dom.dialogLauncherStampBar.classList.toggle('needs-stamp', !hasOwnStamp || needsStamp);

      if (dom.dialogLauncherStampDate) {
        if (hasOwnStamp) {
          dom.dialogLauncherStampDate.setAttribute('datetime', stamp.stampedAtUtc);
          const verSuffix = stamp.stampCount > 1 ? ` · версий: ${stamp.stampCount}` : '';
          dom.dialogLauncherStampDate.textContent = `${formatStampDateTime(stamp.stampedAtUtc, { full: true })}${verSuffix}`;
          dom.dialogLauncherStampDate.title = `Proof ID: ${stamp.proofId}${stamp.snapshotSha256Short ? ` · SHA-256 ${stamp.snapshotSha256Short}` : ''}`;
        } else {
          dom.dialogLauncherStampDate.removeAttribute('datetime');
          dom.dialogLauncherStampDate.textContent = 'Ещё не запечатан отдельно';
          dom.dialogLauncherStampDate.title = stamp?.umbrellaStampedAtUtc
            ? `Пока защищён общим слепком Инкубатора (${formatStampDateTime(stamp.umbrellaStampedAtUtc, { full: true })})`
            : '';
        }
      }

      if (dom.dialogLauncherStampBadge) {
        const delta = describeStampDelta(stamp);
        if (delta) {
          dom.dialogLauncherStampBadge.hidden = false;
          dom.dialogLauncherStampBadge.className = `launcher-stamp-badge is-${delta.tone} mono`;
          dom.dialogLauncherStampBadge.textContent = delta.text;
          dom.dialogLauncherStampBadge.title = delta.title;
        } else {
          dom.dialogLauncherStampBadge.hidden = true;
        }
      }

      if (dom.dialogLauncherStampBtn) {
        dom.dialogLauncherStampBtn.disabled = isStamping || !runtime.dirExists;
        dom.dialogLauncherStampBtn.className = `launch-btn launch-btn--stamp mono${
          isStamping ? ' is-busy' : hasOwnStamp && !needsStamp ? ' is-fresh' : ''
        }`;
        if (isStamping) {
          dom.dialogLauncherStampBtn.setAttribute('aria-busy', 'true');
          const spin = createEl('span', 'launch-spinner');
          spin.setAttribute('aria-hidden', 'true');
          dom.dialogLauncherStampBtn.replaceChildren(spin, document.createTextNode('Запечатываю…'));
        } else {
          dom.dialogLauncherStampBtn.removeAttribute('aria-busy');
          dom.dialogLauncherStampBtn.textContent = hasOwnStamp
            ? '🔒 Обновить слепок'
            : '🔒 Запечатать сейчас';
        }
      }

      if (dom.dialogLauncherUpgradeBtn) {
        const showUpgrade = stamp?.otsStatus === 'pending-btc' || state.launcher.upgradingOts;
        dom.dialogLauncherUpgradeBtn.hidden = !showUpgrade;
        dom.dialogLauncherUpgradeBtn.disabled = state.launcher.upgradingOts;
        dom.dialogLauncherUpgradeBtn.textContent = state.launcher.upgradingOts
          ? '… Проверка Bitcoin'
          : '⚡ Проверить Bitcoin';
      }
    }

    if (dom.dialogLauncherLogsDetails) {
      if (openLogs) {
        dom.dialogLauncherLogsDetails.open = true;
      } else if (resetDetails) {
        dom.dialogLauncherLogsDetails.open = false;
      }

      const cached = state.launcher.logsCache.get(runtime.id);
      if (cached) {
        renderProjectLogsIntoDom(cached.lines, cached.lastError, cached.exitCode);
      } else if (dom.dialogLauncherLogsCount) {
        const cnt = runtime.logCount || 0;
        dom.dialogLauncherLogsCount.textContent = `${cnt} ${pluralRu(cnt, 'строка', 'строки', 'строк')}`;
        if (dom.dialogLauncherLogsCode && !dom.dialogLauncherLogsDetails.open) {
          dom.dialogLauncherLogsCode.textContent =
            cnt > 0
              ? 'Раскройте секцию, чтобы загрузить логи процесса…'
              : 'Логи пока пусты. Запустите проект, чтобы увидеть вывод сервера.';
        }
      }

      if (openLogs || dom.dialogLauncherLogsDetails.open) {
        fetchAndRenderProjectLogs(runtime.id);
      }
    }
  }

  function disarmDeleteProject() {
    window.clearTimeout(state.deleteConfirmTimer);
    state.deleteConfirmTimer = null;
    state.deleteConfirmArmed = false;
    if (dom.deleteProjectBtn) {
      dom.deleteProjectBtn.classList.remove('is-armed');
      dom.deleteProjectBtn.textContent = 'Удалить';
    }
  }

  function handleDeleteProjectClick() {
    if (!isOwnerActive() || !state.activeProjectKey) return;
    const project = findProjectByKey(state.activeProjectKey);
    if (!project) return;

    if (!state.deleteConfirmArmed) {
      state.deleteConfirmArmed = true;
      if (dom.deleteProjectBtn) {
        dom.deleteProjectBtn.classList.add('is-armed');
        dom.deleteProjectBtn.textContent = 'Точно удалить?';
      }
      announce(`Нажмите «Точно удалить?» ещё раз в течение 4 секунд, чтобы удалить ${project.title}.`);
      window.clearTimeout(state.deleteConfirmTimer);
      state.deleteConfirmTimer = window.setTimeout(() => {
        disarmDeleteProject();
      }, 4000);
      return;
    }

    disarmDeleteProject();

    const id = project.id;
    const num = project.number;
    const title = project.title;

    if (project._isAdded) {
      state.ownerEdits.added = (state.ownerEdits.added || []).filter((item) => item.id !== id);
    } else {
      const deleted = new Set(state.ownerEdits.deletedIds || []);
      deleted.add(id);
      state.ownerEdits.deletedIds = [...deleted];
    }
    if (state.ownerEdits.overrides && id in state.ownerEdits.overrides) {
      delete state.ownerEdits.overrides[id];
    }

    saveOwnerEdits();
    rebuildActiveDataset();
    dom.projectDialog?.close();
    renderWorkbench();

    showToast(`🗑 #${num} «${title}» удалено · Сохрани в «Экспорт» (откат: Экспорт → Сбросить)`);
    announce(`Проект ${title} удалён из локального сейфа.`);
  }

  function setEditMode(isEditing, project) {
    const ownerActive = isOwnerActive();
    const canEdit = ownerActive && Boolean(project);
    state.isEditingInModal = canEdit && isEditing;

    if (dom.inspectorEditForm) dom.inspectorEditForm.hidden = !state.isEditingInModal;
    if (dom.inspectorReadView) {
      const isGuestStealth = !ownerActive && project?.visibility === 'stealth';
      dom.inspectorReadView.hidden = state.isEditingInModal || isGuestStealth;
    }
    if (dom.toggleEditBtn) {
      dom.toggleEditBtn.hidden = !canEdit;
      dom.toggleEditBtn.textContent = state.isEditingInModal ? 'Скрыть форму' : 'Дозаполнить / Редактировать';
    }
    if (dom.deleteProjectBtn) {
      dom.deleteProjectBtn.hidden = !canEdit;
    }
    disarmDeleteProject();
    setFieldError(dom.editLiveUrl, dom.editError, '');
    setFieldError(dom.editLiveUrls, dom.editError, '');

    if (state.isEditingInModal && project) {
      const status = normalizeProjectStatus(project);
      const lifecycle = project.lifecycleStatus || DEFAULT_LIFECYCLE_BY_STATUS[status] || 'идея';
      const pct = getProjectProgress(project);
      const allLiveUrls = getProjectLiveUrls(project, { allowInGuestStealth: true });

      if (dom.editTitle) dom.editTitle.value = project.title || '';
      if (dom.editCodename) dom.editCodename.value = project.codename || '';
      if (dom.editStatus) dom.editStatus.value = status;
      if (dom.editLifecycle) {
        const hasOption = Array.from(dom.editLifecycle.options).some((opt) => opt.value === lifecycle);
        dom.editLifecycle.value = hasOption ? lifecycle : DEFAULT_LIFECYCLE_BY_STATUS[status] || 'идея';
      }
      syncProgressControl(dom.editProgressRange, dom.editProgressNumber, dom.editProgressField, pct, {
        status,
        lifecycleStatus: dom.editLifecycle?.value || lifecycle,
      });
      if (dom.editProgressNumber) dom.editProgressNumber.value = String(pct);

      if (dom.editCategory) dom.editCategory.value = project.category || 'tools-media';
      if (dom.editVisibility) dom.editVisibility.value = project.visibility === 'stealth' ? 'stealth' : 'public';
      if (dom.editPublicTeaser) dom.editPublicTeaser.value = project.publicTeaser || '';
      if (dom.editPrivateNotes) dom.editPrivateNotes.value = project.privateNotes || '';
      if (dom.editSummaryLabel) {
        dom.editSummaryLabel.textContent =
          status === 'production' || status === 'work'
            ? 'Короткое описание проекта (задача и роль)'
            : 'Подробный тезис и боль пользователя';
      }
      if (dom.editSummary) dom.editSummary.value = project.isPlaceholder ? '' : project.thesis || project.summary || '';
      if (dom.editLiveUrl) dom.editLiveUrl.value = allLiveUrls[0]?.url || project.liveUrl || '';
      if (dom.editLiveUrls) dom.editLiveUrls.value = formatExtraLiveUrlsForEdit(project);
      if (dom.editCollaborators) {
        dom.editCollaborators.value = Array.isArray(project.collaborators) ? project.collaborators.join(', ') : '';
      }
      if (dom.editOutcome) dom.editOutcome.value = project.outcome || '';
      if (dom.editMechanics) {
        dom.editMechanics.value = Array.isArray(project.mechanics) ? project.mechanics.join('\n') : '';
      }
      dom.editTitle?.focus();
    }
  }

  function renderProjectModal(project, startInEditMode = false, options = {}) {
    const ownerActive = isOwnerActive();
    const status = normalizeProjectStatus(project);
    const pct = getProjectProgress(project);
    const tone = getProgressTone(project);
    const isStealth = project.visibility === 'stealth';
    const isGuestStealth = !ownerActive && isStealth;
    const audit = auditProject(project);

    dom.dialogNumber.textContent = `#${project.number}`;

    const statusObj = state.statusMap.get(status);
    dom.dialogStatus.className = `status-badge status-badge--${status}`;
    dom.dialogStatus.textContent = '';
    const dot = createEl('span', `status-dot status-dot--${status}`);
    dot.setAttribute('aria-hidden', 'true');
    dom.dialogStatus.appendChild(dot);
    dom.dialogStatus.appendChild(document.createTextNode(statusObj ? statusObj.label : status));

    if (dom.dialogLifecycle) {
      dom.dialogLifecycle.hidden = !project.lifecycleStatus;
      dom.dialogLifecycle.textContent = getLifecycleLabel(project.lifecycleStatus);
      dom.dialogLifecycle.dataset.tone = tone;
    }

    const catObj = state.categoryMap.get(project.category);
    dom.dialogCategory.textContent = catObj ? catObj.label : project.category;

    if (dom.dialogVisibilityBadge) {
      dom.dialogVisibilityBadge.className = `visibility-pill mono${isStealth ? ' is-stealth' : ''}`;
      dom.dialogVisibilityBadge.textContent = isStealth ? '🔒 STEALTH' : '🌐 Публичный';
    }

    if (dom.dialogCollabBadge) {
      dom.dialogCollabBadge.hidden = !project.isCollab;
      if (project.isCollab) {
        const label = ownerActive
          ? project.collabLabel || 'Коллаб'
          : project.publicCollabLabel || 'Коллаб';
        dom.dialogCollabBadge.textContent = `⇄ ${label}`;
      }
    }

    dom.dialogLocalBadge.hidden = !project._isLocal;

    dom.dialogTitle.textContent = project.title;

    if (dom.dialogCodenameSub) {
      const showSub = ownerActive && isStealth && project.codename;
      dom.dialogCodenameSub.hidden = !showSub;
      if (showSub) {
        dom.dialogCodenameSub.textContent = `Снаружи для гостей: ${project.codename}`;
      }
    }

    // Multi-domain live links (+ repoUrl) in header
    if (dom.dialogLiveLinks) {
      dom.dialogLiveLinks.textContent = '';
      if (isGuestStealth) {
        dom.dialogLiveLinks.hidden = true;
      } else {
        const urls = getProjectLiveUrls(project);
        const hasRepo =
          isSafeHttpUrl(project.repoUrl) && !urls.some((u) => u.url === project.repoUrl.trim());
        const hasAny = urls.length > 0 || hasRepo;
        dom.dialogLiveLinks.hidden = !hasAny;

        urls.forEach((item) => {
          const a = createEl(
            'a',
            'btn-secondary btn-compact dialog-live-link dialog-live-link--primary mono',
            `${item.label || formatUrlHost(item.url)} ↗`
          );
          a.href = item.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.title = `Открыть ${item.url} в новой вкладке`;
          dom.dialogLiveLinks.appendChild(a);
        });

        if (hasRepo) {
          const repoA = createEl('a', 'btn-secondary btn-compact dialog-live-link mono', 'GitHub ↗');
          repoA.href = project.repoUrl.trim();
          repoA.target = '_blank';
          repoA.rel = 'noopener noreferrer';
          repoA.title = `Открыть репозиторий ${project.repoUrl.trim()}`;
          dom.dialogLiveLinks.appendChild(repoA);
        }
      }
    }

    // Progress bar inside Inspector (visible in both Guest and Owner modes)
    if (dom.dialogProgressBox) {
      dom.dialogProgressBox.dataset.tone = tone;
      const lsLabel = getLifecycleLabel(project.lifecycleStatus) || (statusObj ? statusObj.label : status);
      if (dom.dialogProgressStatus) {
        dom.dialogProgressStatus.textContent = lsLabel;
      }
      if (dom.dialogProgressBar) {
        dom.dialogProgressBar.setAttribute('aria-label', `Готовность проекта «${project.title}»`);
        dom.dialogProgressBar.setAttribute('aria-valuenow', String(pct));
        dom.dialogProgressBar.setAttribute('aria-valuetext', `${pct}% · ${lsLabel}`);
      }
      if (dom.dialogProgressFill) {
        dom.dialogProgressFill.style.width = `${pct}%`;
      }
      if (dom.dialogProgressPct) {
        dom.dialogProgressPct.textContent = `${pct}%`;
      }
    }

    // Owner-only live Privacy Toggle bar
    if (dom.dialogPrivacyBar && dom.dialogVisibilitySwitch) {
      dom.dialogPrivacyBar.hidden = !ownerActive;
      if (ownerActive) {
        dom.dialogPrivacyBar.classList.toggle('is-public', !isStealth);
        dom.dialogVisibilitySwitch.checked = isStealth;
        dom.dialogVisibilitySwitch.setAttribute('aria-checked', String(isStealth));
        dom.dialogPrivacyStateLabel.textContent = isStealth ? 'Стелс' : 'Публичный';
        dom.dialogPrivacyDesc.textContent = isStealth
          ? `Снаружи гости видят только «${project.codename || 'Project'}» и безопасный тизер`
          : 'Открыт всем посетителям с реальным названием (закрытые заметки остаются в сейфе)';
      }
    }

    // Triple-Lock block
    renderTripleLockBox(project.tripleLock || state.publicData?.meta?.tripleLock);

    // Owner-only Local Launcher panel (NEVER shown to Guests or in Guest Preview)
    renderInspectorLauncherPanel(project, {
      openLogs: Boolean(options.openLogs),
      resetDetails: !options.keepLogsOpen && !options.openLogs,
    });

    // Guest Stealth View vs Full Read View
    if (dom.dialogGuestStealth) {
      dom.dialogGuestStealth.hidden = !isGuestStealth;
    }
    if (dom.dialogChecklistSection) {
      dom.dialogChecklistSection.hidden = isGuestStealth;
    }

    if (isGuestStealth) {
      if (dom.guestStealthTeaser) {
        dom.guestStealthTeaser.textContent = project.publicTeaser || project.summary || '';
      }
      if (dom.guestStealthCollab) {
        dom.guestStealthCollab.hidden = !project.isCollab;
        dom.guestStealthCollab.textContent = `⇄ ${project.publicCollabLabel || 'Коллаборация'}`;
      }
      if (dom.stealthUnlockBtn) {
        dom.stealthUnlockBtn.textContent = state.unlockedVault
          ? '🔓 Вернуться в режим владельца'
          : '🔒 Я владелец — расшифровать';
      }
    } else {
      // Gap checklist
      const checklistBox = dom.dialogChecklist.closest('.checklist-box');
      checklistBox?.classList.toggle('is-complete', !audit.hasGap);
      dom.dialogChecklist.textContent = '';
      audit.checks.forEach((check) => {
        const li = createEl('li', `checklist-item${check.done ? ' is-done' : ''}`);
        li.appendChild(createEl('span', 'check-mark', check.done ? '✓' : ''));
        li.appendChild(createEl('span', '', check.fullLabel));
        dom.dialogChecklist.appendChild(li);
      });

      // Owner-only closed private notes
      if (dom.dialogPrivateNotesSection && dom.dialogPrivateNotes) {
        const hasPrivate = ownerActive && Boolean((project.privateNotes || '').trim());
        dom.dialogPrivateNotesSection.hidden = !hasPrivate;
        if (hasPrivate) {
          dom.dialogPrivateNotes.textContent = project.privateNotes.trim();
        }
      }

      // Owner-only public teaser preview
      if (dom.dialogTeaserSection && dom.dialogTeaserText) {
        const showTeaser = ownerActive && Boolean((project.publicTeaser || '').trim());
        dom.dialogTeaserSection.hidden = !showTeaser;
        if (showTeaser) {
          dom.dialogTeaserText.textContent = project.publicTeaser.trim();
        }
      }

      dom.dialogThesis.textContent = project.thesis || project.summary || '';

      if (project.outcome && project.outcome.trim()) {
        dom.dialogOutcomeSection.hidden = false;
        dom.dialogOutcome.textContent = project.outcome.trim();
      } else {
        dom.dialogOutcomeSection.hidden = true;
      }

      if (dom.dialogCollabsSection && dom.dialogCollabsList) {
        const collabs = ownerActive && Array.isArray(project.collaborators) ? project.collaborators : [];
        const showCollabs = collabs.length > 1;
        dom.dialogCollabsSection.hidden = !showCollabs;
        dom.dialogCollabsList.textContent = '';
        if (showCollabs) {
          collabs.forEach((person) => {
            dom.dialogCollabsList.appendChild(createEl('span', 'reference-chip', person));
          });
        }
      }

      dom.dialogTags.textContent = '';
      if (Array.isArray(project.tags) && project.tags.length > 0) {
        dom.dialogTags.hidden = false;
        project.tags.forEach((tag) => dom.dialogTags.appendChild(createEl('li', 'tag-item', `#${tag}`)));
      } else {
        dom.dialogTags.hidden = true;
      }

      populateList(dom.dialogMechanicsSection, dom.dialogMechanicsList, project.mechanics);
      renderReferencesList(dom.dialogReferencesSection, dom.dialogReferencesList, project.references);
      populateList(dom.dialogQuestionsSection, dom.dialogQuestionsList, project.validationQuestions);

      if (project.nextStep) {
        dom.dialogNextStepSection.hidden = false;
        dom.dialogNextStep.textContent = project.nextStep;
      } else {
        dom.dialogNextStepSection.hidden = true;
      }

      const hasSource = Boolean(project.sourceFile);
      if (dom.dialogSourceBox) dom.dialogSourceBox.hidden = !hasSource;
      if (hasSource) {
        dom.dialogSourceLink.textContent = project.sourceFile;
        dom.dialogSourceLink.setAttribute('href', project.sourceHref || '../projects/REGISTRY.md');
        dom.dialogCopyPath.dataset.copyValue = project.sourceFile;
        dom.dialogCopyPath.textContent = 'Скопировать путь';
        dom.copyFeedback.textContent = '';
      }
    }

    // Prev/Next navigation
    const activeKey = getProjectKey(project);
    const navList =
      state.navList.some((p) => getProjectKey(p) === activeKey) ? state.navList : state.projects;
    const index = navList.findIndex((p) => getProjectKey(p) === activeKey);
    const prev = index > 0 ? navList[index - 1] : null;
    const next = index >= 0 && index < navList.length - 1 ? navList[index + 1] : null;

    dom.dialogPosition.textContent = `${index + 1} / ${navList.length}`;
    dom.dialogPrev.disabled = !prev;
    dom.dialogPrevLabel.textContent = prev ? `#${prev.number} ${prev.title}` : 'Начало';
    dom.dialogNext.disabled = !next;
    dom.dialogNextLabel.textContent = next ? `#${next.number} ${next.title}` : 'Конец';

    setEditMode(ownerActive && startInEditMode, project);

    if (dom.projectDialogBody) {
      dom.projectDialogBody.scrollTop = 0;
    }
  }

  function openProjectInspector(projectKey, triggerElement, startInEditMode = false, options = {}) {
    const project = findProjectByKey(projectKey);
    if (!project || !dom.projectDialog) return;

    state.activeProjectKey = getProjectKey(project);
    renderProjectModal(project, startInEditMode, options);
    openModal(dom.projectDialog, triggerElement);
    if (options.openLogs && dom.dialogLauncherLogsDetails && !dom.dialogLauncherPanel?.hidden) {
      dom.dialogLauncherLogsDetails.scrollIntoView({ block: 'nearest' });
      dom.dialogLauncherLogsDetails.querySelector('summary')?.focus();
    } else if (!startInEditMode) {
      dom.dialogClose?.focus();
    }
  }

  function navigateInspector(direction) {
    if (!dom.projectDialog?.open || !state.activeProjectKey) return;
    const navList =
      state.navList.some((p) => getProjectKey(p) === state.activeProjectKey)
        ? state.navList
        : state.projects;
    const idx = navList.findIndex((p) => getProjectKey(p) === state.activeProjectKey);
    const target = navList[idx + direction];
    if (target) {
      state.activeProjectKey = getProjectKey(target);
      renderProjectModal(target, false);
    }
  }

  function handleLivePrivacyToggle() {
    if (!isOwnerActive() || !state.activeProjectKey) return;
    const project = findProjectByKey(state.activeProjectKey);
    if (!project) return;

    const nextVisibility = dom.dialogVisibilitySwitch.checked ? 'stealth' : 'public';
    const patch = {
      visibility: nextVisibility,
      codename: project.codename || suggestCodename(),
    };

    state.ownerEdits.overrides[project.id] = {
      ...(state.ownerEdits.overrides[project.id] || {}),
      ...patch,
    };

    saveOwnerEdits();
    rebuildActiveDataset();
    renderWorkbench();

    const updated = findProjectByKey(state.activeProjectKey) || state.projects.find((p) => p.id === project.id);
    if (updated) {
      state.activeProjectKey = getProjectKey(updated);
      renderProjectModal(updated, state.isEditingInModal);
    }

    showToast(
      nextVisibility === 'stealth'
        ? `🔒 #${project.number} переведён в Стелс (${patch.codename})`
        : `🌐 #${project.number} «${project.title}» открыт как Публичный`
    );
    announce(nextVisibility === 'stealth' ? 'Проект переключён в стелс-режим.' : 'Проект переключён в публичный режим.');
  }

  function handleInspectorEditSubmit(event) {
    event.preventDefault();
    if (!isOwnerActive()) return;
    const project = findProjectByKey(state.activeProjectKey);
    if (!project) return;

    setFieldError(dom.editLiveUrl, dom.editError, '');
    setFieldError(dom.editLiveUrls, dom.editError, '');

    const nextTitle = (dom.editTitle?.value || '').trim();
    if (nextTitle.length < 2) {
      setFieldError(dom.editTitle, dom.editError, 'Название должно содержать минимум 2 символа.');
      dom.editTitle?.focus();
      return;
    }
    setFieldError(dom.editTitle, dom.editError, '');

    const parsedUrls = parseLiveUrlsInput(
      dom.editLiveUrl?.value || '',
      dom.editLiveUrls?.value || '',
      project.liveUrls
    );
    if (!parsedUrls.ok) {
      const targetField = parsedUrls.field === 'extra' ? dom.editLiveUrls : dom.editLiveUrl;
      setFieldError(targetField, dom.editError, parsedUrls.error);
      targetField?.focus();
      return;
    }

    const nextLifecycle = dom.editLifecycle?.value || project.lifecycleStatus || 'идея';
    const nextDeckStatus = dom.editStatus?.value || resolveDeckStatus(nextLifecycle);
    const nextProgress = clampProgress(
      dom.editProgressNumber?.value ?? dom.editProgressRange?.value,
      getProjectProgress(project)
    );
    const nextCategory = dom.editCategory.value;
    const nextVisibility = dom.editVisibility.value === 'stealth' ? 'stealth' : 'public';
    const nextCodename = (dom.editCodename?.value || '').trim() || project.codename || suggestCodename();
    const nextTeaser = (dom.editPublicTeaser?.value || '').trim() || project.publicTeaser || '';
    const nextPrivateNotes = (dom.editPrivateNotes?.value || '').trim();
    const summaryVal = (dom.editSummary?.value || '').trim();
    const outcomeVal = (dom.editOutcome?.value || '').trim();
    const collabArr = (dom.editCollaborators?.value || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const mechanicsArr = (dom.editMechanics?.value || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const hasMeaningfulText = Boolean(summaryVal);
    const nextPlaceholder = hasMeaningfulText ? false : Boolean(project.isPlaceholder);

    const patch = {
      title: nextTitle,
      codename: nextCodename,
      lifecycleStatus: nextLifecycle,
      status: nextDeckStatus,
      progress: nextProgress,
      category: nextCategory,
      visibility: nextVisibility,
      publicTeaser: nextTeaser,
      privateNotes: nextPrivateNotes,
      liveUrl: parsedUrls.liveUrl,
      liveUrls: parsedUrls.liveUrls,
      outcome: outcomeVal,
      collaborators: collabArr.length ? collabArr : ['@nikabargin'],
      isCollab: collabArr.length > 1,
      mechanics: mechanicsArr,
      isPlaceholder: nextPlaceholder,
      summary: summaryVal || project.summary,
      thesis: summaryVal || project.thesis,
    };

    state.ownerEdits.overrides[project.id] = {
      ...(state.ownerEdits.overrides[project.id] || {}),
      ...patch,
    };

    saveOwnerEdits();
    rebuildActiveDataset();
    renderWorkbench();

    const updated = state.projects.find((p) => p.id === project.id);
    if (updated) {
      state.activeProjectKey = getProjectKey(updated);
      renderProjectModal(updated, false);
    }

    showToast(`#${project.number} «${nextTitle}» (${nextProgress}%) сохранено · Экспорт готов`);
    announce('Изменения сохранены локально.');
  }

  /* ==================== INQUIRY MODAL (CLIENT / CREATOR) ==================== */

  function setInquiryMode(mode, preselectTarget = null) {
    state.inquiryMode = mode === 'creator' ? 'creator' : 'client';
    const isCreator = state.inquiryMode === 'creator';

    dom.inquiryTabClient?.setAttribute('aria-selected', String(!isCreator));
    dom.inquiryTabCreator?.setAttribute('aria-selected', String(isCreator));

    if (dom.inquiryDialogTitle) {
      dom.inquiryDialogTitle.textContent = isCreator
        ? 'Стать креатором сети Ready Labs'
        : 'Обратиться в Ready Labs';
    }
    if (dom.inquiryDialogSub) {
      dom.inquiryDialogSub.textContent = isCreator
        ? 'Присоединяйся как независимый узел со своим сайтом, стилем и 100% прав на проекты.'
        : 'Короткий бриф напрямую в Telegram — без менеджеров и лишней бюрократии.';
    }
    if (dom.inquiryTargetLabel) {
      dom.inquiryTargetLabel.textContent = isCreator ? 'Желаемый слот / роль' : 'Кому направить';
    }
    if (dom.inquiryBriefLabel) {
      dom.inquiryBriefLabel.textContent = isCreator
        ? 'Чем занимаешься и что хочешь собирать? '
        : 'Суть задачи ';
      const mark = createEl('span', 'req-mark', '*');
      mark.setAttribute('aria-hidden', 'true');
      dom.inquiryBriefLabel.appendChild(mark);
    }
    if (dom.inquiryBriefHint) {
      dom.inquiryBriefHint.textContent = isCreator
        ? 'Ссылки на работы, сильные стороны, цифровой или физический мир.'
        : 'Что хотим сделать, какой желаемый эффект или сроки?';
    }
    if (dom.inquiryBrief) {
      dom.inquiryBrief.placeholder = isCreator
        ? 'Например: делаю 3D-интерфейсы и физические арт-объекты, хочу свою лабораторию в Ready Labs…'
        : 'Например: нужен смелый промо-сайт или MVP AI-сервиса за 2–3 недели…';
    }

    if (preselectTarget && dom.inquiryTarget) {
      dom.inquiryTarget.value = preselectTarget;
    } else if (dom.inquiryTarget) {
      dom.inquiryTarget.value = isCreator ? 'Новый узел · Стать билдером сети' : 'Ready Labs · вся сеть';
    }

    updateInquiryPreview();
  }

  function buildInquiryBriefText() {
    const isCreator = state.inquiryMode === 'creator';
    const target = dom.inquiryTarget?.value || 'Ready Labs';
    const format = dom.inquiryFormat?.value || 'Цифровой';
    const brief = (dom.inquiryBrief?.value || '').trim() || '(опишите суть задачи или специализацию)';
    const contact = (dom.inquiryContact?.value || '').trim() || '(не указан)';

    return [
      isCreator ? 'Заявка в сеть Ready Labs (новый креатор)' : 'Запрос в Ready Labs (проект / задача)',
      `Кому: ${target}`,
      `Формат: ${format}`,
      `Суть: ${brief}`,
      `Контакт: ${contact}`,
    ].join('\n');
  }

  function updateInquiryPreview() {
    const text = buildInquiryBriefText();
    if (dom.inquiryPreviewText) dom.inquiryPreviewText.textContent = text;

    const tgBase = state.publicData?.network?.contact?.telegram || 'https://t.me/nikabargin';
    if (dom.inquiryTgLink) {
      dom.inquiryTgLink.href = `${tgBase}?text=${encodeURIComponent(text)}`;
    }
  }

  function openInquiryModal(preset = 'client', triggerElement = null, prefillText = '') {
    if (!dom.inquiryDialog || !dom.inquiryForm) return;
    dom.inquiryForm.reset();
    setFieldError(dom.inquiryBrief, dom.inquiryBriefError, '');

    if (preset === 'creator') {
      setInquiryMode('creator', 'Новый узел · Стать билдером сети');
    } else if (preset === 'creator-node02' || preset === 'client-node02') {
      setInquiryMode('client', 'Lab #02 · Костя (скоро)');
    } else if (preset === 'creator-node03' || preset === 'client-node03') {
      setInquiryMode('client', 'Lab #03 · Даня (скоро)');
    } else if (preset === 'creator-node04' || preset === 'client-node04') {
      setInquiryMode('client', 'Lab #04 · Вася (скоро)');
    } else if (preset === 'creator-node05' || preset === 'client-node05') {
      setInquiryMode('client', 'Lab #05 · Оля (скоро)');
    } else if (preset === 'creator-node06' || preset === 'client-node06') {
      setInquiryMode('client', 'Lab #06 · Катя (скоро)');
    } else if (preset === 'client-node01') {
      setInquiryMode('client', '@nikabargin · Узел #01');
    } else {
      setInquiryMode('client', 'Ready Labs · вся сеть');
    }

    if (prefillText && dom.inquiryBrief) {
      dom.inquiryBrief.value = prefillText;
    }
    updateInquiryPreview();

    openModal(dom.inquiryDialog, triggerElement);
    dom.inquiryBrief?.focus();
  }

  /* ==================== ADD IDEA / MIGRATE MODAL ==================== */

  function syncAddPrivacyLabels() {
    if (!dom.ideaStealthSwitch) return;
    const isStealth = Boolean(dom.ideaStealthSwitch.checked);
    const bar = dom.ideaStealthSwitch.closest('.privacy-toggle-bar');
    bar?.classList.toggle('is-public', !isStealth);
    if (dom.addPrivacyLabel) dom.addPrivacyLabel.textContent = isStealth ? 'Стелс' : 'Публичный';
    if (dom.addPrivacyDesc) {
      dom.addPrivacyDesc.textContent = isStealth
        ? 'Стелс — гости увидят только кодовое имя и тизер'
        : 'Публичный — реальное название будет видно всем гостям';
    }
  }

  function openAddIdeaModal(triggerElement) {
    if (!isOwnerActive()) {
      openAuthModal(
        triggerElement,
        'Чтобы добавлять идеи или переносить проекты в сейф Узла #01, сначала расшифруй режим владельца.',
        () => openAddIdeaModal(triggerElement)
      );
      return;
    }

    if (!dom.addIdeaDialog || !dom.addIdeaForm) return;
    dom.addIdeaForm.reset();
    state.addProgressTouched = false;
    setFieldError(dom.ideaTitleInput, dom.ideaTitleError, '');
    setFieldError(dom.ideaLiveUrlInput, dom.ideaUrlError, '');
    setFieldError(dom.ideaLiveUrlsInput, dom.ideaUrlError, '');
    if (dom.ideaStatusInput) dom.ideaStatusInput.value = 'idea';
    if (dom.ideaLifecycleInput) dom.ideaLifecycleInput.value = 'идея';
    syncProgressControl(dom.ideaProgressRange, dom.ideaProgressNumber, dom.ideaProgressField, 10, {
      status: 'idea',
      lifecycleStatus: 'идея',
    });
    if (dom.ideaProgressNumber) dom.ideaProgressNumber.value = '10';
    if (dom.ideaStealthSwitch) {
      dom.ideaStealthSwitch.checked = true;
      dom.ideaStealthSwitch.setAttribute('aria-checked', 'true');
    }
    if (dom.ideaCodenameInput) {
      dom.ideaCodenameInput.placeholder = suggestCodename();
    }
    syncAddPrivacyLabels();
    openModal(dom.addIdeaDialog, triggerElement);
    dom.ideaTitleInput?.focus();
  }

  function handleAddIdeaSubmit(event) {
    event.preventDefault();
    if (!isOwnerActive()) return;

    const title = (dom.ideaTitleInput?.value || '').trim();
    if (title.length < 2) {
      setFieldError(dom.ideaTitleInput, dom.ideaTitleError, 'Введите название (минимум 2 символа).');
      dom.ideaTitleInput?.focus();
      return;
    }
    setFieldError(dom.ideaTitleInput, dom.ideaTitleError, '');
    setFieldError(dom.ideaLiveUrlInput, dom.ideaUrlError, '');
    setFieldError(dom.ideaLiveUrlsInput, dom.ideaUrlError, '');

    const parsedUrls = parseLiveUrlsInput(
      dom.ideaLiveUrlInput?.value || '',
      dom.ideaLiveUrlsInput?.value || ''
    );
    if (!parsedUrls.ok) {
      const targetField = parsedUrls.field === 'extra' ? dom.ideaLiveUrlsInput : dom.ideaLiveUrlInput;
      setFieldError(targetField, dom.ideaUrlError, parsedUrls.error);
      targetField?.focus();
      return;
    }

    const lifecycleStatus = dom.ideaLifecycleInput?.value || 'идея';
    const status = dom.ideaStatusInput?.value || resolveDeckStatus(lifecycleStatus);
    const progress = clampProgress(
      dom.ideaProgressNumber?.value ?? dom.ideaProgressRange?.value,
      DEFAULT_PROGRESS_BY_LIFECYCLE[lifecycleStatus] ?? 10
    );
    const category = dom.ideaCategoryInput?.value || 'tools-media';
    const isStealth = Boolean(dom.ideaStealthSwitch?.checked);
    const codename = (dom.ideaCodenameInput?.value || '').trim() || suggestCodename();
    const publicTeaser =
      (dom.ideaTeaserInput?.value || '').trim() ||
      (isStealth
        ? 'Закрытая гипотеза в инкубаторе Узла #01. Название и механики скрыты в Стелс-режиме.'
        : 'Новый проект в лаборатории Узла #01.');
    const privateNotes = (dom.ideaPrivateInput?.value || '').trim();
    const priority = Boolean(dom.ideaPriorityInput?.checked);

    const maxNumber = state.projects.reduce((acc, p) => Math.max(acc, Number(p.number) || 0), 0);
    const nextNumber = String(maxNumber + 1).padStart(2, '0');

    let id = slugifyRu(title);
    if (state.projects.some((p) => p.id === id)) {
      id = `${id}-${nextNumber}`;
    }

    const publicId = isStealth ? slugifyRu(codename) : id;
    const hasNotes = privateNotes.length > 0;

    const newProject = {
      id,
      publicId,
      number: nextNumber,
      visibility: isStealth ? 'stealth' : 'public',
      codename,
      title,
      status,
      lifecycleStatus,
      progress,
      category,
      isPlaceholder: !hasNotes && (status === 'idea' || status === 'momentum'),
      priority,
      liveUrl: parsedUrls.liveUrl,
      liveUrls: parsedUrls.liveUrls,
      outcome: '',
      summary: hasNotes ? privateNotes : publicTeaser,
      thesis: hasNotes ? privateNotes : publicTeaser,
      publicTeaser,
      privateNotes,
      tags: [lifecycleStatus, ...(priority ? ['приоритет'] : [])],
      highlights: priority ? ['Топ приоритета'] : [],
      mechanics: [],
      references: [],
      validationQuestions: [
        'Какую конкретную боль или желание закрывает эта идея?',
        'Как проверить интерес на 5–10 людях без большой разработки?',
      ],
      nextStep: 'Разобрать гипотезу и запечатать новый снимок Тройным замком.',
      sourceFile: 'site/data/vault.private.json (локальная запись)',
      sourceHref: './data/projects.public.json',
      owner: '@nikabargin',
      collaborators: ['@nikabargin'],
      isCollab: false,
    };

    state.ownerEdits.added.push(newProject);
    saveOwnerEdits();
    rebuildActiveDataset();

    dom.addIdeaDialog.close();
    renderWorkbench();
    showToast(`#${nextNumber} «${title}» (${progress}%) добавлено в сейф (${isStealth ? codename : 'Публичный'})`);
    announce(`Добавлен проект ${title}.`);
  }

  /* ==================== EXPORT VAULT.PRIVATE.JSON MODAL ==================== */

  function openExportModal(triggerElement) {
    if (!isOwnerActive()) {
      openAuthModal(triggerElement, 'Экспорт vault.private.json доступен только в режиме владельца.');
      return;
    }
    if (!dom.exportDialog) return;

    const payload = buildExportPrivatePayload();
    const jsonString = JSON.stringify(payload, null, 2);
    const unsaved = getUnsavedCount();

    state.resetConfirmArmed = false;
    window.clearTimeout(state.resetConfirmTimer);

    if (dom.exportStatusText) {
      const overridesCnt = Object.keys(state.ownerEdits.overrides || {}).length;
      const addedCnt = (state.ownerEdits.added || []).length;
      const deletedCnt = (state.ownerEdits.deletedIds || []).length;
      const parts = [];
      if (overridesCnt > 0) parts.push(`правок: ${overridesCnt}`);
      if (addedCnt > 0) parts.push(`добавлено: ${addedCnt}`);
      if (deletedCnt > 0) parts.push(`удалено: ${deletedCnt}`);
      dom.exportStatusText.textContent =
        unsaved > 0
          ? `Несохранённых изменений в сейфе: ${unsaved} (${parts.join(', ')}). Скачай vault.private.json и пересобери витрину.`
          : 'Локальных правок пока нет — можно скачать актуальную копию vault.private.json.';
    }
    if (dom.resetLocalBtn) {
      dom.resetLocalBtn.hidden = unsaved === 0;
      dom.resetLocalBtn.textContent = 'Сбросить локальные правки';
    }
    if (dom.exportPreviewMeta) {
      dom.exportPreviewMeta.textContent = `${payload.projects.length} записей · ${(jsonString.length / 1024).toFixed(1)} KB`;
    }
    if (dom.exportJsonPreview) {
      dom.exportJsonPreview.textContent = jsonString;
    }

    openModal(dom.exportDialog, triggerElement);
    dom.downloadJsonBtn?.focus();
  }

  function handleDownloadJson() {
    const payload = buildExportPrivatePayload();
    if (!payload) return;
    const jsonString = `${JSON.stringify(payload, null, 2)}\n`;
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'vault.private.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('vault.private.json скачан · Пересобери сейф через node site/sync-data.mjs');
  }

  async function handleCopyJson() {
    const payload = buildExportPrivatePayload();
    if (!payload) return;
    const jsonString = `${JSON.stringify(payload, null, 2)}\n`;
    const ok = await copyToClipboard(jsonString);
    if (ok) {
      dom.copyJsonBtn.textContent = 'Скопировано ✓';
      showToast('vault.private.json скопирован в буфер обмена');
      window.setTimeout(() => {
        dom.copyJsonBtn.textContent = 'Скопировать JSON';
      }, 2200);
    } else {
      showToast('Не удалось скопировать автоматически');
    }
  }

  function handleResetLocalChanges() {
    if (!state.resetConfirmArmed) {
      state.resetConfirmArmed = true;
      dom.resetLocalBtn.textContent = 'Точно сбросить? Нажмите ещё раз';
      state.resetConfirmTimer = window.setTimeout(() => {
        state.resetConfirmArmed = false;
        dom.resetLocalBtn.textContent = 'Сбросить локальные правки';
      }, 4000);
      return;
    }

    state.ownerEdits = { overrides: {}, added: [], deletedIds: [] };
    try {
      localStorage.removeItem(OWNER_EDITS_STORAGE_KEY);
    } catch {
      // ignore
    }
    rebuildActiveDataset();
    dom.exportDialog.close();
    renderWorkbench();
    showToast('Локальные правки сброшены к зашифрованному vault.enc.json');
  }

  /* ==================== NAVIGATION, HASH SYNC & EVENTS ==================== */

  function switchLayer(nextLayer, updateHash = true) {
    const target = nextLayer === 'network' ? 'network' : 'lab';
    state.layer = target;
    if (target !== 'lab') {
      disarmLauncherShutdown();
    }

    if (window.innerWidth < MOBILE_BREAKPOINT) {
      state.mobileTab =
        target === 'network' ? 'network' : state.mobileTab === 'network' ? 'production' : state.mobileTab;
    }

    if (updateHash) {
      const targetHash = target === 'network' ? '#network' : '#lab';
      if (window.location.hash !== targetHash) {
        try {
          window.history.replaceState(null, '', targetHash);
        } catch {
          window.location.hash = targetHash;
        }
      }
    }

    renderWorkbench();
    if (target === 'network' && dom.networkBody) dom.networkBody.scrollTop = 0;
    if (target === 'lab' && dom.workbenchBody) dom.workbenchBody.scrollTop = 0;
  }

  function switchMode(nextMode, options = {}) {
    if (nextMode === 'stack') nextMode = 'production';
    if (nextMode === 'local' && !canUseLauncherControls()) {
      nextMode = window.innerWidth < MOBILE_BREAKPOINT ? 'production' : 'lab';
    }
    state.layer = 'lab';
    state.mode = nextMode;
    if (nextMode !== 'local') {
      disarmLauncherShutdown();
    }
    if (nextMode !== 'gaps') {
      state.gapFilter = 'all';
    } else if (options.gapFilter) {
      state.gapFilter = options.gapFilter;
    }

    if (window.innerWidth < MOBILE_BREAKPOINT) {
      state.mobileTab = nextMode === 'lab' || nextMode === 'local' ? 'production' : nextMode;
    }

    renderWorkbench();
    if (dom.workbenchBody) dom.workbenchBody.scrollTop = 0;
  }

  function resetAllFilters() {
    state.mode = window.innerWidth < MOBILE_BREAKPOINT ? 'production' : 'lab';
    state.mobileTab = 'production';
    state.productionSubfilter = 'all';
    state.workSubfilter = 'all';
    state.ideaSubfilter = 'all';
    state.localSubfilter = 'all';
    state.categoryFilter = 'all';
    state.gapFilter = 'all';
    state.query = '';
    if (dom.searchInput) dom.searchInput.value = '';
    renderWorkbench();
  }

  function resolveInitialLayerFromHash() {
    const hash = (window.location.hash || '').toLowerCase();
    if (hash === '#network') return 'network';
    return 'lab';
  }

  function bindEvents() {
    // Portrait error fallback
    if (dom.profilePhoto && dom.avatarFallback) {
      dom.profilePhoto.addEventListener('error', () => {
        dom.profilePhoto.hidden = true;
        dom.avatarFallback.hidden = false;
      });
      dom.profilePhoto.addEventListener('load', () => {
        dom.profilePhoto.hidden = false;
        dom.avatarFallback.hidden = true;
      });
    }

    // Layer switcher & hash sync
    dom.layerSwitcher?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-layer]');
      if (!btn) return;
      switchLayer(btn.dataset.layer, true);
    });

    window.addEventListener('hashchange', () => {
      const hashLayer = resolveInitialLayerFromHash();
      if (hashLayer !== state.layer) {
        switchLayer(hashLayer, false);
      }
    });

    // Global delegated triggers for [data-switch-layer] and [data-open-inquiry]
    document.addEventListener('click', (event) => {
      const layerTrigger = event.target.closest('[data-switch-layer]');
      if (layerTrigger) {
        switchLayer(layerTrigger.dataset.switchLayer, true);
        return;
      }

      const inquiryTrigger = event.target.closest('[data-open-inquiry]');
      if (inquiryTrigger) {
        openInquiryModal(inquiryTrigger.dataset.openInquiry, inquiryTrigger);
      }
    });

    // Auth & Owner controls
    dom.openAuth?.addEventListener('click', () => openAuthModal(dom.openAuth));
    dom.ownerLockBtn?.addEventListener('click', lockOwnerVault);
    dom.guestPreviewToggle?.addEventListener('click', () => toggleGuestPreview());
    dom.exitGuestPreviewBtn?.addEventListener('click', () => toggleGuestPreview(false));

    // Topbar Local Launcher pill
    dom.launcherStatusPill?.addEventListener('click', () => {
      if (!state.launcher.online) return;
      if (isOwnerActive()) {
        switchLayer('lab', true);
        switchMode('local');
      } else if (state.unlockedVault && state.guestPreview) {
        toggleGuestPreview(false);
        switchLayer('lab', true);
        switchMode('local');
      } else {
        openAuthModal(
          dom.launcherStatusPill,
          'Войдите как владелец, чтобы запускать локальные проекты в 1 клик (стелс-режим защищён в гостевом просмотре).',
          () => {
            switchLayer('lab', true);
            switchMode('local');
          }
        );
      }
    });

    // Top bar & rail actions
    dom.openInquiry?.addEventListener('click', () => openInquiryModal('client', dom.openInquiry));
    dom.openAddIdea?.addEventListener('click', () => openAddIdeaModal(dom.openAddIdea));
    dom.mobileOpenAddIdea?.addEventListener('click', () => openAddIdeaModal(dom.mobileOpenAddIdea));
    dom.openExport?.addEventListener('click', () => openExportModal(dom.openExport));
    dom.mobileOpenExport?.addEventListener('click', () => openExportModal(dom.mobileOpenExport));

    [dom.railAboutLink, dom.networkAboutBtn, dom.missingLinksSlot, dom.mobileOpenAbout, dom.profileTripleLockBtn].forEach(
      (btn) => {
        btn?.addEventListener('click', () => openModal(dom.aboutDialog, btn));
      }
    );

    // Mode tabs (desktop Lab)
    dom.modeTabs?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-mode]');
      if (!btn) return;
      switchMode(btn.dataset.mode);
    });

    // Mobile bottom tabs
    dom.mobileTabs?.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-mobile-tab]');
      if (!btn) return;
      const tab = btn.dataset.mobileTab;
      state.mobileTab = tab;
      if (tab === 'network') {
        switchLayer('network', true);
      } else {
        state.layer = 'lab';
        if (tab !== 'profile') {
          state.mode = tab;
          if (tab !== 'gaps') state.gapFilter = 'all';
        }
        renderWorkbench();
        if (dom.workbenchBody) dom.workbenchBody.scrollTop = 0;
      }
    });

    // Gap Radar click filtering
    dom.radarList?.addEventListener('click', (event) => {
      const row = event.target.closest('[data-radar-filter]');
      if (!row) return;
      const filterId = row.dataset.radarFilter;
      if (state.mode === 'gaps' && state.gapFilter === filterId) {
        switchMode(window.innerWidth < MOBILE_BREAKPOINT ? 'gaps' : 'lab', { gapFilter: 'all' });
      } else {
        switchMode('gaps', { gapFilter: filterId });
      }
    });

    // Subfilters
    dom.subfilterPrimary?.addEventListener('click', (event) => {
      const prodBtn = event.target.closest('[data-prod-sub]');
      if (prodBtn) {
        state.productionSubfilter = prodBtn.dataset.prodSub;
        renderWorkbench();
        return;
      }
      const workBtn = event.target.closest('[data-work-sub]');
      if (workBtn) {
        state.workSubfilter = workBtn.dataset.workSub;
        renderWorkbench();
        return;
      }
      const ideaBtn = event.target.closest('[data-idea-sub]');
      if (ideaBtn) {
        state.ideaSubfilter = ideaBtn.dataset.ideaSub;
        renderWorkbench();
        return;
      }
      const gapBtn = event.target.closest('[data-gap-sub]');
      if (gapBtn) {
        state.gapFilter = gapBtn.dataset.gapSub;
        renderWorkbench();
        return;
      }
      const localBtn = event.target.closest('[data-local-sub]');
      if (localBtn) {
        state.localSubfilter = localBtn.dataset.localSub;
        renderWorkbench();
      }
    });

    dom.subfilterCategories?.addEventListener('click', (event) => {
      const shutdownBtn = event.target.closest('[data-launcher-shutdown]');
      if (shutdownBtn) {
        handleLauncherShutdownClick();
        return;
      }
      const upgradeBtn = event.target.closest('[data-launcher-upgrade-ots]');
      if (upgradeBtn) {
        upgradeAllLocalStamps();
        return;
      }
      const catBtn = event.target.closest('[data-cat-filter]');
      if (!catBtn) return;
      state.categoryFilter = catBtn.dataset.catFilter;
      renderWorkbench();
    });

    dom.subfilterCategories?.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !state.launcher.shutdownConfirmArmed) return;
      if (event.target.closest('[data-launcher-shutdown]')) {
        disarmLauncherShutdown({ updateDom: true });
        announce('Выключение лаунчера отменено.');
      }
    });

    dom.activeFilterPill?.addEventListener('click', () => {
      state.gapFilter = 'all';
      renderWorkbench();
    });

    // Search
    dom.searchInput?.addEventListener('input', (event) => {
      state.query = event.target.value;
      renderWorkbench();
    });

    dom.searchClear?.addEventListener('click', () => {
      state.query = '';
      if (dom.searchInput) {
        dom.searchInput.value = '';
        dom.searchInput.focus();
      }
      renderWorkbench();
    });

    dom.emptyReset?.addEventListener('click', resetAllFilters);

    // Delegated clicks inside Lab Workbench AND Network Projects Grid
    [dom.workbenchContent, dom.networkProjectsGrid].forEach((container) => {
      container?.addEventListener('click', (event) => {
        const externalLink = event.target.closest('a[href]');
        if (externalLink) {
          event.stopPropagation();
          return;
        }
        const launchStartBtn = event.target.closest('[data-launcher-start]');
        if (launchStartBtn) {
          event.stopPropagation();
          startLocalProject(launchStartBtn.dataset.launcherStart, { openTab: true });
          return;
        }
        const launchStopBtn = event.target.closest('[data-launcher-stop]');
        if (launchStopBtn) {
          event.stopPropagation();
          stopLocalProject(launchStopBtn.dataset.launcherStop);
          return;
        }
        const launchOpenUrl = event.target.closest('[data-launcher-open-url]');
        if (launchOpenUrl) {
          event.stopPropagation();
          return;
        }
        const launchOpenDir = event.target.closest('[data-launcher-open-dir]');
        if (launchOpenDir) {
          event.stopPropagation();
          openLocalProjectDir(launchOpenDir.dataset.launcherOpenDir);
          return;
        }
        const launchStampBtn = event.target.closest('[data-launcher-stamp]');
        if (launchStampBtn) {
          event.stopPropagation();
          stampLocalProject(launchStampBtn.dataset.launcherStamp);
          return;
        }
        const launchErrOpen = event.target.closest('[data-launcher-error-open]');
        if (launchErrOpen) {
          event.stopPropagation();
          openProjectInspector(launchErrOpen.dataset.launcherErrorOpen, launchErrOpen, false, { openLogs: true });
          return;
        }
        const launchLogsOpen = event.target.closest('[data-launcher-logs-open]');
        if (launchLogsOpen) {
          event.stopPropagation();
          openProjectInspector(launchLogsOpen.dataset.launcherLogsOpen, launchLogsOpen, false, { openLogs: true });
          return;
        }

        const openBtn = event.target.closest('[data-open-project]');
        if (openBtn) {
          openProjectInspector(openBtn.dataset.openProject, openBtn, false);
          return;
        }
        const fillBtn = event.target.closest('[data-fill-project]');
        if (fillBtn) {
          openProjectInspector(fillBtn.dataset.fillProject, fillBtn, true);
          return;
        }
        const modeBtn = event.target.closest('[data-switch-mode]');
        if (modeBtn) {
          switchMode(modeBtn.dataset.switchMode);
          return;
        }
        const addBtn = event.target.closest('[data-trigger-add-idea]');
        if (addBtn) {
          openAddIdeaModal(addBtn);
        }
      });
    });

    // Auth dialog events
    bindDialogBehavior(dom.authDialog, () => {
      state.authPendingAction = null;
      if (dom.authPassphrase) dom.authPassphrase.value = '';
    });
    dom.authClose?.addEventListener('click', () => dom.authDialog.close());
    dom.authCancel?.addEventListener('click', () => dom.authDialog.close());
    dom.authForm?.addEventListener('submit', handleAuthSubmit);
    dom.authPassphrase?.addEventListener('input', () => {
      setFieldError(dom.authPassphrase, dom.authError, '');
    });
    dom.authFillDemo?.addEventListener('click', () => {
      if (dom.authPassphrase) {
        
        setFieldError(dom.authPassphrase, dom.authError, '');
        dom.authSubmit?.focus();
      }
    });
    dom.authToggleVis?.addEventListener('click', () => {
      if (!dom.authPassphrase || !dom.authToggleVis) return;
      const showing = dom.authPassphrase.type === 'text';
      dom.authPassphrase.type = showing ? 'password' : 'text';
      dom.authToggleVis.textContent = showing ? 'Показать' : 'Скрыть';
      dom.authToggleVis.setAttribute('aria-pressed', String(!showing));
    });

    // Inspector modal controls
    bindDialogBehavior(dom.projectDialog, () => {
      state.activeProjectKey = null;
      state.isEditingInModal = false;
      disarmDeleteProject();
    });
    dom.dialogClose?.addEventListener('click', () => dom.projectDialog.close());
    dom.dialogPrev?.addEventListener('click', () => navigateInspector(-1));
    dom.dialogNext?.addEventListener('click', () => navigateInspector(1));
    dom.dialogVisibilitySwitch?.addEventListener('change', handleLivePrivacyToggle);

    // Inspector modal Local Launcher actions
    dom.dialogLauncherStart?.addEventListener('click', () => {
      const id = dom.dialogLauncherPanel?.dataset.launcherId;
      if (id) startLocalProject(id, { openTab: true });
    });
    dom.dialogLauncherStop?.addEventListener('click', () => {
      const id = dom.dialogLauncherPanel?.dataset.launcherId;
      if (id) stopLocalProject(id);
    });
    dom.dialogLauncherOpenDir?.addEventListener('click', () => {
      const id = dom.dialogLauncherPanel?.dataset.launcherId;
      if (id) openLocalProjectDir(id);
    });
    dom.dialogLauncherStampBtn?.addEventListener('click', () => {
      const id = dom.dialogLauncherPanel?.dataset.launcherId;
      if (id) stampLocalProject(id);
    });
    dom.dialogLauncherUpgradeBtn?.addEventListener('click', () => {
      upgradeAllLocalStamps();
    });
    dom.dialogLauncherLogsRefresh?.addEventListener('click', () => {
      const id = dom.dialogLauncherPanel?.dataset.launcherId;
      if (id) fetchAndRenderProjectLogs(id);
    });
    dom.dialogLauncherLogsDetails?.addEventListener('toggle', () => {
      if (dom.dialogLauncherLogsDetails.open) {
        const id = dom.dialogLauncherPanel?.dataset.launcherId;
        if (id) fetchAndRenderProjectLogs(id);
      }
    });

    dom.stealthDiscussBtn?.addEventListener('click', () => {
      const project = findProjectByKey(state.activeProjectKey);
      const prefill = project
        ? `Привет! Интересна закрытая гипотеза #${project.number} (${project.codename}) — хочу обсудить похожую идею.`
        : '';
      dom.projectDialog.close();
      openInquiryModal('client-node01', null, prefill);
    });

    dom.stealthUnlockBtn?.addEventListener('click', () => {
      if (state.unlockedVault && state.guestPreview) {
        toggleGuestPreview(false);
        return;
      }
      const key = state.activeProjectKey;
      dom.projectDialog.close();
      openAuthModal(dom.openAuth, 'Расшифруй сейф, чтобы открыть реальное название и заметки этой идеи.', () => {
        if (key) openProjectInspector(key, null, false);
      });
    });

    dom.toggleEditBtn?.addEventListener('click', () => {
      const project = findProjectByKey(state.activeProjectKey);
      if (project) setEditMode(!state.isEditingInModal, project);
    });
    dom.deleteProjectBtn?.addEventListener('click', handleDeleteProjectClick);
    dom.deleteProjectBtn?.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && state.deleteConfirmArmed) {
        event.preventDefault();
        event.stopPropagation();
        disarmDeleteProject();
        announce('Удаление отменено.');
      }
    });
    dom.cancelEditBtn?.addEventListener('click', () => {
      const project = findProjectByKey(state.activeProjectKey);
      if (project) setEditMode(false, project);
    });
    dom.inspectorEditForm?.addEventListener('submit', handleInspectorEditSubmit);

    // Edit form: two-way progress slider <-> number sync & status <-> lifecycle sync
    const syncEditProgressUi = (rawValue) => {
      syncProgressControl(dom.editProgressRange, dom.editProgressNumber, dom.editProgressField, rawValue, {
        status: dom.editStatus?.value,
        lifecycleStatus: dom.editLifecycle?.value,
      });
    };
    dom.editProgressRange?.addEventListener('input', () => {
      const pct = syncProgressControl(
        dom.editProgressRange,
        dom.editProgressNumber,
        dom.editProgressField,
        dom.editProgressRange.value,
        { status: dom.editStatus?.value, lifecycleStatus: dom.editLifecycle?.value }
      );
      if (dom.editProgressNumber) dom.editProgressNumber.value = String(pct);
    });
    dom.editProgressNumber?.addEventListener('input', () => {
      if (dom.editProgressNumber.value === '') return;
      syncEditProgressUi(dom.editProgressNumber.value);
    });
    dom.editProgressNumber?.addEventListener('blur', () => {
      const pct = clampProgress(dom.editProgressNumber.value, 0);
      dom.editProgressNumber.value = String(pct);
      syncEditProgressUi(pct);
    });
    dom.editLifecycle?.addEventListener('change', () => {
      const nextStatus = resolveDeckStatus(dom.editLifecycle.value);
      if (dom.editStatus) dom.editStatus.value = nextStatus;
      syncEditProgressUi(dom.editProgressNumber?.value ?? dom.editProgressRange?.value ?? 0);
    });
    dom.editStatus?.addEventListener('change', () => {
      const nextStatus = dom.editStatus.value;
      if (dom.editLifecycle && resolveDeckStatus(dom.editLifecycle.value) !== nextStatus) {
        dom.editLifecycle.value = DEFAULT_LIFECYCLE_BY_STATUS[nextStatus] || 'идея';
      }
      syncEditProgressUi(dom.editProgressNumber?.value ?? dom.editProgressRange?.value ?? 0);
    });
    [dom.editLiveUrl, dom.editLiveUrls].forEach((el) => {
      el?.addEventListener('input', () => {
        setFieldError(el, dom.editError, '');
      });
    });

    dom.dialogCopyPath?.addEventListener('click', async () => {
      const val = dom.dialogCopyPath.dataset.copyValue;
      if (!val) return;
      const ok = await copyToClipboard(val);
      window.clearTimeout(state.copyResetTimer);
      dom.dialogCopyPath.textContent = ok ? 'Скопировано ✓' : 'Ошибка копирования';
      dom.copyFeedback.textContent = ok ? `Путь ${val} скопирован.` : 'Не удалось скопировать путь.';
      state.copyResetTimer = window.setTimeout(() => {
        dom.dialogCopyPath.textContent = 'Скопировать путь';
      }, 2200);
    });

    dom.projectDialog?.addEventListener('keydown', (event) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'PRE') return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        navigateInspector(-1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        navigateInspector(1);
      }
    });

    // Inquiry modal events
    bindDialogBehavior(dom.inquiryDialog);
    dom.inquiryClose?.addEventListener('click', () => dom.inquiryDialog.close());
    dom.inquiryTabs?.addEventListener('click', (event) => {
      const tab = event.target.closest('[data-inquiry-mode]');
      if (!tab) return;
      setInquiryMode(tab.dataset.inquiryMode);
    });
    dom.inquiryTabs?.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        const nextMode = state.inquiryMode === 'client' ? 'creator' : 'client';
        setInquiryMode(nextMode);
        (nextMode === 'creator' ? dom.inquiryTabCreator : dom.inquiryTabClient)?.focus();
      }
    });
    [dom.inquiryTarget, dom.inquiryFormat, dom.inquiryBrief, dom.inquiryContact].forEach((el) => {
      el?.addEventListener('input', () => {
        if (el === dom.inquiryBrief && (el.value || '').trim().length >= 5) {
          setFieldError(dom.inquiryBrief, dom.inquiryBriefError, '');
        }
        updateInquiryPreview();
      });
      el?.addEventListener('change', updateInquiryPreview);
    });
    dom.inquiryCopyBtn?.addEventListener('click', async () => {
      const briefVal = (dom.inquiryBrief?.value || '').trim();
      if (briefVal.length > 0 && briefVal.length < 5) {
        setFieldError(dom.inquiryBrief, dom.inquiryBriefError, 'Напишите хотя бы 5 символов, чтобы бриф был содержательным.');
        dom.inquiryBrief?.focus();
        return;
      }
      const ok = await copyToClipboard(buildInquiryBriefText());
      if (ok) {
        dom.inquiryCopyBtn.textContent = 'Бриф скопирован ✓';
        showToast('Бриф скопирован в буфер обмена');
        window.setTimeout(() => {
          dom.inquiryCopyBtn.textContent = 'Скопировать бриф';
        }, 2200);
      }
    });

    // Add Idea modal events
    bindDialogBehavior(dom.addIdeaDialog);
    dom.addIdeaClose?.addEventListener('click', () => dom.addIdeaDialog.close());
    dom.addIdeaCancel?.addEventListener('click', () => dom.addIdeaDialog.close());
    dom.addIdeaForm?.addEventListener('submit', handleAddIdeaSubmit);
    dom.ideaStealthSwitch?.addEventListener('change', syncAddPrivacyLabels);
    dom.ideaTitleInput?.addEventListener('input', () => {
      if (dom.ideaTitleInput.value.trim().length >= 2) {
        setFieldError(dom.ideaTitleInput, dom.ideaTitleError, '');
      }
    });
    [dom.ideaLiveUrlInput, dom.ideaLiveUrlsInput].forEach((el) => {
      el?.addEventListener('input', () => {
        setFieldError(el, dom.ideaUrlError, '');
      });
    });

    const syncAddProgressUi = (rawValue) => {
      syncProgressControl(dom.ideaProgressRange, dom.ideaProgressNumber, dom.ideaProgressField, rawValue, {
        status: dom.ideaStatusInput?.value,
        lifecycleStatus: dom.ideaLifecycleInput?.value,
      });
    };
    dom.ideaProgressRange?.addEventListener('input', () => {
      state.addProgressTouched = true;
      const pct = syncProgressControl(
        dom.ideaProgressRange,
        dom.ideaProgressNumber,
        dom.ideaProgressField,
        dom.ideaProgressRange.value,
        { status: dom.ideaStatusInput?.value, lifecycleStatus: dom.ideaLifecycleInput?.value }
      );
      if (dom.ideaProgressNumber) dom.ideaProgressNumber.value = String(pct);
    });
    dom.ideaProgressNumber?.addEventListener('input', () => {
      state.addProgressTouched = true;
      if (dom.ideaProgressNumber.value === '') return;
      syncAddProgressUi(dom.ideaProgressNumber.value);
    });
    dom.ideaProgressNumber?.addEventListener('blur', () => {
      const pct = clampProgress(dom.ideaProgressNumber.value, 0);
      dom.ideaProgressNumber.value = String(pct);
      syncAddProgressUi(pct);
    });
    dom.ideaLifecycleInput?.addEventListener('change', () => {
      const ls = dom.ideaLifecycleInput.value;
      const nextStatus = resolveDeckStatus(ls);
      if (dom.ideaStatusInput) dom.ideaStatusInput.value = nextStatus;
      if (!state.addProgressTouched && ls in DEFAULT_PROGRESS_BY_LIFECYCLE) {
        const defPct = DEFAULT_PROGRESS_BY_LIFECYCLE[ls];
        if (dom.ideaProgressNumber) dom.ideaProgressNumber.value = String(defPct);
        syncAddProgressUi(defPct);
      } else {
        syncAddProgressUi(dom.ideaProgressNumber?.value ?? dom.ideaProgressRange?.value ?? 10);
      }
    });
    dom.ideaStatusInput?.addEventListener('change', () => {
      const nextStatus = dom.ideaStatusInput.value;
      if (dom.ideaLifecycleInput && resolveDeckStatus(dom.ideaLifecycleInput.value) !== nextStatus) {
        const defLs = DEFAULT_LIFECYCLE_BY_STATUS[nextStatus] || 'идея';
        dom.ideaLifecycleInput.value = defLs;
        if (!state.addProgressTouched && defLs in DEFAULT_PROGRESS_BY_LIFECYCLE) {
          const defPct = DEFAULT_PROGRESS_BY_LIFECYCLE[defLs];
          if (dom.ideaProgressNumber) dom.ideaProgressNumber.value = String(defPct);
          syncAddProgressUi(defPct);
          return;
        }
      }
      syncAddProgressUi(dom.ideaProgressNumber?.value ?? dom.ideaProgressRange?.value ?? 10);
    });

    // About modal
    bindDialogBehavior(dom.aboutDialog);
    dom.aboutClose?.addEventListener('click', () => dom.aboutDialog.close());

    // Export modal
    bindDialogBehavior(dom.exportDialog);
    dom.exportClose?.addEventListener('click', () => dom.exportDialog.close());
    dom.downloadJsonBtn?.addEventListener('click', handleDownloadJson);
    dom.copyJsonBtn?.addEventListener('click', handleCopyJson);
    dom.resetLocalBtn?.addEventListener('click', handleResetLocalChanges);

    // Responsive breakpoint mode sync
    const mq = window.matchMedia(`(min-width: ${MOBILE_BREAKPOINT}px)`);
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', (e) => {
        if (e.matches && state.mobileTab === 'profile') {
          state.mode = 'lab';
          renderWorkbench();
        } else if (!e.matches && state.layer === 'lab' && state.mode === 'lab') {
          state.mode = 'production';
          state.mobileTab = 'production';
          renderWorkbench();
        }
      });
    }
  }

  /* ==================== INIT ==================== */

  async function init() {
    initTheme();
    enhanceNativeSwitches();

    try {
      const { publicData, vaultEnvelope, sourceLabel } = await loadPublicAndEncryptedData();
      state.publicData = publicData;
      state.vaultEnvelope = vaultEnvelope;
      state.dataSourceLabel = sourceLabel;
      state.layer = resolveInitialLayerFromHash();

      rebuildActiveDataset();

      if (window.innerWidth < MOBILE_BREAKPOINT) {
        state.mode = 'production';
        state.mobileTab = state.layer === 'network' ? 'network' : 'production';
      }

      renderProfile();
      bindEvents();
      renderWorkbench();
      initLauncherBridge();
    } catch (error) {
      if (dom.dataSourceBadge) dom.dataSourceBadge.textContent = 'DATA // ОШИБКА';
      showEmptyState(
        'Не удалось загрузить базу Ready Labs',
        'Проверьте наличие site/data/projects.public.json и site/data/projects-public-data.js.'
      );
      console.error(error);
    }
  }

  init();
})();
