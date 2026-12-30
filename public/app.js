const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  layers: '<path d="m12 2.8 9 4.7-9 4.7-9-4.7 9-4.7Z"/><path d="m3 12.4 9 4.7 9-4.7"/><path d="m3 17 9 4.7 9-4.7"/>',
  folder: '<path d="M3.5 7.2A2.2 2.2 0 0 1 5.7 5h4l2 2.2h6.6a2.2 2.2 0 0 1 2.2 2.2v9.4a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2V7.2Z"/>',
  folderOpen: '<path d="M3.5 7.2A2.2 2.2 0 0 1 5.7 5h4l2 2.2h6.6a2.2 2.2 0 0 1 2.2 2.2v1"/><path d="M4.6 20h13.9a2 2 0 0 0 1.9-1.4l1.5-5.2a1.6 1.6 0 0 0-1.5-2.1H7.1a2 2 0 0 0-1.9 1.4L3.4 18a1.6 1.6 0 0 0 1.2 2Z"/>',
  activity: '<path d="M3 12h4l2.2-5.5 4.2 11L16 12h5"/>',
  settings: '<path d="M4 7h10"/><path d="M18 7h2"/><circle cx="16" cy="7" r="2"/><path d="M4 17h2"/><path d="M10 17h10"/><circle cx="8" cy="17" r="2"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/>',
  arrowUpRight: '<path d="M7 17 17 7"/><path d="M8 7h9v9"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  x: '<path d="m6 6 12 12M18 6 6 18"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.8-4L3 10"/><path d="M3 5v5h5"/><path d="M4 13a8 8 0 0 0 14.8 4L21 14"/><path d="M21 19v-5h-5"/>',
  play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2.2"/><path d="M7 4v16M17 4v16M3 9h4M17 9h4M3 15h4M17 15h4"/>',
  tv: '<rect x="3" y="5" width="18" height="13" rx="2.2"/><path d="M8 21h8M12 18v3"/>',
  cloud: '<path d="M7 18.5h10a4 4 0 0 0 .8-7.9A6 6 0 0 0 6.3 9.6 4.5 4.5 0 0 0 7 18.5Z"/>',
  server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01"/>',
  database: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/><path d="M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  harddrive: '<path d="M4 13h16"/><path d="M5.5 5.5h13L21 13v4.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V13l2.5-7.5Z"/><path d="M7 16.5h.01M11 16.5h.01"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>',
  checkCircle: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12 2.4 2.4 4.7-4.8"/>',
  alert: '<path d="M10.3 4.2 2.9 17a1.8 1.8 0 0 0 1.6 2.7h15a1.8 1.8 0 0 0 1.6-2.7L13.7 4.2a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 16.5h.01"/>',
  link: '<path d="M10 13.5a4 4 0 0 0 5.7 0l2.8-2.8a4 4 0 0 0-5.7-5.7L11.5 6.3"/><path d="M14 10.5a4 4 0 0 0-5.7 0l-2.8 2.8a4 4 0 0 0 5.7 5.7l1.3-1.3"/>',
  key: '<circle cx="8" cy="15.5" r="4"/><path d="m11 12.5 8-8M16 3.5l3 3M14 5.5l3 3"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  lock: '<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.5"/>',
  eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 6.2A10.6 10.6 0 0 1 12 6c6 0 9.5 6 9.5 6a17.3 17.3 0 0 1-3.2 4.1"/><path d="M6.3 7.4A17.7 17.7 0 0 0 2.5 12S6 18 12 18c1 0 1.9-.2 2.7-.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  qr: '<rect x="3" y="3" width="6" height="6" rx="1"/><rect x="15" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><path d="M15 15h2v2h-2zM19 19h2v2h-2zM15 21h2M21 15h-2M19 11h2M11 3v4M3 11h4"/>',
  external: '<path d="M14 3h7v7"/><path d="m10 14 11-11"/><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5Z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  chevronRight: '<path d="m9 18 6-6-6-6"/>',
  chevronLeft: '<path d="m15 18-6-6 6-6"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  shield: '<path d="M12 3 5 6v5.5c0 4.5 3 7.7 7 9.5 4-1.8 7-5 7-9.5V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',
  sparkles: '<path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3Z"/><path d="m19 14 .8 2.2L22 17l-2.2.8L19 20l-.8-2.2L16 17l2.2-.8L19 14Z"/>',
  share: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.3"/><path d="m8.2 13.2 7.6 4.3"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.2-8.6" opacity=".9"/>',
  arrowRight: '<path d="M4 12h16"/><path d="m14 6 6 6-6 6"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 19h16"/>',
  upload: '<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M4 5h16"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  chevronUp: '<path d="m6 15 6-6 6 6"/>',
  wifi: '<path d="M3 9a15 15 0 0 1 18 0"/><path d="M6.5 12.5a10 10 0 0 1 11 0"/><path d="M10 16a5 5 0 0 1 4 0"/><path d="M12 20h.01"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 10-13h-7l1-7Z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
};

const NAV_META = {
  dashboard: { kicker: '控制台', title: '概览' },
  libraries: { kicker: '媒体工作流', title: '媒体库' },
  posters: { kicker: '媒体海报', title: '海报墙' },
  browse: { kicker: '云端文件', title: '云端文件' },
  organize: { kicker: '智能整理', title: '目录整理' },
  automations: { kicker: '自动任务', title: '自动联动' },
  share: { kicker: '文件共享', title: '文件共享' },
  logs: { kicker: '运行记录', title: '运行日志' },
  settings: { kicker: '系统配置', title: '设置' },
};

const TASK_LABEL = {
  queued: '排队中',
  running: '同步中',
  success: '已完成',
  failed: '失败',
  canceled: '已取消',
};

const state = {
  route: 'dashboard',
  overview: null,
  settingsData: null,
  system: null,
  update: null,
  updateChecking: false,
  tasksData: { tasks: [], activeCount: 0 },
  embyProxies: [],
  accounts: [],
  activeAccountId: '',
  webdav: null,
  mounts: null,
  coreLoaded: false,
  automationStatus: { running: false, active: null, queue: [], runtimeBusy: [], runtimeOccupied: false, manualBlocked: false },
  browse: {
    cid: '0',
    accountId: '',
    stack: [{ cid: '0', name: '根目录' }],
    items: [],
    total: 0,
    offset: 0,
    limit: 100,
    loaded: false,
    loading: false,
    selected: new Set(),
    offlineTarget: null,
    sortField: 'name',
    sortOrder: 'asc',
    uploadTasks: [],
  },
  share: {
    tab: 'webdav',
  },
  taskFilter: 'all',
  logs: { items: [], type: 'all', loading: false },
  poster: {
    loaded: false,
    libraryId: '',
    libraries: [],
    items: [],
    counts: { total: 0, complete: 0, partial: 0, missing: 0, movies: 0, tv: 0 },
    settings: null,
    job: null,
    polledProcessed: -1,
    renderDeferred: false,
    status: 'all',
    type: 'all',
    search: '',
    pageLimit: 60,
    filteredTotal: 0,
    hasMore: false,
    loadingMore: false,
    requestId: 0,
    searchTimer: null,
  },
  organize: {
    cid: '0',
    path: '根目录',
    accountId: '',
    allowAI: true,
    plan: null,
    result: null,
    scanning: false,
    applying: false,
    targets: [],
    tab: 'targets',
  },
  automations: {
    loaded: false,
    items: [],
    status: { running: false, active: null, queue: [] },
    embyLibraries: [],
    embyConfigured: false,
    embyError: '',
    builder: null,
  },
  qr: null,
  qr123: null,
  dialogs: new Set(),
  refreshTimer: null,
};

const UPLOAD_TASKS_STORAGE_KEY = 'smartpan.uploadTasks.v1';
const GUANGYA_DEFAULT_CLIENT_ID = 'aMe-8VSlkrbQXpUR';

function readStoredUploadTasks() {
  try {
    const raw = localStorage.getItem(UPLOAD_TASKS_STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list
      .filter((task) => task && typeof task === 'object' && task.name)
      .slice(-100)
      .map((task) => ({
        id: String(task.id || ''),
        name: String(task.name || '未命名文件'),
        size: Number(task.size) || 0,
        targetPath: String(task.targetPath || ''),
        status: ['done', 'failed', 'uploading'].includes(task.status) ? task.status : 'failed',
        error: String(task.error || ''),
        createdAt: task.createdAt || null,
        finishedAt: task.finishedAt || null,
      }))
      .map((task) => (task.status === 'uploading'
        ? { ...task, status: 'failed', error: task.error || '页面刷新或关闭导致上传中断', finishedAt: task.finishedAt || new Date().toISOString() }
        : task));
  } catch {
    return [];
  }
}

state.browse.uploadTasks = readStoredUploadTasks();

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function icon(name, className = '') {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
}

function hydrate(root = document) {
  for (const element of $$('[data-icon]', root)) {
    element.innerHTML = icon(element.dataset.icon);
  }
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function fmtBytes(bytes) {
  const value = Number(bytes) || 0;
  if (value <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
  const amount = value / 1024 ** index;
  return `${amount >= 100 || index === 0 ? amount.toFixed(0) : amount.toFixed(1)} ${units[index]}`;
}

function fmtCount(value) {
  return new Intl.NumberFormat('zh-CN').format(Number(value) || 0);
}

function timeAgo(value) {
  if (!value) return '尚未同步';
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return '时间未知';
  const diff = Math.max(0, Date.now() - time);
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  if (diff < 7 * 86_400_000) return `${Math.floor(diff / 86_400_000)} 天前`;
  return new Intl.DateTimeFormat('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(time));
}

function dateTime(value) {
  if (!value) return '—';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(time);
}

const POSTER_SUBTITLE_SOURCES = [
  ['opensubtitles', 'OpenSubtitles'],
  ['assrt', 'Assrt'],
  ['subdl', 'SubDL'],
  ['shooter', '射手影音'],
  ['xunlei', '迅雷看看'],
  ['subhd', 'SubHD'],
  ['zimuku', '字幕库'],
];

const JAV_MATCH_SOURCES = [
  ['javbus', 'JavBus', '中文资料，封面、演员、类别、片商'],
  ['javdb', 'JavDB', '资料较全，支持多语言标签'],
  ['jav321', 'JAV321', '标题、封面、演员、简介'],
  ['avsox', 'AVSOX', '标题、封面、演员、片商'],
];

const LOGIN_BRAND_LOGO = `
  <svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M7.5 8.8A5 5 0 0 1 12.4 5h7.2a5 5 0 0 1 4.9 3.8l.1.6c.2.9 1 1.5 1.9 1.5h.6a3.5 3.5 0 0 1 3.4 4.3l-2 9.6a4.5 4.5 0 0 1-4.4 3.6H8.9a4.5 4.5 0 0 1-4.4-3.6L2.6 16.4A3.5 3.5 0 0 1 6 12.2h.4c.8 0 1.5-.5 1.7-1.2l-.6-2.2Z" fill="currentColor" opacity=".18"/>
    <path d="M12.4 11.1a1.7 1.7 0 0 1 2.5-1.5l7.1 4.1a1.7 1.7 0 0 1 0 3l-7.1 4.1a1.7 1.7 0 0 1-2.5-1.5v-8.2Z" fill="currentColor"/>
  </svg>
`;

const PROJECT_URL = 'https://github.com/SmartSir-2016/SmartPan';

// 当前版本的本地更新说明；有新版本时关于弹窗优先展示 GitHub Release 内容。
const RELEASE_NOTES = {
  '1.0.8': [
    '刮削设置重新排序：TMDB、封面预览、缺失自动跳过、JAV、字幕下载、写入策略',
    '刮削设置主标题字体加大一号',
    'JAV 手动匹配默认选择 JavBus',
  ],
  '1.0.7': [
    '123 云盘新增 123 App 扫码登录，无需开通开发者权益包',
    '123 云盘账号可选择开放平台凭证或 App 扫码；已有账号可点击“改用 App 扫码”',
    '扫码登录支持目录浏览、STRM 同步、播放、目录整理、WebDAV 和跨盘传输',
    '扫码登录只保存登录凭证，不保存 123 云盘密码',
    '123 云盘新增手机号 / 账号密码登录，可在开放平台、手机号密码和 App 扫码之间选择',
    '123 云盘手机号密码登录只保存登录凭证，不保存密码',
    '云端文件支持 115、123 云盘离线下载，并支持 115、123、光鸭云盘直接上传文件和文件夹',
    '离线下载任务可在“离线任务”中查看，123 云盘支持任务进度刷新',
    '光鸭云盘新增离线下载，支持任务列表和进度查看',
    '123 云盘登录被其他设备挤下线时会提示重新登录',
    '自动联动的离线下载完成触发器支持 115、123、光鸭云盘',
  ],
  '1.0.6': [
    '目录整理中待识别、重复冲突、未整理以及本轮被数量限制的影片不再生成 STRM',
    '目录整理每次最多数量提升到 120，默认保持 60',
    '自动刮削 JAV 时优先选择带封面的源，图片下载失败会自动重试，部分缺失的 JAV 不再被自动跳过',
    '登录页不再自动填充用户名',
    '修复未登录时先短暂显示控制台和 0.1.0 版本号，再跳转登录页的问题',
  ],
  '1.0.5': [
    '115、123、光鸭云盘支持互相同步复制或移动文件和文件夹',
    '新增 123 云盘和光鸭云盘的跨盘上传通道',
    '跨盘目标账号选择不再限制为 115 网盘',
    '跨盘任务实时显示大文件和大文件夹进度、当前文件进度以及下载/上传速度',
  ],
  '1.0.4': [
    '修复电视剧使用 01/02 数字集号时未识别为剧集的问题',
    '修复电视剧被误整理为电影多版本、未创建 Season 文件夹的问题',
    '已误整理成电影多版本的剧集文件夹可自动恢复为 Season 结构',
    '电视剧无法解析季集号时不再误走电影多版本流程',
    '自动识别剧集时增加 TMDB 临时失败重试，降低偶发超时导致手动识别的情况',
  ],
  '1.0.3': [
    '删除挂载点时同步删除 mounts 下对应文件夹',
    '更新挂载点删除确认提示',
    '修复电视剧使用 01/02 数字集号时未识别为剧集的问题',
    '修复电视剧被误整理为电影多版本、未创建 Season 文件夹的问题',
    '已误整理成电影多版本的剧集文件夹可自动恢复为 Season 结构',
    '自动识别剧集时增加 TMDB 临时失败重试，降低偶发超时导致手动识别的情况',
  ],
  '1.0.2': [
    '支持 115 网盘、123 云盘、光鸭云盘多账号管理',
    '多网盘目录浏览、STRM 媒体库、WebDAV 共享、Emby 反代',
    '支持跨盘复制和移动，目标暂支持 115 网盘',
    '光鸭云盘支持非会员大文件播放客户端通道',
    '目录整理、自动联动、海报墙、字幕和媒体库独立计划',
    '支持 Docker 自托管部署',
  ],
  '1.0.1': [
    '支持 115 网盘、123 云盘、光鸭云盘多账号管理',
    '多网盘目录浏览、STRM 媒体库、WebDAV 共享、Emby 反代',
    '支持跨盘复制和移动，目标暂支持 115 网盘',
    '光鸭云盘支持非会员大文件播放客户端通道',
    '目录整理、自动联动、海报墙、字幕和媒体库独立计划',
    '支持 Docker 自托管部署',
  ],
  '1.0.0': [
    '支持 115 网盘、123 云盘、光鸭云盘多账号管理',
    '多网盘目录浏览、STRM 媒体库、WebDAV 共享、Emby 反代',
    '支持跨盘复制和移动，目标暂支持 115 网盘',
    '光鸭云盘支持非会员大文件播放客户端通道',
    '目录整理、自动联动、海报墙、字幕和媒体库独立计划',
    '支持 Docker 自托管部署',
  ],
  '0.12.1': [
    '海报详情底部改为只显示文件夹路径，适用于电影、剧集和 JAV',
    '不再逐个列出 STRM 文件，避免剧集路径过长',
  ],
  '0.12.0': [
    '海报详情弹窗底部显示 STRM 文件相对路径',
    '多个 STRM 文件时显示前 3 个和总数，悬停可查看完整列表',
  ],
  '0.11.99': [
    'JAV 匹配弹窗支持自定义番号，可按输入的新番号搜索并写入 NFO',
    '修改番号时，匹配弹窗标题会同步更新',
  ],
  '0.11.98': [
    '运行日志分类调整为：全部、目录整理、STRM 同步、数据刮削、系统',
    '数据刮削日志包含 TMDB 刮削、JAV 刮削和字幕下载',
    '运行日志只显示简要记录，不再展开详细说明；去掉页头说明文字',
    '新增「关于」弹窗，显示当前版本和本次更新内容',
  ],
};

function subtitleDurationText(value) {
  const total = Math.round(Number(value) || 0);
  if (!Number.isFinite(total) || total <= 0) return '未知';
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
    : `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function logTime(value) {
  if (!value) return '—';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(time);
}

function logClock(value) {
  if (!value) return '—';
  const time = new Date(value);
  if (Number.isNaN(time.getTime())) return '—';
  return new Intl.DateTimeFormat('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(time);
}

function accountProviderOf(account) {
  if (account?.provider === '123') return '123';
  if (account?.provider === 'guangya') return 'guangya';
  return '115';
}

function providerText(providerOrAccount) {
  const provider = typeof providerOrAccount === 'string'
    ? providerOrAccount
    : accountProviderOf(providerOrAccount);
  if (provider === '123') return '123 云盘';
  if (provider === 'guangya') return '光鸭云盘';
  return '115 网盘';
}

function accountDisplayName(account) {
  if (account?.name || account?.userName) return account.name || account.userName;
  const provider = accountProviderOf(account);
  if (provider === '123') return '123 账号';
  if (provider === 'guangya') return '光鸭账号';
  return '115 账号';
}

function accountOptionLabel(account) {
  return `${accountDisplayName(account)} · ${providerText(account)}`;
}

function hasConnectedAccount() {
  return (state.accounts || []).some((account) => account.connected) || state.overview?.account?.connected === true;
}

function initials(name) {
  const text = String(name || '').trim();
  if (!text) return 'SP';
  return [...text].slice(0, 2).join('').toUpperCase();
}

function formatJavTitle(code, title) {
  const normalizedCode = String(code || '').trim();
  const normalizedTitle = String(title || '').trim();
  if (!normalizedCode) return normalizedTitle;
  if (!normalizedTitle) return normalizedCode;
  if (normalizedTitle.toLowerCase().startsWith(normalizedCode.toLowerCase())) return normalizedTitle;
  return `${normalizedCode} ${normalizedTitle}`;
}

function resetBrowse() {
  state.browse = {
    cid: '0',
    accountId: state.activeAccountId || '',
    stack: [{ cid: '0', name: '根目录' }],
    items: [],
    total: 0,
    offset: 0,
    limit: 100,
    loaded: false,
    loading: false,
  };
}

function strmRoot() {
  return (state.system?.strmDir || '/strm').replace(/[\\/]+$/, '') || '/strm';
}

function taskStatus(task) {
  return task?.status || 'queued';
}

function statusLabel(status) {
  return TASK_LABEL[status] || status;
}

async function api(path, options = {}) {
  const { method = 'GET', body, headers = {}, signal } = options;
  const response = await fetch(path, {
    method,
    headers: body === undefined ? headers : { 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  let data = null;
  const type = response.headers.get('content-type') || '';
  if (type.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    const text = await response.text().catch(() => '');
    data = text ? { error: text } : null;
  }
  if (!response.ok) {
    const error = new Error(data?.error || `请求失败（${response.status}）`);
    error.status = response.status;
    error.code = data?.code;
    if (response.status === 401 && data?.code === 'unauthorized') showLogin();
    throw error;
  }
  return data;
}

function toast(message, type = 'info', timeout = 3600) {
  const region = $('#toast-region');
  const element = document.createElement('div');
  element.className = `toast ${type}`;
  element.innerHTML = `${icon(type === 'error' ? 'alert' : type === 'success' ? 'checkCircle' : 'info')}<div>${esc(message)}</div>`;
  region.appendChild(element);
  setTimeout(() => {
    element.classList.add('leaving');
    setTimeout(() => element.remove(), 190);
  }, timeout);
}

function setButtonLoading(button, loading) {
  if (!button) return;
  if (loading) {
    if (!button.dataset.original) button.dataset.original = button.innerHTML;
    button.disabled = true;
    button.classList.add('is-loading');
    button.innerHTML = `${icon('loader')}<span>处理中</span>`;
  } else {
    button.disabled = false;
    button.classList.remove('is-loading');
    if (button.dataset.original) {
      button.innerHTML = button.dataset.original;
      delete button.dataset.original;
      hydrate(button);
    }
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast('已复制到剪贴板', 'success');
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    toast(ok ? '已复制到剪贴板' : '复制失败，请手动选择', ok ? 'success' : 'error');
    return ok;
  }
}

/* ---------- Data loading ---------- */

async function refreshCore() {
  const [overview, settingsData, system, proxyData, targetData, accountData, webdavData, mountData, automationData] = await Promise.all([
    api('/api/overview'),
    api('/api/settings'),
    api('/api/system'),
    api('/api/emby/proxies'),
    api('/api/organize/targets'),
    api('/api/accounts'),
    api('/api/webdav'),
    api('/api/mounts'),
    api('/api/automations/status'),
  ]);
  state.overview = overview;
  state.settingsData = settingsData;
  state.system = system;
  state.embyProxies = proxyData.proxies || [];
  state.organize.targets = targetData.targets || [];
  state.accounts = accountData.accounts || [];
  state.activeAccountId = accountData.activeAccountId || '';
  state.webdav = webdavData;
  state.mounts = mountData;
  state.automationStatus = automationData.status
    ? { ...automationData.status, manualBlocked: automationData.manualBlocked === true }
    : { running: false, active: null, queue: [], runtimeBusy: [], runtimeOccupied: false, manualBlocked: false };
  if (!state.browse.accountId) state.browse.accountId = state.activeAccountId;
  state.coreLoaded = true;
  updateChrome();
  refreshUpdate();
}

async function refreshUpdate() {
  if (state.updateChecking) return;
  state.updateChecking = true;
  try {
    state.update = await api('/api/update');
  } catch {
    // 检查失败时保留上一次结果，避免网络抖动把已知更新隐藏掉。
  } finally {
    state.updateChecking = false;
    updateChrome();
  }
}

const ACCOUNT_AUTO_REFRESH_MS = 5 * 60 * 1000;
const accountAutoRefreshAttempts = new Map();

async function refreshStaleAccounts() {
  if (automationBlocksManual()) return false;
  const now = Date.now();
  const stale = (state.accounts || []).filter((account) => {
    if (!account.connected) return false;
    const checked = Date.parse(account.checkedAt || '') || 0;
    const attempted = accountAutoRefreshAttempts.get(account.id) || 0;
    return now - checked >= ACCOUNT_AUTO_REFRESH_MS
      && now - attempted >= ACCOUNT_AUTO_REFRESH_MS;
  });
  if (stale.length === 0) return false;
  for (const account of stale) accountAutoRefreshAttempts.set(account.id, now);
  try {
    for (const account of stale) {
      await api(`/api/accounts/${encodeURIComponent(account.id)}/refresh?auto=1`, { method: 'POST' });
    }
    await refreshCore();
    await renderRoute(false);
  } catch {
    // 自动刷新失败时保持旧数据，避免高频重试
  }
  return true;
}

function automationBlocksManual() {
  const status = state.automationStatus || {};
  return status.manualBlocked === true
    || status.running === true
    || (Array.isArray(status.queue) && status.queue.length > 0);
}

function automationRuntimeBusy() {
  const busy = state.automationStatus?.runtimeBusy;
  return Array.isArray(busy) ? busy : [];
}

async function refreshOverview() {
  state.overview = await api('/api/overview');
  updateChrome();
}

async function loadTasks() {
  state.tasksData = await api('/api/tasks?limit=100');
  if (state.overview) state.overview.stats.activeTasks = state.tasksData.activeCount;
  updateChrome();
}

async function loadLogs() {
  const type = state.logs.type === 'all' ? '' : state.logs.type;
  const params = new URLSearchParams({ limit: '300', types: 'sync,organize,posterwall,system' });
  if (type) params.set('type', type);
  const data = await api(`/api/logs?${params}`);
  state.logs.items = data.logs || [];
}

async function loadPosterWall(libraryId = '', options = {}) {
  const { append = false, refresh = false, limit = state.poster.pageLimit || 60 } = options;
  if (append && !state.poster.hasMore) return false;
  const selected = libraryId || state.poster.libraryId || '';
  const offset = append ? state.poster.items.length : 0;
  const params = new URLSearchParams({
    offset: String(offset),
    limit: String(limit),
    status: state.poster.status || 'all',
    type: state.poster.type || 'all',
    search: state.poster.search || '',
  });
  if (selected) params.set('libraryId', selected);
  if (refresh) params.set('refresh', '1');
  const requestId = (state.poster.requestId || 0) + 1;
  state.poster.requestId = requestId;
  if (append) state.poster.loadingMore = true;
  else {
    state.poster.loadingMore = false;
    teardownPosterInfiniteScroll();
  }
  try {
    const data = await api(`/api/posterwall?${params}`);
    if (requestId !== state.poster.requestId) return false;
    state.poster.libraries = data.libraries || [];
    state.poster.libraryId = data.libraryId || '';
    let added = [];
    if (append) {
      const seen = new Set((state.poster.items || []).map((item) => item.id));
      added = (data.items || []).filter((item) => !seen.has(item.id));
      state.poster.items = [...(state.poster.items || []), ...added];
    } else {
      added = data.items || [];
      state.poster.items = data.items || [];
    }
    state.poster.counts = data.counts || { total: 0, complete: 0, partial: 0, missing: 0, movies: 0, tv: 0 };
    state.poster.settings = data.settings || state.poster.settings;
    state.poster.job = data.job || state.poster.job;
    state.poster.polledProcessed = Number(data.job?.processed) || 0;
    state.poster.filteredTotal = data.page?.total === undefined
      ? state.poster.items.length
      : Number(data.page.total) || 0;
    state.poster.hasMore = data.page?.hasMore === true;
    state.poster.loaded = true;
    state.poster.loadingMore = false;
    return { data, added, appended: append };
  } catch (error) {
    if (requestId === state.poster.requestId) state.poster.loadingMore = false;
    throw error;
  }
}

async function loadBrowse({ cid, stack, offset = 0 }) {
  state.browse.loading = true;
  state.browse.loaded = false;
  const accountId = state.browse.accountId || state.activeAccountId || '';
  try {
    const params = new URLSearchParams({
      cid,
      offset: String(offset),
      limit: String(state.browse.limit),
      sort: state.browse.sortField || 'name',
      order: state.browse.sortOrder || 'asc',
    });
    if (accountId) params.set('accountId', accountId);
    const result = await api(`/api/115/browse?${params}`);
    state.browse = {
      ...state.browse,
      cid,
      accountId: result.accountId || accountId,
      stack,
      items: result.items,
      total: result.total,
      offset,
      selected: new Set(),
      loaded: true,
      loading: false,
    };
  } catch (error) {
    state.browse.loading = false;
    state.browse.loaded = true;
    toast(error.message, 'error');
    throw error;
  }
}

function updateReleaseBadge() {
  const badge = $('#sidebar-update-badge');
  if (!badge) return;
  const update = state.update || {};
  const available = update.updateAvailable === true;
  badge.hidden = !available;
  if (available && update.latestVersion) {
    badge.title = `最新版本 ${update.latestVersion}`;
  } else {
    badge.removeAttribute('title');
  }
}

function updateChrome() {
  const overview = state.overview;
  const settings = state.settingsData?.settings;
  const account = overview?.account || { connected: false, userName: '' };
  const libraries = overview?.stats?.libraries || 0;
  const active = overview?.stats?.activeTasks || 0;

  $('#nav-library-count').textContent = String(libraries);
  const version = overview?.system?.version || state.system?.version || '0.1.0';
  $('#sidebar-version').textContent = version;
  updateReleaseBadge();

  const avatar = initials(account.userName);
  $('#top-avatar').textContent = avatar;
  $('#top-presence').classList.toggle('online', Boolean(account.connected));

  const sidebar = $('#sidebar-account');
  sidebar.innerHTML = `
    <div class="account-avatar">${esc(avatar)}</div>
    <div class="account-copy">
      <strong>${account.connected ? esc(account.userName || '网盘用户') : '尚未连接网盘'}</strong>
      <span>${account.connected ? esc(account.vipLabel || '已连接') : '点击前往设置'}</span>
    </div>
    <span class="status-dot ${account.connected ? 'online' : ''}"></span>
  `;
  sidebar.style.cursor = 'pointer';
  sidebar.onclick = () => {
    window.location.hash = '#/settings';
  };

  const embyLink = $('#emby-link');
  if (settings?.embyUrl) {
    embyLink.href = settings.embyUrl;
    embyLink.target = '_blank';
    embyLink.innerHTML = `${icon('play')}打开 Emby`;
  } else {
    embyLink.href = '#/settings';
    embyLink.removeAttribute('target');
    embyLink.innerHTML = `${icon('play')}配置 Emby`;
  }
  hydrate(embyLink);
}

/* ---------- Render helpers ---------- */

function accountBadge() {
  const account = state.overview?.account;
  if (account?.connected) {
    return `<span class="hero-badge"><i class="dot"></i>${esc(providerText(accountProviderOf(account)))} 已连接 · ${esc(account.userName || '用户')}</span>`;
  }
  return '<span class="hero-badge"><i class="dot"></i>多云盘 → STRM → EMBY</span>';
}

function libraryState(library) {
  const active = library.activeTask;
  if (active?.status === 'running') {
    const automation = active.trigger === 'automation';
    return {
      className: 'running',
      tag: automation ? '自动联动' : '同步中',
      text: `${automation && active.automationName ? `${active.automationName} · ` : ''}${active.phase || '同步中'} · ${active.progress || 0}%`,
      progress: active.progress || 0,
    };
  }
  if (active?.status === 'queued') {
    return {
      className: 'running',
      tag: active.trigger === 'automation' ? '自动联动' : '排队中',
      text: active.trigger === 'automation' && active.automationName
        ? `${active.automationName} · 等待执行`
        : '等待执行',
      progress: 0,
    };
  }
  if (library.lastStatus === 'conflict') {
    return {
      className: 'conflict',
      tag: '同步冲突',
      text: '已跳过本次，稍后按创建时间补跑',
      progress: 0,
    };
  }
  if (library.lastStatus === 'failed') {
    return { className: 'failed', tag: '需处理', text: '最近一次同步失败', progress: 0 };
  }
  if (library.lastStatus === 'canceled') {
    return { className: '', tag: '已取消', text: '上次同步被取消', progress: 0 };
  }
  if (library.lastStatus === 'success') {
    return {
      className: 'success',
      tag: '已就绪',
      text: `上次同步 ${timeAgo(library.lastSyncAt)}`,
      progress: 0,
    };
  }
  return { className: '', tag: '待同步', text: '还没有生成 STRM', progress: 0 };
}

function libraryScheduleLabel(library) {
  const schedule = library.schedule || { mode: 'manual' };
  if (schedule.mode === 'manual') return '仅手动 / 联动';
  if (schedule.mode === 'interval') return `每 ${schedule.intervalMinutes || 1440} 分钟`;
  if (schedule.mode === 'weekly') {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const days = (schedule.weekdays || [1]).map((day) => names[day]).filter(Boolean).join('、');
    return `每周 ${days || '周一'} ${schedule.time || '03:00'}`;
  }
  return `每天 ${schedule.time || '03:00'}`;
}

function libraryCard(library, index = 0) {
  const status = libraryState(library);
  const manualBlocked = automationBlocksManual();
  const automationManaged = Boolean(library.automationScheduleBackup);
  const coverClass = `c${index % 5}`;
  const enabled = library.enabled !== false;
  const logCount = Number(library.logCount) || 0;
  const scanning = Boolean(library.activeTask?.phase?.includes('扫描'));
  const statusTitle = library.lastError || status.text;
  const coverUrl = library.coverUrl || '';
  const coverPosition = library.coverPosition || '50% 50%';
  const coverZoom = Math.min(300, Math.max(100, Number(library.coverZoom) || 100));
  return `
    <article class="library-card ${enabled ? '' : 'is-disabled'}" data-library-id="${esc(library.id)}">
      <div class="library-cover ${coverClass} ${coverUrl ? 'has-image' : ''}">
        ${coverUrl ? `<img class="library-cover-image" src="${esc(coverUrl)}" alt="" loading="lazy" style="object-position:${esc(coverPosition)};transform-origin:${esc(coverPosition)};transform:scale(${coverZoom / 100})" />` : ''}
        <span class="cover-icon">${icon('film')}</span>
        <span class="cover-tag ${enabled ? '' : 'paused'}"><i class="dot"></i>${enabled ? esc(status.tag) : '已停用'}</span>
      </div>
      <div class="library-body">
        <div class="library-title-row">
          <div style="min-width:0;flex:1">
            <h3 class="library-title" title="${esc(library.name)}">${esc(library.name)}</h3>
            <p class="library-path" title="${esc(library.remotePath)}">${icon('folder')}${esc(library.remotePath || '根目录')}</p>
          </div>
          <button class="switch" role="switch" aria-checked="${enabled}" data-action="toggle-library" data-id="${esc(library.id)}" type="button" title="${enabled ? '停用媒体库' : '启用媒体库'}"></button>
        </div>
        <div class="library-meta">
          <div class="meta-cell"><span>STRM 文件</span><strong>${fmtCount(library.fileCount)} 个</strong></div>
          <div class="meta-cell"><span>媒体体积</span><strong>${fmtBytes(library.totalBytes)}</strong></div>
        </div>
        <div class="library-subline">
          ${library.group ? `<span class="library-group">${icon('layers')}${esc(library.group)}</span>` : ''}
          ${library.accountName ? `<span class="library-account">${icon('cloud')}${esc(library.accountName)}</span>` : ''}
          <span class="library-schedule">${icon('clock')}${esc(libraryScheduleLabel(library))}${automationManaged ? ' · 自动联动接管' : ''}</span>
        </div>
        <div class="library-foot">
          <div class="library-foot-left">
            <span class="library-status ${status.className}" title="${esc(statusTitle)}"><i class="dot"></i>${esc(status.text)}</span>
            <button class="library-log-link" data-action="view-library-log" data-id="${esc(library.id)}" type="button" title="查看该媒体库的 STRM 生成日志">${icon('list')}日志${logCount ? ` ${logCount}` : ''}</button>
          </div>
          <div class="library-actions">
            <button class="icon-button" data-action="browse-library" data-id="${esc(library.id)}" title="浏览云端目录" type="button">${icon('folderOpen')}</button>
            <button class="icon-button" data-action="edit-library" data-id="${esc(library.id)}" title="编辑媒体库" type="button">${icon('edit')}</button>
            <button class="icon-button" data-action="sync-library" data-id="${esc(library.id)}" aria-disabled="${manualBlocked}" title="${manualBlocked ? '自动联动正在运行，点击查看提示' : library.activeTask?.trigger === 'automation' ? '自动联动同步中' : '立即同步'}" type="button">${icon('refresh')}</button>
            <button class="icon-button danger-quiet" data-action="delete-library" data-id="${esc(library.id)}" title="删除媒体库" type="button">${icon('trash')}</button>
          </div>
        </div>
        ${library.activeTask ? `<div class="library-progress ${scanning ? 'is-scanning' : ''}"><span style="width:${Math.max(4, status.progress)}%"></span></div>` : ''}
      </div>
    </article>
  `;
}

function taskResult(task) {
  if (task.status === 'running') return `${task.progress || 0}%`;
  if (task.status === 'queued') return '等待';
  if (task.status === 'failed') return '失败';
  if (task.status === 'canceled') return '已取消';
  return `+${task.newCount || 0}`;
}

function taskItem(task) {
  const status = taskStatus(task);
  const iconName = status === 'running' || status === 'queued' ? 'loader' : status === 'failed' ? 'alert' : status === 'success' ? 'checkCircle' : 'clock';
  return `
    <div class="task-item">
      <div class="task-icon ${esc(status)}">${icon(iconName)}</div>
      <div class="task-main">
        <div class="task-title"><strong>${esc(task.libraryName)}</strong></div>
        <div class="task-sub">${task.trigger === 'automation' ? `自动联动${task.automationName ? `：${esc(task.automationName)}` : ''} · ` : ''}${esc(task.phase || statusLabel(status))}${task.total ? ` · ${fmtCount(task.processed)}/${fmtCount(task.total)}` : ''}</div>
        ${status === 'running' ? `<div class="progress-track"><span style="width:${Math.max(3, task.progress || 0)}%"></span></div>` : ''}
      </div>
      <div class="task-side">
        <strong class="${status === 'failed' ? 'bad' : 'ok'}">${esc(taskResult(task))}</strong>
        <span>${esc(timeAgo(task.createdAt))}</span>
      </div>
    </div>
  `;
}

function emptyState({ title, description, action = '', iconName = 'sparkles' }) {
  return `
    <div class="empty">
      <div class="empty-art">${icon(iconName)}</div>
      <h3>${esc(title)}</h3>
      <p>${esc(description)}</p>
      ${action}
    </div>
  `;
}

function onboardingPanel() {
  const settings = state.settingsData?.settings;
  const account = state.overview?.account;
  const hasCookie = hasConnectedAccount();
  const hasBase = Boolean(settings?.streamBaseUrl);
  const hasLibrary = (state.overview?.stats?.libraries || 0) > 0;
  const steps = [
    { done: hasCookie, title: '连接网盘账号', desc: '添加 115、123 或光鸭云盘账号', action: hasCookie ? '' : 'add-account-choice', label: '去添加' },
    { done: hasBase, title: '设置播放地址', desc: '填写 Emby 能访问到的 SmartPan 地址', action: hasBase ? '' : 'go-settings', label: '去设置' },
    { done: hasLibrary, title: '创建第一个媒体库', desc: '选择网盘文件夹，生成 STRM 索引', action: hasLibrary ? '' : 'add-library', label: '去创建' },
  ];
  return `
    <section class="panel">
      <div class="panel-head">
        <div><h3>开始使用</h3><p>三步把网盘接入 Emby</p></div>
        <span class="tiny muted">${steps.filter((step) => step.done).length}/3</span>
      </div>
      <div class="pipeline-body">
        ${steps.map((step, index) => `
          <div class="pipeline-step">
            <span class="pipeline-num">${step.done ? icon('check') : String(index + 1).padStart(2, '0')}</span>
            <div class="pipeline-copy"><strong>${esc(step.title)}</strong><span>${esc(step.desc)}</span></div>
            ${step.action ? `<button class="button sm" type="button" data-action="${step.action}">${esc(step.label)}</button>` : `<span class="pipeline-state">完成</span>`}
          </div>
          ${index < steps.length - 1 ? '<div class="pipeline-line"></div>' : ''}
        `).join('')}
      </div>
    </section>
  `;
}

function pipelinePanel() {
  const account = state.overview?.account;
  const settings = state.settingsData?.settings;
  const embyReady = Boolean(settings?.embyUrl && settings?.embyApiKey);
  return `
    <section class="panel pipeline">
      <div class="panel-head">
        <div><h3>播放链路</h3><p>从云端到播放器的三段式</p></div>
        <span class="library-status ${account?.connected ? 'success' : ''}"><i class="dot"></i>${account?.connected ? '链路正常' : '等待配置'}</span>
      </div>
      <div class="pipeline-body">
        <div class="pipeline-step">
          <span class="pipeline-num">${icon('cloud')}</span>
          <div class="pipeline-copy"><strong>网盘账号</strong><span>${account?.connected ? esc(account.userName || '已连接') : '等待连接账号'}</span></div>
          <span class="pipeline-state">${account?.connected ? '在线' : '未连接'}</span>
        </div>
        <div class="pipeline-line"></div>
        <div class="pipeline-step">
          <span class="pipeline-num">${icon('database')}</span>
          <div class="pipeline-copy"><strong>SmartPan 索引</strong><span>${settings?.streamToken ? 'STRM 与播放令牌已就绪' : '等待初始化'}</span></div>
          <span class="pipeline-state">STRM</span>
        </div>
        <div class="pipeline-line"></div>
        <div class="pipeline-step">
          <span class="pipeline-num">${icon('play')}</span>
          <div class="pipeline-copy"><strong>Emby</strong><span>${embyReady ? '已配置自动刷新' : '添加 STRM 输出目录即可'}</span></div>
          <span class="pipeline-state">${embyReady ? '已接入' : '待配置'}</span>
        </div>
        <div class="pipeline-tip">${icon('info')}<span>播放时由 SmartPan 解析网盘临时地址，Emby 不需要保存 Cookie。</span></div>
      </div>
    </section>
  `;
}

/* ---------- Pages ---------- */

function renderDashboard() {
  const overview = state.overview;
  const settings = state.settingsData?.settings;
  const stats = overview.stats;
  const account = overview.account;
  const libraries = overview.libraries || [];
  const tasks = overview.tasks || [];
  const onboarding = !hasConnectedAccount() || !settings?.streamBaseUrl || stats.libraries === 0;
  const displayLibraries = libraries.slice(0, 4);

  return `
    <section class="hero">
      <div class="hero-copy">
        ${accountBadge()}
        <h2>把网盘，变成<br /><em>Emby 私人影音库</em></h2>
        <p>只写轻量 STRM 索引，不占用本地空间。原画播放、自动刷新、任务可追踪，让网盘像本地硬盘一样自然。</p>
        <div class="hero-actions">
          <button class="button light" type="button" data-action="add-library">${icon('plus')}新建媒体库</button>
          ${!hasConnectedAccount() ? `<button class="button dark" type="button" data-action="add-account-choice">${icon('plus')}添加网盘账号</button>` : ''}
        </div>
        <div class="hero-note">${icon('shield')}<span>Cookie 仅保存在本地数据目录，播放地址由服务端签名保护。</span></div>
      </div>
      <div class="hero-visual" aria-hidden="true">
        <div class="orbit"></div>
        <div class="orbit inner"></div>
        <div class="node node-cloud">
          <span class="node-icon">${icon('cloud')}</span>
          <span class="node-copy"><strong>多云盘</strong><span>原始媒体</span></span>
        </div>
        <div class="core-ring"></div>
        <div class="hero-core">${icon('play')}</div>
        <span class="hero-flow-label">STRM INDEX</span>
        <div class="node node-emby">
          <span class="node-icon">${icon('play')}</span>
          <span class="node-copy"><strong>EMBY</strong><span>直接播放</span></span>
        </div>
      </div>
    </section>

    <div class="stats-grid">
      <article class="stat-card">
        <span class="stat-icon">${icon('layers')}</span>
        <div class="stat-copy"><span class="stat-value">${fmtCount(stats.libraries)}</span><span class="stat-label">媒体库 · ${fmtCount(stats.enabledLibraries)} 个启用</span></div>
        <span class="stat-delta">LIBRARIES</span>
      </article>
      <article class="stat-card">
        <span class="stat-icon blue">${icon('film')}</span>
        <div class="stat-copy"><span class="stat-value">${fmtCount(stats.files)}</span><span class="stat-label">已生成 STRM 文件</span></div>
        <span class="stat-delta">INDEXED</span>
      </article>
      <article class="stat-card">
        <span class="stat-icon amber">${icon('harddrive')}</span>
        <div class="stat-copy"><span class="stat-value">${fmtBytes(stats.totalBytes)}</span><span class="stat-label">可播放媒体体积</span></div>
        <span class="stat-delta">CLOUD SIZE</span>
      </article>
      <article class="stat-card">
        <span class="stat-icon violet">${icon('activity')}</span>
        <div class="stat-copy"><span class="stat-value">${fmtCount(stats.activeTasks)}</span><span class="stat-label">${stats.activeTasks ? '正在处理的任务' : '暂无运行中任务'}</span></div>
        <span class="stat-delta">${stats.lastSyncAt ? timeAgo(stats.lastSyncAt) : 'IDLE'}</span>
      </article>
    </div>

    <div class="dashboard-grid">
      <div class="stack">
        <section>
          <div class="section-head">
            <div><h2>媒体库</h2><p>网盘文件夹与本地 STRM 目录的映射</p></div>
            <a class="section-link" href="#/libraries">全部媒体库 ${icon('arrowRight')}</a>
          </div>
          ${displayLibraries.length
            ? `<div class="library-grid">${displayLibraries.map((library, index) => libraryCard(library, index)).join('')}</div>`
            : `<div class="panel">${emptyState({
                title: '还没有媒体库',
                description: hasConnectedAccount()
                  ? '选择一个网盘文件夹，SmartPan 会把其中的视频整理成 Emby 可以扫描的 STRM。'
                  : '先连接网盘账号，然后选择要接入 Emby 的媒体文件夹。',
                iconName: 'layers',
                action: `<div class="empty-actions"><button class="button primary" type="button" data-action="${hasConnectedAccount() ? 'add-library' : 'add-account-choice'}">${icon(hasConnectedAccount() ? 'plus' : 'cloud')}${hasConnectedAccount() ? '新建媒体库' : '连接网盘'}</button></div>`,
              })}</div>`}
        </section>
        <section class="panel">
          <div class="panel-head">
            <div><h3>最近任务</h3><p>同步、清理与刷库记录</p></div>
          </div>
          ${tasks.length ? `<div class="task-list">${tasks.slice(0, 5).map(taskItem).join('')}</div>` : emptyState({
            title: '还没有同步记录',
            description: '创建媒体库并执行一次同步，任务进度会实时显示在这里。',
            iconName: 'activity',
          })}
        </section>
      </div>
      <aside class="stack">
        ${onboarding ? onboardingPanel() : ''}
        ${pipelinePanel()}
        <section class="panel">
          <div class="panel-head"><div><h3>输出目录</h3><p>Emby 需要挂载的路径</p></div></div>
          <div class="panel-body" style="padding-top:14px">
            <div class="token-box" style="margin-bottom:9px"><code>${esc(strmRoot())}</code><button class="icon-button" data-action="copy-text" data-copy="${esc(strmRoot())}" title="复制" type="button">${icon('copy')}</button></div>
            <p class="field-hint" style="margin:0">在 Emby 的媒体库中指向该目录，或指向其中的子目录。Docker 部署时请把宿主目录挂载到容器 <span class="mono">/strm</span>。</p>
          </div>
        </section>
      </aside>
    </div>
  `;
}

function libraryGroupsHtml(libraries) {
  const groups = new Map();
  for (const library of libraries) {
    const key = library.group || '未分组';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(library);
  }
  if (groups.size <= 1 && !libraries.some((library) => library.group)) {
    return `<div class="library-grid">${libraries.map((library, index) => libraryCard(library, index)).join('')}</div>`;
  }
  let offset = 0;
  return [...groups.entries()].map(([group, items]) => {
    const html = `
      <section class="library-group-section">
        <div class="library-group-head">
          <h3>${esc(group)}</h3>
          <span>${items.length} 个媒体库</span>
        </div>
        <div class="library-grid">${items.map((library) => libraryCard(library, offset++)).join('')}</div>
      </section>
    `;
    return html;
  }).join('');
}

function renderLibraries() {
  const overview = state.overview;
  const libraries = overview.libraries || [];
  const stats = overview.stats;
  return `
    <div class="page-intro">
      <div>
        <h2>媒体库</h2>
        <p>把网盘里的一个文件夹映射到本地 STRM 目录。每个媒体库可以独立设置播放模式、扫描方式、排除关键词和执行计划。</p>
      </div>
      <div class="intro-actions">
        <button class="button" type="button" data-action="cleanup-orphans">${icon('trash')}清理孤立目录</button>
        <button class="button" type="button" data-action="go-browse">${icon('folder')}浏览网盘</button>
        <button class="button primary" type="button" data-action="add-library">${icon('plus')}新建媒体库</button>
      </div>
    </div>
    <div class="summary-strip">
      <div class="summary-item">${icon('layers')}<strong>${fmtCount(stats.libraries)}</strong><span>个媒体库</span></div>
      <div class="summary-item">${icon('checkCircle')}<strong>${fmtCount(stats.enabledLibraries)}</strong><span>个已启用</span></div>
      <div class="summary-item">${icon('film')}<strong>${fmtCount(stats.files)}</strong><span>个 STRM</span></div>
      <div class="summary-item">${icon('harddrive')}<strong>${fmtBytes(stats.totalBytes)}</strong><span>媒体体积</span></div>
    </div>
    ${libraries.length
      ? libraryGroupsHtml(libraries)
      : `<div class="panel">${emptyState({
          title: '从第一个文件夹开始',
          description: `例如把网盘里的 /Movies 映射到 ${strmRoot()}/Movies，再让 Emby 扫描该目录。`,
          iconName: 'layers',
          action: `<div class="empty-actions"><button class="button primary" type="button" data-action="add-library">${icon('plus')}新建媒体库</button><button class="button" type="button" data-action="add-account-choice">${icon('cloud')}先连接网盘</button></div>`,
        })}</div>`}
  `;
}

function posterFilteredItems() {
  // 状态、类型、搜索和分页已由服务端处理，这里只返回当前已加载的条目。
  return state.poster.items || [];
}

function posterStatusMeta(status) {
  if (status === 'complete') return { label: '已刮削', className: 'complete', icon: 'checkCircle' };
  if (status === 'partial') return { label: '部分缺失', className: 'partial', icon: 'alert' };
  return { label: '缺失', className: 'missing', icon: 'image' };
}

function renderPosterCards(items = posterFilteredItems()) {
  if (items.length === 0) {
    return `<div class="poster-empty">${icon('image')}<strong>没有符合条件的条目</strong><span>切换状态筛选或先同步媒体库生成 STRM。</span></div>`;
  }
  const remotePreview = state.poster.settings?.remotePreview !== false;
  const manualBlocked = automationBlocksManual();
  return items.map((item) => {
    const status = posterStatusMeta(item.status);
    const year = item.parsed?.year || '';
    const baseDisplayName = item.parsed?.title || String(item.name || '').replace(/\s*[\(（]?(?:19|20)\d{2}[\)）]?\s*\{tmdb-\d+\}\s*$/i, '').trim() || item.name;
    const displayName = (item.jav ? formatJavTitle(item.javCode, item.javTitle || '') : '') || baseDisplayName;
    const thumbUrl = item.posterThumbUrl || ((item.posterUrl || remotePreview)
      ? `/api/posterwall/thumb?libraryId=${encodeURIComponent(item.libraryId || state.poster.libraryId || '')}&id=${encodeURIComponent(item.id)}`
      : '');
    const episodeStatus = item.episodeStatus || null;
    const hasSubtitle = item.hasSubtitle === true || Number(item.subtitleCount) > 0;
    const genres = Array.isArray(item.genres)
      ? item.genres.map((genre) => String(genre || '').trim()).filter(Boolean).slice(0, 4)
      : [];
    const tmdbRating = Number(item.rating) > 0 ? Number(item.rating).toFixed(1) : '';
    const imdbRating = Number(item.imdbRating) > 0 ? Number(item.imdbRating).toFixed(1) : '';
    let episodeSummary = '';
    if (episodeStatus && !episodeStatus.complete) {
      const parts = [];
      if (episodeStatus.missingSeasons?.length) {
        const seasons = episodeStatus.missingSeasons.slice(0, 3).map((season) => `第${season}季`).join('、');
        parts.push(`缺${seasons}${episodeStatus.missingSeasons.length > 3 ? '等' : ''}`);
      }
      if (episodeStatus.missingEpisodes?.length) {
        parts.push(`缺 ${episodeStatus.missingEpisodes.length} 集`);
      }
      episodeSummary = parts.join(' · ');
    } else if (item.type === 'tv' && item.metadataMissing) {
      episodeSummary = '季集待检查';
    }
    return `
      <article class="poster-card" data-action="poster-detail" data-id="${esc(item.id)}" data-poster-id="${esc(item.id)}" role="button" tabindex="0">
        <div class="poster-art">
          <div class="poster-placeholder">${icon('film')}</div>
          ${thumbUrl
            ? `<img data-poster-image src="${esc(thumbUrl)}" ${item.posterUrl ? `data-poster-fallback="${esc(item.posterUrl)}"` : ''} alt="" loading="lazy" decoding="async" width="480" height="720" />`
            : ''}
          <span class="poster-status ${status.className}">${icon(status.icon)}${status.label}</span>
          <span class="poster-type-badge">${item.jav ? 'JAV' : item.type === 'tv' ? '剧集' : '电影'}</span>
          ${item.jav ? '' : `<div class="poster-card-ratings">
            <span class="poster-rating-badge tmdb ${tmdbRating ? '' : 'missing'}" title="${tmdbRating ? 'TMDB 评分' : 'TMDB 评分暂无：请先刮削或检查 NFO'}">TMDB <b>${esc(tmdbRating || '—')}</b></span>
            <span class="poster-rating-badge imdb ${imdbRating ? '' : 'missing'}" title="${imdbRating ? 'IMDb 评分' : 'IMDb 评分暂无：可填写 OMDb API Key，或在 NFO 中写入 IMDb 评分'}">IMDb <b>${esc(imdbRating || '—')}</b></span>
          </div>`}
          <div class="poster-card-actions">
            <button class="poster-card-action" type="button" data-action="poster-rescrape" data-id="${esc(item.id)}" aria-disabled="${manualBlocked}" title="${manualBlocked ? '自动联动正在运行，等待完成后才能重刮' : '重新刮削'}">${icon('refresh')}重刮</button>
            ${item.jav
              ? `<button class="poster-card-action" type="button" data-action="poster-jav-match" data-id="${esc(item.id)}" aria-disabled="${manualBlocked}" title="${manualBlocked ? '自动联动正在运行，等待完成后才能匹配' : '选择 JAV 刮削源、修改番号并重新刮削'}">${icon('search')}匹配</button>`
              : `<button class="poster-card-action ${hasSubtitle ? 'has-subtitle' : ''}" type="button" data-action="poster-subtitle" data-id="${esc(item.id)}" aria-disabled="${manualBlocked}" title="${manualBlocked ? '自动联动正在运行，等待完成后才能下载字幕' : hasSubtitle ? '已有字幕，点击可重新搜索并下载' : '按刮削设置下载字幕'}">${icon('download')}字幕</button>
                 <button class="poster-card-action" type="button" data-action="poster-match" data-id="${esc(item.id)}" aria-disabled="${manualBlocked}" title="${manualBlocked ? '自动联动正在运行，等待完成后才能匹配' : '匹配 TMDB 并重新刮削'}">${icon('search')}匹配</button>`}
          </div>
        </div>
        <div class="poster-info">
          <strong title="${esc(displayName)}">${esc(displayName)}</strong>
          <div class="poster-meta-line">
            <span>${item.type === 'tv' ? `剧集${item.episodes?.length ? ` · ${item.episodes.length} 集` : ''}` : '电影'}${year ? ` · ${year}` : ''}</span>
          </div>
          ${genres.length > 0 ? `<div class="poster-genre-row">${genres.map((genre) => `<span class="poster-genre-tag" title="${esc(genre)}">${esc(genre)}</span>`).join('')}</div>` : ''}
          ${episodeSummary ? `<span class="poster-episode-missing">${esc(episodeSummary)}</span>` : ''}
          ${item.scrapeSkipped ? `<span class="poster-episode-missing">已达跳过 ${item.scrapeAttempts || 0} 次</span>` : ''}
        </div>
      </article>
    `;
  }).join('');
}

function renderPosterInfiniteFooter() {
  const poster = state.poster;
  const visible = (poster.items || []).length > 0 || poster.hasMore || poster.loadingMore;
  const total = Number(poster.filteredTotal) || (poster.items || []).length;
  let content = '';
  if (poster.loadingMore) {
    content = `${icon('loader')}<span>正在加载更多…</span>`;
  } else if (poster.hasMore) {
    content = `<span>继续下滑加载更多（已加载 ${(poster.items || []).length} / ${total || '—'}）</span>`;
  } else {
    content = `${icon('checkCircle')}<span>已加载全部 ${(poster.items || []).length} 项</span>`;
  }
  return `<div class="poster-infinite ${poster.hasMore ? 'is-more' : ''}" id="poster-load-sentinel" ${visible ? '' : 'hidden'}>${content}</div>`;
}

let posterInfiniteObserver = null;

function teardownPosterInfiniteScroll() {
  if (posterInfiniteObserver) {
    posterInfiniteObserver.disconnect();
    posterInfiniteObserver = null;
  }
}

function setupPosterInfiniteScroll() {
  teardownPosterInfiniteScroll();
  if (typeof IntersectionObserver === 'undefined') return;
  if (state.poster.loadingMore || !state.poster.hasMore) return;
  const sentinel = $('#poster-load-sentinel');
  if (!sentinel || sentinel.hidden) return;
  posterInfiniteObserver = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      loadMorePosterItems().catch(() => {});
    }
  }, { rootMargin: '600px 0px' });
  posterInfiniteObserver.observe(sentinel);
}

function updatePosterInfiniteFooter() {
  const footer = $('#poster-load-sentinel');
  if (!footer) return;
  const holder = document.createElement('div');
  holder.innerHTML = renderPosterInfiniteFooter();
  const next = holder.firstElementChild;
  footer.replaceWith(next);
  hydrate(next);
  setupPosterInfiniteScroll();
}

function appendPosterCards(items) {
  const grid = $('#poster-grid');
  if (!grid || !Array.isArray(items) || items.length === 0) return;
  const holder = document.createElement('div');
  holder.innerHTML = renderPosterCards(items);
  hydrate(holder);
  grid.append(...holder.children);
}

function updatePosterResultsDom() {
  const grid = $('#poster-grid');
  if (!grid) return;
  grid.innerHTML = renderPosterCards();
  hydrate(grid);
  updatePosterInfiniteFooter();
}

async function loadMorePosterItems() {
  if (state.poster.loadingMore || !state.poster.hasMore || state.poster.searchTimer) return;
  try {
    const request = loadPosterWall(state.poster.libraryId, { append: true });
    updatePosterInfiniteFooter();
    const result = await request;
    if (!result) {
      updatePosterInfiniteFooter();
      return;
    }
    if (result.added.length === 0) {
      state.poster.hasMore = false;
      updatePosterInfiniteFooter();
      return;
    }
    appendPosterCards(result.added);
    updatePosterInfiniteFooter();
  } catch (error) {
    state.poster.loadingMore = false;
    updatePosterInfiniteFooter();
    toast(error.message, 'error');
  }
}

function updatePosterProgressUi(job = state.poster.job || {}) {
  const current = $('#poster-progress-current');
  const percent = $('#poster-progress-percent');
  const bar = $('#poster-progress-bar');
  const total = Number(job.total) || 0;
  const processed = Number(job.processed) || 0;
  const progress = total ? Math.min(100, Math.round(processed / total * 100)) : 0;
  if (current) current.textContent = job.current ? `正在处理：${job.current}` : '正在准备…';
  if (percent) percent.textContent = `${progress}% · ${processed}/${total}`;
  if (bar) bar.style.width = `${progress}%`;
}

function renderPosterWall() {
  const poster = state.poster;
  const settings = poster.settings || { writeMode: 'fill', nfo: true, images: {} };
  const job = poster.job || { running: false };
  const counts = poster.counts || { total: 0, complete: 0, partial: 0, missing: 0, movies: 0, tv: 0 };
  const running = job.running === true;
  const manualBlocked = automationBlocksManual();
  const progress = job.total ? Math.min(100, Math.round((Number(job.processed) || 0) / Number(job.total) * 100)) : 0;
  const statusTabs = [
    ['all', '全部状态'],
    ['complete', '已刮削'],
    ['partial', '部分缺失'],
    ['missing', '缺失'],
  ];
  const typeTabs = [
    ['all', '全部类型'],
    ['movie', '电影'],
    ['tv', '剧集'],
  ];
  const libraryOptions = poster.libraries || [];
  return `
    <div class="poster-wall">
      <div class="page-intro poster-head">
        <div>
          <h2>海报墙</h2>
          <p>扫描已生成的 STRM 媒体目录，已有海报和 NFO 直接展示，缺少的再用 TMDB 刮削。</p>
        </div>
        <div class="poster-head-actions">
          <button class="button" type="button" data-action="poster-job-log">${icon('list')}日志</button>
          <button class="button" type="button" data-action="poster-refresh">${icon('refresh')}刷新</button>
          <button class="button" type="button" data-action="poster-clean-cache" title="清理已经不存在的影片缩略图和季集缓存" ${running ? 'disabled' : ''}>${icon('trash')}清理海报墙缓存</button>
          <button class="icon-button" type="button" data-action="poster-settings" title="刮削设置" aria-label="刮削设置">${icon('settings')}</button>
          <button class="button primary" type="button" data-action="poster-scrape" ${running || libraryOptions.length === 0 || manualBlocked ? 'disabled' : ''}>
            ${icon(running ? 'loader' : 'sparkles')}${running ? '正在刮削…' : manualBlocked ? '自动联动中…' : settings.writeMode === 'overwrite' ? '覆盖刮削' : '开始刮削'}
          </button>
          ${running ? `<button class="button danger" type="button" data-action="poster-stop" ${job.stopRequested ? 'disabled' : ''}>${icon('stop')}${job.stopRequested ? '正在停止…' : '停止'}</button>` : ''}
        </div>
      </div>

      ${manualBlocked ? `<div class="poster-automation-notice" role="status">${icon('loader')}<span>自动联动正在运行，重刮、字幕和匹配暂时不可用；等待完成后会自动恢复。</span></div>` : ''}

      <div class="poster-toolbar">
        <div class="poster-toolbar-row">
          <div class="poster-select-wrap">
            <span>媒体库</span>
            <select class="select" id="poster-library" ${libraryOptions.length === 0 ? 'disabled' : ''}>
              ${libraryOptions.length === 0
                ? '<option value="">暂无媒体库</option>'
                : libraryOptions.map((library) => `<option value="${esc(library.id)}" ${library.id === poster.libraryId ? 'selected' : ''}>${esc(library.name)}</option>`).join('')}
            </select>
          </div>
          <div class="poster-filters">
            ${statusTabs.map(([value, label]) => `
              <button class="poster-tab ${poster.status === value ? 'active' : ''}" type="button" data-action="poster-status" data-status="${value}">${label}</button>
            `).join('')}
          </div>
          <div class="poster-filters poster-type-filters">
            ${typeTabs.map(([value, label]) => `
              <button class="poster-tab ${poster.type === value ? 'active' : ''}" type="button" data-action="poster-type" data-type="${value}">${label}</button>
            `).join('')}
          </div>
          <label class="poster-search">
            ${icon('search')}
            <input id="poster-search" type="search" value="${esc(poster.search || '')}" placeholder="搜索片名…" autocomplete="off" />
          </label>
          <span class="poster-count">已刮削 <b>${counts.complete || 0}</b> / ${counts.total || 0}</span>
        </div>
        ${running ? `
          <div class="poster-progress">
            <div class="poster-progress-head">
              <span id="poster-progress-current">${job.current ? `正在处理：${esc(job.current)}` : '正在准备…'}</span>
              <span id="poster-progress-percent">${progress}% · ${job.processed || 0}/${job.total || 0}</span>
            </div>
            <div class="poster-progress-track"><span id="poster-progress-bar" style="width:${progress}%"></span></div>
          </div>
        ` : ''}
        ${!running && Array.isArray(job.errors) && job.errors.length > 0 ? `
          <div class="poster-errors">
            <strong>上次有 ${job.errors.length} 项失败</strong>
            ${job.errors.slice(-3).map((item) => `<span>${esc(item.name)}：${esc(item.message)}</span>`).join('')}
          </div>
        ` : ''}
        ${!running && Number(job.imageFailures) > 0 ? `
          <div class="poster-errors">
            <strong>有 ${job.imageFailures} 张图片下载失败</strong>
            <span>检查 TMDB 图片域名/代理是否可以访问，或稍后重试。</span>
          </div>
        ` : ''}
      </div>

      ${poster.loaded && libraryOptions.length === 0
        ? `<div class="panel">${emptyState({ title: '还没有海报墙数据', description: '请先在「媒体库」创建媒体库并完成一次 STRM 同步，海报墙会读取已生成的本地目录。', iconName: 'image' })}</div>`
        : `<div class="poster-grid" id="poster-grid">${renderPosterCards()}</div>${renderPosterInfiniteFooter()}`}
    </div>
  `;
}

function openPosterSettingsModal() {
  const settings = state.poster.settings || {
    nfo: true,
    writeMode: 'fill',
    missingSkipAfter: 3,
    remotePreview: true,
    autoDownloadPoster: true,
    subtitles: {
      languages: ['zh-CN'],
      sources: ['opensubtitles', 'assrt', 'subdl', 'shooter', 'xunlei', 'subhd', 'zimuku'],
      timeMatchThresholdSeconds: 60,
      sourceSettings: {
        opensubtitles: { apiKey: '', username: '', password: '' },
        assrt: { token: '' },
        subdl: { apiKey: '' },
        subhd: { cookie: '' },
        zimuku: { cookie: '' },
      },
    },
    images: {},
  };
  const libraryOptions = state.poster.libraries || [];
  const imageOptions = [
    ['poster', '封面图', 'poster.jpg · 海报墙卡片'],
    ['logo', '标识（logo）', 'logo.png · 透明片名标识'],
    ['background', '背景图', 'fanart.jpg · 详情页大图'],
    ['detailBackground', '详情页背景图', 'backdrop.jpg · 额外背景'],
    ['episodes', '分集信息', '季/集 NFO、分集截图'],
    ['actors', '演员信息', '演员姓名、角色、头像链接写入 NFO'],
  ];
  const javSourceOptions = [
    ['javbus', 'JavBus', '中文资料，封面、演员、类别、片商'],
    ['javdb', 'JavDB', '资料较全，支持多语言标签'],
    ['jav321', 'JAV321', '标题、封面、演员、简介'],
    ['avsox', 'AVSOX', '标题、封面、演员、片商'],
  ];
  const javDefaultUrls = {
    javbus: 'https://www.javbus.com',
    javdb: 'https://javdb581.com',
    jav321: 'https://www.jav321.com',
    avsox: 'https://avsox.click',
  };
  const javSourceMeta = (id) => javSourceOptions.find(([sourceId]) => sourceId === id)
    || [id, id, '']; 
  const jav = settings.jav || {
    libraries: [],
    sources: javSourceOptions.map(([id]) => id),
    sourceUrls: javDefaultUrls,
    cookies: {},
    timeoutSeconds: 20,
    retries: 1,
    intervalMs: 700,
  };
  const javSources = (jav.sources && jav.sources.length ? jav.sources : javSourceOptions.map(([id]) => id))
    .filter((id) => javSourceOptions.some(([sourceId]) => sourceId === id));
  const dialog = createDialog({
    className: 'modal poster-settings-modal',
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'POSTER SCRAPER',
        title: '刮削设置',
        description: '选择要从 TMDB 写入 Emby 的图片和元数据；已有文件是否覆盖由写入策略决定。',
      })}
      <form id="poster-settings-form">
        <div class="modal-body">
          <div class="poster-settings-section">
            <div class="poster-settings-title poster-settings-title-lg">图片与信息（TMDB）</div>
            <div class="poster-option-grid">
              ${imageOptions.map(([key, label, hint]) => `
                <label class="poster-option">
                  <input type="checkbox" data-poster-image="${key}" ${settings.images?.[key] ? 'checked' : ''} />
                  <span><strong>${label}</strong><small>${hint}</small></span>
                </label>
              `).join('')}
            </div>
            <label class="poster-option poster-option-wide">
              <input type="checkbox" id="poster-nfo" ${settings.nfo !== false ? 'checked' : ''} />
              <span><strong>NFO 元数据</strong><small>电影 &lt;媒体文件夹名&gt;.nfo / 剧集 tvshow.nfo，包含标题、简介、年份、TMDB ID、类型、演职员等</small></span>
            </label>
          </div>
          <div class="poster-settings-section">
            <div class="poster-settings-title">封面预览</div>
            <label class="poster-option poster-option-wide">
              <input type="checkbox" id="poster-remote-preview" ${settings.remotePreview !== false ? 'checked' : ''} />
              <span><strong>允许 TMDB 远程封面预览</strong><small>本地没有封面时从 TMDB 显示；关闭后本地没图就显示占位图。</small></span>
            </label>
            <label class="poster-option poster-option-wide">
              <input type="checkbox" id="poster-auto-download" ${settings.autoDownloadPoster !== false ? 'checked' : ''} />
              <span><strong>自动下载封面到本地</strong><small>卡片显示远程封面时自动写入 poster.jpg；关闭后只在线预览，不写本地。</small></span>
            </label>
          </div>
          <div class="poster-settings-section">
            <div class="poster-settings-title">缺失自动跳过</div>
            <label class="field">
              <span>连续刮削次数</span>
              <input class="input" id="poster-missing-skip-after" type="number" min="0" max="100" step="1" value="${esc(settings.missingSkipAfter ?? 3)}" />
              <span class="field-hint">同一影片连续刮削 N 次后仍然缺失或部分缺失，后续自动刮削会跳过它；JAV 条目只要仍有缺失，会自动重试并优先寻找带封面的源。点卡片上的“匹配”或“重刮”会清空次数并重新处理。填 0 表示不自动跳过。</span>
            </label>
          </div>
          <div class="poster-settings-section">
            <div class="poster-settings-title poster-settings-title-lg">JAV 番号刮削</div>
            <p class="poster-settings-desc">选择要走 JAV（日本番号）刮削的媒体库；所选媒体库里的电影走 JAV，其他媒体库继续走 TMDB。JAV 只作用于电影条目，代理沿用「设置 → 整理设置」中的 TMDB 代理。</p>
            <div class="jav-settings-label">选择媒体库</div>
            <div class="jav-library-grid">
              ${libraryOptions.length
                ? libraryOptions.map((library) => `
                  <label class="poster-option">
                    <input type="checkbox" data-jav-library value="${esc(library.id)}" ${(jav.libraries || []).includes(library.id) ? 'checked' : ''} />
                    <span><strong>${esc(library.name)}</strong><small>${esc(library.localDir)}</small></span>
                  </label>
                `).join('')
                : '<div class="poster-detail-empty">还没有媒体库</div>'}
            </div>
            <div class="jav-settings-label">
              刮削源
              <small>拖动卡片排序，排在前面的优先尝试</small>
            </div>
            <div class="jav-source-order" id="jav-source-order">
              ${javSources.map((id, index) => {
                const [, label, hint] = javSourceMeta(id);
                return `
                <div class="jav-source-card" draggable="true" data-jav-source-card="${esc(id)}">
                  <span class="jav-source-handle" title="拖动排序">⋮⋮</span>
                  <div class="jav-source-copy">
                    <strong>${esc(label)}</strong>
                    <small>${esc(hint)}</small>
                  </div>
                  <span class="jav-source-priority">${index === 0 ? '首选' : String(index + 1)}</span>
                </div>`;
              }).join('')}
            </div>
            <div class="jav-source-urls">
              ${javSources.map((id) => {
                const [, label] = javSourceMeta(id);
                const value = jav.sourceUrls?.[id] || javDefaultUrls[id] || '';
                return `
                <label class="field">
                  <span>${esc(label)} 地址</span>
                  <input class="input" data-jav-source-url="${esc(id)}" value="${esc(value)}" placeholder="${esc(javDefaultUrls[id] || '')}" autocomplete="off" />
                </label>`;
              }).join('')}
            </div>
            <div class="jav-source-cookie">
              <div class="field">
                <label for="jav-cookie-input">JavDB Cookie（可选，详情页需要登录时）</label>
                <div class="jav-cookie-row">
                  <input class="input" id="jav-cookie-input" data-jav-source-cookie="javdb" value="${esc(jav.cookies?.javdb || '')}" placeholder="在浏览器登录 JavDB 后复制 Cookie" autocomplete="off" />
                  <button class="button sm" type="button" id="jav-cookie-test">${icon('shield')}验证 Cookie</button>
                  <a class="button sm" href="${esc(jav.sourceUrls?.javdb || javDefaultUrls.javdb)}" target="_blank" rel="noopener">${icon('external')}打开 JavDB</a>
                </div>
                <span class="field-hint" id="jav-cookie-result">先打开 JavDB 登录并通过验证，再按 F12 → Network 复制任意请求的 Cookie，粘贴到这里后点“验证 Cookie”。</span>
              </div>
            </div>
            <div class="jav-source-options">
              <label class="field">
                <span>超时（秒）</span>
                <input class="input" id="jav-timeout-seconds" type="number" min="5" max="120" value="${esc(jav.timeoutSeconds ?? 20)}" />
              </label>
              <label class="field">
                <span>重试次数</span>
                <input class="input" id="jav-retries" type="number" min="0" max="5" value="${esc(jav.retries ?? 1)}" />
              </label>
              <label class="field">
                <span>请求间隔（毫秒）</span>
                <input class="input" id="jav-interval-ms" type="number" min="0" max="10000" value="${esc(jav.intervalMs ?? 700)}" />
              </label>
            </div>
            <div class="jav-test-row">
              <select class="select" id="jav-test-source" aria-label="测试刮削源">
                ${javSources.map((id) => {
                  const [, label] = javSourceMeta(id);
                  return `<option value="${esc(id)}">${esc(label)}</option>`;
                }).join('')}
              </select>
              <input class="input" id="jav-test-code" placeholder="SSIS-001" autocomplete="off" />
              <button class="button sm" type="button" id="jav-test-button">测试连接</button>
              <span class="jav-test-result" id="jav-test-result"></span>
            </div>
            <p class="jav-test-hint">测试会使用上方输入框里的当前地址和超时配置，不需要先保存；测试成功后仍可继续修改再保存。</p>
            <div class="jav-settings-label">JAV 图片与 NFO</div>
            <label class="field jav-aspect-field">
              <span>海报比例（Emby 竖版海报）</span>
              <select class="select" id="jav-poster-aspect">
                <option value="right" ${(jav.posterAspect || 'right') === 'right' ? 'selected' : ''}>取右侧裁成 2:3（推荐，保留人物）</option>
                <option value="center" ${jav.posterAspect === 'center' ? 'selected' : ''}>居中裁剪成 2:3</option>
                <option value="pad" ${jav.posterAspect === 'pad' ? 'selected' : ''}>补齐成 2:3（上下模糊边）</option>
                <option value="original" ${jav.posterAspect === 'original' ? 'selected' : ''}>保持原图</option>
              </select>
            </label>
            <div class="jav-toggle-row">
              <label class="jav-toggle">
                <input type="checkbox" id="jav-nfo" ${jav.nfo !== false ? 'checked' : ''} />
                <span class="jav-toggle-track"><i></i></span>
                <span>写入 NFO</span>
              </label>
              <label class="jav-toggle">
                <input type="checkbox" id="jav-poster" ${jav.poster !== false ? 'checked' : ''} />
                <span class="jav-toggle-track"><i></i></span>
                <span>下载封面</span>
              </label>
              <label class="jav-toggle">
                <input type="checkbox" id="jav-stills" ${jav.stills !== false ? 'checked' : ''} />
                <span class="jav-toggle-track"><i></i></span>
                <span>下载剧照</span>
              </label>
              <label class="jav-toggle">
                <input type="checkbox" id="jav-thumb" ${jav.thumb !== false ? 'checked' : ''} />
                <span class="jav-toggle-track"><i></i></span>
                <span>下载缩略图（thumb.jpg）</span>
              </label>
            </div>
          </div>
          <div class="poster-settings-section">
            <div class="poster-settings-title poster-settings-title-lg">字幕下载</div>
            <label class="field">
              <span>下载语言</span>
              <input class="input" id="poster-subtitle-languages" value="${esc((settings.subtitles?.languages || ['zh-CN']).join(', '))}" placeholder="zh-CN, zh-TW, en-US" autocomplete="off" />
              <span class="field-hint">用逗号分隔，可写 zh-CN、zh-TW、en-US，也可以写“简体”“繁体”“英语”。结果列表会优先显示这些语言，按这里的先后顺序排列；字幕文件名会追加语言代码，例如 .zh-CN.srt。</span>
            </label>
            <label class="field">
              <span>时间吻合阈值（秒）</span>
              <input class="input" id="poster-subtitle-time-threshold" type="number" min="0" max="3600" step="1" value="${esc(settings.subtitles?.timeMatchThresholdSeconds ?? 60)}" />
              <span class="field-hint">推荐 60 秒。字幕片长与影片片长相差不超过此值即视为「吻合」；剧集还要求是本集。时间吻合的结果会排在后面同类结果之前。</span>
            </label>
            <div class="poster-option-grid">
              ${[
                ['opensubtitles', 'OpenSubtitles', '需要填写 API Key；可填写账号提高下载额度。'],
                ['assrt', 'Assrt', '需要填写 Assrt Token。'],
                ['subdl', 'SubDL', '需要填写 SubDL API Key。'],
                ['shooter', '射手影音', '会通过 STRM 播放地址读取少量视频片段计算哈希。'],
                ['xunlei', '迅雷看看', '无需账号；按片名和集数搜索。'],
                ['subhd', 'SubHD（subhd.me）', '需要时填写 SubHD Cookie 完成验证。'],
                ['zimuku', '字幕库', '需要时填写字幕库 Cookie 完成验证。'],
              ].map(([id, label, hint]) => `
                <label class="poster-option">
                  <input type="checkbox" data-poster-subtitle-source value="${id}" ${(settings.subtitles?.sources || ['opensubtitles', 'assrt', 'subdl', 'shooter', 'xunlei', 'subhd', 'zimuku']).includes(id) ? 'checked' : ''} />
                  <span><strong>${label}</strong><small>${hint}</small></span>
                </label>
              `).join('')}
            </div>
            <div class="poster-option-grid">
              <label class="field">
                <span>OpenSubtitles API Key</span>
                <input class="input" id="poster-subtitle-opensubtitles-api-key" value="${esc(settings.subtitles?.sourceSettings?.opensubtitles?.apiKey || '')}" autocomplete="off" />
              </label>
              <label class="field">
                <span>OpenSubtitles 用户名</span>
                <input class="input" id="poster-subtitle-opensubtitles-username" value="${esc(settings.subtitles?.sourceSettings?.opensubtitles?.username || '')}" autocomplete="off" />
              </label>
              <label class="field">
                <span>OpenSubtitles 密码</span>
                <input class="input" id="poster-subtitle-opensubtitles-password" type="password" value="${esc(settings.subtitles?.sourceSettings?.opensubtitles?.password || '')}" autocomplete="off" />
              </label>
              <label class="field">
                <span>Assrt Token</span>
                <input class="input" id="poster-subtitle-assrt-token" value="${esc(settings.subtitles?.sourceSettings?.assrt?.token || '')}" autocomplete="off" />
              </label>
              <label class="field">
                <span>SubDL API Key</span>
                <input class="input" id="poster-subtitle-subdl-api-key" value="${esc(settings.subtitles?.sourceSettings?.subdl?.apiKey || '')}" autocomplete="off" />
              </label>
              <label class="field">
                <span>SubHD Cookie</span>
                <input class="input" id="poster-subtitle-subhd-cookie" value="${esc(settings.subtitles?.sourceSettings?.subhd?.cookie || '')}" placeholder="需包含 wxg=...；可复制浏览器中的完整 Cookie" autocomplete="off" />
                <span class="field-hint">SubHD 的微信验证 Cookie 名字是 wxg；只有 _aztj_sess 不够。请先在浏览器完成验证，再复制包含 wxg 的整段 Cookie 保存。</span>
              </label>
              <label class="field">
                <span>字幕库 Cookie</span>
                <input class="input" id="poster-subtitle-zimuku-cookie" value="${esc(settings.subtitles?.sourceSettings?.zimuku?.cookie || '')}" placeholder="可选，字幕库触发验证码时填写" autocomplete="off" />
              </label>
            </div>
            <span class="field-hint">射手影音会读取 STRM 里的播放地址、通过 SmartPan 播放代理获取少量视频片段来计算哈希；如果当前网络无法访问该播放地址，会提示失败。解析其它字幕源只填写你实际要用的账号或 Cookie 即可。</span>
          </div>
          <div class="poster-settings-section">
            <div class="poster-settings-title poster-settings-title-lg">写入策略</div>
            <div class="poster-write-options">
              <label class="poster-radio ${settings.writeMode !== 'overwrite' ? 'active' : ''}">
                <input type="radio" name="poster-write-mode" value="fill" ${settings.writeMode !== 'overwrite' ? 'checked' : ''} />
                <span><strong>补缺</strong><small>只写入不存在的图片和 NFO，已有文件保持不动。</small></span>
              </label>
              <label class="poster-radio ${settings.writeMode === 'overwrite' ? 'active' : ''}">
                <input type="radio" name="poster-write-mode" value="overwrite" ${settings.writeMode === 'overwrite' ? 'checked' : ''} />
                <span><strong>覆盖已有</strong><small>重新刮削并覆盖选中的图片和 NFO；开始按钮会处理全部条目。</small></span>
              </label>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <span class="foot-note">TMDB API 设置沿用「设置 → TMDB」。缺失项只按当前勾选的图片类型计算。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="poster-settings-submit">${icon('check')}保存设置</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#poster-settings-form');
  const remotePreview = dialog.querySelector('#poster-remote-preview');
  const autoDownload = dialog.querySelector('#poster-auto-download');
  const javSourceOrder = dialog.querySelector('#jav-source-order');
  const javTestSource = dialog.querySelector('#jav-test-source');
  const updateJavSourcePriority = () => {
    const cards = [...javSourceOrder.querySelectorAll('[data-jav-source-card]')];
    cards.forEach((card, index) => {
      const badge = card.querySelector('.jav-source-priority');
      if (badge) badge.textContent = index === 0 ? '首选' : String(index + 1);
    });
    if (javTestSource) {
      const previous = javTestSource.value;
      javTestSource.innerHTML = cards.map((card) => {
        const id = card.dataset.javSourceCard || '';
        const [, label] = javSourceMeta(id);
        return `<option value="${esc(id)}">${esc(label)}</option>`;
      }).join('');
      javTestSource.value = cards.some((card) => card.dataset.javSourceCard === previous)
        ? previous
        : cards[0]?.dataset.javSourceCard || '';
    }
  };
  const collectJavConfig = () => ({
    libraries: $$('[data-jav-library]', dialog).filter((input) => input.checked).map((input) => input.value),
    sources: [...javSourceOrder.querySelectorAll('[data-jav-source-card]')].map((card) => card.dataset.javSourceCard),
    sourceUrls: Object.fromEntries($$('[data-jav-source-url]', dialog).map((input) => [
      input.dataset.javSourceUrl,
      input.value.trim(),
    ])),
    cookies: Object.fromEntries($$('[data-jav-source-cookie]', dialog).map((input) => [
      input.dataset.javSourceCookie,
      input.value.trim(),
    ])),
    timeoutSeconds: Number(dialog.querySelector('#jav-timeout-seconds').value) || 20,
    retries: Number(dialog.querySelector('#jav-retries').value) || 0,
    intervalMs: Number(dialog.querySelector('#jav-interval-ms').value) || 0,
    nfo: dialog.querySelector('#jav-nfo').checked,
    poster: dialog.querySelector('#jav-poster').checked,
    stills: dialog.querySelector('#jav-stills').checked,
    thumb: dialog.querySelector('#jav-thumb').checked,
    posterAspect: dialog.querySelector('#jav-poster-aspect').value,
  });
  let draggingJavSource = null;
  javSourceOrder.addEventListener('dragstart', (event) => {
    const card = event.target.closest('[data-jav-source-card]');
    if (!card) return;
    draggingJavSource = card;
    card.classList.add('is-dragging');
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', card.dataset.javSourceCard || '');
  });
  javSourceOrder.addEventListener('dragover', (event) => {
    if (!draggingJavSource) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const after = [...javSourceOrder.querySelectorAll('[data-jav-source-card]:not(.is-dragging)')]
      .find((card) => {
        const rect = card.getBoundingClientRect();
        return event.clientY < rect.top + rect.height / 2;
      });
    if (after) javSourceOrder.insertBefore(draggingJavSource, after);
    else javSourceOrder.appendChild(draggingJavSource);
  });
  javSourceOrder.addEventListener('dragend', () => {
    if (!draggingJavSource) return;
    draggingJavSource.classList.remove('is-dragging');
    draggingJavSource = null;
    updateJavSourcePriority();
  });
  const javTestButton = dialog.querySelector('#jav-test-button');
  const javTestCode = dialog.querySelector('#jav-test-code');
  const javTestResult = dialog.querySelector('#jav-test-result');
  const runJavTest = async () => {
    const code = javTestCode.value.trim();
    if (!code) {
      javTestResult.className = 'jav-test-result error';
      javTestResult.textContent = '请填写测试番号，例如 SSIS-001';
      return;
    }
    setButtonLoading(javTestButton, true);
    javTestResult.className = 'jav-test-result';
    javTestResult.textContent = '测试中…';
    try {
      const data = await api('/api/posterwall/jav-test', {
        method: 'POST',
        body: {
          source: javTestSource.value,
          code,
          jav: collectJavConfig(),
        },
      });
      const result = data.result || {};
      javTestResult.className = 'jav-test-result success';
      javTestResult.textContent = `连接成功：${result.source || ''} · ${result.title || code}`;
    } catch (error) {
      javTestResult.className = 'jav-test-result error';
      javTestResult.textContent = `连接失败：${error.message}`;
    } finally {
      setButtonLoading(javTestButton, false);
    }
  };
  javTestButton.addEventListener('click', runJavTest);
  javTestCode.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      runJavTest();
    }
  });
  const javCookieButton = dialog.querySelector('#jav-cookie-test');
  const javCookieResult = dialog.querySelector('#jav-cookie-result');
  const runJavCookieTest = async () => {
    setButtonLoading(javCookieButton, true);
    javCookieResult.className = 'field-hint';
    javCookieResult.textContent = '正在验证 Cookie…';
    try {
      const data = await api('/api/posterwall/jav-cookie-test', {
        method: 'POST',
        body: { jav: collectJavConfig() },
      });
      const result = data.result || {};
      if (result.ok) {
        javCookieResult.className = 'jav-test-result success';
        javCookieResult.textContent = result.loggedIn
          ? 'Cookie 有效：已登录 JavDB'
          : '可以访问 JavDB，但没有检测到登录会话';
      } else {
        javCookieResult.className = 'jav-test-result error';
        javCookieResult.textContent = `验证失败：${result.reason || 'Cookie 无效'}`;
      }
    } catch (error) {
      javCookieResult.className = 'jav-test-result error';
      javCookieResult.textContent = `验证失败：${error.message}`;
    } finally {
      setButtonLoading(javCookieButton, false);
    }
  };
  javCookieButton.addEventListener('click', runJavCookieTest);
  const syncAutoDownload = () => {
    autoDownload.disabled = !remotePreview.checked;
  };
  remotePreview.addEventListener('change', syncAutoDownload);
  syncAutoDownload();
  for (const input of $$('input[name="poster-write-mode"]', dialog)) {
    input.addEventListener('change', () => {
      for (const label of $$('.poster-radio', dialog)) {
        label.classList.toggle('active', Boolean(label.querySelector('input')?.checked));
      }
    });
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = dialog.querySelector('#poster-settings-submit');
    setButtonLoading(submit, true);
    try {
      const images = {};
      for (const input of $$('[data-poster-image]', dialog)) {
        images[input.dataset.posterImage] = input.checked;
      }
      const result = await api('/api/posterwall/settings', {
        method: 'PUT',
        body: {
          settings: {
            nfo: dialog.querySelector('#poster-nfo').checked,
            writeMode: form.querySelector('input[name="poster-write-mode"]:checked')?.value || 'fill',
            missingSkipAfter: (() => {
              const value = dialog.querySelector('#poster-missing-skip-after')?.value;
              return value === '' || value === undefined ? 3 : Number(value);
            })(),
            remotePreview: remotePreview.checked,
            autoDownloadPoster: remotePreview.checked && autoDownload.checked,
            subtitles: {
              languages: dialog.querySelector('#poster-subtitle-languages')?.value.trim() || '',
              timeMatchThresholdSeconds: (() => {
                const value = dialog.querySelector('#poster-subtitle-time-threshold')?.value;
                return value === '' || value === undefined ? 60 : Number(value);
              })(),
              sources: $$('[data-poster-subtitle-source]', dialog).filter((input) => input.checked).map((input) => input.value),
              sourceSettings: {
                opensubtitles: {
                  apiKey: dialog.querySelector('#poster-subtitle-opensubtitles-api-key')?.value.trim() || '',
                  username: dialog.querySelector('#poster-subtitle-opensubtitles-username')?.value.trim() || '',
                  password: dialog.querySelector('#poster-subtitle-opensubtitles-password')?.value || '',
                },
                assrt: {
                  token: dialog.querySelector('#poster-subtitle-assrt-token')?.value.trim() || '',
                },
                subdl: {
                  apiKey: dialog.querySelector('#poster-subtitle-subdl-api-key')?.value.trim() || '',
                },
                subhd: {
                  cookie: dialog.querySelector('#poster-subtitle-subhd-cookie')?.value.trim() || '',
                },
                zimuku: {
                  cookie: dialog.querySelector('#poster-subtitle-zimuku-cookie')?.value.trim() || '',
                },
              },
            },
            images,
            jav: collectJavConfig(),
          },
        },
      });
      state.poster.settings = result.settings;
      dialog._smartClose();
      await loadPosterWall(state.poster.libraryId || '');
      await renderRoute(false);
      toast('刮削设置已保存', 'success');
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(submit, false);
    }
  });
}

async function startPosterScrape(body) {
  const result = await api('/api/posterwall/scrape', { method: 'POST', body });
  state.poster.job = result.job;
  state.poster.polledProcessed = -1;
  await renderRoute(false);
}

function openPosterSubtitleModal(item) {
  const sourceLabel = (id) => POSTER_SUBTITLE_SOURCES.find(([sourceId]) => sourceId === id)?.[1] || id;
  const initialQuery = [item.parsed?.title || item.name || '', item.parsed?.year || '']
    .filter(Boolean)
    .join(' ');
  const dialog = createDialog({
    className: 'modal poster-subtitle-modal',
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'SUBTITLE',
        title: `下载字幕 · ${item.name}`,
        description: '先选择字幕源，再搜索字幕并选择要下载的结果。文件名会自动与对应 STRM 对齐，并追加语言代码。',
      })}
      <form id="poster-subtitle-form">
        <div class="modal-body">
          <div class="poster-subtitle-pickers">
            <label class="field">
              <span>字幕源</span>
              <select class="select" id="poster-subtitle-source"></select>
            </label>
            <label class="field">
              <span>目标 STRM 文件</span>
              <select class="select" id="poster-subtitle-target" disabled></select>
            </label>
          </div>
          <label class="field">
            <span>搜索词</span>
            <input class="input" id="poster-subtitle-query" value="${esc(initialQuery)}" placeholder="片名 / 剧集 S01E01" autocomplete="off" />
            <span class="field-hint">设置中的语言会优先显示；时间与影片 / 本集片长吻合的结果会排在前面。</span>
          </label>
          <div class="poster-subtitle-search-row">
            <button class="button primary" type="submit" id="poster-subtitle-search">${icon('search')}搜索字幕</button>
            <span class="field-hint" id="poster-subtitle-target-hint"></span>
          </div>
          <div class="poster-subtitle-existing" id="poster-subtitle-existing"></div>
          <div class="poster-match-results" id="poster-subtitle-results">
            <div class="poster-match-empty">选择字幕源后点击“搜索字幕”</div>
          </div>
        </div>
        <div class="modal-foot">
          <span class="foot-note" id="poster-subtitle-threshold-note"></span>
          <button class="button" type="button" data-action="close-modal">关闭</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#poster-subtitle-form');
  const sourceSelect = dialog.querySelector('#poster-subtitle-source');
  const targetSelect = dialog.querySelector('#poster-subtitle-target');
  const queryInput = dialog.querySelector('#poster-subtitle-query');
  const searchButton = dialog.querySelector('#poster-subtitle-search');
  const resultsEl = dialog.querySelector('#poster-subtitle-results');
  const existingEl = dialog.querySelector('#poster-subtitle-existing');
  const targetHint = dialog.querySelector('#poster-subtitle-target-hint');
  const thresholdNote = dialog.querySelector('#poster-subtitle-threshold-note');
  let options = null;
  let searchSequence = 0;
  let searching = false;

  const selectedTarget = () => options?.targets?.find((target) => target.id === targetSelect.value)
    || options?.targets?.[0]
    || null;

  const renderExisting = (target) => {
    const files = target?.existing || [];
    if (files.length === 0) {
      existingEl.innerHTML = '<div class="poster-subtitle-existing-empty">当前 STRM 还没有字幕文件</div>';
      return;
    }
    existingEl.innerHTML = `
      <div class="poster-subtitle-existing-head">
        <strong>已有字幕 ${files.length} 个</strong>
        <span>点击搜索结果下载会覆盖同语言已有字幕</span>
      </div>
      <div class="poster-subtitle-existing-list">
        ${files.map((file) => `
          <span class="poster-subtitle-existing-item" title="${esc(file.relative || file.file || '')}">
            ${esc(file.file || file.relative || '')}${file.language ? ` · ${esc(file.language)}` : ''}
          </span>
        `).join('')}
      </div>
    `;
  };

  const renderResults = (data) => {
    const results = data.results || [];
    const targetDuration = Number(data.targetDuration) || 0;
    const threshold = Number(data.threshold ?? 60);
    if (results.length === 0) {
      resultsEl.innerHTML = `<div class="poster-match-empty">没有找到字幕。可以切换字幕源，或修改搜索词后重试。</div>`;
      thresholdNote.textContent = `时间吻合阈值：${threshold} 秒`;
      return;
    }
    const summary = targetDuration > 0
      ? `目标片长 ${subtitleDurationText(targetDuration)} · 时间吻合阈值 ${threshold} 秒`
      : `片长未知 · 时间吻合阈值 ${threshold} 秒`;
    resultsEl.innerHTML = `
      <div class="poster-subtitle-summary">${esc(summary)}</div>
      ${results.map((entry) => {
        const languageLabels = (entry.languageLabels || []).filter(Boolean);
        const languageCodes = (entry.languages || []).filter(Boolean);
        const languageText = languageLabels.length
          ? languageLabels.join(' / ')
          : (languageCodes.length ? languageCodes.join(' / ') : '');
        const languageDisplay = `${languageText || '未知语言'}${entry.language ? ` (${entry.language})` : ''}`;
        const timeClass = entry.timeMatched === true ? 'match' : entry.timeMatched === false ? 'miss' : 'unknown';
        const timeLabel = entry.timeMatched === true
          ? '时间吻合'
          : entry.timeMatched === false
            ? `差 ${subtitleDurationText(entry.durationDelta)}`
            : '片长未知';
        const durationText = entry.duration > 0 ? subtitleDurationText(entry.duration) : '片长未知';
        const meta = [
          sourceLabel(entry.source),
          languageDisplay,
          String(entry.ext || 'srt').toUpperCase(),
          durationText,
          entry.downloads > 0 ? `${entry.downloads} 下载` : '',
        ].filter(Boolean).join(' · ');
        return `
          <div class="poster-match-item poster-subtitle-item">
            <div class="poster-match-copy">
              <strong title="${esc(entry.title || '')}">${esc(entry.title || '')}</strong>
              <span>${esc(meta)}</span>
              ${entry.version ? `<small title="${esc(entry.version)}">${esc(entry.version)}</small>` : ''}
            </div>
            <span class="poster-subtitle-time ${timeClass}">${esc(timeLabel)}</span>
            <button class="button sm primary" type="button" data-subtitle-token="${esc(entry.token)}">${icon('download')}下载</button>
          </div>
        `;
      }).join('')}
    `;
    thresholdNote.textContent = `时间吻合阈值：${threshold} 秒`;
  };

  const loadOptions = async () => {
    try {
      const data = await api(`/api/posterwall/subtitle/options?libraryId=${encodeURIComponent(state.poster.libraryId || '')}&itemId=${encodeURIComponent(item.id)}`);
      options = data;
      const enabled = new Set(data.sources || []);
      const sources = POSTER_SUBTITLE_SOURCES.filter(([id]) => enabled.has(id));
      const sourceOptions = sources.length > 0 ? sources : POSTER_SUBTITLE_SOURCES;
      sourceSelect.innerHTML = sourceOptions.map(([id, label]) => (
        `<option value="${esc(id)}">${esc(label)}</option>`
      )).join('');
      if (sourceOptions.some(([id]) => id === 'xunlei')) sourceSelect.value = 'xunlei';
      targetSelect.innerHTML = (data.targets || []).map((target) => (
        `<option value="${esc(target.id)}">${esc(target.label || target.id)}</option>`
      )).join('');
      targetSelect.disabled = !(data.targets || []).length;
      const firstTarget = data.targets?.[0];
      if (firstTarget) {
        queryInput.value = firstTarget.query || initialQuery;
        renderExisting(firstTarget);
      } else {
        renderExisting(null);
      }
      targetHint.textContent = (data.targets || []).length > 1
        ? `当前媒体库有 ${data.targets.length} 个 STRM 文件，请选择要下载到哪一个。`
        : '';
      thresholdNote.textContent = `时间吻合阈值：${Number(data.timeMatchThresholdSeconds ?? 60)} 秒`;
      if ((data.targets || []).length === 0) {
        resultsEl.innerHTML = `<div class="poster-match-empty">该条目没有可用的 STRM 文件。</div>`;
      }
    } catch (error) {
      toast(error.message, 'error', 6000);
      dialog._smartClose();
    }
  };

  const search = async () => {
    if (!options || searching) return;
    if (!sourceSelect.value) {
      toast('请选择字幕源', 'error');
      return;
    }
    if (!targetSelect.value) {
      toast('该条目没有可下载的 STRM 文件', 'error');
      return;
    }
    const sequence = ++searchSequence;
    searching = true;
    setButtonLoading(searchButton, true);
    resultsEl.innerHTML = `<div class="poster-match-loading">${icon('loader')}正在搜索字幕…</div>`;
    try {
      const data = await api('/api/posterwall/subtitle/search', {
        method: 'POST',
        body: {
          libraryId: state.poster.libraryId || '',
          itemId: item.id,
          source: sourceSelect.value,
          target: targetSelect.value,
          query: queryInput.value.trim(),
        },
      });
      if (sequence !== searchSequence || !dialog.isConnected) return;
      renderResults(data);
    } catch (error) {
      if (sequence === searchSequence) {
        resultsEl.innerHTML = `<div class="poster-match-empty">${esc(error.message || '搜索字幕失败')}</div>`;
      }
      toast(error.message, 'error', 6000);
    } finally {
      searching = false;
      setButtonLoading(searchButton, false);
    }
  };

  sourceSelect.addEventListener('change', () => {
    searchSequence += 1;
    resultsEl.innerHTML = `<div class="poster-match-empty">已切换字幕源，请重新搜索。</div>`;
  });
  targetSelect.addEventListener('change', () => {
    const target = selectedTarget();
    if (target) {
      queryInput.value = target.query || initialQuery;
      renderExisting(target);
    }
    searchSequence += 1;
    resultsEl.innerHTML = `<div class="poster-match-empty">已切换目标 STRM，请重新搜索。</div>`;
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    search();
  });
  const refreshAfterSubtitle = async () => {
    try {
      await loadPosterWall(state.poster.libraryId || '');
      await renderRoute(false);
    } catch {
      // 弹窗下载已经成功，刷新失败时下次扫描会更新卡片状态
    }
  };
  resultsEl.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-subtitle-token]');
    if (!button) return;
    setButtonLoading(button, true);
    try {
      const result = await api('/api/posterwall/subtitle/download', {
        method: 'POST',
        body: {
          libraryId: state.poster.libraryId || '',
          itemId: item.id,
          token: button.dataset.subtitleToken,
        },
      });
      if (result.downloaded) {
        toast(`已下载：${result.downloaded.relative}（${sourceLabel(result.downloaded.source)}）`, 'success', 6000);
        dialog._smartClose();
        await refreshAfterSubtitle();
        return;
      }
      if (result.skipped) {
        toast(`字幕已存在：${result.skipped.file || result.skipped.relative || ''}`, 'info', 6000);
        dialog._smartClose();
        return;
      }
      toast('没有下载到字幕', 'info');
      setButtonLoading(button, false);
    } catch (error) {
      toast(error.message, 'error', 6000);
      setButtonLoading(button, false);
    }
  });
  loadOptions();
}

function openPosterMatchModal(item) {
  const mediaLabel = item.type === 'tv' ? '剧集' : '电影';
  const initialQuery = item.parsed?.title || item.name || '';
  const initialYear = item.parsed?.year || '';
  const dialog = createDialog({
    className: 'modal poster-match-modal',
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'MATCH TMDB',
        title: `匹配 ${item.name}`,
        description: `当前按${mediaLabel}搜索 TMDB；选择结果后会重新刮削这一个条目的选中图片和 NFO。`,
      })}
      <div class="modal-body">
        <form class="poster-match-search" id="poster-match-form">
          <label>
            <span>片名</span>
            <input class="input" id="poster-match-query" value="${esc(initialQuery)}" placeholder="输入片名或原名" autocomplete="off" />
          </label>
          <label class="poster-match-year">
            <span>年份</span>
            <input class="input" id="poster-match-year" value="${esc(initialYear)}" placeholder="可选" maxlength="4" inputmode="numeric" />
          </label>
          <button class="button primary" type="submit" id="poster-match-search">${icon('search')}搜索</button>
        </form>
        <div class="poster-match-results" id="poster-match-results">
          <div class="poster-match-loading">${icon('loader')}正在搜索 TMDB…</div>
        </div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">匹配成功后使用补缺/覆盖策略重新刮削；选择匹配会强制覆盖这个条目已选中的文件。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  const form = dialog.querySelector('#poster-match-form');
  const results = dialog.querySelector('#poster-match-results');
  const submit = dialog.querySelector('#poster-match-search');
  async function search() {
    const query = dialog.querySelector('#poster-match-query').value.trim();
    const year = dialog.querySelector('#poster-match-year').value.trim();
    if (!query) {
      toast('请输入片名', 'error');
      return;
    }
    setButtonLoading(submit, true);
    results.innerHTML = `<div class="poster-match-loading">${icon('loader')}正在搜索 TMDB…</div>`;
    hydrate(results);
    try {
      const data = await api('/api/tmdb/search', {
        method: 'POST',
        body: { query, year, type: item.type },
      });
      const found = data.results || [];
      if (found.length === 0) {
        results.innerHTML = `<div class="poster-match-empty">没有找到匹配结果，换个片名或去掉年份再试。</div>`;
      } else {
        results.innerHTML = found.map((result) => `
          <div class="poster-match-item">
            <div class="poster-match-poster">
              ${result.poster ? `<img src="${esc(result.poster)}" alt="" loading="lazy" />` : `<span>${icon('film')}</span>`}
            </div>
            <div class="poster-match-copy">
              <strong>${esc(result.title)}</strong>
              <span>${result.type === 'tv' ? '剧集' : '电影'}${result.year ? ` · ${result.year}` : ''} · TMDB ${esc(result.id)}</span>
              ${result.overview ? `<small>${esc(result.overview.slice(0, 120))}${result.overview.length > 120 ? '…' : ''}</small>` : ''}
            </div>
            <button class="button sm primary" type="button" data-match-id="${esc(result.id)}">${icon('check')}使用此匹配</button>
          </div>
        `).join('');
        hydrate(results);
        for (const button of $$('[data-match-id]', results)) {
          button.addEventListener('click', async () => {
            setButtonLoading(button, true);
            try {
              dialog._smartClose();
              await startPosterScrape({
                libraryId: state.poster.libraryId,
                itemId: item.id,
                tmdbId: button.dataset.matchId,
                force: true,
              });
              toast('已匹配，开始重新刮削', 'info');
            } catch (error) {
              toast(error.message, 'error');
            }
          });
        }
      }
    } catch (error) {
      results.innerHTML = `<div class="poster-match-empty">${esc(error.message)}</div>`;
    } finally {
      setButtonLoading(submit, false);
    }
  }
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    search();
  });
  search();
}

function openPosterJavMatchModal(item) {
  const code = item.javCode || item.parsed?.base || item.name || '';
  const title = item.javTitle || '';
  const configuredSources = state.poster.settings?.jav?.sources || [];
  const currentSource = JAV_MATCH_SOURCES.some(([id]) => id === item.javSource) ? item.javSource : '';
  const defaultSource = JAV_MATCH_SOURCES.some(([id]) => id === 'javbus')
    ? 'javbus'
    : (currentSource
      || configuredSources.find((id) => JAV_MATCH_SOURCES.some(([sourceId]) => sourceId === id))
      || JAV_MATCH_SOURCES[0][0]);
  const dialog = createDialog({
    className: 'modal poster-jav-match-modal',
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'MATCH JAV',
        title: `匹配 ${code}`,
        description: title
          ? `${title} · 选择 JAV 刮削源，可修改番号后重新刮削这个条目。`
          : '选择 JAV 刮削源，可修改番号后重新刮削这个条目。',
      })}
      <form id="poster-jav-match-form">
        <div class="modal-body">
          <label class="field">
            <span>JAV 刮削源</span>
            <select class="select" id="poster-jav-match-source">
              ${JAV_MATCH_SOURCES.map(([id, name, note]) => (
                `<option value="${esc(id)}" ${id === defaultSource ? 'selected' : ''}>${esc(name)}${note ? ` · ${esc(note)}` : ''}</option>`
              )).join('')}
            </select>
            <span class="field-hint">只使用所选的源，不会自动切换到其他源；失败时会停止并提示原因。</span>
          </label>
          <label class="field">
            <span>匹配番号</span>
            <input class="input" id="poster-jav-match-code" value="${esc(code)}" placeholder="例如 SSIS-001" autocomplete="off" maxlength="60" required />
            <span class="field-hint">可以改成任意要匹配的番号；搜索和写入 NFO 都会使用这里的值。</span>
          </label>
          ${(title || currentSource) ? `
            <div class="poster-jav-match-info">
              ${title ? `<span>标题：${esc(title)}</span>` : ''}
              ${currentSource ? `<span>上次来源：${esc(JAV_MATCH_SOURCES.find(([id]) => id === currentSource)?.[1] || currentSource)}</span>` : ''}
            </div>
          ` : ''}
        </div>
        <div class="modal-foot">
          <span class="foot-note">匹配会强制覆盖该条目已选中的图片和 NFO。</span>
          <button class="button" type="button" data-action="close-modal">关闭</button>
          <button class="button primary" type="submit">${icon('search')}开始匹配</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#poster-jav-match-form');
  const sourceSelect = dialog.querySelector('#poster-jav-match-source');
  const codeInput = dialog.querySelector('#poster-jav-match-code');
  const dialogTitle = dialog.querySelector('.modal-head h2');
  const submit = form.querySelector('button[type="submit"]');
  codeInput.addEventListener('input', () => {
    if (dialogTitle) dialogTitle.textContent = `匹配 ${codeInput.value.trim().toUpperCase() || code}`;
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const source = sourceSelect.value;
    if (!source) {
      toast('请选择 JAV 刮削源', 'error');
      return;
    }
    const customCode = codeInput.value.trim().toUpperCase();
    if (!customCode) {
      toast('请输入要匹配的番号', 'error');
      codeInput.focus();
      return;
    }
    const sourceName = JAV_MATCH_SOURCES.find(([id]) => id === source)?.[1] || source;
    setButtonLoading(submit, true);
    try {
      await startPosterScrape({
        libraryId: state.poster.libraryId || '',
        itemId: item.id,
        javSource: source,
        javCode: customCode,
        force: true,
      });
      dialog._smartClose();
      toast(`开始使用 ${sourceName} 匹配 ${customCode}`, 'info');
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(submit, false);
    }
  });
}

function openPosterJobLogModal() {
  let timer = null;
  const dialog = createDialog({
    className: 'modal poster-job-log-modal',
    backdropClose: false,
    onClose: () => {
      if (timer) clearInterval(timer);
    },
    html: `
      ${modalHeader({
        eyebrow: 'SCRAPE LOG',
        title: '刮削日志',
        description: '显示当前刮削动作、图片下载结果和失败原因。',
      })}
      <div class="modal-body">
        <div class="poster-job-log-summary" id="poster-job-log-summary"></div>
        <div class="poster-job-log-head">
          <span>时间</span>
          <span>动作</span>
          <span>详情</span>
        </div>
        <div class="poster-job-log" id="poster-job-log-body"></div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">日志最多保留最近 300 条；刷新页面后历史日志清空。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  const summary = dialog.querySelector('#poster-job-log-summary');
  const body = dialog.querySelector('#poster-job-log-body');
  const draw = (job) => {
    if (!dialog.isConnected) return;
    const running = job?.running === true;
    const total = Number(job?.total) || 0;
    const processed = Number(job?.processed) || 0;
    const percent = total ? Math.min(100, Math.round((processed / total) * 100)) : 0;
    summary.innerHTML = `
      <strong>${running ? '正在刮削' : '最近一次刮削'}</strong>
      <span>${job?.current ? `当前：${esc(job.current)}` : '没有正在处理的条目'}</span>
      <span>${percent}% · ${processed}/${total} · 成功 ${job?.success || 0} · 失败 ${job?.failed || 0} · 图片失败 ${job?.imageFailures || 0}</span>
    `;
    const logs = Array.isArray(job?.logs) ? job.logs : [];
    if (logs.length === 0) {
      body.innerHTML = '<div class="poster-detail-empty">暂无刮削日志</div>';
      return;
    }
    body.innerHTML = logs.slice(-300).map((entry) => `
      <div class="poster-job-log-row ${esc(entry.level || 'info')}">
        <span class="mono" title="${esc(logTime(entry.time))}">${esc(logClock(entry.time))}</span>
        <strong>${esc(entry.message)}</strong>
        <span class="poster-job-log-detail">${esc(entry.detail || '')}</span>
      </div>
    `).join('');
    body.scrollTop = body.scrollHeight;
  };
  draw(state.poster.job || {});
  timer = setInterval(async () => {
    try {
      const data = await api('/api/posterwall/status');
      state.poster.job = data.job || state.poster.job;
      draw(state.poster.job);
      if (!data.job?.running) {
        clearInterval(timer);
        timer = null;
      }
    } catch {
      // 静默失败，下一次轮询继续
    }
  }, 1000);
}

function openPosterDetailModal(item) {
  const dialog = createDialog({
    className: 'modal poster-detail-modal',
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'POSTER DETAIL',
        title: item.parsed?.title || item.name,
        description: '正在读取影片信息…',
      })}
      <div class="modal-body">
        <div class="poster-detail-loading">${icon('loader')}正在加载封面和影片信息…</div>
      </div>
      <div class="modal-foot">
        <span class="foot-note"></span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  const draw = () => {
    if (!dialog.isConnected) return;
    api(`/api/posterwall/item?libraryId=${encodeURIComponent(state.poster.libraryId || '')}&id=${encodeURIComponent(item.id)}`)
      .then((result) => {
        if (!dialog.isConnected) return;
        const info = result.info || {};
        const missing = result.missing || [];
        const episodeStatus = result.episodeStatus || null;
        const previewCover = result.previewCover === true;
        const folderPath = String(result.folderPath || '').trim();
        const folderLabel = folderPath || '媒体库根目录';
        const statusNote = previewCover
          ? '封面图当前仅从 TMDB 在线预览，尚未写入本地；点卡片「重刮」后会保存到本地。'
          : missing.length
            ? '缺失项可在刮削设置中勾选后使用「重刮」补齐。'
            : '海报和 NFO 已存在。';
        const rawTitle = info.title || item.parsed?.title || item.name;
        const title = item.jav ? formatJavTitle(info.javCode, rawTitle) : rawTitle;
        const year = info.year || item.parsed?.year || '';
        const isTv = item.type === 'tv';
        const poster = info.poster || item.posterUrl || '';
        const overview = info.overview || '暂无简介';
        const actors = info.actors || [];
        const meta = [
          isTv ? '剧集' : '电影',
          year ? String(year) : '',
          info.tmdbId ? `TMDB ${info.tmdbId}` : '',
          info.rating ? `评分 ${Number(info.rating).toFixed(1)}` : '',
          info.runtime ? `${info.runtime} 分钟` : '',
        ].filter(Boolean);
        dialog.innerHTML = `
          ${modalHeader({
            eyebrow: 'POSTER DETAIL',
            title,
            description: year ? `${isTv ? '剧集' : '电影'} · ${year}` : isTv ? '剧集' : '电影',
          })}
          <div class="modal-body">
            <div class="poster-detail-layout">
              <div class="poster-detail-poster">
                ${poster ? `<img src="${esc(poster)}" alt="" />` : `<span>${icon('film')}</span>`}
              </div>
              <div class="poster-detail-main">
                <div class="poster-detail-meta">${meta.map((value) => `<span>${esc(value)}</span>`).join('')}</div>
                <p class="poster-detail-overview">${esc(overview)}</p>
                <div class="poster-detail-missing">
                  ${missing.length
                    ? `<strong>${icon('alert')}本地缺少 ${missing.length} 项</strong><div class="poster-missing-chips">${missing.map((label) => `<span>${esc(label)}</span>`).join('')}</div>`
                    : `<strong class="poster-detail-complete">${icon('checkCircle')}资源完整</strong>`}
                </div>
              </div>
            </div>
            ${isTv && episodeStatus ? `
              <div class="poster-episode-status ${episodeStatus.complete ? 'complete' : 'partial'}">
                <strong>${episodeStatus.complete
                  ? `${icon('checkCircle')}季集完整`
                  : `${icon('alert')}缺少 ${episodeStatus.missingEpisodes.length} 集`}</strong>
                <span>预期 ${episodeStatus.expectedSeasons} 季 ${episodeStatus.expectedEpisodes} 集 · 本地 ${episodeStatus.localSeasons} 季 ${episodeStatus.localEpisodes} 集</span>
                ${episodeStatus.missingSeasons.length
                  ? `<div>缺少季：${episodeStatus.missingSeasons.map((season) => `第 ${season} 季`).join('、')}</div>`
                  : ''}
                ${episodeStatus.missingEpisodes.length
                  ? `<div>缺少集：${episodeStatus.missingEpisodes.slice(0, 80).map((item) => `S${String(item.season).padStart(2, '0')}E${String(item.episode).padStart(2, '0')}`).join('、')}${episodeStatus.missingEpisodes.length > 80 ? ` 等共 ${episodeStatus.missingEpisodes.length} 集` : ''}</div>`
                  : ''}
              </div>` : ''}
            <div class="poster-detail-actors">
              <h3>演员</h3>
              ${actors.length
                ? `<div class="poster-actors-grid">${actors.map((actor) => `
                    <div class="poster-actor">
                      <div class="poster-actor-avatar">
                        ${actor.avatar ? `<img src="${esc(actor.avatar)}" alt="" loading="lazy" />` : `<span>${esc((actor.name || '?').slice(0, 1))}</span>`}
                      </div>
                      <strong>${esc(actor.name)}</strong>
                      <span>${esc(actor.role || '')}</span>
                    </div>
                  `).join('')}</div>`
                : `<div class="poster-detail-empty">暂无演员信息</div>`}
            </div>
          </div>
          <div class="modal-foot">
            <span class="foot-note poster-detail-foot">
              <span class="poster-detail-folder" title="${esc(folderLabel)}">文件夹：${esc(folderLabel)}</span>
              <span class="poster-detail-status">${statusNote}</span>
            </span>
            <button class="button" type="button" data-action="close-modal">关闭</button>
          </div>
        `;
        hydrate(dialog);
      })
      .catch((error) => {
        if (!dialog.isConnected) return;
        dialog.querySelector('.modal-body').innerHTML = `<div class="poster-detail-empty">${esc(error.message)}</div>`;
      });
  };
  draw();
}

function renderBrowse() {
  const browse = state.browse;
  const selectedAccount = state.accounts.find((account) => account.id === (browse.accountId || state.activeAccountId))
    || state.accounts.find((account) => account.id === state.activeAccountId)
    || null;
  const connected = selectedAccount?.connected ?? state.overview?.account?.connected;
  const provider = accountProviderOf(selectedAccount);
  const canOffline = provider === '115' || provider === '123' || provider === 'guangya';
  if (!connected) {
    return `
      <div class="page-intro"><div><h2>云端文件</h2><p>浏览和管理 115 / 123 / 光鸭云盘文件。</p></div></div>
      <div class="panel">${emptyState({
        title: '先连接网盘账号',
        description: '添加 115、123 或光鸭云盘账号后即可浏览目录、创建媒体库和生成 STRM。',
        iconName: 'cloud',
        action: `<div class="empty-actions"><button class="button primary" type="button" data-action="add-account">${icon('plus')}添加 115</button><button class="button" type="button" data-action="add-account-123">${icon('plus')}添加 123 云盘</button><button class="button" type="button" data-action="add-account-guangya">${icon('plus')}添加光鸭云盘</button></div>`,
      })}</div>
    `;
  }

  const rows = browse.items.map((item, index) => {
    const checked = browse.selected?.has(item.id);
    return `
      <tr class="${checked ? 'is-selected' : ''}">
        <td class="check-col">
          <input type="checkbox" data-browse-select data-id="${esc(item.id)}" ${checked ? 'checked' : ''} aria-label="选择 ${esc(item.name)}" />
        </td>
        <td>
          <div class="name-cell" ${item.isDir ? `data-action="browse-enter" data-id="${esc(item.id)}" data-name="${esc(item.name)}" data-index="${index}"` : ''}>
            <span class="file-icon ${item.isDir ? 'folder' : 'video'}">${icon(item.isDir ? 'folder' : 'film')}</span>
            <div style="min-width:0">
              <div class="file-name" title="${esc(item.name)}">${esc(item.name)}</div>
              <div class="file-sub">${item.isDir ? '文件夹' : '视频文件'}</div>
            </div>
          </div>
        </td>
        <td>${item.isDir ? '—' : fmtBytes(item.size)}</td>
        <td>${item.updatedAt ? esc(dateTime(item.updatedAt)) : '—'}</td>
        <td class="row-menu-cell">
          <details class="browse-menu row-menu">
            <summary class="icon-button row-menu-trigger" title="更多操作" aria-label="更多操作">${icon('more')}</summary>
            <div class="browse-menu-panel">
              <button class="browse-menu-item" type="button" data-action="browse-rename" data-id="${esc(item.id)}">${icon('edit')}重命名</button>
              <button class="browse-menu-item" type="button" data-action="browse-move" data-id="${esc(item.id)}">${icon('arrowRight')}移动到</button>
              <button class="browse-menu-item" type="button" data-action="browse-copy" data-id="${esc(item.id)}">${icon('copy')}复制到</button>
              <button class="browse-menu-item danger" type="button" data-action="browse-delete" data-id="${esc(item.id)}">${icon('trash')}删除</button>
            </div>
          </details>
        </td>
      </tr>
    `;
  }).join('');

  const start = browse.total === 0 ? 0 : browse.offset + 1;
  const end = Math.min(browse.offset + browse.items.length, browse.total);
  const canPrev = browse.offset > 0;
  const canNext = browse.offset + browse.limit < browse.total;
  const selectedCount = browse.items.filter((item) => browse.selected?.has(item.id)).length;
  const allSelected = browse.items.length > 0 && selectedCount === browse.items.length;
  const uploadMeta = browseUploadTaskMeta();
  const sortIndicator = (field) => (browse.sortField === field
    ? `<span class="sort-arrow">${icon(browse.sortOrder === 'asc' ? 'chevronUp' : 'chevronDown')}</span>`
    : '');

  return `
    <div class="page-intro">
      <div><h2>云端文件</h2><p>浏览和管理云端文件，目录内容来自当前绑定的 115 / 123 / 光鸭云盘实时接口。</p></div>
      <div class="intro-actions">
        ${state.accounts.length > 1 ? `<select class="select" id="browse-account" style="width:220px" aria-label="网盘账号">${state.accounts.map((account) => `<option value="${esc(account.id)}" ${(browse.accountId || state.activeAccountId) === account.id ? 'selected' : ''}>${esc(accountOptionLabel(account))}</option>`).join('')}</select>` : ''}
        <details class="browse-menu browse-new-menu">
          <summary class="button primary browse-new-summary">${icon('plus')}新建${icon('chevronDown', 'chevron')}</summary>
          <div class="browse-menu-panel">
            <button class="browse-menu-item" type="button" data-action="browse-new-folder">${icon('folder')}新建文件夹</button>
            <button class="browse-menu-item" type="button" data-action="browse-upload-file">${icon('upload')}上传文件</button>
            <button class="browse-menu-item" type="button" data-action="browse-upload-folder">${icon('folderOpen')}上传文件夹</button>
            ${canOffline ? `<button class="browse-menu-item" type="button" data-action="browse-offline">${icon('cloud')}离线下载</button>` : ''}
          </div>
        </details>
        <button class="button" type="button" data-action="browse-refresh">${icon('refresh')}刷新</button>
        <button class="button" type="button" data-action="browse-transfer-tasks">${icon('link')}传输任务</button>
        ${canOffline ? `<button class="button" type="button" data-action="browse-offline-tasks">${icon('cloud')}离线任务</button>` : ''}
        <button class="button upload-status-button ${uploadMeta.active > 0 ? 'is-active' : ''}" id="browse-upload-status" type="button" data-action="browse-upload-tasks">
          ${browseUploadStatusButtonHtml(uploadMeta)}
        </button>
      </div>
    </div>
    <div class="browse-layout browse-layout-single">
      <section class="panel browser-panel">
        <div class="browser-toolbar">
          <div class="breadcrumbs">
            ${browse.stack.map((crumb, index) => `
              ${index > 0 ? `<span class="crumb-sep">/</span>` : ''}
              <button class="crumb ${index === browse.stack.length - 1 ? 'current' : ''}" type="button" data-action="browse-crumb" data-index="${index}" title="${esc(crumb.name)}">${esc(crumb.name)}</button>
            `).join('')}
          </div>
          <div class="browser-tools">
            <button class="icon-button" type="button" data-action="browse-refresh" title="刷新">${icon('refresh')}</button>
          </div>
        </div>
        <div class="browse-batch-bar ${selectedCount > 0 ? 'is-active' : ''}">
          <span>${selectedCount > 0 ? `已选 ${selectedCount} 项` : '勾选文件后可批量操作'}</span>
          ${selectedCount > 0 ? `
            <details class="browse-menu">
              <summary class="button sm">批量操作${icon('chevronDown', 'chevron')}</summary>
              <div class="browse-menu-panel">
                <button class="browse-menu-item" type="button" data-action="browse-batch-rename">${icon('edit')}批量重命名</button>
                <button class="browse-menu-item" type="button" data-action="browse-batch-move">${icon('arrowRight')}批量移动</button>
                <button class="browse-menu-item" type="button" data-action="browse-batch-copy">${icon('copy')}批量复制</button>
                <button class="browse-menu-item danger" type="button" data-action="browse-batch-delete">${icon('trash')}批量删除</button>
              </div>
            </details>
            <button class="button sm" type="button" data-action="browse-clear-selection">取消选择</button>
          ` : ''}
        </div>
        ${browse.loading
          ? `<div class="page-loading" style="min-height:300px"><div class="loading-mark">${icon('loader')}</div><p>正在读取云端目录…</p></div>`
          : browse.items.length
            ? `<table class="file-table">
                <thead><tr>
                  <th class="check-col"><input type="checkbox" id="browse-select-all" ${allSelected ? 'checked' : ''} aria-label="全选当前页" /></th>
                  <th><button class="sort-button" type="button" data-action="browse-sort" data-sort="name">名称${sortIndicator('name')}</button></th>
                  <th><button class="sort-button" type="button" data-action="browse-sort" data-sort="size">大小${sortIndicator('size')}</button></th>
                  <th><button class="sort-button" type="button" data-action="browse-sort" data-sort="updatedAt">修改时间${sortIndicator('updatedAt')}</button></th>
                  <th class="row-menu-cell">操作</th>
                </tr></thead>
                <tbody>${rows}</tbody>
              </table>`
            : emptyState({ title: '这个文件夹是空的', description: '换一个目录，或先在云盘中放入视频文件。', iconName: 'folderOpen' })}
        <input type="file" id="browse-upload-files" multiple hidden />
        <input type="file" id="browse-upload-folder" webkitdirectory multiple hidden />
        <div class="browser-foot">
          <span>${start}–${end} / 共 ${fmtCount(browse.total)} 项</span>
          <div class="pager">
            <button class="button sm" type="button" data-action="browse-prev" ${canPrev ? '' : 'disabled'}>${icon('chevronLeft')}上一页</button>
            <button class="button sm" type="button" data-action="browse-next" ${canNext ? '' : 'disabled'}>下一页${icon('chevronRight')}</button>
          </div>
        </div>
      </section>
    </div>
  `;
}

function browseCurrentFolder() {
  const stack = state.browse.stack?.length ? state.browse.stack : [{ cid: '0', name: '根目录' }];
  const current = stack[stack.length - 1];
  return {
    cid: current.cid,
    name: current.name,
    path: stack.map((item) => item.name).join('/').replace(/^根目录\/?/, '') || '根目录',
  };
}

function browseAccountId() {
  return state.browse.accountId || state.activeAccountId || '';
}

function browseSelectedItems() {
  return state.browse.items.filter((item) => state.browse.selected?.has(item.id));
}

function saveUploadTasks() {
  try {
    localStorage.setItem(UPLOAD_TASKS_STORAGE_KEY, JSON.stringify((state.browse.uploadTasks || []).slice(-100)));
  } catch {
    // 浏览器禁用本地存储时，任务仍保留在当前页面内存中。
  }
}

function browseUploadTaskMeta() {
  const tasks = state.browse.uploadTasks || [];
  return {
    total: tasks.length,
    active: tasks.filter((task) => task.status === 'uploading').length,
    done: tasks.filter((task) => task.status === 'done').length,
    failed: tasks.filter((task) => task.status === 'failed').length,
  };
}

function browseUploadStatusButtonHtml(meta = browseUploadTaskMeta()) {
  const label = meta.active > 0
    ? `上传中 ${meta.active}`
    : meta.total === 0
      ? '上传任务'
      : meta.done > 0
        ? `上传完成 ${meta.done}`
        : `上传失败 ${meta.failed}`;
  return `${icon(meta.active > 0 ? 'loader' : 'upload')}<span>${label}</span>`;
}

function updateBrowseUploadStatusButton() {
  const button = $('#browse-upload-status');
  if (!button) return;
  const meta = browseUploadTaskMeta();
  button.hidden = false;
  button.classList.toggle('is-active', meta.active > 0);
  button.innerHTML = browseUploadStatusButtonHtml(meta);
}

function createUploadTask(file, targetPath) {
  const task = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: file.name,
    size: Number(file.size) || 0,
    targetPath: targetPath || '根目录',
    status: 'uploading',
    error: '',
    createdAt: new Date().toISOString(),
    finishedAt: null,
  };
  state.browse.uploadTasks = [...(state.browse.uploadTasks || []).slice(-99), task];
  saveUploadTasks();
  updateBrowseUploadStatusButton();
  return task;
}

function finishUploadTask(taskId, status, error = '') {
  const tasks = (state.browse.uploadTasks || []).map((task) => (task.id === taskId
    ? { ...task, status, error: error || '', finishedAt: new Date().toISOString() }
    : task));
  state.browse.uploadTasks = tasks;
  saveUploadTasks();
  updateBrowseUploadStatusButton();
}

function browseUploadTargetPath(basePath, relativePath = '') {
  const value = [basePath, relativePath].filter(Boolean).join('/').replace(/^根目录\/?/, '');
  return value || '根目录';
}

function openBrowseUploadTasksModal() {
  let filter = 'all';
  let query = '';
  const dialog = createDialog({
    className: 'modal task-panel-modal',
    html: `
      ${modalHeader({
        eyebrow: 'TASKS',
        title: '任务面板',
        description: '上传任务记录保存在当前浏览器；离线下载任务请点击右上角“离线任务”查看。',
      })}
      <div class="task-panel-body">
        <div class="task-panel-toolbar">
          <div class="task-filter-tabs" id="browse-upload-filters"></div>
          <label class="task-search">
            ${icon('search')}
            <input class="input" id="browse-upload-search" type="search" placeholder="搜索文件名" autocomplete="off" />
          </label>
        </div>
        <div class="upload-task-list" id="browse-upload-task-list"></div>
      </div>
      <div class="modal-foot">
        <button class="button" type="button" id="browse-upload-clear">清空已完成记录</button>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  const filters = dialog.querySelector('#browse-upload-filters');
  const list = dialog.querySelector('#browse-upload-task-list');
  const search = dialog.querySelector('#browse-upload-search');
  const draw = () => {
    const tasks = [...(state.browse.uploadTasks || [])].reverse();
    const meta = browseUploadTaskMeta();
    const buttons = [
      ['all', '全部', meta.total],
      ['uploading', '进行中', meta.active],
      ['done', '已完成', meta.done],
      ['failed', '失败', meta.failed],
    ].map(([value, label, count]) => `
      <button class="task-filter-tab ${filter === value ? 'active' : ''}" type="button" data-upload-filter="${value}">
        ${label}<span>${count}</span>
      </button>
    `).join('');
    filters.innerHTML = buttons;
    const keyword = query.trim().toLowerCase();
    const visible = tasks.filter((task) => (
      (filter === 'all' || task.status === filter)
      && (!keyword || task.name.toLowerCase().includes(keyword) || task.targetPath.toLowerCase().includes(keyword))
    ));
    if (visible.length === 0) {
      list.innerHTML = `<div class="task-panel-empty">${icon('upload')}<strong>${tasks.length ? '没有符合条件的上传任务' : '暂无上传任务'}</strong><span>上传文件后，任务会出现在这里；离线下载任务请点击右上角“离线任务”。</span></div>`;
      return;
    }
    const statusText = { uploading: '上传中', done: '已完成', failed: '失败' };
    list.innerHTML = visible.map((task) => {
      const iconName = task.status === 'uploading' ? 'loader' : task.status === 'done' ? 'checkCircle' : 'alert';
      return `
        <div class="upload-task-row">
          <span class="upload-task-icon ${task.status}">${icon(iconName)}</span>
          <div class="upload-task-copy">
            <strong title="${esc(task.name)}">${esc(task.name)}</strong>
            <span>${esc(task.targetPath || '根目录')} · ${fmtBytes(task.size)}${task.createdAt ? ` · ${esc(dateTime(task.createdAt))}` : ''}</span>
            ${task.error ? `<em>${esc(task.error)}</em>` : ''}
          </div>
          <span class="upload-task-state ${task.status}">${statusText[task.status] || task.status}</span>
        </div>
      `;
    }).join('');
    hydrate(list);
  };
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-upload-filter]');
    if (!button) return;
    filter = button.dataset.uploadFilter;
    draw();
  });
  search.addEventListener('input', () => {
    query = search.value;
    draw();
  });
  dialog.querySelector('#browse-upload-clear').addEventListener('click', () => {
    state.browse.uploadTasks = (state.browse.uploadTasks || []).filter((task) => task.status !== 'done');
    saveUploadTasks();
    updateBrowseUploadStatusButton();
    draw();
  });
  dialog.addEventListener('close', () => clearInterval(timer));
  const timer = setInterval(draw, 800);
  draw();
}

function openBrowseOfflineTasksModal() {
  let filter = 'all';
  let tasks = [];
  let error = '';
  let loading = false;
  const dialog = createDialog({
    className: 'modal task-panel-modal',
    html: `
      ${modalHeader({
        eyebrow: 'OFFLINE DOWNLOAD',
        title: '离线下载任务',
        description: '读取当前网盘原生离线任务；完成后文件会出现在保存目录。',
      })}
      <div class="task-panel-body">
        <div class="task-panel-toolbar">
          <div class="task-filter-tabs" id="offline-task-filters"></div>
          <button class="button sm" type="button" id="offline-task-refresh">${icon('refresh')}刷新</button>
        </div>
        <div class="upload-task-list" id="offline-task-list"></div>
      </div>
      <div class="modal-foot">
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  const filters = dialog.querySelector('#offline-task-filters');
  const list = dialog.querySelector('#offline-task-list');
  const refreshButton = dialog.querySelector('#offline-task-refresh');
  const counts = {
    all: tasks.length,
    active: tasks.filter((task) => ['active', 'paused'].includes(task.statusKey)).length,
    done: tasks.filter((task) => task.statusKey === 'done').length,
    failed: tasks.filter((task) => task.statusKey === 'failed').length,
  };
  const matchesFilter = (task) => {
    if (filter === 'all') return true;
    if (filter === 'active') return ['active', 'paused'].includes(task.statusKey);
    return task.statusKey === filter;
  };
  const draw = () => {
    filters.innerHTML = [
      ['all', '全部', counts.all],
      ['active', '进行中', counts.active],
      ['done', '已完成', counts.done],
      ['failed', '失败', counts.failed],
    ].map(([value, label, count]) => `
      <button class="task-filter-tab ${filter === value ? 'active' : ''}" type="button" data-offline-filter="${value}">
        ${label}<span>${count}</span>
      </button>
    `).join('');
    if (error && tasks.length === 0) {
      list.innerHTML = `<div class="task-panel-empty">${icon('alert')}<strong>读取离线任务失败</strong><span>${esc(error)}</span></div>`;
      return;
    }
    const visible = tasks.filter(matchesFilter);
    if (visible.length === 0) {
      list.innerHTML = `<div class="task-panel-empty">${icon('cloud')}<strong>${tasks.length ? '没有符合条件的离线任务' : '暂无离线下载任务'}</strong><span>提交磁力、HTTP 或 ED2K 链接后，任务会出现在这里。</span></div>`;
      return;
    }
    list.innerHTML = visible.map((task) => {
      const statusText = task.statusText || {
        active: '下载中',
        paused: '已暂停',
        done: '已完成',
        failed: '失败',
      }[task.statusKey] || '下载中';
      const iconName = task.statusKey === 'done'
        ? 'checkCircle'
        : task.statusKey === 'failed'
          ? 'alert'
          : task.statusKey === 'paused'
            ? 'clock'
            : 'loader';
      const iconClass = task.statusKey === 'active'
        ? 'uploading'
        : task.statusKey === 'done'
          ? 'done'
          : task.statusKey === 'failed'
            ? 'failed'
            : '';
      const details = [];
      if (task.savePath) details.push(`保存到 ${task.savePath}`);
      else if (task.saveCid) details.push(`目录 CID ${task.saveCid}`);
      if (task.size) details.push(fmtBytes(task.size));
      if (task.percent > 0) details.push(`${Math.round(task.percent)}%`);
      if (task.rate > 0) details.push(`${fmtBytes(task.rate)}/s`);
      if (task.addedAt) details.push(dateTime(task.addedAt));
      const percent = Math.max(0, Math.min(100, Number(task.percent) || 0));
      const showProgress = task.statusKey === 'active' || task.statusKey === 'paused' || percent > 0;
      return `
        <div class="upload-task-row offline-task-row">
          <span class="upload-task-icon ${iconClass}">${icon(iconName)}</span>
          <div class="upload-task-copy">
            <strong title="${esc(task.name || '离线任务')}">${esc(task.name || '离线任务')}</strong>
            <span>${esc(details.join(' · ') || '等待网盘返回任务信息')}</span>
            ${showProgress ? `<div class="offline-task-progress"><i style="width:${percent}%"></i></div>` : ''}
            ${task.error ? `<em>${esc(task.error)}</em>` : ''}
          </div>
          <span class="upload-task-state ${task.statusKey === 'done' ? 'done' : task.statusKey === 'failed' ? 'failed' : ''}">${esc(statusText)}</span>
        </div>
      `;
    }).join('');
  };
  const load = async (manual = false) => {
    if (loading) return;
    loading = true;
    if (manual) setButtonLoading(refreshButton, true);
    try {
      const data = await api(`/api/115/files/offline?${new URLSearchParams({
        accountId: browseAccountId(),
        page: '1',
      })}`);
      tasks = Array.isArray(data.tasks) ? data.tasks : [];
      error = '';
    } catch (loadError) {
      error = loadError.message;
    } finally {
      loading = false;
      counts.all = tasks.length;
      counts.active = tasks.filter((task) => ['active', 'paused'].includes(task.statusKey)).length;
      counts.done = tasks.filter((task) => task.statusKey === 'done').length;
      counts.failed = tasks.filter((task) => task.statusKey === 'failed').length;
      if (manual) setButtonLoading(refreshButton, false);
      draw();
    }
  };
  const timer = setInterval(() => load(), 4000);
  dialog.addEventListener('close', () => {
    clearInterval(timer);
    refreshBrowseView().catch(() => {});
  });
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('[data-offline-filter]');
    if (!button) return;
    filter = button.dataset.offlineFilter || 'all';
    draw();
  });
  refreshButton.addEventListener('click', () => load(true));
  draw();
  load();
}

async function refreshBrowseView() {
  await loadBrowse({
    cid: state.browse.cid,
    stack: state.browse.stack,
    offset: state.browse.offset,
  });
  await renderRoute(false);
}

function syncBrowseSelectAll() {
  const checkbox = $('#browse-select-all');
  if (!checkbox) return;
  const total = state.browse.items.length;
  const selected = state.browse.items.filter((item) => state.browse.selected?.has(item.id)).length;
  checkbox.checked = total > 0 && selected === total;
  checkbox.indeterminate = selected > 0 && selected < total;
}

function openBrowseNewFolderModal() {
  const current = browseCurrentFolder();
  const dialog = createDialog({
    className: 'modal small-modal',
    html: `
      ${modalHeader({ eyebrow: 'CLOUD FILES', title: '新建文件夹', description: `创建在：${current.path}` })}
      <form id="browse-new-folder-form">
        <div class="modal-body">
          <label class="field">
            <span>文件夹名称</span>
            <input class="input" id="browse-new-folder-name" type="text" maxlength="255" placeholder="输入文件夹名称" autocomplete="off" />
          </label>
        </div>
        <div class="modal-foot">
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="browse-new-folder-submit">${icon('folder')}创建文件夹</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#browse-new-folder-form');
  const input = dialog.querySelector('#browse-new-folder-name');
  setTimeout(() => input.focus(), 60);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      toast('请输入文件夹名称', 'error');
      return;
    }
    const submit = dialog.querySelector('#browse-new-folder-submit');
    setButtonLoading(submit, true);
    try {
      await api('/api/115/files/mkdir', {
        method: 'POST',
        body: { accountId: browseAccountId(), cid: current.cid, name },
      });
      dialog._smartClose();
      await refreshBrowseView();
      toast(`已创建文件夹「${name}」`, 'success');
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(submit, false);
    }
  });
}

function openBrowseRenameModal(item) {
  if (!item) return;
  const dialog = createDialog({
    className: 'modal small-modal',
    html: `
      ${modalHeader({ eyebrow: 'CLOUD FILES', title: '重命名', description: item.isDir ? '修改文件夹名称。' : '修改文件名称。' })}
      <form id="browse-rename-form">
        <div class="modal-body">
          <label class="field">
            <span>新名称</span>
            <input class="input" id="browse-rename-name" type="text" maxlength="255" value="${esc(item.name)}" autocomplete="off" />
          </label>
        </div>
        <div class="modal-foot">
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="browse-rename-submit">${icon('check')}保存名称</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#browse-rename-form');
  const input = dialog.querySelector('#browse-rename-name');
  setTimeout(() => {
    input.focus();
    const dot = item.name.lastIndexOf('.');
    input.setSelectionRange(0, item.isDir || dot <= 0 ? input.value.length : dot);
  }, 60);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) {
      toast('请输入新名称', 'error');
      return;
    }
    if (name === item.name) {
      dialog._smartClose();
      return;
    }
    const submit = dialog.querySelector('#browse-rename-submit');
    setButtonLoading(submit, true);
    try {
      await api('/api/115/files/rename', {
        method: 'POST',
        body: { accountId: browseAccountId(), id: item.id, name },
      });
      dialog._smartClose();
      await refreshBrowseView();
      toast('重命名成功', 'success');
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(submit, false);
    }
  });
}

function openBrowseBatchRenameModal(items) {
  const list = (Array.isArray(items) ? items : [items]).filter(Boolean);
  if (list.length === 0) return;
  if (list.length === 1) {
    openBrowseRenameModal(list[0]);
    return;
  }
  const dialog = createDialog({
    className: 'modal',
    html: `
      ${modalHeader({ eyebrow: 'CLOUD FILES', title: '批量重命名', description: `对选中的 ${list.length} 项查找并替换文件名中的文字。` })}
      <form id="browse-batch-rename-form">
        <div class="modal-body">
          <div class="form-grid two">
            <label class="field">
              <span>查找内容</span>
              <input class="input" id="browse-batch-rename-find" type="text" placeholder="例如 旧名称" autocomplete="off" />
            </label>
            <label class="field">
              <span>替换为</span>
              <input class="input" id="browse-batch-rename-replace" type="text" placeholder="留空表示删除" autocomplete="off" />
            </label>
          </div>
          <div class="batch-rename-preview" id="browse-batch-rename-preview"></div>
          <p class="field-hint" style="margin:7px 0 0">只替换文件名中的文字，不会移动文件；找不到的文字会保持原样。</p>
        </div>
        <div class="modal-foot">
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="browse-batch-rename-submit">${icon('check')}应用重命名</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#browse-batch-rename-form');
  const findInput = dialog.querySelector('#browse-batch-rename-find');
  const replaceInput = dialog.querySelector('#browse-batch-rename-replace');
  const preview = dialog.querySelector('#browse-batch-rename-preview');
  const paintPreview = () => {
    const find = findInput.value;
    const replacement = replaceInput.value;
    const rows = list.map((item) => {
      const next = find ? item.name.split(find).join(replacement) : item.name;
      return `<div class="${next !== item.name ? 'is-changed' : ''}"><span>${esc(item.name)}</span>${next !== item.name ? `<strong>→ ${esc(next)}</strong>` : ''}</div>`;
    }).join('');
    preview.innerHTML = `<div class="batch-rename-head">${icon('edit')}预览（${list.length} 项）</div>${rows}`;
  };
  paintPreview();
  findInput.addEventListener('input', paintPreview);
  replaceInput.addEventListener('input', paintPreview);
  setTimeout(() => findInput.focus(), 60);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const find = findInput.value;
    if (!find) {
      toast('请填写要查找的内容', 'error');
      return;
    }
    const changes = list
      .map((item) => ({ item, name: item.name.split(find).join(replaceInput.value) }))
      .filter((entry) => entry.name !== entry.item.name);
    if (changes.length === 0) {
      dialog._smartClose();
      toast('没有文件名发生变化', 'info');
      return;
    }
    if (changes.some((entry) => !entry.name.trim() || /[\\/]/.test(entry.name))) {
      toast('替换后的文件名不能为空，也不能包含 / 或 \\', 'error');
      return;
    }
    const submit = dialog.querySelector('#browse-batch-rename-submit');
    setButtonLoading(submit, true);
    let done = 0;
    try {
      for (const change of changes) {
        await api('/api/115/files/rename', {
          method: 'POST',
          body: { accountId: browseAccountId(), id: change.item.id, name: change.name },
        });
        done += 1;
      }
      dialog._smartClose();
      await refreshBrowseView();
      toast(`已重命名 ${done} 项`, 'success');
    } catch (error) {
      toast(done > 0 ? `${error.message}（已成功重命名 ${done} 项）` : error.message, 'error', 8000);
      if (done > 0) {
        dialog._smartClose();
        await refreshBrowseView().catch(() => {});
      } else {
        setButtonLoading(submit, false);
      }
    }
  });
}

function openBrowseDeleteConfirm(items) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [items].filter(Boolean);
  if (list.length === 0) return;
  const names = list.slice(0, 5).map((item) => item.name).join('、');
  const more = list.length > 5 ? ` 等 ${list.length} 项` : '';
  openConfirm({
    title: list.length > 1 ? `删除 ${list.length} 项` : '删除文件',
    description: `确定删除 ${esc(names + more)} 吗？删除后无法恢复。`,
    confirmText: '确认删除',
    danger: true,
    onConfirm: async () => {
      await api('/api/115/files/delete', {
        method: 'POST',
        body: { accountId: browseAccountId(), ids: list.map((item) => item.id) },
      });
      await refreshBrowseView();
      toast(`已删除 ${list.length} 项`, 'success');
    },
  });
}

function openBrowseTransferModal(items, mode) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [items].filter(Boolean);
  if (list.length === 0) return;
  const current = browseCurrentFolder();
  const isMove = mode === 'move';
  const verb = isMove ? '移动' : '复制';
  const batch = list.length > 1;
  const sourceAccountId = browseAccountId();
  const targetAccounts = (state.accounts || []).filter((account) => (
    account.id === sourceAccountId
    || (account.connected && ['115', '123', 'guangya'].includes(accountProviderOf(account)))
  ));
  openFolderPicker({
    accountId: sourceAccountId,
    accountChoices: targetAccounts,
    accountHint: '跨盘传输支持 115 / 123 / 光鸭云盘；文件会经 SmartPan 中转。目标选当前账号时为网盘原生操作。',
    initialCid: current.cid,
    initialName: current.name,
    initialPath: current.path,
    initialStack: state.browse.stack,
    title: `${batch ? '批量' : ''}${verb}到`,
    description: `目标文件夹：${verb} ${list.length} 项`,
    confirmText: `${verb}到此文件夹`,
    onSelect: async (target) => {
      const targetAccountId = target.accountId || sourceAccountId;
      if (targetAccountId === sourceAccountId) {
        if (isMove && String(target.cid) === String(current.cid)) {
          throw new Error('移动的目标文件夹不能是当前文件夹');
        }
        await api(`/api/115/files/${isMove ? 'move' : 'copy'}`, {
          method: 'POST',
          body: { accountId: sourceAccountId, ids: list.map((item) => item.id), targetCid: target.cid },
        });
        await refreshBrowseView();
        toast(`已${verb} ${list.length} 项到「${target.path}」`, 'success');
        return;
      }
      const targetAccount = (state.accounts || []).find((account) => account.id === targetAccountId);
      if (!targetAccount || !['115', '123', 'guangya'].includes(accountProviderOf(targetAccount))) {
        throw new Error('跨盘传输暂不支持该目标网盘');
      }
      const result = await api('/api/transfers', {
        method: 'POST',
        body: {
          sourceAccountId,
          targetAccountId,
          sourceCid: current.cid,
          targetCid: target.cid,
          sourcePath: current.path,
          targetPath: target.path,
          ids: list.map((item) => item.id),
          mode,
        },
      });
      toast(`已开始跨盘${verb}，可在传输任务中查看进度`, 'success', 6000);
      setTimeout(() => openTransferJobsModal(result.job?.id || ''), 200);
    },
  });
}

function openTransferJobsModal(focusJobId = '') {
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'CLOUD TRANSFER',
        title: '跨盘传输任务',
        description: '跨账号/跨网盘复制或移动会经 SmartPan 中转；任务按顺序执行，关闭窗口不会中断。',
      })}
      <div class="modal-body">
        <div class="transfer-job-list" id="transfer-jobs-list">
          <div class="page-loading" style="min-height:160px"><div class="loading-mark">${icon('loader')}</div><p>正在读取传输任务…</p></div>
        </div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">支持 115、123 和光鸭云盘之间互相传输；“移动”会在目标上传成功后删除源文件。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  const list = dialog.querySelector('#transfer-jobs-list');
  const statuses = new Map();
  let initialized = false;
  let browseDirty = false;
  let stopped = false;
  let timer = null;

  const statusText = (status) => ({
    queued: '排队中',
    running: '执行中',
    done: '已完成',
    failed: '失败',
  }[status] || status);

  const render = (jobs) => {
    if (!Array.isArray(jobs) || jobs.length === 0) {
      list.innerHTML = `<div class="proxy-empty">${icon('link')}<span>还没有跨盘传输任务。在文件列表选择文件后点击“移动”或“复制”，再选择一个 115、123 或光鸭云盘目标即可。</span></div>`;
      return;
    }
    list.innerHTML = jobs.map((job) => {
      const modeText = job.mode === 'move' ? '移动' : '复制';
      const progress = Math.max(0, Math.min(100, Number(job.progress) || 0));
      const speedText = Number(job.speed) > 0
        ? `${job.currentPhase === 'upload' ? '上传' : '下载'} ${fmtBytes(job.speed)}/s`
        : '';
      const currentBytesText = Number(job.currentSize) > 0
        ? `${job.currentPhase === 'upload' ? '上传' : '下载'} ${fmtBytes(job.currentBytes || 0)} / ${fmtBytes(job.currentSize)}`
        : '';
      return `
        <div class="transfer-job ${focusJobId && job.id === focusJobId ? 'is-focus' : ''}" data-status="${esc(job.status)}">
          <div class="transfer-job-head">
            <strong>${esc(job.sourceAccountName || '源网盘')} → ${esc(job.targetAccountName || '目标网盘')}</strong>
            <span class="provider-badge">${modeText}</span>
            <span class="transfer-job-status">${esc(statusText(job.status))}</span>
          </div>
          <div class="transfer-job-route">${esc(job.sourcePath || '根目录')} → ${esc(job.targetPath || '根目录')}</div>
          <div class="account-space-track"><i style="width:${progress}%"></i></div>
          <div class="account-meta">
            <span>${esc(job.phase || '')}</span>
            ${job.totalFiles > 0 ? `<span>${job.processedFiles || 0}/${job.totalFiles} 个文件</span>` : ''}
            ${job.totalBytes > 0 ? `<span>${fmtBytes(job.transferredBytes ?? job.processedBytes ?? 0)} / ${fmtBytes(job.totalBytes)}</span>` : ''}
            ${speedText ? `<span class="transfer-job-speed">${esc(speedText)}</span>` : ''}
            ${job.startedAt ? `<span>开始于 ${timeAgo(job.startedAt)}</span>` : ''}
          </div>
          ${job.current ? `<div class="transfer-job-current">${esc(job.current)}${currentBytesText ? `<span class="transfer-job-current-bytes">${esc(currentBytesText)}</span>` : ''}</div>` : ''}
          ${job.error ? `<div class="transfer-job-error">${esc(job.error)}</div>` : ''}
        </div>
      `;
    }).join('');
  };

  const poll = async () => {
    if (stopped) return;
    try {
      const data = await api('/api/transfers');
      if (stopped) return;
      const jobs = data.jobs || [];
      for (const job of jobs) {
        const previous = statuses.get(job.id);
        if (initialized && previous && ['queued', 'running'].includes(previous) && !['queued', 'running'].includes(job.status)) {
          if (job.sourceAccountId === browseAccountId()) browseDirty = true;
        }
        if (job.id === focusJobId && !['queued', 'running'].includes(job.status) && job.sourceAccountId === browseAccountId()) {
          browseDirty = true;
        }
        statuses.set(job.id, job.status);
      }
      initialized = true;
      render(jobs);
      if (jobs.some((job) => ['queued', 'running'].includes(job.status))) {
        timer = setTimeout(poll, 1000);
      }
    } catch (error) {
      if (stopped) return;
      list.innerHTML = `<div class="form-error show">${esc(error.message || '读取传输任务失败')}</div>`;
      timer = setTimeout(poll, 1500);
    }
  };

  dialog.addEventListener('close', () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    if (browseDirty && state.route === 'browse') refreshBrowseView().catch(() => {});
  });
  poll();
}

function openBrowseOfflineModal() {
  let target = { ...browseCurrentFolder() };
  const offlineAccount = state.accounts.find((account) => (
    account.id === (state.browse.accountId || state.activeAccountId)
  ));
  const offlineProvider = accountProviderOf(offlineAccount);
  const isOpen123 = offlineProvider === '123' && offlineAccount?.loginMode === 'open';
  const offlineDescription = offlineProvider === '115'
    ? '使用 115 原生离线下载，支持 HTTP / HTTPS / FTP / MAGNET / ED2K。'
    : offlineProvider === 'guangya'
      ? '使用光鸭云盘原生离线下载，支持光鸭云盘支持的下载链接。'
      : isOpen123
        ? '使用 123 云盘开放平台离线下载，仅支持 HTTP / HTTPS。'
        : '使用 123 云盘网页端离线下载，支持 123 云盘支持的下载链接。';
  const offlineHint = isOpen123
    ? '123 开放平台不能直接保存到根目录；选择根目录时会保存到“来自:离线下载”目录。'
    : '下载完成后文件会出现在选定的网盘文件夹里；支持批量提交。';
  const dialog = createDialog({
    className: 'modal',
    html: `
      ${modalHeader({
        eyebrow: 'OFFLINE DOWNLOAD',
        title: '新建离线下载',
        description: offlineDescription,
      })}
      <div class="modal-body">
        <label class="field">
          <span>下载链接</span>
          <textarea class="textarea" id="browse-offline-links" rows="8" placeholder="一行一个链接，可批量提交"></textarea>
        </label>
        <p class="field-hint" style="margin:7px 0 0">${offlineHint}</p>
        <div class="offline-save-path">
          <div>
            <span>保存位置</span>
            <strong id="browse-offline-target">${esc(target.path)}</strong>
          </div>
          <button class="button sm" type="button" id="browse-offline-pick">${icon('folderOpen')}更改目录</button>
        </div>
      </div>
      <div class="modal-foot">
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" id="browse-offline-submit">${icon('download')}开始离线下载</button>
      </div>
    `,
  });
  const textarea = dialog.querySelector('#browse-offline-links');
  const submit = dialog.querySelector('#browse-offline-submit');
  const targetLabel = dialog.querySelector('#browse-offline-target');
  setTimeout(() => textarea.focus(), 60);
  dialog.querySelector('#browse-offline-pick').addEventListener('click', () => {
    openFolderPicker({
      accountId: browseAccountId(),
      initialCid: target.cid,
      initialName: target.name,
      initialPath: target.path,
      title: '选择离线保存目录',
      description: '离线下载完成后文件会保存到这个目录。',
      confirmText: '选择此目录',
      onSelect: (selected) => {
        target = selected;
        targetLabel.textContent = selected.path;
      },
    });
  });
  submit.addEventListener('click', async () => {
    const urls = textarea.value.split(/\r?\n/).map((value) => value.trim()).filter(Boolean);
    if (urls.length === 0) {
      toast('请填写至少一个下载链接', 'error');
      return;
    }
    const invalid = urls.filter((value) => !/^(https?:\/\/|ftp:\/\/|magnet:|ed2k:)/i.test(value));
    if (invalid.length > 0) {
      toast(`链接格式不正确：${invalid[0]}`, 'error');
      return;
    }
    setButtonLoading(submit, true);
    try {
      const result = await api('/api/115/files/offline', {
        method: 'POST',
        body: { accountId: browseAccountId(), targetCid: target.cid, urls },
      });
      dialog._smartClose();
      await refreshBrowseView();
      toast(`已提交 ${result.count || urls.length} 个离线下载任务`, 'success');
      openBrowseOfflineTasksModal();
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(submit, false);
    }
  });
}

async function uploadBrowseFile(file, targetCid, targetPath = '') {
  const task = createUploadTask(file, targetPath);
  try {
    const params = new URLSearchParams({
      accountId: browseAccountId(),
      cid: String(targetCid),
      filename: file.name,
    });
    const response = await fetch(`/api/115/files/upload?${params}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    if (response.status === 401) showLogin();
    if (!response.ok) throw new Error(data?.error || `上传失败（${response.status}）`);
    finishUploadTask(task.id, 'done');
    return data;
  } catch (error) {
    finishUploadTask(task.id, 'failed', error.message);
    throw error;
  }
}

async function uploadBrowseFiles(files) {
  const list = [...(files || [])].filter(Boolean);
  if (list.length === 0) return;
  const current = browseCurrentFolder();
  try {
    toast(`开始上传 ${list.length} 个文件…`, 'info', 5000);
    for (const file of list) {
      await uploadBrowseFile(file, current.cid, current.path);
    }
    await refreshBrowseView();
    toast(`已上传 ${list.length} 个文件`, 'success');
  } catch (error) {
    toast(error.message, 'error', 8000);
    await refreshBrowseView().catch(() => {});
  }
}

async function uploadBrowseFolder(files) {
  const list = [...(files || [])].filter(Boolean);
  if (list.length === 0) return;
  const current = browseCurrentFolder();
  try {
    const directorySet = new Set();
    for (const file of list) {
      const relative = String(file.webkitRelativePath || file.name).split('/').filter(Boolean);
      for (let depth = 1; depth < relative.length; depth += 1) {
        directorySet.add(relative.slice(0, depth).join('/'));
      }
    }
    const directories = [...directorySet].sort((left, right) => {
      const depth = left.split('/').length - right.split('/').length;
      return depth || left.localeCompare(right, 'zh-CN');
    });
    const folderIds = new Map();
    for (const directory of directories) {
      const parts = directory.split('/');
      const name = parts.pop();
      const parentPath = parts.join('/');
      const parentCid = folderIds.get(parentPath) || current.cid;
      const result = await api('/api/115/files/mkdir', {
        method: 'POST',
        body: { accountId: browseAccountId(), cid: parentCid, name, reuse: true },
      });
      folderIds.set(directory, result.cid);
    }
    toast(`开始上传 ${list.length} 个文件…`, 'info', 5000);
    for (const file of list) {
      const parts = String(file.webkitRelativePath || file.name).split('/').filter(Boolean);
      parts.pop();
      const parentPath = parts.join('/');
      const targetCid = folderIds.get(parentPath) || current.cid;
      await uploadBrowseFile(file, targetCid, browseUploadTargetPath(current.path, parentPath));
    }
    await refreshBrowseView();
    toast(`文件夹已上传，共 ${list.length} 个文件`, 'success');
  } catch (error) {
    toast(error.message, 'error', 8000);
    await refreshBrowseView().catch(() => {});
  }
}

function renderTasks() {
  const tasks = state.tasksData.tasks || [];
  const counts = {
    running: tasks.filter((task) => task.status === 'running' || task.status === 'queued').length,
    success: tasks.filter((task) => task.status === 'success').length,
    failed: tasks.filter((task) => task.status === 'failed' || task.status === 'canceled').length,
  };
  const filtered = state.taskFilter === 'all'
    ? tasks
    : state.taskFilter === 'running'
      ? tasks.filter((task) => task.status === 'running' || task.status === 'queued')
      : tasks.filter((task) => task.status === state.taskFilter || (state.taskFilter === 'failed' && task.status === 'canceled'));

  const rows = filtered.map((task) => `
    <tr>
      <td>
        <div class="task-name-cell">
          <div class="task-icon ${esc(task.status)}">${icon(task.status === 'running' ? 'loader' : task.status === 'failed' ? 'alert' : task.status === 'success' ? 'checkCircle' : 'clock')}</div>
          <div style="min-width:0">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap"><strong>${esc(task.libraryName)}</strong><span class="task-status-pill ${esc(task.status)}"><i class="dot"></i>${esc(statusLabel(task.status))}</span></div>
            <div class="task-sub">${esc(task.phase || '')}${task.currentPath ? ` · ${esc(task.currentPath)}` : ''}</div>
            ${task.error ? `<div class="task-error" title="${esc(task.error)}">${esc(task.error)}</div>` : ''}
            ${task.warning ? `<div class="task-error" style="color:#9a6a22" title="${esc(task.warning)}">${esc(task.warning)}</div>` : ''}
            ${task.status === 'running' ? `<div class="progress-track" style="max-width:340px"><span style="width:${Math.max(3, task.progress || 0)}%"></span></div>` : ''}
          </div>
        </div>
      </td>
      <td><div class="task-counts"><span class="new">新增 <b>${fmtCount(task.newCount)}</b></span><span>更新 <b>${fmtCount(task.updatedCount)}</b></span><span class="removed">清理 <b>${fmtCount(task.removedCount)}</b></span></div></td>
      <td><div class="mono" style="font-size:10px">${fmtBytes(task.totalBytes)}</div><div class="tiny muted">${task.durationMs ? `${(task.durationMs / 1000).toFixed(1)}s` : '—'}</div></td>
      <td><div style="font-size:10.5px">${esc(dateTime(task.createdAt))}</div><div class="tiny muted">${esc(timeAgo(task.createdAt))}</div></td>
      <td style="text-align:right">${task.canCancel ? `<button class="button sm" type="button" data-action="cancel-task" data-id="${esc(task.id)}">取消</button>` : `<span class="tiny muted">—</span>`}</td>
    </tr>
  `).join('');

  return `
    <div class="tasks-page">
      <div class="page-intro">
        <div><h2>任务中心</h2><p>每次同步会先完整扫描目录，再写入 STRM，最后清理不再存在的旧索引。</p></div>
        <div class="intro-actions">
          <button class="button" type="button" data-action="refresh-tasks">${icon('refresh')}刷新</button>
          <button class="button" type="button" data-action="clear-tasks">${icon('trash')}清理记录</button>
        </div>
      </div>
      <div class="summary-strip">
        <div class="summary-item">${icon('activity')}<strong>${fmtCount(counts.running)}</strong><span>运行中 / 排队</span></div>
        <div class="summary-item">${icon('checkCircle')}<strong>${fmtCount(counts.success)}</strong><span>成功任务</span></div>
        <div class="summary-item">${icon('alert')}<strong>${fmtCount(counts.failed)}</strong><span>失败 / 取消</span></div>
        <div class="summary-item">${icon('clock')}<strong>${fmtCount(tasks.length)}</strong><span>已保留记录</span></div>
      </div>
      <section class="panel">
        <div class="panel-head">
          <div><h3>同步记录</h3><p>${state.tasksData.activeCount ? `${state.tasksData.activeCount} 个任务正在处理` : '当前没有运行中的任务'}</p></div>
          <div class="task-filters">
            ${[['all', '全部'], ['running', '进行中'], ['success', '成功'], ['failed', '失败']].map(([value, label]) => `<button class="filter-btn ${state.taskFilter === value ? 'active' : ''}" type="button" data-action="task-filter" data-filter="${value}">${label}</button>`).join('')}
          </div>
        </div>
        ${filtered.length
          ? `<table class="task-table">
              <thead><tr><th>任务</th><th>结果统计</th><th>体积 / 耗时</th><th>创建时间</th><th></th></tr></thead>
              <tbody>${rows}</tbody>
            </table>`
          : emptyState({ title: '这里还很安静', description: '去媒体库页面点击同步，任务进度会实时出现在这里。', iconName: 'activity' })}
      </section>
    </div>
  `;
}

function embyProxyEntry(proxy) {
  if (proxy.entry) return proxy.entry;
  const host = window.location.hostname || '127.0.0.1';
  return `http://${host}:${proxy.runtimePort || proxy.listenPort}`;
}

function embyProxyState(proxy) {
  if (proxy.enabled === false) return { className: '', label: '已停用' };
  if (proxy.running) return { className: 'success', label: '运行中' };
  if (proxy.runtimeError) return { className: 'failed', label: '启动失败' };
  return { className: '', label: '未启动' };
}

function embyProxyCard(proxy) {
  const status = embyProxyState(proxy);
  const entry = embyProxyEntry(proxy);
  const lastUa = proxy.lastClient?.userAgent || '';
  const shortUa = lastUa.length > 64 ? `${lastUa.slice(0, 64)}…` : lastUa;
  return `
    <div class="proxy-item">
      <div class="proxy-item-main">
        <div class="proxy-item-title">
          <span class="proxy-dot ${status.className}"></span>
          <strong>${esc(proxy.name)}</strong>
          <span class="proxy-state ${status.className}">${status.label}</span>
        </div>
        <p class="proxy-entry mono" title="${esc(entry)}">${esc(entry)}</p>
        <div class="proxy-meta">
          <span>Emby ${esc(proxy.embyUrl)}</span>
          <span>端口 ${esc(proxy.runtimePort || proxy.listenPort)}</span>
          <span>${proxy.streamMode === 'redirect' ? '302 直链' : proxy.streamMode === 'relay' ? 'SmartPan 中转' : '自动直连'}</span>
          ${proxy.streamMode === 'redirect' ? `<span>${proxy.clientUserAgent ? '直连 UA 已设置' : '默认直连 UA'}</span>` : ''}
          ${lastUa ? `<span class="mono" title="${esc(lastUa)}">最近 UA：${esc(shortUa)}</span>` : ''}
        </div>
        ${proxy.runtimeError ? `<div class="proxy-error">${esc(proxy.runtimeError)}</div>` : ''}
      </div>
      <div class="proxy-item-actions">
        <button class="button sm" type="button" data-action="copy-text" data-copy="${esc(entry)}">复制入口</button>
        ${lastUa ? `<button class="button sm" type="button" data-action="copy-text" data-copy="${esc(lastUa)}">复制 UA</button>` : ''}
        <button class="button sm" type="button" data-action="refresh-emby-proxy" data-id="${esc(proxy.id)}">刷库</button>
        <button class="button sm" type="button" data-action="edit-emby-proxy" data-id="${esc(proxy.id)}">配置</button>
      </div>
    </div>
  `;
}

function embyProxySettingsCard() {
  return `
    <section class="settings-card">
      <div class="settings-card-head">
        <span class="settings-icon">${icon('server')}</span>
        <div><h3>Emby 反代</h3><p>独立端口代理 Emby，把 STRM 播放请求转换为网盘 302 直链</p></div>
      </div>
      <div class="settings-card-body">
        <div class="proxy-list">
          ${state.embyProxies.length
            ? state.embyProxies.map(embyProxyCard).join('')
            : `<div class="proxy-empty">${icon('server')}<span>还没有反代配置。添加后，用播放器连接反代入口即可。</span></div>`}
        </div>
        <div class="account-actions" style="margin-top:14px">
          <button class="button sm primary" type="button" data-action="add-emby-proxy">${icon('plus')}添加配置</button>
        </div>
        <div class="pipeline-tip" style="margin-top:14px">${icon('info')}<span>反代端口需要额外映射到容器，例如 <span class="mono">18096:18096</span>。客户端连接反代入口后，播放请求会由 SmartPan 返回 302，NAS 不转发视频流。</span></div>
      </div>
    </section>
  `;
}

function organizeScheduleLabel(target) {
  const schedule = target.schedule || {};
  if (schedule.mode === 'manual') return '不再执行（仅手动 / 联动）';
  if (schedule.mode === 'interval') return `每 ${schedule.intervalMinutes || 1440} 分钟`;
  if (schedule.mode === 'weekly') {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const days = (schedule.weekdays || [1]).map((day) => names[day] || '').filter(Boolean).join('、');
    return `每周 ${days} ${schedule.time || '03:00'}`;
  }
  return `每天 ${schedule.time || '03:00'}`;
}

function organizeTargetCard(target) {
  const statusMap = {
    running: '运行中',
    success: '成功',
    failed: '失败',
    skipped: '无变化',
    preview: '仅预览',
    idle: '待运行',
  };
  const status = target.lastStatus || 'idle';
  const running = status === 'running';
  const manualBlocked = automationBlocksManual();
  const automationManaged = Boolean(target.automationScheduleBackup);
  const pendingCount = Array.isArray(target.pendingManual) ? target.pendingManual.length : 0;
  const duplicateCount = Array.isArray(target.pendingDuplicates) ? target.pendingDuplicates.length : 0;
  const otherUnorganized = Array.isArray(target.pendingUnorganized) ? target.pendingUnorganized : [];
  const otherCounts = {};
  for (const item of otherUnorganized) {
    const category = String(item.category || 'other');
    otherCounts[category] = (otherCounts[category] || 0) + 1;
  }
  const unorganizedBreakdown = [];
  if (pendingCount > 0) unorganizedBreakdown.push(`待识别 ${pendingCount}`);
  if (duplicateCount > 0) unorganizedBreakdown.push(`重复冲突 ${duplicateCount}`);
  for (const [category, label] of [
    ['target-exists', '目标已存在'],
    ['no-video', '无视频'],
    ['unrecognized', '无法识别'],
    ['other', '其它'],
  ]) {
    if (otherCounts[category] > 0) unorganizedBreakdown.push(`${label} ${otherCounts[category]}`);
  }
  const accounted = pendingCount + duplicateCount + otherUnorganized.length;
  const remainingPending = Math.max(0, (Number(target.pending) || 0) - accounted);
  if (remainingPending > 0) unorganizedBreakdown.push(`待处理 ${remainingPending}`);
  const logCount = Array.isArray(target.currentLog) ? target.currentLog.length : 0;
  const account = state.accounts.find((item) => item.id === target.accountId);
  const progress = Math.max(0, Math.min(100, Math.round(Number(target.progress) || 0)));
  return `
    <div class="target-item">
      <div class="target-main">
        <div class="target-title">
          <span class="proxy-dot ${running ? 'running' : status === 'success' ? 'success' : ''}"></span>
          <strong>${esc(target.name)}</strong>
          <span class="proxy-state ${status === 'success' ? 'success' : status === 'failed' ? 'failed' : ''}">${esc(statusMap[status] || status)}</span>
          ${target.namingMode === 'av' ? '<span class="proxy-state">番号命名</span>' : ''}
          ${target.enabled === false ? '<span class="proxy-state">已停用</span>' : ''}
          ${pendingCount > 0 ? `<span class="proxy-state pending">待识别 ${pendingCount}</span>` : ''}
          ${duplicateCount > 0 ? `<span class="proxy-state pending">重复冲突 ${duplicateCount}</span>` : ''}
        </div>
        <p class="target-path mono">${esc(target.path || `CID ${target.cid}`)}</p>
        ${running ? `
          <div class="target-progress">
            <div class="target-progress-track"><span style="width:${progress}%"></span></div>
            <span class="target-progress-text">${progress}% · ${esc(target.phase || '正在整理')}${target.total ? ` · 已扫描 ${target.processed || 0}/${target.total}，剩余未扫描 ${target.remaining || 0} · 已整理 ${target.organized || 0} · 未整理 ${target.pending || 0}` : ''}</span>
          </div>` : ''}
        <div class="target-meta">
          <span>${icon('clock')}${esc(organizeScheduleLabel(target))}${automationManaged ? ' · 自动联动接管' : ''}</span>
          ${account ? `<span>${icon('cloud')}${esc(account.name || account.userName)}</span>` : ''}
          <span>下次：${target.nextRunAt ? esc(dateTime(target.nextRunAt)) : '未安排'}</span>
          <span>每次最多 ${esc(target.batchSize || 60)} 项</span>
          ${target.total ? `<span>总 ${target.total} · 已整理 ${target.organized || 0} · 未整理 ${target.pending || 0}</span>` : ''}
          ${target.pending && unorganizedBreakdown.length ? `<span>未整理构成：${unorganizedBreakdown.join(' · ')}</span>` : ''}
          ${target.lastSummary ? `<span>${esc(target.lastSummary)}</span>` : ''}
        </div>
        ${target.lastError ? `<div class="proxy-error">${esc(target.lastError)}</div>` : ''}
      </div>
      <div class="target-actions">
        <button class="button sm ${running ? 'is-loading' : ''}" type="button" data-action="run-organize-target" data-id="${esc(target.id)}" ${running || manualBlocked ? 'disabled' : ''}>${icon(running ? 'loader' : 'play')}${running ? '正在运行' : manualBlocked ? '自动联动中' : '立即运行'}</button>
        <button class="button sm" type="button" data-action="view-target-log" data-id="${esc(target.id)}">${icon('list')}整理日志${logCount ? ` (${logCount})` : ''}</button>
        ${pendingCount > 0 ? `<button class="button sm warning" type="button" data-action="manual-identify-target" data-id="${esc(target.id)}" ${manualBlocked ? 'disabled' : ''}>${icon('alert')}待识别 ${pendingCount}</button>` : ''}
        ${duplicateCount > 0 ? `<button class="button sm warning" type="button" data-action="duplicate-conflicts-target" data-id="${esc(target.id)}" ${manualBlocked ? 'disabled' : ''}>${icon('copy')}重复冲突 ${duplicateCount}</button>` : ''}
        <button class="button sm" type="button" data-action="edit-organize-target" data-id="${esc(target.id)}">${icon('edit')}编辑</button>
        <button class="button sm danger" type="button" data-action="delete-organize-target" data-id="${esc(target.id)}">${icon('trash')}删除</button>
      </div>
    </div>
  `;
}

function automationTriggerText(trigger) {
  if (!trigger || !trigger.type) return '未选择触发方式';
  if (trigger.type === 'offline_complete') return '离线下载完成';
  if (trigger.type === 'interval') return `每 ${trigger.intervalMinutes || 0} 分钟`;
  if (trigger.type === 'weekly') {
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const days = (trigger.weekdays || [1]).map((day) => names[day]).filter(Boolean).join('、');
    return `每周 ${days || '周一'} ${trigger.time || '03:00'}`;
  }
  return `每天 ${trigger.time || '03:00'}`;
}

function automationActionText(action) {
  if (!action || !action.type) return '未选择任务';
  if (action.type === 'strm_sync') {
    const library = state.overview?.libraries?.find((item) => item.id === action.libraryId);
    return `STRM 同步：${action.libraryId ? (library?.name || '指定媒体库') : '全部媒体库'}（${action.scanMode === 'rebuild' ? '重建' : '更新'}）`;
  }
  if (action.type === 'poster_scrape') {
    const library = state.overview?.libraries?.find((item) => item.id === action.libraryId);
    return `刮削本地 STRM 元数据：${action.libraryId ? (library?.name || '指定媒体库') : '全部媒体库'}（${action.writeMode === 'overwrite' ? '覆盖' : '补缺'}）`;
  }
  if (action.type === 'emby_refresh') {
    if (action.embyMode === 'library') {
      return `Emby 刷库：${action.embyLibraryName || action.embyLibraryId || '指定媒体库'}`;
    }
    return 'Emby 全局刷库';
  }
  if (action.type === 'organize_refresh') {
    const target = state.organize.targets.find((item) => item.id === action.organizeTargetId);
    return `刷新整理目录：${action.organizeTargetId ? (target?.name || '指定目录') : '全部整理目录'}`;
  }
  if (action.type === 'organize_run') {
    const target = state.organize.targets.find((item) => item.id === action.organizeTargetId);
    return `执行整理任务：${action.organizeTargetId ? (target?.name || '指定目录') : '全部整理目录'}`;
  }
  if (action.type === 'delay') return `延时 ${action.seconds || 0} 秒`;
  return action.type;
}

function automationActionIcon(action) {
  if (action.type === 'strm_sync') return 'layers';
  if (action.type === 'poster_scrape') return 'image';
  if (action.type === 'emby_refresh') return 'tv';
  if (action.type === 'organize_refresh' || action.type === 'organize_run') return 'sparkles';
  if (action.type === 'delay') return 'clock';
  return 'zap';
}

const AUTOMATION_ACTION_CATALOG = {
  strm_sync: {
    title: '执行 STRM 同步',
    description: '扫描云端目录，生成或更新 STRM 索引',
    icon: 'layers',
    tone: 'blue',
  },
  poster_scrape: {
    title: '刮削本地 STRM 元数据',
    description: '补全海报、NFO、剧照和演员信息',
    icon: 'image',
    tone: 'blue',
  },
  emby_refresh: {
    title: 'Emby 刷库',
    description: '刷新全部 Emby 媒体库或指定媒体库',
    icon: 'tv',
    tone: 'violet',
  },
  organize_refresh: {
    title: '刷新目录',
    description: '刷新整理目录计划，不修改 网盘文件',
    icon: 'sparkles',
    tone: 'green',
  },
  organize_run: {
    title: '执行整理任务',
    description: '生成计划并执行整理，可能重命名或移动 网盘文件',
    icon: 'sparkles',
    tone: 'green',
  },
  delay: {
    title: '延迟',
    description: '等待一段时间后再继续下一步',
    icon: 'clock',
    tone: 'amber',
  },
};

const AUTOMATION_ACTION_GROUPS = [
  { label: '媒体库', types: ['strm_sync', 'poster_scrape', 'emby_refresh'] },
  { label: '文件整理', types: ['organize_refresh', 'organize_run'] },
  { label: '其他', types: ['delay'] },
];

function automationLibraryName(id) {
  if (!id) return '全部媒体库';
  return state.overview?.libraries?.find((library) => library.id === id)?.name
    || state.poster?.libraries?.find((library) => library.id === id)?.name
    || '指定媒体库';
}

function automationTargetName(id) {
  if (!id) return '全部整理目录';
  return state.organize.targets.find((target) => target.id === id)?.name || '指定整理目录';
}

function automationActionTitle(action) {
  if (!action?.type) return '未选择任务';
  if (action.type === 'strm_sync') return 'STRM 同步';
  if (action.type === 'poster_scrape') return '刮削元数据';
  if (action.type === 'emby_refresh') return 'Emby 刷库';
  if (action.type === 'organize_refresh') return '刷新目录';
  if (action.type === 'organize_run') {
    return `整理任务[${automationTargetName(action.organizeTargetId)}]`;
  }
  if (action.type === 'delay') return `延迟 ${action.seconds || 0} 秒`;
  return action.type;
}

function automationActionDescription(action) {
  if (!action?.type) return '';
  if (action.type === 'strm_sync') {
    return `同步 ${automationLibraryName(action.libraryId)} 并生成 STRM 索引 · ${action.scanMode === 'rebuild' ? '重建（全部重写）' : '更新（增量）'}`;
  }
  if (action.type === 'poster_scrape') {
    return `刮削 ${automationLibraryName(action.libraryId)} 的本地 STRM 元数据 · ${action.writeMode === 'overwrite' ? '覆盖' : '补缺'}`;
  }
  if (action.type === 'emby_refresh') {
    return action.embyMode === 'library'
      ? `刷新 Emby 媒体库：${action.embyLibraryName || action.embyLibraryId || '指定媒体库'}`
      : '刷新全部 Emby 媒体库';
  }
  if (action.type === 'organize_refresh') {
    return `扫描 ${automationTargetName(action.organizeTargetId)} 并刷新整理计划，不修改 网盘文件`;
  }
  if (action.type === 'organize_run') {
    return `生成计划并执行 ${automationTargetName(action.organizeTargetId)}`;
  }
  if (action.type === 'delay') return '等待一段时间后再继续下一步';
  return '';
}

function automationTriggerDescription(trigger) {
  if (!trigger?.type) return '时间 / 间隔 / 离线下载完成';
  if (trigger.type === 'daily') return '每天到点自动启动联动';
  if (trigger.type === 'weekly') return '每周到点自动启动联动';
  if (trigger.type === 'interval') return '按固定间隔自动启动联动';
  if (trigger.type === 'offline_complete') return '离线任务完成后启动';
  return '';
}

function cloneAutomationAction(action) {
  return {
    id: action?.id || '',
    type: action?.type || '',
    libraryId: action?.libraryId || '',
    embyMode: action?.embyMode === 'library' ? 'library' : 'global',
    embyLibraryId: action?.embyLibraryId || '',
    embyLibraryName: action?.embyLibraryName || '',
    organizeTargetId: action?.organizeTargetId || '',
    seconds: Number(action?.seconds) || 10,
    scanMode: action?.scanMode === 'rebuild' ? 'rebuild' : 'update',
    writeMode: action?.writeMode === 'overwrite' ? 'overwrite' : 'fill',
  };
}

function newAutomationAction(type) {
  return cloneAutomationAction({ type, embyMode: 'global', seconds: 10 });
}

function automationStatusLabel(status) {
  return {
    idle: '待运行',
    running: '运行中',
    success: '成功',
    failed: '失败',
    skipped: '已跳过',
  }[status] || status || '待运行';
}

function automationStepProgressBar(activeStatus, index) {
  if (!activeStatus || Number(activeStatus.actionIndex) !== Number(index)) return '';
  const progress = activeStatus.actionProgress || {};
  const percentValue = Number(progress.percent);
  const percent = Number.isFinite(percentValue)
    ? Math.max(0, Math.min(100, percentValue))
    : null;
  const indeterminate = percent === null || progress.indeterminate === true;
  const label = progress.label || activeStatus.currentAction || '任务执行中';
  return `
    <span
      class="automation-step-progress ${indeterminate ? 'is-indeterminate' : ''}"
      ${percent !== null ? `style="--progress:${percent}%"` : ''}
      role="progressbar"
      aria-label="${esc(label)}"
      aria-valuemin="0"
      aria-valuemax="100"
      ${percent !== null && !indeterminate ? `aria-valuenow="${Math.round(percent)}"` : ''}
      title="${esc(label)}"
    ><i></i></span>
  `;
}

function automationCard(item) {
  const enabled = item.enabled !== false;
  const activeStatus = state.automations.status?.active?.automationId === item.id
    ? state.automations.status.active
    : null;
  const active = Boolean(activeStatus);
  const queued = (state.automations.status?.queue || []).some((job) => job.automationId === item.id);
  const runtimeBusy = automationRuntimeBusy();
  const runtimeBlocked = Boolean(!active && !queued && runtimeBusy.length > 0);
  const actions = Array.isArray(item.actions) ? item.actions : [];
  const statusClass = item.lastStatus === 'failed' ? 'failed' : item.lastStatus === 'success' ? 'success' : '';
  return `
    <article class="automation-card ${enabled ? '' : 'is-disabled'} ${active ? 'is-running' : ''}" data-automation-id="${esc(item.id)}">
      <div class="automation-card-head">
        <div class="automation-card-copy">
          <span class="automation-card-icon">${icon('link')}</span>
          <div>
            <h3>${esc(item.name)}</h3>
            <p>${esc(automationTriggerText(item.trigger))}</p>
          </div>
        </div>
        <button class="switch ${enabled ? 'on' : ''}" type="button" role="switch" aria-checked="${enabled}" data-action="automation-toggle" data-id="${esc(item.id)}" title="${enabled ? '停用自动联动' : '启用自动联动'}"></button>
      </div>
      <div class="automation-steps">
        ${actions.map((action, index) => `
          <span class="automation-step ${active && Number(activeStatus.actionIndex) === index ? 'is-running' : ''}">
            <i class="automation-step-icon">${icon(automationActionIcon(action))}</i>
            <span><b>${index === 0 ? '主任务' : `联动 ${index}`}</b>${esc(automationActionText(action))}</span>
            ${automationStepProgressBar(activeStatus, index)}
          </span>
        `).join('')}
      </div>
      <div class="automation-meta-row">
        <span><b>触发方式</b>${esc(automationTriggerText(item.trigger))}</span>
        <span><b>下次执行</b>${item.trigger?.type === 'offline_complete' ? '由离线任务完成触发' : (item.enabled === false ? '已停用' : dateTime(item.nextRunAt))}</span>
        <span><b>最近执行</b>${item.lastRunAt ? dateTime(item.lastRunAt) : '尚未执行'}</span>
        <span><b>状态</b><em class="automation-status ${statusClass}">${active ? '运行中' : queued ? '排队中' : automationStatusLabel(item.lastStatus)}</em></span>
      </div>
      ${item.lastError ? `<div class="automation-error">${esc(item.lastError)}</div>` : ''}
      <div class="automation-card-foot">
        <span>${item.lastSummary ? esc(item.lastSummary) : '按顺序执行以上任务'}</span>
        <div class="automation-card-actions">
          <button class="button sm" type="button" data-action="automation-run" data-id="${esc(item.id)}" ${active || queued || runtimeBlocked ? 'disabled' : ''} title="${runtimeBlocked ? `${runtimeBusy.join('、')}任务正在执行` : ''}">${icon('play')}${runtimeBlocked ? '等待任务结束' : '立即执行'}</button>
          <button class="button sm" type="button" data-action="automation-edit" data-id="${esc(item.id)}">${icon('edit')}编辑</button>
          <button class="button sm danger-ghost" type="button" data-action="automation-delete" data-id="${esc(item.id)}">${icon('trash')}删除</button>
        </div>
      </div>
    </article>
  `;
}

function renderAutomations() {
  const data = state.automations;
  const active = data.status?.active;
  const runtimeBusy = automationRuntimeBusy();
  return `
    <div class="page-intro automation-page-intro">
      <div>
        <h2>自动联动</h2>
        <p>满足触发条件后，按顺序执行媒体库、文件整理和延时任务；可以继续追加多个联动任务。</p>
      </div>
      <div class="automation-page-actions">
        <button class="button" type="button" data-action="automation-refresh">${icon('refresh')}刷新</button>
        <button class="button primary" type="button" data-action="automation-new">${icon('plus')}新建联动</button>
      </div>
    </div>
    ${active ? `
      <div class="automation-running-banner">
        <span class="loading-mark">${icon('loader')}</span>
        <div><strong>正在执行：${esc(active.name || '')}</strong><span>${active.totalActions ? `${Math.min(active.totalActions, Number(active.actionIndex || 0) + 1)}/${active.totalActions} · ` : ''}${esc(active.currentAction || '准备任务')} · 已等待 ${Math.max(0, Math.floor((Date.now() - Date.parse(active.startedAt || new Date().toISOString())) / 1000))} 秒</span></div>
      </div>
    ` : ''}
    ${!active && runtimeBusy.length ? `
      <div class="automation-running-banner is-waiting">
        <span class="automation-hold-icon">${icon('clock')}</span>
        <div><strong>自动联动暂时不可运行</strong><span>${esc(runtimeBusy.join('、'))}任务正在执行，请等待完成后再运行自动联动。</span></div>
      </div>
    ` : ''}
    ${data.items.length
      ? `<div class="automation-list">${data.items.map(automationCard).join('')}</div>`
      : `<div class="panel">${emptyState({
          title: '还没有自动联动',
          description: '创建一个联动，把定时或离线下载完成后的重复工作交给 SmartPan。',
          iconName: 'link',
          action: `<div class="empty-actions"><button class="button primary" type="button" data-action="automation-new">${icon('plus')}新建联动</button></div>`,
        })}</div>`}
    <div class="panel automation-help-panel">
      <div class="automation-help-grid">
        <div><strong>触发条件</strong><span>每天、每周、固定间隔，或离线下载完成。</span></div>
        <div><strong>执行任务</strong><span>STRM 同步、刮削元数据、Emby 刷库、刷新/执行整理，以及延时。</span></div>
        <div><strong>联动执行</strong><span>追加任意多个任务，按列表顺序依次等待完成。</span></div>
      </div>
    </div>
  `;
}

async function loadAutomations({ withOptions = true } = {}) {
  const data = await api('/api/automations');
  state.automations.items = data.automations || [];
  state.automations.status = data.status || { running: false, active: null, queue: [], runtimeBusy: [], runtimeOccupied: false };
  state.automationStatus = {
    ...state.automations.status,
    manualBlocked: Boolean(
      state.automations.status.running
      || (Array.isArray(state.automations.status.queue) && state.automations.status.queue.length > 0),
    ),
  };
  state.automations.loaded = true;
  if (!withOptions) return;
  try {
    const emby = await api('/api/emby/libraries');
    state.automations.embyConfigured = Boolean(emby.configured);
    state.automations.embyLibraries = emby.libraries || [];
    state.automations.embyError = '';
  } catch (error) {
    state.automations.embyConfigured = Boolean(state.overview?.emby?.configured);
    state.automations.embyLibraries = [];
    state.automations.embyError = error.message;
  }
  try {
    const targets = await api('/api/organize/targets');
    state.organize.targets = targets.targets || [];
  } catch {
    // 目录整理接口暂时失败时保留已有选项
  }
}

function openAutomationBuilder(automation = null) {
  const actions = Array.isArray(automation?.actions) ? automation.actions : [];
  state.automations.builder = {
    id: automation?.id || '',
    name: automation?.name || '',
    enabled: automation?.enabled !== false,
    trigger: automation?.trigger
      ? {
          type: automation.trigger.type,
          time: automation.trigger.time || '03:00',
          weekdays: Array.isArray(automation.trigger.weekdays) ? [...automation.trigger.weekdays] : [1],
          intervalMinutes: automation.trigger.intervalMinutes || 1440,
        }
      : null,
    primary: actions[0] ? cloneAutomationAction(actions[0]) : null,
    linked: actions.slice(1).map(cloneAutomationAction),
    sortMode: false,
  };
  renderRoute(false);
}

function automationBuilderReadiness(builder) {
  if (!builder?.name?.trim()) return { ok: false, text: '请填写联动名称' };
  if (!builder.trigger) return { ok: false, text: '请选择触发条件' };
  if (!builder.primary) return { ok: false, text: '请选择要执行的任务' };
  return { ok: true, text: '当前流程可以保存' };
}

function updateAutomationBuilderStatus() {
  const builder = state.automations.builder;
  const element = $('#automation-builder-status');
  if (!builder || !element) return;
  const readiness = automationBuilderReadiness(builder);
  element.className = `automation-builder-status ${readiness.ok ? 'ok' : 'warn'}`;
  element.innerHTML = `${icon(readiness.ok ? 'checkCircle' : 'info')}<span>${esc(readiness.text)}</span>`;
}

function automationBuilderTriggerCard(trigger) {
  if (!trigger) {
    return `
      <button class="automation-flow-card automation-flow-add automation-trigger-add" type="button" data-action="automation-builder-edit-trigger">
        <span class="automation-flow-add-icon violet">${icon('clock')}</span>
        <span class="automation-flow-copy">
          <strong>添加触发条件</strong>
          <span>时间 / 间隔 / 离线下载完成</span>
        </span>
      </button>
    `;
  }
  return `
    <button class="automation-flow-card automation-trigger-card" type="button" data-action="automation-builder-edit-trigger">
      <span class="automation-flow-icon violet">${icon('clock')}</span>
      <span class="automation-flow-copy">
        <strong>${esc(automationTriggerText(trigger))}</strong>
        <span>${esc(automationTriggerDescription(trigger))}</span>
      </span>
      <span class="automation-flow-chevron">${icon('chevronRight')}</span>
    </button>
  `;
}

function automationBuilderActionCard(action, scope, index, sortMode) {
  const meta = AUTOMATION_ACTION_CATALOG[action.type] || AUTOMATION_ACTION_CATALOG.strm_sync;
  return `
    <div class="automation-flow-card automation-flow-action">
      <button class="automation-flow-main" type="button" data-action="automation-builder-edit-action" data-scope="${esc(scope)}" data-index="${Number(index) || 0}">
        <span class="automation-flow-icon ${esc(meta.tone)}">${icon(meta.icon)}</span>
        <span class="automation-flow-copy">
          <strong>${esc(automationActionTitle(action))}</strong>
          <span>${esc(automationActionDescription(action))}</span>
        </span>
      </button>
      <span class="automation-flow-controls">
        ${scope === 'linked' && sortMode ? `
          <button class="automation-flow-control" type="button" data-action="automation-builder-move" data-index="${Number(index) || 0}" data-dir="-1" title="上移" ${index === 0 ? 'disabled' : ''}>${icon('chevronUp')}</button>
          <button class="automation-flow-control" type="button" data-action="automation-builder-move" data-index="${Number(index) || 0}" data-dir="1" title="下移" ${index === state.automations.builder.linked.length - 1 ? 'disabled' : ''}>${icon('chevronDown')}</button>
        ` : ''}
        <button class="automation-flow-remove" type="button" data-action="automation-builder-remove-action" data-scope="${esc(scope)}" data-index="${Number(index) || 0}" title="移除任务">${icon('x')}</button>
      </span>
    </div>
  `;
}

function automationBuilderPrimaryCard(primary) {
  if (!primary) {
    return `
      <button class="automation-flow-card automation-flow-add" type="button" data-action="automation-builder-choose-primary">
        <span class="automation-flow-add-icon green">${icon('plus')}</span>
        <span class="automation-flow-copy">
          <strong>选择要执行的任务</strong>
          <span>整理 / STRM / 延迟 / Emby 刷库</span>
        </span>
      </button>
    `;
  }
  return automationBuilderActionCard(primary, 'primary', 0, false);
}

function automationBuilderLinkedCards(builder) {
  const cards = builder.linked.map((action, index) => automationBuilderActionCard(action, 'linked', index, builder.sortMode));
  cards.push(`
    <button class="automation-flow-card automation-flow-add" type="button" data-action="automation-builder-choose-linked">
      <span class="automation-flow-add-icon green">${icon('plus')}</span>
      <span class="automation-flow-copy">
        <strong>添加联动动作</strong>
        <span>这一步可以不添加，需要时再串联后续任务</span>
      </span>
    </button>
  `);
  return cards.join('');
}

function automationBuilderPreviewSteps(builder) {
  const steps = [];
  if (builder.trigger) {
    steps.push({ title: automationTriggerText(builder.trigger), subtitle: '触发联动' });
  } else {
    steps.push({ title: '未选择触发条件', subtitle: '触发联动', missing: true });
  }
  if (builder.primary) {
    steps.push({ title: automationActionTitle(builder.primary), subtitle: '就执行' });
  } else {
    steps.push({ title: '未选择主任务', subtitle: '就执行', missing: true });
  }
  for (const action of builder.linked) {
    steps.push({ title: automationActionTitle(action), subtitle: '上一步成功后' });
  }
  return steps.map((step, index) => `
    <div class="automation-builder-step ${step.missing ? 'is-missing' : ''}">
      <span class="automation-builder-step-num">${index + 1}</span>
      <div>
        <strong>${esc(step.title)}</strong>
        <span>${esc(step.subtitle)}</span>
      </div>
    </div>
  `).join('');
}

function renderAutomationBuilder() {
  const builder = state.automations.builder;
  if (!builder) return renderAutomations();
  const readiness = automationBuilderReadiness(builder);
  return `
    <div class="automation-builder-layout">
      <div class="automation-builder-main">
        <section class="automation-builder-section">
          <div class="automation-builder-heading"><strong>当</strong><span>满足触发条件时启动</span></div>
          ${automationBuilderTriggerCard(builder.trigger)}
        </section>
        <section class="automation-builder-section">
          <div class="automation-builder-heading"><strong>就执行</strong><span>某个任务</span></div>
          ${automationBuilderPrimaryCard(builder.primary)}
        </section>
        <section class="automation-builder-section">
          <div class="automation-builder-heading automation-builder-linked-heading">
            <div><strong>联动执行</strong><span>可选，可添加多个执行任务</span></div>
            ${builder.linked.length > 1 ? `<button class="button sm" type="button" data-action="automation-builder-sort">${icon('list')}${builder.sortMode ? '完成排序' : '排序'}</button>` : ''}
          </div>
          <div class="automation-builder-linked-list">${automationBuilderLinkedCards(builder)}</div>
          ${builder.sortMode ? '<p class="automation-builder-hint">使用上下箭头调整联动任务的执行顺序</p>' : ''}
        </section>
        <div class="automation-builder-save">
          <input class="input" id="automation-builder-name" data-builder-name value="${esc(builder.name || '')}" maxlength="80" placeholder="填写联动名称并保存" autocomplete="off" />
          <button class="button primary" type="button" data-action="automation-builder-save">${icon('check')}保存</button>
        </div>
      </div>
      <aside class="automation-builder-preview">
        <div class="automation-builder-preview-head">
          <strong>流程预览</strong>
          <button class="button sm" type="button" data-action="automation-builder-back">${icon('chevronLeft')}返回列表</button>
        </div>
        <div class="automation-builder-steps">${automationBuilderPreviewSteps(builder)}</div>
        <div class="automation-builder-status ${readiness.ok ? 'ok' : 'warn'}" id="automation-builder-status">${icon(readiness.ok ? 'checkCircle' : 'info')}<span>${esc(readiness.text)}</span></div>
      </aside>
    </div>
  `;
}

async function saveAutomationBuilder(button) {
  const builder = state.automations.builder;
  if (!builder) return;
  const nameInput = $('#automation-builder-name');
  if (nameInput) builder.name = nameInput.value.trim();
  if (!builder.name) throw new Error('请填写联动名称');
  if (!builder.trigger) throw new Error('请选择触发条件');
  if (!builder.primary) throw new Error('请选择要执行的任务');
  const actions = [builder.primary, ...builder.linked].map(cloneAutomationAction);
  if (actions.some((action) => !action.type)) throw new Error('存在未选择类型的任务');
  setButtonLoading(button, true);
  const body = {
    name: builder.name,
    enabled: builder.enabled !== false,
    trigger: builder.trigger,
    actions,
  };
  try {
    await api(builder.id ? `/api/automations/${builder.id}` : '/api/automations', {
      method: builder.id ? 'PUT' : 'POST',
      body,
    });
    state.automations.builder = null;
    await loadAutomations();
    await renderRoute(false);
    toast(builder.id ? '自动联动已更新' : '自动联动已创建', 'success');
  } catch (error) {
    setButtonLoading(button, false);
    throw error;
  }
}

function closeAutomationBuilder() {
  state.automations.builder = null;
  renderRoute(false);
}

function openAutomationTriggerEditor() {
  const builder = state.automations.builder;
  if (!builder) return;
  const trigger = builder.trigger || {
    type: 'daily',
    time: '03:00',
    weekdays: [1],
    intervalMinutes: 1440,
  };
  const weekdays = Array.isArray(trigger.weekdays) && trigger.weekdays.length > 0 ? trigger.weekdays : [1];
  const dialog = createDialog({
    className: 'modal automation-trigger-modal',
    backdropClose: false,
    html: `
      <form class="automation-trigger-form">
        ${modalHeader({
          eyebrow: 'TRIGGER',
          title: '设置触发条件',
          description: '选择每天、每周、固定间隔，或离线下载完成后启动。',
        })}
        <div class="modal-body">
          <div class="automation-trigger-grid">
            <label class="field">
              <span>触发方式</span>
              <select class="select" id="automation-trigger-type">
                <option value="daily" ${trigger.type === 'daily' ? 'selected' : ''}>每天定时</option>
                <option value="weekly" ${trigger.type === 'weekly' ? 'selected' : ''}>每周定时</option>
                <option value="interval" ${trigger.type === 'interval' ? 'selected' : ''}>固定间隔</option>
                <option value="offline_complete" ${trigger.type === 'offline_complete' ? 'selected' : ''}>离线下载完成</option>
              </select>
            </label>
            <div class="automation-trigger-field" id="automation-trigger-time-group">
              <label class="field">
                <span>时间</span>
                <input class="input" type="time" id="automation-trigger-time" value="${esc(trigger.time || '03:00')}" />
              </label>
            </div>
            <div class="automation-trigger-field" id="automation-trigger-weekday-group">
              <span class="field-label">星期</span>
              <div class="weekday-picker">
                ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((label, index) => `
                  <label class="weekday-chip"><input type="checkbox" value="${index}" ${weekdays.includes(index) ? 'checked' : ''} data-automation-weekday />${label}</label>
                `).join('')}
              </div>
            </div>
            <div class="automation-trigger-field" id="automation-trigger-interval-group">
              <label class="field">
                <span>间隔（分钟）</span>
                <input class="input" type="number" min="5" max="10080" step="1" id="automation-trigger-interval" value="${esc(trigger.intervalMinutes ?? 1440)}" />
              </label>
            </div>
            <div class="automation-trigger-offline" id="automation-trigger-offline-group">
              <span>任一网盘离线下载任务完成时触发。首次运行会先记录当前已完成的离线任务作为基线，不会补触发旧任务；同一轮询批次内完成的任务会合并为一次触发。</span>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit">${icon('check')}保存触发条件</button>
        </div>
      </form>
    `,
  });
  dialog.querySelector('#automation-trigger-type').addEventListener('change', () => syncAutomationTriggerFields(dialog));
  syncAutomationTriggerFields(dialog);
  dialog.querySelector('.automation-trigger-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const next = automationDraftTriggerFromDialog(dialog);
    if (!next.type) {
      toast('请选择触发方式', 'error');
      return;
    }
    builder.trigger = next;
    dialog._smartClose();
    renderRoute(false);
  });
}

function openAutomationActionPicker(scope) {
  const builder = state.automations.builder;
  if (!builder) return;
  const primary = scope === 'primary';
  const groups = AUTOMATION_ACTION_GROUPS.map((group) => `
    <div class="automation-picker-group">
      <div class="automation-picker-label">${esc(group.label)}</div>
      <div class="automation-picker-list">
        ${group.types.map((type) => {
          const meta = AUTOMATION_ACTION_CATALOG[type];
          return `
            <button class="automation-picker-item" type="button" data-action="automation-builder-pick-type" data-scope="${esc(scope)}" data-type="${esc(type)}">
              <span class="automation-flow-icon ${esc(meta.tone)}">${icon(meta.icon)}</span>
              <span class="automation-picker-copy"><strong>${esc(meta.title)}</strong><span>${esc(meta.description)}</span></span>
              <span class="automation-flow-chevron">${icon('chevronRight')}</span>
            </button>
          `;
        }).join('')}
      </div>
    </div>
  `).join('');
  createDialog({
    className: 'modal automation-picker-modal',
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: primary ? 'PRIMARY TASK' : 'LINKED TASK',
        title: primary ? '选择要执行的任务' : '添加联动动作',
        description: primary ? '选择一个主任务，后面可以继续串联多个联动任务。' : '选择需要串联的后续任务。',
      })}
      <div class="modal-body">
        <div class="automation-picker-groups">${groups}</div>
      </div>
      <div class="modal-foot">
        <button class="button" type="button" data-action="close-modal">取消</button>
      </div>
    `,
  });
}

function automationActionSettingsFields(action) {
  if (action.type === 'strm_sync') {
    return `
      <label class="field">
        <span>媒体库</span>
        <select class="select" id="automation-action-library">${automationLibraryOptions(action.libraryId)}</select>
      </label>
      <label class="field">
        <span>扫描方式</span>
        <select class="select" id="automation-action-scan-mode">
          <option value="update" ${action.scanMode !== 'rebuild' ? 'selected' : ''}>更新（增量）</option>
          <option value="rebuild" ${action.scanMode === 'rebuild' ? 'selected' : ''}>重建（全部重写）</option>
        </select>
        <span class="field-hint">自动联动运行时以此设置为准，不跟随媒体库里的扫描方式。</span>
      </label>
    `;
  }
  if (action.type === 'poster_scrape') {
    return `
      <label class="field">
        <span>媒体库</span>
        <select class="select" id="automation-action-library">${automationLibraryOptions(action.libraryId)}</select>
      </label>
      <label class="field">
        <span>写入策略</span>
        <select class="select" id="automation-action-write-mode">
          <option value="fill" ${action.writeMode !== 'overwrite' ? 'selected' : ''}>补缺</option>
          <option value="overwrite" ${action.writeMode === 'overwrite' ? 'selected' : ''}>覆盖</option>
        </select>
        <span class="field-hint">自动联动运行时以此设置为准，不跟随海报墙刮削设置。</span>
      </label>
    `;
  }
  if (action.type === 'emby_refresh') {
    return `
      <label class="field">
        <span>刷库范围</span>
        <select class="select" id="automation-action-emby-mode">
          <option value="global" ${action.embyMode !== 'library' ? 'selected' : ''}>全局刷库</option>
          <option value="library" ${action.embyMode === 'library' ? 'selected' : ''}>指定 Emby 媒体库</option>
        </select>
      </label>
      <div id="automation-action-emby-group" ${action.embyMode === 'library' ? '' : 'hidden'}>
        <label class="field">
          <span>Emby 媒体库</span>
          <select class="select" id="automation-action-emby-library">${automationEmbyOptions(action.embyLibraryId, action.embyLibraryName)}</select>
        </label>
      </div>
    `;
  }
  if (action.type === 'organize_refresh' || action.type === 'organize_run') {
    return `
      <label class="field">
        <span>整理目录</span>
        <select class="select" id="automation-action-organize">${automationTargetOptions(action.organizeTargetId)}</select>
      </label>
    `;
  }
  if (action.type === 'delay') {
    return `
      <label class="field">
        <span>延迟秒数</span>
        <input class="input" id="automation-action-seconds" type="number" min="1" max="86400" step="1" value="${esc(action.seconds || 10)}" />
      </label>
    `;
  }
  return '';
}

function openAutomationActionSettings(scope, index) {
  const builder = state.automations.builder;
  if (!builder) return;
  const action = scope === 'primary' ? builder.primary : builder.linked[Number(index)];
  if (!action) return;
  const meta = AUTOMATION_ACTION_CATALOG[action.type] || AUTOMATION_ACTION_CATALOG.strm_sync;
  const dialog = createDialog({
    className: 'modal automation-action-settings-modal',
    backdropClose: false,
    html: `
      <form class="automation-action-form">
        ${modalHeader({
          eyebrow: scope === 'primary' ? 'PRIMARY TASK' : 'LINKED TASK',
          title: automationActionTitle(action),
          description: automationActionDescription(action),
        })}
        <div class="modal-body">
          <div class="automation-action-settings-head">
            <span class="automation-flow-icon ${esc(meta.tone)}">${icon(meta.icon)}</span>
            <div><strong>${esc(meta.title)}</strong><span>${esc(action.type === 'delay' ? '等待指定秒数后继续下一步' : '配置这个任务要处理的对象')}</span></div>
          </div>
          <div class="automation-action-settings-fields">${automationActionSettingsFields(action)}</div>
        </div>
        <div class="modal-foot">
          <span class="foot-note">任务类型如需更换，请返回后移除该任务再重新添加。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit">${icon('check')}保存任务</button>
        </div>
      </form>
    `,
  });
  const embyMode = dialog.querySelector('#automation-action-emby-mode');
  const syncEmby = () => {
    const group = dialog.querySelector('#automation-action-emby-group');
    if (group) group.hidden = embyMode?.value !== 'library';
  };
  if (embyMode) {
    embyMode.addEventListener('change', syncEmby);
    syncEmby();
  }
  dialog.querySelector('.automation-action-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const next = cloneAutomationAction(action);
    if (action.type === 'strm_sync' || action.type === 'poster_scrape') {
      next.libraryId = dialog.querySelector('#automation-action-library')?.value || '';
      if (action.type === 'strm_sync') {
        next.scanMode = dialog.querySelector('#automation-action-scan-mode')?.value === 'rebuild' ? 'rebuild' : 'update';
      } else {
        next.writeMode = dialog.querySelector('#automation-action-write-mode')?.value === 'overwrite' ? 'overwrite' : 'fill';
      }
    } else if (action.type === 'emby_refresh') {
      next.embyMode = embyMode?.value === 'library' ? 'library' : 'global';
      const select = dialog.querySelector('#automation-action-emby-library');
      next.embyLibraryId = select?.value || '';
      next.embyLibraryName = select?.selectedOptions?.[0]?.textContent?.trim() || '';
      if (next.embyMode === 'library' && !next.embyLibraryId) {
        toast('请选择要刷新的 Emby 媒体库', 'error');
        return;
      }
    } else if (action.type === 'organize_refresh' || action.type === 'organize_run') {
      next.organizeTargetId = dialog.querySelector('#automation-action-organize')?.value || '';
    } else if (action.type === 'delay') {
      next.seconds = Number(dialog.querySelector('#automation-action-seconds')?.value);
      if (!Number.isFinite(next.seconds) || next.seconds < 1 || next.seconds > 86400) {
        toast('延迟秒数需在 1 到 86400 之间', 'error');
        return;
      }
    }
    if (scope === 'primary') builder.primary = next;
    else builder.linked[Number(index)] = next;
    dialog._smartClose();
    renderRoute(false);
  });
}

function automationLibraryOptions(selected) {
  const libraries = state.overview?.libraries || [];
  const hasSelected = Boolean(selected) && libraries.some((library) => library.id === selected);
  return [
    `<option value="" ${selected ? '' : 'selected'}>全部媒体库</option>`,
    ...libraries.map((library) => `<option value="${esc(library.id)}" ${library.id === selected ? 'selected' : ''}>${esc(library.name)}</option>`),
    ...(selected && !hasSelected ? [`<option value="${esc(selected)}" selected>已不存在的媒体库</option>`] : []),
  ].join('');
}

function automationTargetOptions(selected) {
  const targets = state.organize.targets || [];
  const hasSelected = Boolean(selected) && targets.some((target) => target.id === selected);
  return [
    `<option value="" ${selected ? '' : 'selected'}>全部整理目录</option>`,
    ...targets.map((target) => `<option value="${esc(target.id)}" ${target.id === selected ? 'selected' : ''}>${esc(target.name)}</option>`),
    ...(selected && !hasSelected ? [`<option value="${esc(selected)}" selected>已不存在的整理目录</option>`] : []),
  ].join('');
}

function automationEmbyOptions(selected, selectedName = '') {
  const libraries = state.automations.embyLibraries || [];
  let options = libraries.map((library) => `<option value="${esc(library.id)}" ${library.id === selected ? 'selected' : ''}>${esc(library.name)}</option>`).join('');
  if (selected && !libraries.some((library) => library.id === selected)) {
    options = `<option value="${esc(selected)}" selected>${esc(selectedName || selected)}</option>${options}`;
  }
  if (!options) return '<option value="">未读取到 Emby 媒体库</option>';
  return options;
}

function automationActionEditorHtml(action, { primary = false } = {}) {
  const type = action?.type || '';
  return `
    <div class="automation-action-card ${type ? '' : 'is-empty'}" data-automation-action data-primary="${primary ? 'true' : 'false'}">
      <div class="automation-action-head">
        <span class="automation-action-label">${primary ? '主任务' : '联动任务'}</span>
        ${primary ? '' : `<button class="button sm danger-ghost" type="button" data-action="automation-remove-action">${icon('trash')}移除</button>`}
      </div>
      <div class="automation-action-row">
        <label class="field">
          <span>任务类型</span>
          <select class="select" data-auto-action-type>
            <option value="" ${type ? '' : 'selected'}>请选择任务类型</option>
            <optgroup label="媒体库">
              <option value="strm_sync" ${type === 'strm_sync' ? 'selected' : ''}>执行 STRM 同步</option>
              <option value="poster_scrape" ${type === 'poster_scrape' ? 'selected' : ''}>刮削本地 STRM 元数据</option>
              <option value="emby_refresh" ${type === 'emby_refresh' ? 'selected' : ''}>Emby 刷库</option>
            </optgroup>
            <optgroup label="文件整理">
              <option value="organize_refresh" ${type === 'organize_refresh' ? 'selected' : ''}>刷新整理目录（只扫描）</option>
              <option value="organize_run" ${type === 'organize_run' ? 'selected' : ''}>执行整理任务</option>
            </optgroup>
            <optgroup label="其他">
              <option value="delay" ${type === 'delay' ? 'selected' : ''}>延时</option>
            </optgroup>
          </select>
        </label>
        <div class="automation-action-field" data-auto-field="library" ${['strm_sync', 'poster_scrape'].includes(type) ? '' : 'hidden'}>
          <label class="field">
            <span>媒体库</span>
            <select class="select" data-auto-action-library>${automationLibraryOptions(action?.libraryId || '')}</select>
          </label>
        </div>
        <div class="automation-action-field" data-auto-field="organize" ${['organize_refresh', 'organize_run'].includes(type) ? '' : 'hidden'}>
          <label class="field">
            <span>整理目录</span>
            <select class="select" data-auto-action-organize>${automationTargetOptions(action?.organizeTargetId || '')}</select>
          </label>
        </div>
        <div class="automation-action-field" data-auto-field="delay" ${type === 'delay' ? '' : 'hidden'}>
          <label class="field">
            <span>延时（秒）</span>
            <input class="input" type="number" min="1" max="86400" step="1" value="${esc(action?.seconds ?? 10)}" data-auto-action-seconds />
          </label>
        </div>
      </div>
      <div class="automation-action-field automation-action-emby" data-auto-field="emby" ${type === 'emby_refresh' ? '' : 'hidden'}>
        <div class="automation-action-row">
          <label class="field">
            <span>刷库范围</span>
            <select class="select" data-auto-action-emby-mode>
              <option value="global" ${action?.embyMode !== 'library' ? 'selected' : ''}>全局刷库</option>
              <option value="library" ${action?.embyMode === 'library' ? 'selected' : ''}>指定 Emby 媒体库</option>
            </select>
          </label>
          <div data-auto-emby-library-group ${action?.embyMode === 'library' ? '' : 'hidden'}>
            <label class="field">
              <span>Emby 媒体库</span>
              <select class="select" data-auto-action-emby-library>${automationEmbyOptions(action?.embyLibraryId || '', action?.embyLibraryName || '')}</select>
            </label>
          </div>
        </div>
      </div>
    </div>
  `;
}

function syncAutomationActionCard(card) {
  if (!card) return;
  const type = card.querySelector('[data-auto-action-type]')?.value || '';
  for (const field of card.querySelectorAll('[data-auto-field]')) {
    const name = field.dataset.autoField;
    const visible = (name === 'library' && ['strm_sync', 'poster_scrape'].includes(type))
      || (name === 'organize' && ['organize_refresh', 'organize_run'].includes(type))
      || (name === 'delay' && type === 'delay')
      || (name === 'emby' && type === 'emby_refresh');
    field.hidden = !visible;
  }
  const mode = card.querySelector('[data-auto-action-emby-mode]')?.value || 'global';
  const embyGroup = card.querySelector('[data-auto-emby-library-group]');
  if (embyGroup) embyGroup.hidden = mode !== 'library';
  card.classList.toggle('is-empty', !type);
}

function syncAutomationTriggerFields(dialog) {
  const type = dialog.querySelector('#automation-trigger-type')?.value || '';
  dialog.querySelector('#automation-trigger-time-group').hidden = !['daily', 'weekly'].includes(type);
  dialog.querySelector('#automation-trigger-weekday-group').hidden = type !== 'weekly';
  dialog.querySelector('#automation-trigger-interval-group').hidden = type !== 'interval';
  dialog.querySelector('#automation-trigger-offline-group').hidden = type !== 'offline_complete';
}

function automationDraftActionFromCard(card) {
  const embySelect = card.querySelector('[data-auto-action-emby-library]');
  return {
    type: card.querySelector('[data-auto-action-type]')?.value || '',
    libraryId: card.querySelector('[data-auto-action-library]')?.value || '',
    organizeTargetId: card.querySelector('[data-auto-action-organize]')?.value || '',
    embyMode: card.querySelector('[data-auto-action-emby-mode]')?.value || 'global',
    embyLibraryId: card.querySelector('[data-auto-action-emby-library]')?.value || '',
    embyLibraryName: embySelect?.selectedOptions?.[0]?.textContent?.trim() || '',
    seconds: Number(card.querySelector('[data-auto-action-seconds]')?.value) || 10,
  };
}

function automationDraftTriggerFromDialog(dialog) {
  const type = dialog.querySelector('#automation-trigger-type')?.value || '';
  if (!type) return { type: '' };
  const trigger = { type };
  if (type !== 'offline_complete') {
    trigger.time = dialog.querySelector('#automation-trigger-time')?.value || '03:00';
    trigger.intervalMinutes = Number(dialog.querySelector('#automation-trigger-interval')?.value) || 1440;
    const checked = $$('[data-automation-weekday]:checked', dialog).map((input) => Number(input.value));
    trigger.weekdays = checked.length > 0 ? checked : [1];
  }
  return trigger;
}

function updateAutomationFlowPreview(dialog) {
  const preview = dialog.querySelector('#automation-flow-preview');
  if (!preview) return;
  const trigger = automationDraftTriggerFromDialog(dialog);
  const actions = $$('[data-automation-action]', dialog).map((card) => automationActionText(automationDraftActionFromCard(card)));
  preview.textContent = `流程：${automationTriggerText(trigger)}${actions.length ? ` → ${actions.join(' → ')}` : ''}`;
}

function addAutomationLinkedAction(dialog) {
  const container = dialog.querySelector('#automation-linked-actions');
  if (!container) return;
  container.insertAdjacentHTML('beforeend', automationActionEditorHtml({
    type: '',
    embyMode: 'global',
    seconds: 10,
  }, { primary: false }));
  hydrate(container);
  syncAutomationActionCard(container.lastElementChild);
  updateAutomationFlowPreview(dialog);
}

function openAutomationModal(automation = null) {
  const trigger = automation?.trigger || {
    type: '',
    time: '03:00',
    weekdays: [1],
    intervalMinutes: 1440,
  };
  const actions = Array.isArray(automation?.actions) && automation.actions.length > 0
    ? automation.actions
    : [{ type: '' }];
  const primary = actions[0];
  const linked = actions.slice(1);
  const weekdays = Array.isArray(trigger.weekdays) && trigger.weekdays.length > 0 ? trigger.weekdays : [1];
  const dialog = createDialog({
    className: 'modal automation-modal',
    backdropClose: false,
    html: `
      <form class="automation-form">
        ${modalHeader({
          eyebrow: automation ? 'EDIT AUTOMATION' : 'NEW AUTOMATION',
          title: automation ? '编辑自动联动' : '新建自动联动',
          description: '配置触发条件，并按顺序安排要执行的任务。',
        })}
        <div class="modal-body">
          <div class="automation-basic-row">
            <label class="field automation-name-field">
              <span>联动名称</span>
              <input class="input" id="automation-name" value="${esc(automation?.name || '')}" maxlength="80" placeholder="例如：夜间整理并刷库" autocomplete="off" />
            </label>
            <div class="automation-enabled-field">
              <span>启用</span>
              <button class="switch ${automation?.enabled !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${automation?.enabled !== false}" data-action="toggle-switch" id="automation-enabled" title="关闭后仍可手动立即执行"></button>
            </div>
          </div>
          <div class="automation-section">
            <div class="automation-section-head"><strong>1 · 触发条件</strong><span>满足条件时启动整条联动</span></div>
            <div class="automation-trigger-grid">
              <label class="field">
                <span>触发方式</span>
                <select class="select" id="automation-trigger-type">
                  <option value="" ${trigger.type ? '' : 'selected'}>请选择触发方式</option>
                  <option value="daily" ${trigger.type === 'daily' ? 'selected' : ''}>每天定时</option>
                  <option value="weekly" ${trigger.type === 'weekly' ? 'selected' : ''}>每周定时</option>
                  <option value="interval" ${trigger.type === 'interval' ? 'selected' : ''}>固定间隔</option>
                  <option value="offline_complete" ${trigger.type === 'offline_complete' ? 'selected' : ''}>离线下载完成</option>
                </select>
              </label>
              <div class="automation-trigger-field" id="automation-trigger-time-group" ${['daily', 'weekly'].includes(trigger.type) ? '' : 'hidden'}>
                <label class="field">
                  <span>时间</span>
                  <input class="input" type="time" id="automation-trigger-time" value="${esc(trigger.time || '03:00')}" />
                </label>
              </div>
              <div class="automation-trigger-field" id="automation-trigger-weekday-group" ${trigger.type === 'weekly' ? '' : 'hidden'}>
                <span class="field-label">星期</span>
                <div class="weekday-picker">
                  ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((label, index) => `
                    <label class="weekday-chip"><input type="checkbox" value="${index}" ${weekdays.includes(index) ? 'checked' : ''} data-automation-weekday />${label}</label>
                  `).join('')}
                </div>
              </div>
              <div class="automation-trigger-field" id="automation-trigger-interval-group" ${trigger.type === 'interval' ? '' : 'hidden'}>
                <label class="field">
                  <span>间隔（分钟）</span>
                  <input class="input" type="number" min="5" max="10080" step="1" id="automation-trigger-interval" value="${esc(trigger.intervalMinutes ?? 1440)}" />
                </label>
              </div>
              <div class="automation-trigger-offline" id="automation-trigger-offline-group" ${trigger.type === 'offline_complete' ? '' : 'hidden'}>
                <span>任一网盘离线下载任务完成时触发。首次运行会先记录当前已完成的离线任务作为基线，不会补触发旧任务；同一轮询批次内完成的任务会合并为一次触发。</span>
              </div>
            </div>
          </div>
          <div class="automation-section">
            <div class="automation-section-head"><strong>2 · 执行任务</strong><span>只执行下面列出的任务，按顺序等待完成</span></div>
            <div id="automation-actions">
              ${automationActionEditorHtml(primary, { primary: true })}
            </div>
            <div class="automation-linked-head">
              <div><strong>联动执行 <em>可选</em></strong><span>可添加多个，按添加顺序执行</span></div>
              <button class="button sm" type="button" data-action="automation-add-action">${icon('plus')}添加联动任务</button>
            </div>
            <div class="automation-linked-actions" id="automation-linked-actions">
              ${linked.map((action) => automationActionEditorHtml(action, { primary: false })).join('')}
            </div>
          </div>
        </div>
        <div class="automation-flow-preview" id="automation-flow-preview"></div>
        <div class="modal-foot">
          <span class="foot-note">未选择任务类型时不会保存；不会自动执行列表之外的任务。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit">${icon('check')}保存联动</button>
        </div>
      </form>
    `,
  });
  const triggerType = dialog.querySelector('#automation-trigger-type');
  triggerType.addEventListener('change', () => {
    syncAutomationTriggerFields(dialog);
    updateAutomationFlowPreview(dialog);
  });
  syncAutomationTriggerFields(dialog);
  dialog.addEventListener('change', (event) => {
    if (event.target.matches('[data-auto-action-type], [data-auto-action-emby-mode]')) {
      syncAutomationActionCard(event.target.closest('[data-automation-action]'));
    }
    updateAutomationFlowPreview(dialog);
  });
  for (const card of dialog.querySelectorAll('[data-automation-action]')) syncAutomationActionCard(card);
  updateAutomationFlowPreview(dialog);
  dialog.querySelector('.automation-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const submit = dialog.querySelector('button[type="submit"]');
    try {
      const trigger = automationDraftTriggerFromDialog(dialog);
      if (!trigger.type) throw new Error('请选择触发方式');
      const actionCards = $$('[data-automation-action]', dialog);
      const bodyActions = actionCards.map((card) => {
        const action = automationDraftActionFromCard(card);
        if (!action.type) throw new Error('请选择任务类型');
        if (action.type === 'emby_refresh' && action.embyMode === 'library' && !action.embyLibraryId) {
          throw new Error('请选择要刷新的 Emby 媒体库');
        }
        if (action.type === 'delay' && (!Number.isFinite(action.seconds) || action.seconds < 1 || action.seconds > 86400)) {
          throw new Error('延时秒数需在 1 到 86400 之间');
        }
        return action;
      });
      const name = dialog.querySelector('#automation-name').value.trim();
      if (!name) throw new Error('请填写自动联动名称');
      if (bodyActions.length === 0) throw new Error('请至少添加一个执行任务');
      setButtonLoading(submit, true);
      const body = {
        name,
        enabled: dialog.querySelector('#automation-enabled').getAttribute('aria-checked') === 'true',
        trigger,
        actions: bodyActions,
      };
      await api(automation ? `/api/automations/${automation.id}` : '/api/automations', {
        method: automation ? 'PUT' : 'POST',
        body,
      });
      dialog._smartClose();
      await loadAutomations();
      await renderRoute(false);
      toast(automation ? '自动联动已更新' : '自动联动已创建', 'success');
    } catch (error) {
      toast(error.message, 'error', 6000);
      setButtonLoading(submit, false);
    }
  });
}

function renderOrganize() {
  const organize = state.organize;
  const settings = state.settingsData?.settings || {};
  const connected = hasConnectedAccount();
  const plan = organize.plan;
  const result = organize.result;
  if (!connected) {
    return `
      <div class="page-intro"><div><h2>目录整理</h2><p>识别影片信息，规范化网盘上的文件夹和视频文件名。</p></div></div>
      <div class="panel">${emptyState({
        title: '先连接网盘账号',
        description: '整理功能会直接读取和修改网盘文件，需要有效的登录状态。',
        iconName: 'sparkles',
        action: `<div class="empty-actions"><button class="button primary" type="button" data-action="add-account">${icon('plus')}添加 115</button><button class="button" type="button" data-action="add-account-123">${icon('plus')}添加 123 云盘</button><button class="button" type="button" data-action="add-account-guangya">${icon('plus')}添加光鸭云盘</button></div>`,
      })}</div>
    `;
  }

  const operations = plan?.operations || [];
  const rows = operations.map((op) => {
    const badge = op.source === 'ai' ? 'AI' : op.source === 'tmdb' ? 'TMDB' : '本地';
    const badgeClass = op.source === 'ai' ? 'ai' : op.source === 'tmdb' ? 'tmdb' : 'local';
    const series = op.kind === 'series';
    const deleting = op.kind === 'delete';
    const seasons = series
      ? [...new Set(op.episodes.map((episode) => episode.season))].sort((a, b) => a - b)
      : [];
    const sourceKind = deleting
      ? '文件夹 · 无视频，将删除'
      : series
        ? `剧集 · ${op.episodes.length} 集`
        : op.kind === 'folder' ? '文件夹' : '根目录视频';
    const targetDetail = deleting
      ? '直接删除（进入网盘回收站）'
      : series
        ? `${seasons.map((season) => `Season ${String(season).padStart(2, '0')}`).join(' / ')} · 共 ${op.episodes.length} 集`
        : op.targetFile || '内部视频按扩展名重命名';
    return `
      <tr>
        <td><input class="row-check" type="checkbox" data-organize-check data-id="${esc(op.id)}" checked /></td>
        <td>
          <div class="organize-source">
            <span class="file-icon ${op.kind === 'folder' || series || deleting ? 'folder' : 'video'}">${icon(op.kind === 'folder' || series || deleting ? 'folder' : 'film')}</span>
            <div><strong>${esc(op.sourceName)}</strong><span>${sourceKind}</span></div>
          </div>
        </td>
        <td><span class="recognize-badge ${badgeClass}">${badge}</span></td>
        <td>
          <div class="organize-target-name">${esc(op.targetFolder)}</div>
          <div class="organize-target-file">${esc(targetDetail)}</div>
        </td>
      </tr>
    `;
  }).join('');

  return `
    <div class="page-intro">
      <div>
        <h2>目录整理</h2>
        <p>每个目录独立保存和定时。点击「立即运行」会直接开始整理，日志和待识别条目会显示在该目录卡片上。</p>
      </div>
    </div>

    <div class="organize-tabs" role="tablist">
      ${[['targets', '整理目录', 'sparkles'], ['settings', '整理设置', 'settings']].map(([value, label, iconName]) => `
        <button class="organize-tab ${organize.tab === value ? 'active' : ''}" type="button" role="tab" aria-selected="${organize.tab === value}" data-action="organize-tab" data-tab="${value}">${icon(iconName)}${label}</button>
      `).join('')}
    </div>

    <div class="organize-tab-content" ${organize.tab !== 'targets' ? 'hidden' : ''}>

    <section class="panel organize-targets-panel">
      <div class="panel-head">
        <div><h3>定时整理目录</h3><p>每个目录独立设置时间，保存后常驻，可随时删除</p></div>
        <div class="organize-plan-actions">
          <button class="button sm" type="button" data-action="refresh-organize-targets">${icon('refresh')}刷新状态</button>
          <button class="button sm primary" type="button" data-action="add-organize-target">${icon('plus')}添加目录</button>
        </div>
      </div>
      <div class="target-list">
        ${organize.targets.length
          ? organize.targets.map(organizeTargetCard).join('')
          : `<div class="proxy-empty">${icon('clock')}<span>还没有定时整理目录。添加后可以按每天、每周或间隔自动执行。</span></div>`}
      </div>
    </section>

    <div class="organize-warning danger">${icon('alert')}<span>整理会直接修改网盘上的目录和文件名，<strong>不可撤销</strong>。请确保没有其他客户端正在同时操作同一网盘账号；日志和待识别条目会保存在对应目录卡片上。</span></div>
    </div>

    ${organize.tab === 'settings' ? renderOrganizeSettings() : ''}
  `;
}

function renderOrganizeSettings() {
  const settings = state.settingsData?.settings || {};
  const builtinPrefixes = Array.isArray(settings.builtinAvPrefixes) ? settings.builtinAvPrefixes : [];
  return `
    <section class="panel organize-settings-panel">
      <div class="panel-head">
        <div><h3>整理设置</h3><p>TMDB 识别、AI 兜底、代理和网盘写操作间隔</p></div>
      </div>
      <form id="organize-settings-form">
        <div class="settings-card-body">
          <div class="form-grid">
            <div class="field span-2">
              <label for="org-tmdb-api-key">TMDB API Key</label>
              <input class="input" id="org-tmdb-api-key" value="${esc(settings.tmdbApiKey)}" placeholder="在 TMDB 设置 → API 中获取 v3 API Key" autocomplete="off" />
              <span class="field-hint">用于搜索影片并生成 <span class="mono">{tmdb-ID}</span>。没有 Key 时只能处理文件名里已经带 TMDB ID 的条目。</span>
            </div>
            <div class="field">
              <label for="org-omdb-api-key">OMDb API Key（IMDb 评分）</label>
              <input class="input" id="org-omdb-api-key" value="${esc(settings.omdbApiKey || '')}" placeholder="可选；在 omdbapi.com 免费申请" autocomplete="off" />
              <span class="field-hint">用于在海报墙卡片补全 IMDb 评分；不填时只显示本地 NFO 中已有的 IMDb 评分。</span>
            </div>
            <div class="field">
              <label for="org-tmdb-language">搜索语言</label>
              <select class="select" id="org-tmdb-language">
                ${[['zh-CN', '简体中文'], ['zh-TW', '繁体中文'], ['en-US', 'English'], ['ja-JP', '日本語']].map(([value, label]) => `<option value="${value}" ${settings.tmdbLanguage === value ? 'selected' : ''}>${label}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="org-tmdb-request-interval">TMDB 请求间隔（毫秒）</label>
              <input class="input" id="org-tmdb-request-interval" type="number" min="0" max="10000" step="50" value="${esc(settings.tmdbRequestIntervalMs)}" />
            </div>
            <div class="field">
              <label for="org-tmdb-api-base">TMDB API 域名</label>
              <input class="input" id="org-tmdb-api-base" value="${esc(settings.tmdbApiBase)}" placeholder="https://api.themoviedb.org" autocomplete="off" />
            </div>
            <div class="field">
              <label for="org-tmdb-image-base">TMDB 图片域名</label>
              <input class="input" id="org-tmdb-image-base" value="${esc(settings.tmdbImageBase)}" placeholder="https://image.tmdb.org" autocomplete="off" />
              <span class="field-hint">当前目录整理不下载图片，此项为后续刮削预留。</span>
            </div>
          </div>

          <div style="margin-top:16px;padding:2px 14px;border:1px solid #e7eee8;border-radius:12px;background:#fbfcfb">
            <div class="switch-row">
              <div class="switch-row-copy"><strong>启用 TMDB 代理</strong><span>TMDB 无法直连时使用 HTTP 代理。</span></div>
              <button class="switch ${settings.tmdbProxyEnabled ? 'on' : ''}" type="button" role="switch" aria-checked="${settings.tmdbProxyEnabled}" data-action="toggle-switch" id="org-tmdb-proxy-enabled"></button>
            </div>
          </div>
          <div class="form-grid" style="margin-top:12px">
            <div class="field span-2">
              <label for="org-tmdb-proxy-url">代理地址</label>
              <input class="input" id="org-tmdb-proxy-url" value="${esc(settings.tmdbProxyUrl)}" placeholder="http://192.168.5.247:7890" autocomplete="off" />
              <span class="field-hint">目前支持 HTTP 代理，HTTPS 目标会通过 CONNECT 隧道访问。</span>
            </div>
            <div class="field">
              <label for="org-tmdb-proxy-username">代理用户名</label>
              <input class="input" id="org-tmdb-proxy-username" value="${esc(settings.tmdbProxyUsername)}" placeholder="可选" autocomplete="off" />
            </div>
            <div class="field">
              <label for="org-tmdb-proxy-password">代理密码</label>
              <input class="input" id="org-tmdb-proxy-password" value="${esc(settings.tmdbProxyPassword)}" placeholder="可选" autocomplete="off" />
            </div>
          </div>

          <div class="form-grid" style="margin-top:18px;padding-top:16px;border-top:1px solid #edf1ed">
            <div class="field">
              <label for="org-ai-base-url">AI 接口地址</label>
              <input class="input" id="org-ai-base-url" value="${esc(settings.aiBaseUrl)}" placeholder="https://api.openai.com/v1" autocomplete="off" />
              <span class="field-hint">兼容 OpenAI Chat Completions 的地址，也可以是本地 Ollama。</span>
            </div>
            <div class="field">
              <label for="org-ai-model">AI 模型</label>
              <input class="input" id="org-ai-model" value="${esc(settings.aiModel)}" placeholder="gpt-4o-mini" autocomplete="off" />
              <span class="field-hint">只有本地规则识别失败时才会调用 AI。</span>
            </div>
            <div class="field">
              <label for="org-ai-api-key">AI API Key</label>
              <input class="input" id="org-ai-api-key" value="${esc(settings.aiApiKey)}" placeholder="本地 Ollama 可留空" autocomplete="off" />
            </div>
            <div class="field">
              <label for="org-organize-interval">整理操作间隔（毫秒）</label>
              <input class="input" id="org-organize-interval" type="number" min="300" max="60000" step="100" value="${esc(settings.organizeIntervalMs)}" />
              <span class="field-hint">每次新建文件夹、重命名、移动之间等待。默认 1500，风控期建议 3000+。</span>
            </div>
            <div class="field">
              <label for="org-organize-scan-depth">整理扫描深度</label>
              <input class="input" id="org-organize-scan-depth" type="number" min="1" max="5" step="1" value="${esc(settings.organizeScanDepth || 3)}" />
              <span class="field-hint">扫描剧集 Season 子目录的层数。默认 3，可识别 剧集/Season 01/视频。</span>
            </div>
            <div class="field">
              <label for="org-ai-max-calls">单次扫描 AI 上限</label>
              <input class="input" id="org-ai-max-calls" type="number" min="0" max="100" step="1" value="${esc(settings.organizeAiMaxCalls ?? 8)}" />
              <span class="field-hint">本地规则失败时才调用；默认 8 次，0 表示本次扫描不自动调用 AI。待识别条目的「AI 识别」按钮不受此限制。</span>
            </div>
            <div class="field" style="grid-column:1/-1">
              <label for="org-av-prefixes">自定义番号前缀</label>
              <textarea class="textarea" id="org-av-prefixes" rows="4" placeholder="每行一个，例如：&#10;MYLABEL&#10;STARS&#10;JUR">${esc((settings.avPrefixes || []).join('\n'))}</textarea>
              <span class="field-hint">内置已包含 ${builtinPrefixes.length || 364} 个常用日本番号前缀（如 JUR、STARS、SSIS）；这里只需填额外的厂商或系列前缀，每行或逗号分隔。番号目录整理和海报墙 JAV 刮削都会使用。</span>
              ${builtinPrefixes.length ? `<details class="prefix-builtin">
                <summary>查看内置 ${builtinPrefixes.length} 个番号前缀</summary>
                <div class="prefix-builtin-list">${builtinPrefixes.map((prefix) => `<span class="prefix-chip">${esc(prefix)}</span>`).join('')}</div>
              </details>` : ''}
            </div>
          </div>
          <div class="account-actions">
            <button class="button sm" type="button" data-action="test-tmdb">${icon('wifi')}测试 TMDB 连接</button>
            <button class="button sm" type="button" data-action="test-ai">${icon('sparkles')}测试 AI 连接</button>
            <span class="field-hint">保存后再测试。</span>
          </div>
          <div class="pipeline-tip" style="margin-top:14px">${icon('alert')}<span>整理会直接修改网盘上的文件名和目录，不可撤销。请先在「整理目录」里临时扫描确认。</span></div>
        </div>
        <div class="save-bar">
          <p>修改后需要保存才会生效。</p>
          <div class="save-bar-actions">
            <button class="button primary" type="submit">${icon('check')}保存整理设置</button>
          </div>
        </div>
      </form>
    </section>
  `;
}

function renderLogs() {
  const logs = state.logs.items;
  const typeLabel = { sync: 'STRM', organize: '整理', posterwall: '刮削', system: '系统' };
  const levelLabel = { info: '信息', warn: '警告', error: '错误' };
  return `
    <div class="page-intro">
      <div><h2>运行日志</h2></div>
      <div class="intro-actions">
        <button class="button" type="button" data-action="refresh-logs">${icon('refresh')}刷新</button>
        <button class="button danger" type="button" data-action="clear-logs">${icon('trash')}清空日志</button>
      </div>
    </div>
    <section class="panel">
      <div class="panel-head">
        <div><h3>最近记录</h3><p>${logs.length} 条</p></div>
        <div class="task-filters log-filters">
          ${[['all', '全部'], ['organize', '目录整理'], ['sync', 'STRM 同步'], ['posterwall', '数据刮削'], ['system', '系统']].map(([value, label]) => `<button class="filter-btn ${state.logs.type === value ? 'active' : ''}" type="button" data-action="log-filter" data-filter="${value}">${label}</button>`).join('')}
        </div>
      </div>
      ${logs.length
        ? `<div class="log-list main-log-list">${logs.map((entry) => `
            <div class="log-row ${esc(entry.level)}">
              <span class="log-time mono">${esc(dateTime(entry.time))}</span>
              <span class="log-type ${esc(entry.type)}">${esc(typeLabel[entry.type] || entry.type)}</span>
              <span class="log-level ${esc(entry.level)}">${esc(levelLabel[entry.level] || entry.level)}</span>
              <div class="log-copy"><strong>${esc(entry.message)}</strong></div>
            </div>`).join('')}</div>`
        : emptyState({ title: '还没有日志', description: '同步媒体库、执行数据刮削或整理目录后，记录会显示在这里。', iconName: 'list' })}
    </section>
  `;
}

function renderShare() {
  const tab = state.share.tab === 'mount' ? 'mount' : 'webdav';
  const webdav = state.webdav || {};
  return `
    <div class="page-intro">
      <div>
        <h2>文件共享</h2>
        <p>把网盘以标准协议共享给 Emby、Infuse、Windows 或其他设备。WebDAV 为只读共享，不会复制文件。</p>
      </div>
    </div>
    <div class="share-tabs">
      <button class="share-tab ${tab === 'webdav' ? 'active' : ''}" type="button" data-action="share-tab" data-tab="webdav">${icon('cloud')}WebDAV</button>
      <button class="share-tab ${tab === 'mount' ? 'active' : ''}" type="button" data-action="share-tab" data-tab="mount">${icon('harddrive')}本地挂载</button>
    </div>
    ${tab === 'mount' ? renderMounts() : `
      <div class="share-grid">
        <section class="panel">
          <div class="panel-head">
            <div><h3>WebDAV 服务</h3><p>只读模式，支持 Range 拖动播放；每个网盘账号一个目录</p></div>
            <span class="proxy-state ${webdav.running ? 'success' : webdav.error ? 'failed' : ''}">${webdav.running ? '运行中' : webdav.enabled ? '未启动' : '已关闭'}</span>
          </div>
          <div class="panel-body">
            <div class="switch-row" style="padding:0 0 12px;border-bottom:1px solid #eef2ee">
              <div class="switch-row-copy"><strong>启用 WebDAV 服务</strong><span>默认监听容器 5211 端口，需要把 5211 映射到宿主机。</span></div>
              <button class="switch ${webdav.enabled ? 'on' : ''}" type="button" role="switch" aria-checked="${webdav.enabled === true}" data-action="toggle-switch" id="webdav-enabled"></button>
            </div>
            <div class="field" style="margin-top:14px">
              <label>WebDAV 地址</label>
              <div class="token-box">
                <code>${esc(webdav.address || `http://当前地址:5211/dav`)}</code>
                <button class="icon-button" type="button" data-action="copy-text" data-copy="${esc(webdav.address || '')}" title="复制地址">${icon('copy')}</button>
              </div>
              <span class="field-hint">Emby / Infuse / Windows 里添加 WebDAV 时填这个地址，认证使用下面的用户名和密码。</span>
            </div>
            <div class="form-grid" style="margin-top:14px">
              <div class="field">
                <label for="webdav-username">用户名</label>
                <input class="input" id="webdav-username" value="${esc(webdav.username || '')}" placeholder="smartpan" autocomplete="off" />
              </div>
              <div class="field">
                <label for="webdav-password">密码</label>
                <input class="input" id="webdav-password" type="password" value="" placeholder="${webdav.passwordSet ? '已设置，留空表示不修改' : '设置一个 WebDAV 密码'}" autocomplete="new-password" />
                <span class="field-hint">${webdav.passwordSet ? '密码已保存；只有填写新值才会修改。' : '启用前必须设置密码。'}</span>
              </div>
            </div>
            ${webdav.error ? `<div class="proxy-error" style="margin-top:10px">${esc(webdav.error)}</div>` : ''}
            <div class="account-actions" style="margin-top:14px">
              <button class="button primary" type="button" data-action="save-webdav">${icon('check')}保存并应用</button>
              <button class="button" type="button" data-action="restart-webdav">${icon('refresh')}重启服务</button>
            </div>
            <div style="margin-top:16px">
              <span class="field-label">共享的账号目录</span>
              <div class="webdav-account-list">
                ${(webdav.accounts || []).length
                  ? webdav.accounts.map((item) => `<div class="webdav-account"><span>${icon('cloud')}${esc(item.name)}</span><code>${esc((webdav.address || '').replace(/\/$/, ''))}/${esc(item.name)}/</code></div>`).join('')
                  : '<div class="proxy-empty">还没有网盘账号，先在设置中添加。</div>'}
              </div>
            </div>
          </div>
        </section>
        <aside class="stack">
          <section class="panel">
            <div class="panel-head"><div><h3>怎么使用</h3><p>适合 Emby、Infuse、VidHub、Windows</p></div></div>
            <div class="panel-body" style="padding-top:12px">
              <ol class="share-steps">
                <li>确认 Docker 已映射 <span class="mono">5211:5211</span>。</li>
                <li>填写用户名和密码，点“保存并应用”。</li>
                <li>在播放器里添加 WebDAV，地址填上面的地址。</li>
                <li>进入对应账号目录，选择电影/剧集文件夹。</li>
              </ol>
              <div class="pipeline-tip" style="margin-top:14px">${icon('shield')}<span>WebDAV 只读，不能通过它删除或上传网盘文件；所有请求仍走当前账号的登录态。</span></div>
            </div>
          </section>
        </aside>
      </div>
    `}
  `;
}

function mountStatusLabel(point) {
  if (point.status?.running) return { text: '已挂载', className: 'success' };
  if (point.status?.error) return { text: '挂载失败', className: 'failed' };
  return { text: '未挂载', className: '' };
}

function renderMounts() {
  const mounts = state.mounts || {};
  const cache = mounts.cache || {};
  const points = mounts.points || [];
  const running = Number(mounts.running) || 0;
  return `
    <div class="share-grid">
      <section class="panel">
        <div class="panel-head">
          <div><h3>本地挂载服务</h3><p>通过 FUSE 把网盘目录挂到容器内，再映射给 Emby 等使用</p></div>
          <span class="proxy-state ${running > 0 ? 'success' : ''}">${running > 0 ? `${running} 个已挂载` : '未挂载'}</span>
        </div>
        <div class="panel-body">
          <div class="switch-row" style="padding:0 0 12px;border-bottom:1px solid #eef2ee">
            <div class="switch-row-copy"><strong>启用本地挂载</strong><span>关闭后所有挂载点会停止。</span></div>
            <button class="switch ${mounts.enabled ? 'on' : ''}" type="button" role="switch" aria-checked="${mounts.enabled === true}" data-action="toggle-switch" id="mounts-enabled"></button>
          </div>
          <div class="mount-fuse-line ${mounts.fuseAvailable ? 'ok' : 'warn'}">
            ${icon(mounts.fuseAvailable ? 'checkCircle' : 'alert')}
            <span>${mounts.fuseAvailable ? '检测到 /dev/fuse，可以挂载。' : '未检测到 /dev/fuse：请用带 FUSE 的 compose 启动容器（见右侧说明）。'}</span>
          </div>
          <div class="form-grid" style="margin-top:14px">
            <div class="field span-2">
              <div class="switch-row" style="padding:0;border:0">
                <div class="switch-row-copy"><strong>读缓存</strong><span>启用后 rclone 会把读取过的数据缓存到本地，减少重复拉流。</span></div>
                <button class="switch ${cache.enabled !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${cache.enabled !== false}" data-action="toggle-switch" id="mount-cache-enabled"></button>
              </div>
            </div>
            <div class="field">
              <label for="mount-cache-size">容量上限（GB）</label>
              <input class="input" id="mount-cache-size" type="number" min="1" max="1024" value="${esc(cache.maxSizeGb || 10)}" />
            </div>
            <div class="field">
              <label for="mount-cache-days">保留时间（天）</label>
              <input class="input" id="mount-cache-days" type="number" min="1" max="365" value="${esc(cache.maxAgeDays || 7)}" />
            </div>
            <div class="field span-2">
              <span class="field-hint">缓存目录：<span class="mono">/data/fuse_read_cache</span> · 淘汰策略：LRU（rclone 默认）</span>
            </div>
          </div>
          <div class="account-actions" style="margin-top:14px">
            <button class="button primary" type="button" data-action="save-mounts">${icon('check')}保存设置</button>
          </div>
        </div>
      </section>
      <aside class="stack">
        <section class="panel">
          <div class="panel-head"><div><h3>FUSE 说明</h3><p>本地挂载需要容器权限</p></div></div>
          <div class="panel-body" style="padding-top:12px">
            <ol class="share-steps">
              <li>宿主机需要 <span class="mono">/dev/fuse</span>。</li>
              <li>使用 FUSE compose 启动：<br /><span class="mono">docker-compose -f docker-compose.yml -f docker-compose.fuse.yml up -d</span></li>
              <li>容器需要 <span class="mono">SYS_ADMIN</span> 和 <span class="mono">/dev/fuse</span>。</li>
              <li>挂载目录映射到宿主机：<span class="mono">./mounts:/app/mounts:rshared</span>。</li>
              <li>Emby 也要挂载宿主机同一个 <span class="mono">mounts</span> 目录。</li>
            </ol>
            <div class="pipeline-tip" style="margin-top:12px">${icon('info')}<span>只用 <span class="mono">docker-compose.yml</span> 启动时 WebDAV 正常，但本地挂载不可用；启用本地挂载请使用上面的 FUSE compose。</span></div>
          </div>
        </section>
      </aside>
    </div>

    <section class="panel" style="margin-top:16px">
      <div class="panel-head">
        <div><h3>挂载点</h3><p>每个挂载点对应一个网盘目录，只读</p></div>
        <button class="button sm primary" type="button" data-action="add-mount-point">${icon('plus')}添加挂载点</button>
      </div>
      <div class="panel-body">
        ${points.length
          ? `<div class="mount-list">${points.map((point) => {
              const status = mountStatusLabel(point);
              return `
                <div class="mount-item">
                  <div class="mount-main">
                    <div class="mount-title">
                      <strong>${esc(point.name)}</strong>
                      <span class="proxy-state ${status.className}">${esc(status.text)}</span>
                      <span class="proxy-state">${point.autoStart ? '自动挂载' : '手动'}</span>
                    </div>
                    <p class="mount-path mono">${esc(point.accountName || '未知账号')} · /${esc(point.remotePath || '')} → ${esc(point.mountPath)}</p>
                    ${point.status?.error ? `<div class="proxy-error">${esc(point.status.error)}</div>` : ''}
                    ${point.status?.running ? `<div class="mount-hint">${icon('checkCircle')}容器路径：<span class="mono">${esc(point.mountPath)}</span> · 宿主机路径：<span class="mono">./mounts/${esc(point.mountPath.split('/').pop())}</span></div>` : ''}
                  </div>
                  <div class="mount-actions">
                    ${point.status?.running
                      ? `<button class="button sm" type="button" data-action="stop-mount" data-id="${esc(point.id)}">${icon('stop')}停止</button>`
                      : `<button class="button sm primary" type="button" data-action="start-mount" data-id="${esc(point.id)}">${icon('play')}挂载</button>`}
                    <button class="button sm" type="button" data-action="restart-mount" data-id="${esc(point.id)}">${icon('refresh')}重启</button>
                    <button class="button sm" type="button" data-action="edit-mount-point" data-id="${esc(point.id)}">${icon('edit')}编辑</button>
                    <button class="button sm danger" type="button" data-action="delete-mount-point" data-id="${esc(point.id)}">${icon('trash')}删除</button>
                  </div>
                </div>
              `;
            }).join('')}</div>`
          : `<div class="account-empty">${icon('harddrive')}<div><strong>还没有挂载点</strong><span>添加一个网盘目录，挂载到 /app/mounts 下。</span></div><button class="button sm primary" type="button" data-action="add-mount-point">${icon('plus')}添加挂载点</button></div>`}
      </div>
    </section>
  `;
}


function openMountModal(point = null) {
  const editing = Boolean(point);
  const root = state.mounts?.root || '/app/mounts';
  const value = point || {
    name: '',
    accountId: state.activeAccountId || '',
    remotePath: '',
    remoteCid: '0',
    mountPath: '',
    autoStart: true,
  };
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: editing ? 'EDIT MOUNT' : 'ADD MOUNT',
        title: editing ? '编辑挂载点' : '添加挂载点',
        description: '把一个网盘目录只读挂载到容器内，Emby 通过宿主机 mounts 目录访问。',
      })}
      <form id="mount-form">
        <div class="modal-body">
          <div class="form-error" id="mount-error"></div>
          <div class="form-grid">
            <div class="field">
              <label for="mount-name">挂载点名称</label>
              <input class="input" id="mount-name" value="${esc(value.name)}" placeholder="例如：电影" maxlength="60" autocomplete="off" />
            </div>
            <div class="field">
              <label for="mount-account">网盘账号</label>
              <select class="select" id="mount-account">
                ${state.accounts.map((account) => `<option value="${esc(account.id)}" ${value.accountId === account.id ? 'selected' : ''}>${esc(accountOptionLabel(account))}</option>`).join('')}
              </select>
            </div>
            <div class="field span-2">
              <label for="mount-remote">网盘目录</label>
              <div class="input-group">
                <input class="input" id="mount-remote" value="${esc(value.remotePath ? `/${value.remotePath}` : '/')}" readonly tabindex="-1" />
                <button class="button" type="button" id="mount-pick" style="height:40px;border-radius:0 11px 11px 0;border-left:0">${icon('folderOpen')}选择目录</button>
              </div>
              <input type="hidden" id="mount-cid" value="${esc(value.remoteCid || '0')}" />
              <span class="field-hint">选择网盘根目录时挂载整个账号。</span>
            </div>
            <div class="field">
              <label for="mount-path">容器挂载目录</label>
              <input class="input" id="mount-path" value="${esc(value.mountPath || '')}" placeholder="${esc(root)}/电影" autocomplete="off" />
              <span class="field-hint">必须位于 <span class="mono">${esc(root)}</span> 下。</span>
            </div>
            <div class="field">
              <label>启动方式</label>
              <div class="switch-row" style="padding:0;border:0;min-height:40px">
                <div class="switch-row-copy"><strong>自动挂载</strong><span>容器启动时自动挂载</span></div>
                <button class="switch ${value.autoStart !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${value.autoStart !== false}" data-action="toggle-switch" id="mount-autostart"></button>
              </div>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <span class="foot-note">只读挂载，不会修改 网盘文件。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="mount-submit">${icon('check')}保存</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#mount-form');
  const nameInput = dialog.querySelector('#mount-name');
  const pathInput = dialog.querySelector('#mount-path');
  const remoteInput = dialog.querySelector('#mount-remote');
  const cidInput = dialog.querySelector('#mount-cid');
  const accountSelect = dialog.querySelector('#mount-account');
  const errorBox = dialog.querySelector('#mount-error');
  const submit = dialog.querySelector('#mount-submit');
  let pathTouched = Boolean(value.mountPath);

  const syncDefaultPath = () => {
    if (pathTouched) return;
    const name = nameInput.value.trim();
    if (!name) return;
    const safe = name.replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 60) || 'mount';
    pathInput.value = `${root}/${safe}`;
  };
  nameInput.addEventListener('input', syncDefaultPath);
  pathInput.addEventListener('input', () => {
    pathTouched = true;
  });
  remoteInput.addEventListener('mousedown', (event) => event.preventDefault());

  accountSelect.addEventListener('change', () => {
    remoteInput.value = '/';
    cidInput.value = '0';
    dialog.querySelector('#mount-remote').dataset.path = '';
  });
  dialog.querySelector('#mount-pick').addEventListener('click', () => {
    openFolderPicker({
      accountId: accountSelect.value,
      initialCid: cidInput.value || '0',
      initialName: remoteInput.value || '根目录',
      initialPath: remoteInput.value || '根目录',
      onSelect: (folder) => {
        cidInput.value = folder.cid;
        const pathValue = folder.path === '根目录' ? '' : folder.path;
        remoteInput.value = pathValue ? `/${pathValue}` : '/';
        remoteInput.dataset.path = pathValue;
        if (!nameInput.value.trim() && folder.name && folder.name !== '根目录') {
          nameInput.value = folder.name.split('/').filter(Boolean).pop() || folder.name;
          syncDefaultPath();
        }
      },
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    setButtonLoading(submit, true);
    try {
      const remotePath = remoteInput.dataset.path !== undefined
        ? remoteInput.dataset.path
        : (remoteInput.value === '/' ? '' : remoteInput.value.replace(/^\/+/, ''));
      const body = {
        name: nameInput.value.trim(),
        accountId: accountSelect.value,
        remoteCid: cidInput.value || '0',
        remotePath,
        mountPath: pathInput.value.trim(),
        autoStart: dialog.querySelector('#mount-autostart').getAttribute('aria-checked') === 'true',
      };
      if (!body.name) throw new Error('请填写挂载点名称');
      if (!body.accountId) throw new Error('请先添加网盘账号');
      if (!body.mountPath) throw new Error('请填写容器挂载目录');
      if (editing) await api(`/api/mounts/${point.id}`, { method: 'PUT', body });
      else await api('/api/mounts', { method: 'POST', body });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(editing ? '挂载点已更新' : '挂载点已添加', 'success');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });
  setTimeout(() => nameInput.focus(), 80);
}


function accountExpireLabel(account) {
  if (account.forever) return '会员永久有效';
  if (account.vipExpireAt) return `会员到期：${dateTime(account.vipExpireAt)}`;
  return account.vip ? '会员到期时间未知' : '普通用户';
}

function accountCard(account) {
  const active = account.active === true;
  const percent = Number(account.spacePercent) || 0;
  return `
    <div class="account-card ${active ? 'is-active' : ''}">
      <div class="account-card-main">
        <div class="account-avatar">${esc(initials(account.userName || account.name))}</div>
        <div class="account-card-copy">
          <div class="account-name">
            <strong>${esc(accountDisplayName(account))}</strong>
            <span class="provider-badge">${esc(providerText(account))}</span>
            ${accountProviderOf(account) === '123' && account.loginMode === 'web' ? '<span class="provider-badge">网页登录</span>' : ''}
            ${account.vip ? `<span class="vip-badge">${esc(account.vipLevel || account.vipLabel || 'VIP')}</span>` : ''}
            ${active ? '<span class="account-active-badge">当前账号</span>' : ''}
          </div>
          <p>${esc(account.userName || '未获取用户名')} · UID ${esc(account.userId || '—')}</p>
          <div class="account-space">
            <div class="account-space-copy">
              <span>${account.spaceTotal > 0 ? `${fmtBytes(account.spaceUsed)} / ${fmtBytes(account.spaceTotal)}` : '容量未知，点击刷新获取'}</span>
              <strong>${account.spaceTotal > 0 ? `${percent}%` : ''}</strong>
            </div>
            ${account.spaceTotal > 0 ? `<div class="account-space-track"><i style="width:${Math.min(100, Math.max(1, percent))}%"></i></div>` : ''}
          </div>
          <div class="account-meta">
            <span>${esc(accountExpireLabel(account))}</span>
            <span>${account.connected ? '已登录' : '未登录'}</span>
            <span>${account.checkedAt ? `更新于 ${timeAgo(account.checkedAt)}` : (account.connected ? '已验证' : '尚未验证')}</span>
            ${accountProviderOf(account) === 'guangya' ? `<span>${account.hasClientAccessToken || account.hasClientRefreshToken ? '大文件播放已启用' : '大文件播放未启用'}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="account-card-actions">
        ${accountProviderOf(account) === 'guangya' && account.connected ? `<button class="button sm" type="button" data-action="enable-guangya-client" data-id="${esc(account.id)}">${icon('play')}${account.hasClientAccessToken || account.hasClientRefreshToken ? '更新大文件播放' : '启用大文件播放'}</button>` : ''}
        ${active ? '' : `<button class="button sm" type="button" data-action="activate-account" data-id="${esc(account.id)}">${icon('check')}设为当前</button>`}
        <button class="button sm" type="button" data-action="refresh-account" data-id="${esc(account.id)}">${icon('refresh')}刷新</button>
        <button class="button sm" type="button" data-action="edit-account" data-id="${esc(account.id)}">${icon('edit')}编辑</button>
        <button class="button sm danger" type="button" data-action="delete-account" data-id="${esc(account.id)}">${icon('trash')}删除</button>
      </div>
    </div>
  `;
}

function accountsCard() {
  const accounts = state.accounts || [];
  return `
    <section class="settings-card">
      <div class="settings-card-head">
        <span class="settings-icon">${icon('cloud')}</span>
        <div><h3>网盘账号</h3><p>支持 115 网盘、123 云盘、光鸭云盘和多个账号；每个媒体库、整理目录和播放链接可以绑定不同账号</p></div>
        <div style="display:flex;gap:6px;margin-left:auto;flex-wrap:wrap;justify-content:flex-end">
          <button class="button sm" type="button" data-action="add-account">${icon('plus')}添加 115</button>
          <button class="button sm" type="button" data-action="add-account-123">${icon('plus')}添加 123 云盘</button>
          <button class="button sm primary" type="button" data-action="add-account-guangya">${icon('plus')}添加光鸭云盘</button>
        </div>
      </div>
      <div class="settings-card-body">
        ${accounts.length
          ? `<div class="account-list">${accounts.map(accountCard).join('')}</div>`
          : `<div class="account-empty">${icon('cloud')}<div><strong>还没有网盘账号</strong><span>添加 115、123 或光鸭云盘账号后，即可浏览目录、生成 STRM 和播放。</span></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="button sm primary" type="button" data-action="add-account">${icon('plus')}添加 115</button><button class="button sm" type="button" data-action="add-account-123">${icon('plus')}添加 123 云盘</button><button class="button sm" type="button" data-action="add-account-guangya">${icon('plus')}添加光鸭云盘</button></div></div>`}
        <p class="field-hint" style="margin:10px 0 0">登录凭证只保存在服务端 <span class="mono">/data/config.json</span>，不会回传到浏览器。115 使用 Cookie；123 云盘支持开放平台、手机号密码或 123 App 扫码；光鸭云盘使用手机短信登录。</p>
      </div>
    </section>
  `;
}


function renderSettings() {
  const data = state.settingsData;
  const settings = data.settings;
  const account = state.overview?.account || data.account;
  const system = state.system || {};
  const suggestions = data.suggestions || [];
  const token = settings.streamToken || '';
  const maskedToken = token ? `${token.slice(0, 8)}${'•'.repeat(14)}${token.slice(-4)}` : '—';
  const authRequired = system.authRequired;

  return `
    <div class="page-intro">
      <div><h2>设置</h2><p>账号、播放地址、Emby 联动与自动化。修改后记得保存。</p></div>
      <div class="intro-actions">
        <button class="button" type="button" data-action="test-connection">${icon('wifi')}测试当前账号</button>
        <button class="button primary" type="submit" form="settings-form">${icon('check')}保存设置</button>
      </div>
    </div>
    <form id="settings-form">
      <div class="settings-layout">
        <div class="settings-stack">
          ${accountsCard()}

          <section class="settings-card">
            <div class="settings-card-head">
              <span class="settings-icon">${icon('shield')}</span>
              <div><h3>管理登录</h3><p>登录 SmartPan 控制台使用的账号和密码</p></div>
            </div>
            <div class="settings-card-body">
              ${settings.authDefault ? `<div class="pipeline-tip login-default-tip">${icon('alert')}<span>当前仍在使用默认账号 <b>smartpan</b> / 默认密码 <b>smartpan</b>，建议立即修改。</span></div>` : ''}
              <div class="form-grid">
                <div class="field">
                  <label for="auth-username">登录账号</label>
                  <input class="input" id="auth-username" value="${esc(settings.authUsername || 'smartpan')}" autocomplete="username" maxlength="60" />
                </div>
                <div class="field">
                  <label for="auth-password">新密码 <span class="field-optional">留空不修改</span></label>
                  <input class="input" id="auth-password" type="password" autocomplete="new-password" placeholder="至少 4 个字符" />
                </div>
                <div class="field">
                  <label for="auth-password-confirm">确认新密码</label>
                  <input class="input" id="auth-password-confirm" type="password" autocomplete="new-password" placeholder="再次输入新密码" />
                </div>
              </div>
              <span class="field-hint" style="display:block;margin-top:8px">保存后其他已登录设备会退出，当前页面保持登录。环境变量 <span class="mono">SMARTPAN_PASSWORD</span> 只作为首次初始密码，之后以这里的设置为准。</span>
            </div>
          </section>

          <section class="settings-card">
            <div class="settings-card-head">
              <span class="settings-icon">${icon('link')}</span>
              <div><h3>播放地址</h3><p>Emby 访问 SmartPan 使用的地址，必须能从 Emby 容器或主机访问</p></div>
            </div>
            <div class="settings-card-body">
              <div class="form-grid">
                <div class="field span-2">
                  <label for="stream-base-url">STRM 播放地址</label>
                  <input class="input" id="stream-base-url" name="streamBaseUrl" value="${esc(settings.streamBaseUrl)}" placeholder="http://192.168.1.10:8080" autocomplete="off" />
                  <span class="field-hint">会写进 STRM 文件。不要填写 <span class="mono">localhost</span>，除非 Emby 与 SmartPan 在同一个容器网络中。</span>
                  ${suggestions.length ? `<div class="suggestions" style="margin-top:3px">${suggestions.map((item) => `<button class="chip ${settings.streamBaseUrl === item.value ? 'selected' : ''}" type="button" data-action="use-suggestion" data-value="${esc(item.value)}">${esc(item.label)} · ${esc(item.value)}</button>`).join('')}</div>` : ''}
                </div>
                <div class="field">
                  <label for="download-ua">下载 User-Agent</label>
                  <input class="input" id="download-ua" name="downloadUserAgent" value="${esc(settings.downloadUserAgent)}" placeholder="留空自动获取最新版本" autocomplete="off" />
                  <span class="field-hint">115 留空时会自动获取当前客户端版本；其他网盘使用各自默认 UA，填写后作为统一覆盖。</span>
                </div>
                <div class="field">
                  <label for="max-depth">最大扫描深度</label>
                  <input class="input" id="max-depth" name="maxScanDepth" type="number" min="1" max="30" value="${esc(settings.maxScanDepth)}" />
                  <span class="field-hint">防止异常目录无限递归，默认 12 层。</span>
                </div>
              </div>
              <div style="margin-top:17px">
                <span class="field-label">播放令牌</span>
                <div class="token-box" style="margin-top:7px">
                  <code>${esc(maskedToken)}</code>
                  <div class="token-actions">
                    <button class="icon-button" type="button" data-action="copy-token" title="复制完整令牌">${icon('copy')}</button>
                    <button class="icon-button" type="button" data-action="rotate-token" title="重置令牌">${icon('refresh')}</button>
                  </div>
                </div>
                <span class="field-hint" style="display:block;margin-top:6px">令牌用于保护播放链接。重置后必须重新同步所有媒体库。</span>
              </div>
            </div>
          </section>

          <section class="settings-card">
            <div class="settings-card-head">
              <span class="settings-icon">${icon('play')}</span>
              <div><h3>Emby 联动</h3><p>同步完成后自动触发媒体库刷新，让新内容立即出现</p></div>
            </div>
            <div class="settings-card-body">
              <div class="form-grid">
                <div class="field">
                  <label for="emby-url">Emby 服务地址</label>
                  <input class="input" id="emby-url" name="embyUrl" value="${esc(settings.embyUrl)}" placeholder="http://192.168.1.10:8096" autocomplete="off" />
                  <span class="field-hint">注意协议：Emby 默认 8096 通常是 <span class="mono">http</span>，HTTPS 通常是 <span class="mono">8920</span>。</span>
                </div>
                <div class="field">
                  <label for="emby-key">API Key</label>
                  <input class="input" id="emby-key" name="embyApiKey" value="${esc(settings.embyApiKey)}" placeholder="在 Emby 控制台 → 高级 → API 密钥中创建" autocomplete="off" />
                </div>
              </div>
              <div class="account-actions">
                <button class="button sm" type="button" data-action="test-emby">${icon('wifi')}测试 Emby 连接</button>
                <button class="button sm" type="button" data-action="refresh-emby">${icon('refresh')}立即刷新媒体库</button>
              </div>
              <div style="margin-top:14px">
                <div class="switch-row">
                  <div class="switch-row-copy"><strong>同步后自动刷新 Emby</strong><span>当有新文件、更新或清理时触发一次 Library Refresh。</span></div>
                  <button class="switch ${settings.autoRefreshEmby ? 'on' : ''}" type="button" role="switch" aria-checked="${settings.autoRefreshEmby}" data-action="toggle-switch" id="auto-refresh-emby"></button>
                </div>
              </div>
            </div>
          </section>

          ${embyProxySettingsCard()}

          <div class="save-bar">
            <p>${settings.cookieSet ? '配置修改后立即生效；播放地址变更后需要重新同步。' : '建议先连接 115、123 或光鸭云盘，再创建媒体库。'}</p>
            <div class="save-bar-actions">
              <button class="button" type="button" data-action="refresh-settings">${icon('refresh')}还原</button>
              <button class="button primary" type="submit">${icon('check')}保存设置</button>
            </div>
          </div>
        </div>

        <aside class="settings-side">
          <section class="panel status-card">
            <h3>运行状态</h3>
            <div class="status-line">${icon('cloud')}<span>当前网盘账号</span><strong class="${account?.connected ? 'ok' : 'warn'}">${account?.connected ? '已连接' : '未连接'}</strong></div>
            <div class="status-line">${icon('server')}<span>Emby</span><strong class="${settings.embyUrl && settings.embyApiKey ? 'ok' : ''}">${settings.embyUrl && settings.embyApiKey ? '已配置' : '未配置'}</strong></div>
            <div class="status-line">${icon('clock')}<span>媒体库定时</span><strong>按各媒体库独立计划执行</strong></div>
            <div class="status-line">${icon('shield')}<span>管理登录</span><strong class="${authRequired ? 'ok' : ''}">${authRequired ? esc(settings.authUsername || 'smartpan') : '未启用'}</strong></div>
            <div class="status-line">${icon('database')}<span>数据目录</span><strong class="mono" title="${esc(system.dataDir || '')}">${esc((system.dataDir || '/data').split(/[\\\\/]/).pop())}</strong></div>
            <div class="status-line">${icon('harddrive')}<span>STRM 目录</span><strong class="mono" title="${esc(system.strmDir || '')}">${esc((system.strmDir || '/strm').split(/[\\\\/]/).pop())}</strong></div>
            <div class="status-line">${icon('info')}<span>版本</span><strong>${esc(system.version || '0.1.0')} · ${esc(system.node || '')}</strong></div>
            ${authRequired ? `<button class="button sm" type="button" data-action="logout-panel">${icon('logout')}退出管理面板</button>` : ''}
          </section>
          <div class="tip-card">
            <strong>${icon('info')}Emby 路径提示</strong>
            这里的播放地址是给 Emby 内部访问的。媒体库目录则填写 SmartPan 的 <span class="mono">/strm</span> 在宿主机上的路径。
          </div>
        </aside>
      </div>
    </form>
  `;
}

/* ---------- Routing ---------- */

function parseRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const route = hash.split('/')[0] || 'dashboard';
  return NAV_META[route] ? route : 'dashboard';
}

function updateNav(route) {
  $$('[data-nav]').forEach((element) => {
    element.classList.toggle('active', element.dataset.nav === route);
  });
  const meta = NAV_META[route] || NAV_META.dashboard;
  $('#page-kicker').textContent = meta.kicker;
  $('#page-title').textContent = meta.title;
  document.title = `${meta.title} · SmartPan`;
}

async function renderRoute(animate = true) {
  if (!state.overview) return;
  const previousRoute = state.route;
  const route = parseRoute();
  state.route = route;
  updateNav(route);
  document.body.classList.remove('sidebar-open');

  if (route === 'browse' && !state.browse.loaded && state.overview.account?.connected) {
    $('#view').innerHTML = `<div class="page-loading"><div class="loading-mark">${icon('loader')}</div><p>正在读取云端目录…</p></div>`;
    try {
      await loadBrowse({
        cid: state.browse.cid,
        stack: state.browse.stack,
        offset: state.browse.offset,
      });
    } catch {
      // 错误已提示，页面会展示空状态
    }
  }

  if (route === 'logs') {
    try {
      await loadLogs();
    } catch (error) {
      toast(error.message, 'error');
    }
  }
  if (route === 'posters' && !state.poster.loaded) {
    try {
      await loadPosterWall(state.poster.libraryId || '');
    } catch (error) {
      toast(error.message, 'error');
    }
  }
  if (route === 'automations' && !state.automations.loaded) {
    try {
      await loadAutomations();
    } catch (error) {
      toast(error.message, 'error');
    }
  }
  if (route === 'libraries' && previousRoute !== 'libraries') {
    try {
      await refreshOverview();
    } catch {
      // 读取失败时保留已有数据
    }
  }
  if (route === 'organize' && previousRoute !== 'organize') {
    try {
      const [targetData, automationData] = await Promise.all([
        api('/api/organize/targets'),
        api('/api/automations').catch(() => null),
      ]);
      state.organize.targets = targetData.targets || [];
      if (automationData) {
        state.automations.items = automationData.automations || [];
        state.automations.status = automationData.status || { running: false, active: null, queue: [], runtimeBusy: [], runtimeOccupied: false };
        state.automationStatus = {
          ...(automationData.status || { running: false, active: null, queue: [], runtimeBusy: [], runtimeOccupied: false }),
          manualBlocked: Boolean(
            automationData.status?.running
            || (automationData.status?.queue && automationData.status.queue.length > 0),
          ),
        };
      }
    } catch {
      // 读取失败时保留已有列表
    }
  }

  let html;
  if (route === 'libraries') html = renderLibraries();
  else if (route === 'posters') html = renderPosterWall();
  else if (route === 'browse') html = renderBrowse();
  else if (route === 'organize') html = renderOrganize();
  else if (route === 'automations') html = state.automations.builder ? renderAutomationBuilder() : renderAutomations();
  else if (route === 'share') html = renderShare();
  else if (route === 'logs') html = renderLogs();
  else if (route === 'settings') html = renderSettings();
  else html = renderDashboard();

  $('#view').innerHTML = `<div class="${animate ? 'page-enter' : ''}">${html}</div>`;
  hydrate($('#view'));
  hydrate($('#emby-link'));
  if (route === 'browse') syncBrowseSelectAll();
  if (route === 'posters') setupPosterInfiniteScroll();
  else teardownPosterInfiniteScroll();
  updateChrome();
}

/* ---------- Dialogs ---------- */

function createDialog({ html, className = 'modal', dismissible = true, backdropClose = true, onClose }) {
  const dialog = document.createElement('dialog');
  dialog.className = className;
  dialog.innerHTML = html;
  $('#modal-root').appendChild(dialog);
  state.dialogs.add(dialog);
  const close = () => {
    if (dialog.open) dialog.close();
    else dialog.remove();
  };
  dialog.addEventListener('close', () => {
    state.dialogs.delete(dialog);
    dialog.remove();
    onClose?.();
  });
  if (dismissible) {
    dialog.addEventListener('click', (event) => {
      if (backdropClose && event.target === dialog) close();
    });
  } else {
    dialog.addEventListener('cancel', (event) => event.preventDefault());
  }
  dialog._smartClose = close;
  dialog.showModal();
  hydrate(dialog);
  return dialog;
}

function closeDialogFromEvent(target) {
  const dialog = target.closest('dialog');
  if (dialog) dialog._smartClose?.();
}

function modalHeader({ eyebrow, title, description, close = true }) {
  return `
    <div class="modal-head">
      <div class="modal-head-copy">
        <span class="modal-eyebrow">${esc(eyebrow)}</span>
        <h2>${esc(title)}</h2>
        ${description ? `<p>${esc(description)}</p>` : ''}
      </div>
      ${close ? `<button class="modal-close" type="button" data-action="close-modal" aria-label="关闭">${icon('x')}</button>` : ''}
    </div>
  `;
}

function openConfirm({ title, description, confirmText = '确认', danger = false, onConfirm }) {
  const dialog = createDialog({
    className: 'modal small-modal',
    html: `
      ${modalHeader({ eyebrow: 'CONFIRM', title })}
      <div class="modal-body"><p class="confirm-copy">${description}</p></div>
      <div class="modal-foot">
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button ${danger ? 'danger' : 'primary'}" type="button" data-confirm>${esc(confirmText)}</button>
      </div>
    `,
  });
  const confirm = dialog.querySelector('[data-confirm]');
  confirm.addEventListener('click', async () => {
    setButtonLoading(confirm, true);
    try {
      await onConfirm();
      dialog._smartClose();
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(confirm, false);
    }
  });
}

async function uploadLibraryCover(libraryId, file) {
  const response = await fetch(`/api/libraries/${libraryId}/cover`, {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || `封面上传失败（${response.status}）`);
  }
}

async function removeLibraryCover(libraryId) {
  const response = await fetch(`/api/libraries/${libraryId}/cover`, { method: 'DELETE' });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error || `移除封面失败（${response.status}）`);
  }
}

function openLibraryModal(library = null, preset = null) {
  const editing = Boolean(library);
  const value = library || {
    name: '',
    group: '',
    accountId: preset?.accountId || state.activeAccountId || '',
    remoteCid: preset?.remoteCid || '0',
    remotePath: preset?.remotePath || '根目录',
    localDir: '',
    playMode: 'redirect',
    scanMode: 'update',
    requestIntervalMs: 0,
    minVideoSize: 1,
    minVideoSizeUnit: 'MB',
    extensions: ['mp4', 'mkv', 'ts', 'm2ts', 'avi', 'mov', 'wmv', 'flv', 'webm', 'iso', 'rmvb', 'mpg', 'mpeg'],
    excludeDirKeywords: [],
    excludeFileKeywords: [],
    schedule: { mode: 'manual', time: '03:00', weekdays: [1], intervalMinutes: 1440 },
    deleteOrphans: true,
    includeHidden: false,
  };
  const schedule = value.schedule || { mode: 'manual', time: '03:00', weekdays: [1], intervalMinutes: 1440 };
  const scheduleMode = schedule.mode || 'manual';
  const scheduleWeekdays = Array.isArray(schedule.weekdays) ? schedule.weekdays : [1];
  const minVideoSizeValue = value.minVideoSize === undefined || value.minVideoSize === null
    ? 1
    : (Number.isFinite(Number(value.minVideoSize)) ? Number(value.minVideoSize) : 1);
  const minVideoSizeUnit = String(value.minVideoSizeUnit || 'MB').toUpperCase() === 'KB' ? 'KB' : 'MB';
  const coverPositionMatch = String(value.coverPosition || '50% 50%').match(/^(\d{1,3})%\s+(\d{1,3})%$/);
  const coverX = coverPositionMatch ? Math.min(100, Number(coverPositionMatch[1])) : 50;
  const coverY = coverPositionMatch ? Math.min(100, Number(coverPositionMatch[2])) : 50;
  const coverZoom = Math.min(300, Math.max(100, Number(value.coverZoom) || 100));
  let localTouched = editing;

  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: editing ? 'EDIT LIBRARY' : 'NEW LIBRARY',
        title: editing ? '编辑媒体库' : '新建媒体库',
        description: '选择 网盘文件夹，SmartPan 会把视频映射成同名 STRM 文件。',
      })}
      <form id="library-form">
        <div class="modal-body">
          <div class="form-error" id="library-error"></div>
          <div class="form-grid">
            <div class="field">
              <label for="lib-name">媒体库名称</label>
              <input class="input" id="lib-name" name="name" value="${esc(value.name)}" placeholder="例如：电影 / 剧集 / 动画" required maxlength="60" autocomplete="off" />
            </div>
            <div class="field">
              <label for="lib-group">分组目录 <span class="field-optional">可选</span></label>
              <input class="input" id="lib-group" value="${esc(value.group || '')}" placeholder="例如：电影 / 剧集" maxlength="40" autocomplete="off" />
              <span class="field-hint">同一分组的媒体库会在媒体库页面归到一起。</span>
            </div>
            <div class="field span-2">
              <span class="field-label">卡片封面</span>
              <div class="cover-upload">
                <div class="cover-upload-preview" id="lib-cover-preview">
                  ${value.coverUrl ? `<img src="${esc(value.coverUrl)}" alt="" style="object-position:${coverX}% ${coverY}%;transform-origin:${coverX}% ${coverY}%;transform:scale(${coverZoom / 100})" />` : `<span>${icon('image')}</span>`}
                  <span class="cover-mask-label">卡片显示区域</span>
                </div>
                <div class="cover-upload-copy">
                  <strong>自定义媒体库背景</strong>
                  <span>拖动滑块调整显示区域和缩放；方框内就是卡片最终看到的效果。</span>
                  <div class="cover-position-controls">
                    <label><span>缩放</span><input type="range" id="lib-cover-zoom" min="100" max="300" step="5" value="${coverZoom}" /></label>
                    <label><span>水平</span><input type="range" id="lib-cover-x" min="0" max="100" value="${coverX}" /></label>
                    <label><span>垂直</span><input type="range" id="lib-cover-y" min="0" max="100" value="${coverY}" /></label>
                  </div>
                  <span class="field-hint">最大 8 MB；缩放 100% 为铺满，调大可以放大图片。</span>
                  <div class="cover-upload-actions">
                    <button class="button sm" type="button" id="lib-cover-pick">${icon('image')}选择图片</button>
                    <button class="button sm danger" type="button" id="lib-cover-remove" ${value.coverUrl ? '' : 'hidden'}>${icon('trash')}移除封面</button>
                  </div>
                  <input type="file" id="lib-cover-file" accept="image/png,image/jpeg,image/webp,image/gif" hidden />
                </div>
              </div>
            </div>
            <div class="field">
              <label for="lib-account">网盘账号</label>
              <select class="select" id="lib-account">
                ${state.accounts.length
                  ? state.accounts.map((account) => `<option value="${esc(account.id)}" ${((value.accountId || state.activeAccountId) === account.id) ? 'selected' : ''}>${esc(accountOptionLabel(account))}</option>`).join('')
                  : '<option value="">未添加账号</option>'}
              </select>
              <span class="field-hint">该媒体库的扫描和播放使用所选账号。</span>
            </div>
            <div class="field">
              <label for="lib-local">本地目录</label>
              <div class="input-group prefix">
                <span class="input-addon">${esc(strmRoot().replace(/[\\/]+$/, ''))}/</span>
                <input class="input" id="lib-local" name="localDir" value="${esc(value.localDir)}" placeholder="Movies" required autocomplete="off" />
              </div>
            </div>
            <div class="field">
              <label for="lib-scan-mode">扫描方式</label>
              <select class="select" id="lib-scan-mode">
                <option value="update" ${value.scanMode !== 'rebuild' ? 'selected' : ''}>更新（增量）</option>
                <option value="rebuild" ${value.scanMode === 'rebuild' ? 'selected' : ''}>重建（全部重写）</option>
              </select>
              <span class="field-hint">重建会忽略本地已有内容，把每个 STRM 重新写一遍。</span>
            </div>
            <div class="field span-2">
              <label for="lib-remote">网盘文件夹</label>
              <div class="input-group">
                <input class="input" id="lib-remote" value="${esc(value.remotePath)}" readonly tabindex="-1" aria-readonly="true" />
                <button class="button" type="button" id="pick-folder" style="height:40px;border-radius:0 11px 11px 0;border-left:0">${icon('folderOpen')}浏览选择</button>
              </div>
              <input type="hidden" id="lib-cid" value="${esc(value.remoteCid)}" />
              <input type="hidden" id="lib-remote-path" value="${esc(value.remotePath)}" />
            </div>
          </div>

          <div class="field" style="margin-top:16px">
            <label for="lib-schedule-mode">执行计划</label>
            <select class="select" id="lib-schedule-mode" style="max-width:300px">
              ${[
                ['manual', '不再执行（仅手动 / 联动）'],
                ['interval', '固定间隔'],
                ['daily', '每天'],
                ['weekly', '每周'],
              ].map(([key, label]) => `<option value="${key}" ${scheduleMode === key ? 'selected' : ''}>${label}</option>`).join('')}
            </select>
            <span class="field-hint" id="lib-schedule-hint"></span>
            <div class="schedule-line" id="lib-schedule-extra" hidden>
              <label class="schedule-part" id="lib-schedule-time-wrap">
                <span>执行时间</span>
                <input class="input" id="lib-schedule-time" type="time" value="${esc(schedule.time || '03:00')}" />
              </label>
              <label class="schedule-part" id="lib-schedule-interval-wrap">
                <span>间隔分钟</span>
                <input class="input" id="lib-schedule-interval" type="number" min="5" max="10080" value="${esc(schedule.intervalMinutes || 1440)}" />
              </label>
              <div class="schedule-part wide" id="lib-schedule-weekdays-wrap">
                <span>星期</span>
                <div class="weekday-picker">
                  ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((label, index) => `
                    <label class="weekday-chip"><input type="checkbox" value="${index}" ${scheduleWeekdays.includes(index) ? 'checked' : ''} data-lib-weekday />${label}</label>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="field" style="margin-top:16px">
            <span class="field-label">播放模式</span>
            <div class="radio-cards">
              <label class="radio-card">
                <input type="radio" name="playMode" value="proxy" ${value.playMode !== 'redirect' ? 'checked' : ''} />
                <span><strong>服务端中转</strong><span>由 SmartPan 转发视频流，兼容性和隐私性最好，会占用服务器带宽。</span></span>
              </label>
              <label class="radio-card">
                <input type="radio" name="playMode" value="redirect" ${value.playMode === 'redirect' ? 'checked' : ''} />
                <span><strong>302 直链</strong><span>跳转到网盘临时直链，节省服务器带宽，但播放器必须能直接访问网盘。</span></span>
              </label>
            </div>
          </div>

          <div class="field" style="margin-top:16px">
            <label for="lib-ext">视频扩展名</label>
            <input class="input" id="lib-ext" name="extensions" value="${esc((value.extensions || []).join(', '))}" placeholder="mp4, mkv, ts" />
            <span class="field-hint">用逗号分隔，不区分大小写。只处理这些后缀的文件。</span>
          </div>

          <div class="form-grid" style="margin-top:16px">
            <div class="field">
              <label for="lib-exclude-dirs">排除目录关键词</label>
              <input class="input" id="lib-exclude-dirs" value="${esc((value.excludeDirKeywords || []).join(', '))}" placeholder="例如：sample, 预告, 花絮" autocomplete="off" />
              <span class="field-hint">目录名包含这些词时跳过整个目录，逗号分隔。</span>
            </div>
            <div class="field">
              <label for="lib-exclude-files">排除文件关键词</label>
              <input class="input" id="lib-exclude-files" value="${esc((value.excludeFileKeywords || []).join(', '))}" placeholder="例如：sample, trailer, 预告" autocomplete="off" />
              <span class="field-hint">文件名包含这些词时跳过该视频，逗号分隔。</span>
            </div>
            <div class="field">
              <label for="lib-request-interval">网盘请求间隔（毫秒）</label>
              <input class="input" id="lib-request-interval" type="number" min="0" max="10000" step="50" value="${esc(Number(value.requestIntervalMs) || 0)}" />
              <span class="field-hint">每个媒体库独立生效；0 表示使用默认 300 毫秒，风控频繁时建议 500–1000。</span>
            </div>
            <div class="field">
              <label for="lib-min-video-size">小于此容量的视频不生成 STRM</label>
              <div class="size-threshold-row">
                <input class="input" id="lib-min-video-size" type="number" min="0" step="0.1" value="${esc(minVideoSizeValue)}" inputmode="decimal" />
                <select class="select" id="lib-min-video-size-unit" aria-label="容量单位">
                  <option value="KB" ${minVideoSizeUnit === 'KB' ? 'selected' : ''}>KB</option>
                  <option value="MB" ${minVideoSizeUnit === 'MB' ? 'selected' : ''}>MB</option>
                </select>
              </div>
              <span class="field-hint">默认 1 MB；小于该值的视频跳过，0 表示关闭。网盘未返回大小的文件仍会生成。</span>
            </div>
          </div>

          <div style="margin-top:16px;padding:2px 14px;border:1px solid #e7eee8;border-radius:12px;background:#fbfcfb">
            <div class="switch-row">
              <div class="switch-row-copy"><strong>自动清理失效 STRM</strong><span>扫描成功后删除网盘中已不存在的旧 STRM，只清理 .strm 文件。</span></div>
              <button class="switch ${value.deleteOrphans !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${value.deleteOrphans !== false}" data-action="toggle-switch" id="lib-clean"></button>
            </div>
            <div class="switch-row">
              <div class="switch-row-copy"><strong>包含隐藏目录</strong><span>默认跳过以 . 开头的目录以及回收站等系统目录。</span></div>
              <button class="switch ${value.includeHidden ? 'on' : ''}" type="button" role="switch" aria-checked="${value.includeHidden}" data-action="toggle-switch" id="lib-hidden"></button>
            </div>
          </div>
        </div>
        <div class="modal-foot">
          <span class="foot-note">STRM 只保存播放地址，不复制视频文件。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="library-submit">${icon(editing ? 'check' : 'plus')}${editing ? '保存修改' : '创建媒体库'}</button>
        </div>
      </form>
    `,
  });

  const form = dialog.querySelector('#library-form');
  const nameInput = dialog.querySelector('#lib-name');
  const localInput = dialog.querySelector('#lib-local');
  const errorBox = dialog.querySelector('#library-error');
  const coverPreview = dialog.querySelector('#lib-cover-preview');
  const coverFileInput = dialog.querySelector('#lib-cover-file');
  const coverRemove = dialog.querySelector('#lib-cover-remove');
  const coverXInput = dialog.querySelector('#lib-cover-x');
  const coverYInput = dialog.querySelector('#lib-cover-y');
  const coverZoomInput = dialog.querySelector('#lib-cover-zoom');
  let coverFile = null;
  let coverRemoved = false;
  const coverPositionValue = () => `${coverXInput.value}% ${coverYInput.value}%`;
  const coverZoomValue = () => Math.min(300, Math.max(100, Number(coverZoomInput.value) || 100));
  const applyCoverPosition = () => {
    const image = coverPreview.querySelector('img');
    if (!image) return;
    const position = coverPositionValue();
    image.style.objectPosition = position;
    image.style.transformOrigin = position;
    image.style.transform = `scale(${coverZoomValue() / 100})`;
  };
  coverXInput.addEventListener('input', applyCoverPosition);
  coverYInput.addEventListener('input', applyCoverPosition);
  coverZoomInput.addEventListener('input', applyCoverPosition);

  dialog.querySelector('#lib-cover-pick').addEventListener('click', () => coverFileInput.click());
  coverFileInput.addEventListener('change', () => {
    const file = coverFileInput.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      toast('只支持 PNG / JPEG / WebP / GIF 图片', 'error');
      coverFileInput.value = '';
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast('封面图片不能超过 8 MB', 'error');
      coverFileInput.value = '';
      return;
    }
    coverFile = file;
    coverRemoved = false;
    if (coverRemove) coverRemove.hidden = false;
    coverPreview.innerHTML = `<img src="${URL.createObjectURL(file)}" alt="" />`;
    applyCoverPosition();
  });
  coverRemove?.addEventListener('click', () => {
    coverFile = null;
    coverRemoved = true;
    coverFileInput.value = '';
    coverRemove.hidden = true;
    coverPreview.innerHTML = `<span>${icon('image')}</span>`;
    hydrate(coverPreview);
  });

  const scheduleModeInput = dialog.querySelector('#lib-schedule-mode');
  const scheduleExtra = dialog.querySelector('#lib-schedule-extra');
  const scheduleHint = dialog.querySelector('#lib-schedule-hint');
  const scheduleTimeWrap = dialog.querySelector('#lib-schedule-time-wrap');
  const scheduleIntervalWrap = dialog.querySelector('#lib-schedule-interval-wrap');
  const scheduleWeekdaysWrap = dialog.querySelector('#lib-schedule-weekdays-wrap');
  const syncScheduleFields = () => {
    const mode = scheduleModeInput.value;
    scheduleExtra.hidden = mode === 'manual';
    scheduleTimeWrap.hidden = !['daily', 'weekly'].includes(mode);
    scheduleIntervalWrap.hidden = mode !== 'interval';
    scheduleWeekdaysWrap.hidden = mode !== 'weekly';
    scheduleHint.textContent = {
      manual: '只在你点击同步或整理联动时生成 STRM。',
      interval: '距上次生成超过该间隔后，由后台自动执行。',
      daily: '每天在指定时间自动生成一次。',
      weekly: '每周在选中的星期和指定时间自动生成。',
    }[mode] || '';
  };
  scheduleModeInput.addEventListener('change', syncScheduleFields);
  syncScheduleFields();

  localInput.addEventListener('input', () => {
    localTouched = true;
  });
  nameInput.addEventListener('input', () => {
    if (!localTouched) {
      localInput.value = nameInput.value.replace(/[\\/:*?"<>|]/g, '-').trim();
    }
  });

  dialog.querySelector('#lib-remote').addEventListener('mousedown', (event) => event.preventDefault());

  const accountSelect = dialog.querySelector('#lib-account');
  accountSelect.addEventListener('change', () => {
    dialog.querySelector('#lib-cid').value = '0';
    dialog.querySelector('#lib-remote-path').value = '根目录';
    dialog.querySelector('#lib-remote').value = '根目录';
  });

  dialog.querySelector('#pick-folder').addEventListener('click', () => {
    openFolderPicker({
      accountId: accountSelect.value || '',
      initialCid: dialog.querySelector('#lib-cid').value || '0',
      initialName: dialog.querySelector('#lib-remote-path').value || '根目录',
      initialPath: dialog.querySelector('#lib-remote-path').value || '根目录',
      onSelect: (folder) => {
        dialog.querySelector('#lib-cid').value = folder.cid;
        dialog.querySelector('#lib-remote-path').value = folder.path;
        dialog.querySelector('#lib-remote').value = folder.path;
        if (!nameInput.value.trim() && folder.name && folder.name !== '根目录') {
          const suggested = folder.name.split('/').filter(Boolean).pop() || folder.name;
          nameInput.value = suggested;
          if (!localTouched) localInput.value = suggested.replace(/[\\/:*?"<>|]/g, '-').trim();
        }
        nameInput.focus();
      },
    });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const submit = dialog.querySelector('#library-submit');
    setButtonLoading(submit, true);
    try {
      const checkedWeekdays = $$('[data-lib-weekday]:checked', dialog).map((input) => Number(input.value));
      const body = {
        name: nameInput.value.trim(),
        group: dialog.querySelector('#lib-group').value.trim(),
        accountId: dialog.querySelector('#lib-account').value,
        localDir: localInput.value.trim(),
        remoteCid: dialog.querySelector('#lib-cid').value,
        remotePath: dialog.querySelector('#lib-remote-path').value,
        playMode: form.querySelector('input[name="playMode"]:checked')?.value || 'redirect',
        scanMode: dialog.querySelector('#lib-scan-mode').value,
        requestIntervalMs: Number(dialog.querySelector('#lib-request-interval').value || 0),
        minVideoSize: (() => {
          const raw = dialog.querySelector('#lib-min-video-size').value.trim();
          return raw === '' ? 1 : Number(raw);
        })(),
        minVideoSizeUnit: dialog.querySelector('#lib-min-video-size-unit').value || 'MB',
        extensions: dialog.querySelector('#lib-ext').value,
        excludeDirKeywords: dialog.querySelector('#lib-exclude-dirs').value,
        excludeFileKeywords: dialog.querySelector('#lib-exclude-files').value,
        schedule: {
          mode: scheduleModeInput.value,
          time: dialog.querySelector('#lib-schedule-time').value || '03:00',
          weekdays: checkedWeekdays.length > 0 ? checkedWeekdays : [1],
          intervalMinutes: Number(dialog.querySelector('#lib-schedule-interval').value || 1440),
        },
        deleteOrphans: dialog.querySelector('#lib-clean').getAttribute('aria-checked') === 'true',
        includeHidden: dialog.querySelector('#lib-hidden').getAttribute('aria-checked') === 'true',
        coverPosition: coverPositionValue(),
        coverZoom: coverZoomValue(),
      };
      if (!body.name) throw new Error('请填写媒体库名称');
      if (!body.localDir) throw new Error('请填写本地目录');
      let saved;
      if (editing) saved = await api(`/api/libraries/${library.id}`, { method: 'PUT', body });
      else saved = await api('/api/libraries', { method: 'POST', body });
      const libraryId = saved?.library?.id || library?.id;
      if (libraryId) {
        try {
          if (coverFile) await uploadLibraryCover(libraryId, coverFile);
          else if (coverRemoved) await removeLibraryCover(libraryId);
        } catch (error) {
          toast(`媒体库已保存，但${error.message}`, 'error', 7000);
        }
      }
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(editing ? '媒体库已更新' : '媒体库已创建，可以开始同步了', 'success');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });

  setTimeout(() => nameInput.focus(), 80);
}

function openFolderPicker({ accountId = '', accountChoices = null, accountHint = '', initialCid = '0', initialName = '根目录', initialPath = '', initialStack = null, title = '选择 网盘文件夹', description = '只会读取目录，不会修改网盘内容。', confirmText = '选择此文件夹', onSelect }) {
  const displayPath = initialPath || initialName || '根目录';
  let currentAccountId = accountId;
  const selectableAccounts = Array.isArray(accountChoices) ? accountChoices.filter(Boolean) : [];
  const picker = {
    cid: initialCid,
    stack: Array.isArray(initialStack) && initialStack.length
      ? initialStack.map((item) => ({ cid: String(item.cid), name: item.name }))
      : initialCid === '0'
        ? [{ cid: '0', name: '根目录' }]
        : [{ cid: '0', name: '根目录' }, { cid: initialCid, name: displayPath }],
    items: [],
    loading: true,
    error: '',
  };

  const dialog = createDialog({
    className: 'modal picker-modal',
    html: `
      ${modalHeader({ eyebrow: 'CLOUD FOLDER', title, description })}
      <div class="modal-body">
        ${selectableAccounts.length > 1 ? `
          <div class="field" style="margin-bottom:14px">
            <label for="picker-account">目标网盘账号</label>
            <select class="select" id="picker-account">
              ${selectableAccounts.map((account) => `<option value="${esc(account.id)}" ${account.id === accountId ? 'selected' : ''}>${esc(accountOptionLabel(account))}</option>`).join('')}
            </select>
            ${accountHint ? `<span class="field-hint">${esc(accountHint)}</span>` : ''}
          </div>
        ` : ''}
        <div id="picker-body"></div>
      </div>
      <div class="modal-foot">
        <span class="foot-note" id="picker-current"></span>
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" id="picker-select">${icon('check')}${esc(confirmText)}</button>
      </div>
    `,
  });

  const body = dialog.querySelector('#picker-body');
  const currentLabel = dialog.querySelector('#picker-current');
  const accountSelect = dialog.querySelector('#picker-account');

  async function load(cid, stack, offset = 0) {
    picker.loading = true;
    picker.error = '';
    body.innerHTML = `<div class="page-loading" style="min-height:240px"><div class="loading-mark">${icon('loader')}</div><p>正在读取目录…</p></div>`;
    try {
      const params = new URLSearchParams({ cid: String(cid), offset: String(offset), limit: '200' });
      if (currentAccountId) params.set('accountId', currentAccountId);
      const result = await api(`/api/115/browse?${params}`);
      picker.cid = cid;
      picker.stack = stack;
      picker.items = result.items.filter((item) => item.isDir);
      picker.offset = offset;
      picker.total = result.total;
      picker.loading = false;
      paint();
    } catch (error) {
      picker.loading = false;
      picker.error = error.message;
      paint();
    }
  }

  function paint() {
    const current = picker.stack[picker.stack.length - 1];
    currentLabel.textContent = `当前：${current.name}`;
    if (picker.error) {
      body.innerHTML = `<div class="form-error show">${esc(picker.error)}</div><div class="empty" style="min-height:180px"><p>${esc(picker.error)}</p></div>`;
      return;
    }
    const rows = picker.items.map((item, index) => `
      <button class="picker-row" type="button" data-picker-index="${index}">
        <span class="file-icon folder">${icon('folder')}</span>
        <span class="picker-row-copy"><strong>${esc(item.name)}</strong><span>CID ${esc(item.id)}</span></span>
        <span class="chevron">${icon('chevronRight')}</span>
      </button>
    `).join('');
    body.innerHTML = `
      <div class="browser-toolbar" style="padding:0 0 12px;border:0">
        <div class="breadcrumbs">
          ${picker.stack.map((crumb, index) => `${index > 0 ? '<span class="crumb-sep">/</span>' : ''}<button class="crumb ${index === picker.stack.length - 1 ? 'current' : ''}" type="button" data-picker-crumb="${index}">${esc(crumb.name)}</button>`).join('')}
        </div>
        <div class="browser-tools"><button class="button sm" type="button" data-picker-refresh>${icon('refresh')}刷新</button></div>
      </div>
      <div class="picker-list">
        ${rows || `<div class="empty" style="min-height:180px"><div class="empty-art">${icon('folderOpen')}</div><h3>没有子文件夹</h3><p>可以直接选择当前文件夹。</p></div>`}
      </div>
      <p class="field-hint" style="margin:9px 0 0">点击文件夹进入；当前路径显示在弹窗底部。</p>
    `;
    hydrate(body);
  }

  dialog.addEventListener('click', (event) => {
    const row = event.target.closest('[data-picker-index]');
    if (row) {
      const item = picker.items[Number(row.dataset.pickerIndex)];
      if (item) load(item.id, [...picker.stack, { cid: item.id, name: item.name }]);
      return;
    }
    const crumb = event.target.closest('[data-picker-crumb]');
    if (crumb) {
      const index = Number(crumb.dataset.pickerCrumb);
      const stack = picker.stack.slice(0, index + 1);
      load(stack[index].cid, stack);
      return;
    }
    if (event.target.closest('[data-picker-refresh]')) load(picker.cid, picker.stack, picker.offset || 0);
  });
  accountSelect?.addEventListener('change', () => {
    currentAccountId = accountSelect.value;
    picker.cid = '0';
    picker.stack = [{ cid: '0', name: '根目录' }];
    picker.offset = 0;
    picker.total = 0;
    load('0', picker.stack).catch(() => {});
  });

  dialog.querySelector('#picker-select').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    const current = picker.stack[picker.stack.length - 1];
    setButtonLoading(button, true);
    try {
      await onSelect({
        cid: current.cid,
        name: current.name,
        path: picker.stack.map((item) => item.name).join('/').replace(/^根目录\/?/, '') || '根目录',
        accountId: currentAccountId,
      });
      dialog._smartClose();
    } catch (error) {
      toast(error.message, 'error');
      setButtonLoading(button, false);
    }
  });

  load(initialCid, picker.stack).catch(() => {});
}

function nextProxyPort() {
  const used = new Set(state.embyProxies.map((proxy) => Number(proxy.listenPort)));
  for (let port = 18096; port < 18200; port += 1) {
    if (!used.has(port)) return port;
  }
  return 18096;
}

function openTargetLogModal(target) {
  let current = { ...target };
  let entries = Array.isArray(target.currentLog) ? target.currentLog.slice() : [];
  const entryKey = (entry) => `${entry.time}|${entry.level}|${entry.message}|${entry.detail}`;
  const renderEntries = () => (entries.length
    ? organizeLogRows(entries)
    : `<div class="library-log-empty">${icon('list')}<span>还没有整理日志。点击「立即运行」或等待定时任务执行后，这里会显示详细记录。</span></div>`);
  const summaryHtml = () => {
    const running = current.lastStatus === 'running';
    const progress = Math.max(0, Math.min(100, Math.round(Number(current.progress) || 0)));
    const phase = current.phase || '';
    return `
      <span>${icon('clock')}上次运行：${current.lastRunAt ? dateTime(current.lastRunAt) : '尚未运行'}</span>
      <span>${icon('list')}共 ${entries.length} 条</span>
      <span>${icon('activity')}${progress}%${phase ? ` · ${esc(phase)}` : ''}${current.total ? ` · 已扫描 ${current.processed || 0}/${current.total}，剩余未扫描 ${current.remaining || 0} · 已整理 ${current.organized || 0} · 未整理 ${current.pending || 0}` : ''}</span>
      ${running ? `<span class="library-log-live"><i class="dot"></i>${esc(phase || '正在整理')} · ${progress}%</span>` : ''}
    `;
  };
  const dialog = createDialog({
    className: 'modal log-modal organize-log-modal',
    backdropClose: false,
    onClose: () => {
      if (state.route === 'organize') {
        refreshCore().then(() => renderRoute(false)).catch(() => {});
      }
    },
    html: `
      ${modalHeader({
        eyebrow: 'ORGANIZE LOG',
        title: `${target.name} · 整理日志`,
        description: '只记录这个目录的整理过程；下一次运行开始时自动清空。',
      })}
      <div class="modal-body">
        <div class="log-meta-bar" id="target-log-summary">${summaryHtml()}</div>
        <div class="log-list target-log-list organize-log-list" id="target-log-list">${renderEntries()}</div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">打开后自动滚动到最新；向上滚动会暂停，回到底部继续，运行期间每 1 秒刷新。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });

  const list = dialog.querySelector('#target-log-list');
  const summary = dialog.querySelector('#target-log-summary');
  let rendered = entries.slice();
  let autoScroll = true;
  let lastStatus = current.lastStatus;
  const scrollToBottom = () => {
    list.scrollTop = list.scrollHeight;
  };
  list.addEventListener('scroll', () => {
    autoScroll = list.scrollHeight - list.scrollTop - list.clientHeight <= 16;
  });
  requestAnimationFrame(scrollToBottom);

  const paint = () => {
    summary.innerHTML = summaryHtml();
    hydrate(summary);
    const samePrefix = rendered.length <= entries.length
      && rendered.every((entry, index) => entryKey(entry) === entryKey(entries[index]));
    if (!samePrefix) {
      const previousTop = list.scrollTop;
      list.innerHTML = renderEntries();
      hydrate(list);
      rendered = entries.slice();
      if (autoScroll) requestAnimationFrame(scrollToBottom);
      else list.scrollTop = previousTop;
      return;
    }
    if (entries.length > rendered.length) {
      if (rendered.length === 0) {
        list.innerHTML = renderEntries();
        hydrate(list);
      } else {
        list.insertAdjacentHTML('beforeend', organizeLogRows(entries.slice(rendered.length)));
        hydrate(list);
      }
      rendered = entries.slice();
      if (autoScroll) requestAnimationFrame(scrollToBottom);
    }
  };

  const timer = setInterval(async () => {
    try {
      const data = await api('/api/organize/targets');
      const next = (data.targets || []).find((item) => item.id === target.id);
      if (!next) {
        clearInterval(timer);
        dialog._smartClose();
        return;
      }
      const wasRunning = lastStatus === 'running';
      current = next;
      lastStatus = next.lastStatus;
      entries = Array.isArray(next.currentLog) ? next.currentLog.slice() : [];
      if (wasRunning && next.lastStatus !== 'running' && state.route === 'organize') {
        refreshOverview().then(() => renderRoute(false)).catch(() => {});
      }
      paint();
    } catch {
      // 弹窗关闭或临时失败时忽略，下一次轮询会重试
    }
  }, 1000);
  dialog.addEventListener('close', () => clearInterval(timer));
  return dialog;
}

function logRows(entries, typeLabel, typeClass) {
  const levelLabel = { info: '信息', warn: '警告', error: '错误' };
  return entries.map((entry) => {
    const progress = entry.progress === undefined || entry.progress === null
      ? '<span class="log-percent"></span>'
      : `<span class="log-percent">${Math.max(0, Math.min(100, Math.round(Number(entry.progress) || 0)))}%</span>`;
    return `
    <div class="log-row ${esc(entry.level)}">
      <span class="log-time mono">${esc(logTime(entry.time))}</span>
      <span class="log-type ${esc(typeClass)}">${esc(typeLabel)}</span>
      <span class="log-level ${esc(entry.level)}">${esc(levelLabel[entry.level] || entry.level)}</span>
      ${progress}
      <div class="log-copy"><strong>${esc(entry.message)}</strong>${entry.detail ? `<span>${esc(entry.detail)}</span>` : ''}</div>
    </div>`;
  }).join('');
}

function libraryLogRows(entries) {
  return logRows(entries, 'STRM', 'strm');
}

function organizeLogRows(entries) {
  return logRows(entries, '整理', 'organize');
}

function openLibraryLogModal(library, initial = {}) {
  let entries = Array.isArray(initial.log) ? initial.log : [];
  let meta = {
    lastLogRunAt: initial.lastLogRunAt || library.lastLogRunAt || null,
    activeTask: initial.library ? initial.library.activeTask || null : library.activeTask || null,
  };
  const entryKey = (entry) => `${entry.time}|${entry.level}|${entry.message}|${entry.detail}`;
  const renderEntries = () => (entries.length
    ? libraryLogRows(entries)
    : `<div class="library-log-empty">${icon('list')}<span>还没有生成日志。点击「立即同步」后，这里会显示本次生成的详细过程。</span></div>`);
  const activeTask = () => {
    const last = entries[entries.length - 1];
    if (last && ['生成完成', '生成失败', '任务已取消'].includes(last.message)) return null;
    return meta.activeTask;
  };
  const summaryHtml = () => {
    const task = activeTask();
    let liveText = '';
    if (task) {
      const sourceLabel = task.trigger === 'automation'
        ? `自动联动${task.automationName ? `：${task.automationName}` : ''} · `
        : '';
      if (task.status === 'queued') liveText = `${sourceLabel}排队中`;
      else if (task.phase?.includes('扫描')) liveText = `${sourceLabel}${task.phase} · ${task.dirs || 0} 个目录 / ${task.found || 0} 个视频`;
      else if (task.phase?.includes('写入')) liveText = `${sourceLabel}${task.phase} · ${task.processed || 0}/${task.total || 0}`;
      else liveText = `${sourceLabel}${task.phase || '正在生成'} · ${task.progress || 0}%`;
    }
    return `
      <span>${icon('clock')}上次生成：${meta.lastLogRunAt ? dateTime(meta.lastLogRunAt) : '尚未生成'}</span>
      <span>${icon('list')}共 ${entries.length} 条</span>
      ${task
        ? `<span class="library-log-live"><i class="dot"></i>${esc(liveText)}</span>`
        : ''}
    `;
  };
  let hadActiveTask = Boolean(meta.activeTask);
  const dialog = createDialog({
    className: 'modal log-modal library-log-modal',
    backdropClose: false,
    onClose: () => {
      refreshOverview().then(() => renderRoute(false)).catch(() => {});
    },
    html: `
      ${modalHeader({
        eyebrow: 'STRM LOG',
        title: `${library.name} · 生成日志`,
        description: '只记录这个媒体库的 STRM 生成过程；下一次生成开始时自动清空。',
      })}
      <div class="modal-body">
        <div class="log-meta-bar" id="lib-log-summary">${summaryHtml()}</div>
        <div class="log-list target-log-list library-log-list" id="lib-log-list">${renderEntries()}</div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">打开后自动滚动到最新；向上滚动会暂停，回到底部继续，运行期间每 1 秒刷新。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });

  const list = dialog.querySelector('#lib-log-list');
  const summary = dialog.querySelector('#lib-log-summary');
  let rendered = entries.slice();
  let autoScroll = true;
  const scrollToBottom = () => {
    list.scrollTop = list.scrollHeight;
  };
  list.addEventListener('scroll', () => {
    autoScroll = list.scrollHeight - list.scrollTop - list.clientHeight <= 16;
  });
  requestAnimationFrame(scrollToBottom);

  const paint = () => {
    summary.innerHTML = summaryHtml();
    hydrate(summary);
    const samePrefix = rendered.length <= entries.length
      && rendered.every((entry, index) => entryKey(entry) === entryKey(entries[index]));
    if (!samePrefix) {
      const previousTop = list.scrollTop;
      list.innerHTML = renderEntries();
      hydrate(list);
      rendered = entries.slice();
      if (autoScroll) requestAnimationFrame(scrollToBottom);
      else list.scrollTop = previousTop;
      return;
    }
    if (entries.length > rendered.length) {
      if (rendered.length === 0) {
        list.innerHTML = renderEntries();
        hydrate(list);
      } else {
        list.insertAdjacentHTML('beforeend', libraryLogRows(entries.slice(rendered.length)));
        hydrate(list);
      }
      rendered = entries.slice();
      if (autoScroll) requestAnimationFrame(scrollToBottom);
    } else if (entries.length === 0 && rendered.length > 0) {
      list.innerHTML = renderEntries();
      hydrate(list);
      rendered = [];
    }
  };

  const timer = setInterval(async () => {
    try {
      const data = await api(`/api/libraries/${library.id}/log`);
      entries = Array.isArray(data.log) ? data.log : [];
      const nextActive = data.library?.activeTask || null;
      meta = {
        lastLogRunAt: data.lastLogRunAt || null,
        activeTask: nextActive,
      };
      if (hadActiveTask && !nextActive) {
        hadActiveTask = false;
        refreshOverview().then(() => renderRoute(false)).catch(() => {});
      } else if (nextActive) {
        hadActiveTask = true;
      }
      paint();
    } catch {
      // 弹窗已关闭或临时请求失败时忽略，下一次轮询会重试
    }
  }, 1000);
  dialog.addEventListener('close', () => clearInterval(timer));
}

function openDuplicateConflictsModal(target) {
  const items = Array.isArray(target.pendingDuplicates) ? target.pendingDuplicates : [];
  const pageSize = 20;
  let page = 1;
  let currentItems = [];
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const dialog = createDialog({
    className: 'modal duplicate-modal',
    html: `
      ${modalHeader({
        eyebrow: 'DUPLICATE TARGETS',
        title: `${target.name} · 重复冲突`,
        description: '这里只显示 SHA1 不同的重复项。一键删除会删除源文件夹或源视频；一键合并会把源视频加版本后缀移到目标位置，然后删除源文件夹。',
      })}
      <div class="modal-body">
        ${items.length
          ? `<div class="duplicate-bulk">
              <span>共 ${items.length} 项</span>
              <span class="duplicate-bulk-spacer"></span>
              <button class="button sm danger" type="button" id="dup-bulk-delete">${icon('trash')}一键删除</button>
              <button class="button sm primary" type="button" id="dup-bulk-merge">${icon('copy')}一键合并</button>
            </div>
            <div class="manual-list" id="dup-list"></div>
            <div class="duplicate-pagination" id="dup-pagination">
              <button class="button sm" type="button" id="dup-prev">上一页</button>
              <span id="dup-page-info"></span>
              <button class="button sm" type="button" id="dup-next">下一页</button>
            </div>`
          : emptyState({ title: '没有重复冲突', description: '本次运行没有发现可处理的重复条目。', iconName: 'checkCircle' })}
      </div>
      <div class="modal-foot">
        <span class="foot-note">仅列出 SHA1 不同的重复项；SHA1 相同的源文件/文件夹已自动删除。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
  if (items.length === 0) return dialog;

  const listBox = dialog.querySelector('#dup-list');
  const pagination = dialog.querySelector('#dup-pagination');
  const pageInfo = dialog.querySelector('#dup-page-info');
  const prevButton = dialog.querySelector('#dup-prev');
  const nextButton = dialog.querySelector('#dup-next');

  const itemHtml = (item) => {
    const isEpisode = item.kind === 'episode';
    return `
    <div class="duplicate-item">
      <div class="duplicate-head">
        <div class="duplicate-head-copy">
          <div><strong>${esc(item.sourceName)}</strong><span>目标已存在：${esc(item.targetName)}</span></div>
        </div>
        <span class="recognize-badge ${item.exactDuplicate || item.suspectedSame ? 'ai' : 'tmdb'}">${item.exactDuplicate ? '完全重复' : item.suspectedSame ? '疑似相同' : isEpisode ? '集重复' : '可合并'}</span>
      </div>
      <div class="duplicate-videos">
        <span class="mono">源：${esc(item.sourceVideoName)}</span>
        <span class="mono">目标：${esc(item.targetVideoName)}</span>
        ${item.kind === 'multi-folder' ? `<span>源目录 ${item.sourceVideos?.length || 0} 个视频，目标目录 ${item.targetVideos?.length || 0} 个视频</span>` : ''}
        ${item.sourceExtraFiles?.length || item.sourceDirs?.length ? `<span>源目录还有 ${item.sourceExtraFiles?.length || 0} 个附件、${item.sourceDirs?.length || 0} 个子目录</span>` : ''}
      </div>
      <div class="duplicate-suggest">${icon('film')}<span>${item.exactDuplicate ? (isEpisode ? '源文件和目标文件 SHA1 完全一致，删除源文件不会丢失目标副本' : '视频 SHA1 与目标完全一致，删除源文件夹不会丢失目标副本') : `将命名为：${esc(item.suggestedFile || '—')}`}</span></div>
      <div class="manual-foot">
        <span>${item.exactDuplicate ? (isEpisode ? '删除会把源文件移入网盘回收站。' : '删除会把整个源文件夹移入网盘回收站。') : item.suspectedSame ? '两个视频大小相同但 SHA1 不同，建议确认后再合并。' : isEpisode ? '合并后会移动到目标剧集的 Season 目录，并加版本后缀。' : '合并后会放在同一个电影文件夹下，Emby 会显示多版本。'}</span>
      </div>
    </div>`;
  };

  const renderPage = () => {
    if (page > totalPages) page = totalPages;
    if (page < 1) page = 1;
    const start = (page - 1) * pageSize;
    currentItems = items.slice(start, start + pageSize);
    listBox.innerHTML = currentItems.map(itemHtml).join('');
    pageInfo.textContent = `第 ${page} / ${totalPages} 页 · 共 ${items.length} 项`;
    pagination.style.display = totalPages > 1 ? 'flex' : 'none';
    prevButton.disabled = page <= 1;
    nextButton.disabled = page >= totalPages;
  };
  prevButton.addEventListener('click', () => {
    if (page > 1) {
      page -= 1;
      renderPage();
    }
  });
  nextButton.addEventListener('click', () => {
    if (page < totalPages) {
      page += 1;
      renderPage();
    }
  });

  const runAll = async (mode, button) => {
    if (!items.length) return;
    setButtonLoading(button, true);
    try {
      const result = await api(`/api/organize/targets/${target.id}/merge-bulk`, {
        method: 'POST',
        body: {
          sourceIds: items.map((item) => item.sourceId),
          mode,
          allowNonExact: mode === 'delete',
        },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(
        `${mode === 'merge' ? '已合并' : '已删除'} ${result.success || 0} 项${result.failed ? `，失败 ${result.failed} 项` : ''}${result.skipped ? `，跳过 ${result.skipped} 项` : ''}`,
        result.failed ? 'error' : 'success',
        6000,
      );
      if ((result.target?.pendingDuplicates?.length || 0) > 0) {
        const updated = state.organize.targets.find((entry) => entry.id === target.id);
        if (updated) setTimeout(() => openDuplicateConflictsModal(updated), 180);
      }
    } catch (error) {
      toast(error.message, 'error', 6000);
      setButtonLoading(button, false);
    }
  };
  const deleteButton = dialog.querySelector('#dup-bulk-delete');
  const mergeButton = dialog.querySelector('#dup-bulk-merge');
  deleteButton?.addEventListener('click', () => runAll('delete', deleteButton));
  mergeButton?.addEventListener('click', () => runAll('merge', mergeButton));
  renderPage();
  return dialog;
}

function openMergeDuplicateModal(target, item, mode) {
  const merge = mode === 'merge';
  const isEpisode = item.kind === 'episode';
  const dialog = createDialog({
    className: 'modal small-modal merge-modal',
    html: `
      ${modalHeader({
        eyebrow: merge ? 'MERGE VERSIONS' : 'KEEP BOTH',
        title: merge ? '合并为多版本' : '保留两个文件夹',
        description: merge
          ? (isEpisode ? '源视频会移动到目标剧集文件夹，并加版本后缀。' : '源视频会移动到目标文件夹，并加版本后缀。')
          : '源文件夹会改名为版本文件夹，不改视频内容。',
      })}
      <div class="modal-body">
        <div class="match-path">
          <span>${isEpisode ? '源剧集文件' : '源文件夹'}</span>
          <strong class="mono">${esc(item.sourceName)}</strong>
        </div>
        <div class="match-path" style="margin-top:8px">
          <span>${merge ? (isEpisode ? '目标剧集目录' : '目标文件夹') : '新文件夹'}</span>
          <strong class="mono">${esc(merge ? item.targetName : `${item.targetName} - 版本2`)}</strong>
        </div>
        <div class="merge-preview">
          ${merge
            ? `<span>合并后文件</span><strong class="mono">${esc(item.targetName)}/${esc(item.suggestedFile || '—')}</strong>`
            : `<span>保留方式</span><strong>两个独立文件夹，Emby 可能显示为两个条目</strong>`}
        </div>
        ${merge && item.suspectedSame ? `<div class="organize-warning" style="margin-top:12px">${icon('alert')}<span>两个视频大小或 SHA1 相同，疑似同一个文件。请确认后再合并。</span></div>` : ''}
        ${merge && !isEpisode ? `<label class="merge-check"><input type="checkbox" id="merge-delete-empty" checked /> 合并后删除已清空的源文件夹</label>` : ''}
        <div class="form-error" id="merge-error"></div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">${merge
          ? (isEpisode
            ? '只移动视频，不覆盖目标文件；合并后源剧集目录为空会自动删除，还有其它集或附件则保留。'
            : '只移动视频，不覆盖目标文件夹中的现有文件。')
          : '不会删除任何文件。'}</span>
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" id="merge-confirm">${icon('check')}${merge ? '确认合并' : '确认保留'}</button>
      </div>
    `,
  });
  const button = dialog.querySelector('#merge-confirm');
  const errorBox = dialog.querySelector('#merge-error');
  button.addEventListener('click', async () => {
    setButtonLoading(button, true);
    errorBox.classList.remove('show');
    try {
      const deleteEmpty = merge ? dialog.querySelector('#merge-delete-empty')?.checked !== false : false;
      const result = await api(`/api/organize/targets/${target.id}/merge`, {
        method: 'POST',
        body: {
          sourceId: item.sourceId,
          mode,
          deleteEmpty,
        },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      const left = result.target?.pendingDuplicates?.length || 0;
      toast(result.message || (merge ? '已合并为多版本' : '已保留两个文件夹'), 'success', 6000);
      if (left > 0) {
        const updated = state.organize.targets.find((entry) => entry.id === target.id);
        if (updated) setTimeout(() => openDuplicateConflictsModal(updated), 180);
      }
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(button, false);
    }
  });
  return dialog;
}

function openDeleteDuplicateModal(target, item) {
  const isEpisode = item.kind === 'episode';
  const dialog = createDialog({
    className: 'modal small-modal merge-modal',
    html: `
      ${modalHeader({
        eyebrow: 'DELETE DUPLICATE',
        title: isEpisode ? '删除重复剧集文件' : '删除重复文件夹',
        description: isEpisode ? '源文件与目标剧集文件的 SHA1 完全一致。' : '源文件夹与目标文件夹的视频 SHA1 完全一致。',
      })}
      <div class="modal-body">
        <div class="match-path">
          <span>要删除的${isEpisode ? '源文件' : '源文件夹'}</span>
          <strong class="mono">${esc(item.sourceName)}</strong>
        </div>
        <div class="match-path" style="margin-top:8px">
          <span>保留的目标${isEpisode ? '剧集文件' : '文件夹'}</span>
          <strong class="mono">${esc(isEpisode ? `${item.targetName}/${item.targetVideoName}` : item.targetName)}</strong>
        </div>
        ${isEpisode ? '' : `
        <div class="merge-preview">
          <span>源目录内容</span>
          <strong>1 个视频、${item.sourceExtraFiles?.length || 0} 个附件、${item.sourceDirs?.length || 0} 个子目录</strong>
        </div>`}
        <div class="organize-warning danger" style="margin-top:12px">${icon('alert')}<span>${isEpisode ? '源文件会进入网盘回收站，目标剧集文件会保留。' : '整个源文件夹会进入网盘回收站，包括字幕和附件。目标文件夹会保留。'}</span></div>
        <div class="form-error" id="delete-duplicate-error"></div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">这是删除操作，不是合并。</span>
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button danger" type="button" id="delete-duplicate-confirm">${icon('trash')}删除到回收站</button>
      </div>
    `,
  });
  const button = dialog.querySelector('#delete-duplicate-confirm');
  const errorBox = dialog.querySelector('#delete-duplicate-error');
  button.addEventListener('click', async () => {
    setButtonLoading(button, true);
    errorBox.classList.remove('show');
    try {
      const result = await api(`/api/organize/targets/${target.id}/merge`, {
        method: 'POST',
        body: { sourceId: item.sourceId, mode: 'delete' },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      const left = result.target?.pendingDuplicates?.length || 0;
      toast(result.message || '重复文件夹已删除', 'success', 6000);
      if (left > 0) {
        const updated = state.organize.targets.find((entry) => entry.id === target.id);
        if (updated) setTimeout(() => openDuplicateConflictsModal(updated), 180);
      }
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(button, false);
    }
  });
  return dialog;
}

function openUnorganizedModal(target) {
  const items = Array.isArray(target.pendingUnorganized) ? target.pendingUnorganized : [];
  const labels = {
    'no-video': '无视频',
    'target-exists': '目标已存在',
    duplicate: '重复冲突',
    unrecognized: '待识别',
    other: '其他原因',
  };
  const hints = {
    'no-video': '文件夹里没有视频文件，只有字幕或附件，无法自动整理；可手动删除或移走。',
    'target-exists': '目标文件夹已经存在，源文件夹里还有字幕/子目录，自动整理不会直接合并。',
    duplicate: '这是重复冲突，请到「重复冲突」里合并或删除。',
    unrecognized: '没有识别出片名，请到「待识别」里手动匹配。',
    other: '暂不支持自动处理，请按原因手动确认。',
  };
  return createDialog({
    className: 'modal manual-modal unorganized-modal',
    html: `
      ${modalHeader({
        eyebrow: 'UNORGANIZED ITEMS',
        title: `${target.name} · 未整理详情`,
        description: '这些条目不会被自动修改。下面是每一条的具体数量和原因。',
      })}
      <div class="modal-body">
        ${items.length
          ? `<div class="manual-list">${items.map((item) => {
              const category = item.category || 'other';
              return `
              <div class="manual-item">
                <div class="manual-head">
                  <div><strong>${esc(item.name)}</strong><span>${item.kind === 'video' ? '根目录视频' : item.kind === 'episode' ? '剧集文件' : '文件夹'} · ${esc(item.reason || '')}</span></div>
                  <span class="recognize-badge warn">${esc(labels[category] || labels.other)}</span>
                </div>
                <div class="manual-foot">
                  <span>${esc(hints[category] || hints.other)}</span>
                </div>
              </div>`;
            }).join('')}</div>`
          : emptyState({ title: '没有未整理条目', description: '所有可处理条目都已整理，剩余条目符合规范。', iconName: 'checkCircle' })}
      </div>
      <div class="modal-foot">
        <span class="foot-note">未整理不等于失败：无视频、目标已存在等会一直保留，直到手动处理。</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
}

function openManualIdentifyModal(target) {
  const items = Array.isArray(target.pendingManual) ? target.pendingManual : [];
  const isAv = target.namingMode === 'av';
  return createDialog({
    className: 'modal manual-modal',
    html: `
      ${modalHeader({
        eyebrow: 'MANUAL MATCH',
        title: `${target.name} · 待手动识别`,
        description: isAv
          ? '这些条目本地和 AI 都没有识别出番号。选择一个条目，手动填写正确番号。'
          : '这些条目本地和 AI 都没有识别成功。选择一个条目，用 TMDB 搜索结果重新匹配。',
      })}
      <div class="modal-body">
        ${items.length
          ? `<div class="manual-list">${items.map((item) => `
              <div class="manual-item">
                <div class="manual-head">
                  <div><strong>${esc(item.name)}</strong><span>${item.kind === 'folder' ? '文件夹' : '根目录视频'} · ${esc(item.reason)}</span></div>
                  <span class="recognize-badge ai">待识别</span>
                </div>
                <div class="manual-foot">
                  <span>${isAv
                    ? (item.parsedCode ? `本地番号：${esc(item.parsedCode)}` : '本地没有识别出番号')
                    : (item.parsedTitle ? `本地识别：${esc(item.parsedTitle)}${item.parsedYear ? ` (${item.parsedYear})` : ''}` : '本地没有识别出片名')}</span>
                  ${isAv
                    ? `<div class="duplicate-actions">
                        <button class="button sm" type="button" data-action="ai-av-item" data-target-id="${esc(target.id)}" data-item-id="${esc(item.id)}">${icon('sparkles')}AI 识别</button>
                        <button class="button sm primary" type="button" data-action="match-av-item" data-target-id="${esc(target.id)}" data-item-id="${esc(item.id)}">${icon('edit')}填写番号</button>
                      </div>`
                    : `<button class="button sm primary" type="button" data-action="match-manual-item" data-target-id="${esc(target.id)}" data-item-id="${esc(item.id)}">${icon('search')}重新匹配元数据</button>`}
                </div>
              </div>`).join('')}</div>`
          : emptyState({ title: '没有待识别条目', description: '本次运行的条目都已识别或跳过。', iconName: 'checkCircle' })}
      </div>
      <div class="modal-foot">
        <span class="foot-note">${isAv ? '填写番号后会立即修改网盘；下次运行会重新扫描并清空旧日志。' : '匹配后会立即修改网盘；下次运行会重新扫描并清空旧日志。'}</span>
        <button class="button" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
}

function openAvManualModal(target, item, suggestedCode = '') {
  const dialog = createDialog({
    className: 'modal match-modal',
    html: `
      ${modalHeader({
        eyebrow: 'MANUAL AV CODE',
        title: '手动填写番号',
        description: '填写正确番号后会新建/整理对应文件夹。',
      })}
      <div class="modal-body">
        <div class="match-path"><span>作品目录</span><strong class="mono">${esc(item.name)}</strong></div>
        <div class="field">
          <label for="av-manual-code">番号</label>
          <input class="input" id="av-manual-code" value="${esc(suggestedCode || item.parsedCode || '')}" placeholder="例如 DASD-504-C" autocomplete="off" />
          <span class="field-hint">格式为字母-数字，可保留 C / UC / U / LTX 后缀。</span>
        </div>
        <div class="form-error" id="av-manual-error"></div>
      </div>
      <div class="modal-foot">
        <button class="button" type="button" data-action="close-modal">取消</button>
        <button class="button primary" type="button" id="av-manual-apply">保存并整理</button>
      </div>
    `,
  });
  const input = dialog.querySelector('#av-manual-code');
  const errorBox = dialog.querySelector('#av-manual-error');
  const applyButton = dialog.querySelector('#av-manual-apply');
  const apply = async () => {
    errorBox.classList.remove('show');
    setButtonLoading(applyButton, true);
    try {
      const result = await api(`/api/organize/targets/${target.id}/manual`, {
        method: 'POST',
        body: {
          sourceId: item.sourceId,
          kind: item.kind,
          code: input.value.trim(),
        },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      const left = result.target?.pendingManual?.length || 0;
      toast(left > 0 ? `已整理，还剩 ${left} 个待识别` : '手动识别并整理完成', 'success');
      if (left > 0) {
        const updated = state.organize.targets.find((entry) => entry.id === target.id);
        if (updated) setTimeout(() => openManualIdentifyModal(updated), 180);
      }
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(applyButton, false);
    }
  };
  applyButton.addEventListener('click', apply);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      apply();
    }
  });
  setTimeout(() => input.focus(), 80);
}

function openMetadataMatchModal(target, item) {
  const baseTitle = item.parsedTitle || String(item.name || '').replace(/\.[^.]+$/, '');
  const pathText = `/${target.path && target.path !== '根目录' ? `${target.path}/` : ''}${item.name}`;
  const initialType = target.mediaType === 'tv'
    ? 'tv'
    : target.mediaType === 'movie'
      ? 'movie'
      : item.mediaType === 'tv'
        ? 'tv'
        : 'auto';
  const dialog = createDialog({
    className: 'modal match-modal',
    html: `
      ${modalHeader({
        eyebrow: 'REMATCH METADATA',
        title: '重新匹配元数据',
        description: '搜索 TMDB，选择正确影片或电视剧后应用匹配。',
      })}
      <div class="modal-body">
        <div class="match-path"><span>作品目录</span><strong class="mono">${esc(pathText)}</strong></div>
        <div class="match-searchbar">
          <select class="select match-type">
            <option value="auto" ${initialType === 'auto' ? 'selected' : ''}>自动</option>
            <option value="movie" ${initialType === 'movie' ? 'selected' : ''}>电影</option>
            <option value="tv" ${initialType === 'tv' ? 'selected' : ''}>电视剧</option>
          </select>
          <input class="input" id="match-query" value="${esc(baseTitle)}" placeholder="输入片名" autocomplete="off" />
          <button class="button primary" type="button" id="match-search">${icon('search')}搜索</button>
        </div>
        <div class="form-error" id="match-error"></div>
        <div class="match-results" id="match-results">
          <div class="match-empty">输入片名后搜索 TMDB</div>
        </div>
      </div>
      <div class="modal-foot match-foot">
        <button class="button danger" type="button" id="match-none">无匹配</button>
        <span class="foot-note">无匹配只会从待识别列表移除，不会修改 网盘文件。</span>
        <button class="button primary" type="button" id="match-apply" disabled>应用匹配</button>
      </div>
    `,
  });
  const queryInput = dialog.querySelector('#match-query');
  const searchButton = dialog.querySelector('#match-search');
  const resultBox = dialog.querySelector('#match-results');
  const errorBox = dialog.querySelector('#match-error');
  const applyButton = dialog.querySelector('#match-apply');
  const noneButton = dialog.querySelector('#match-none');
  const typeSelect = dialog.querySelector('.match-type');
  let currentResults = [];
  let selected = null;

  const renderResults = () => {
    if (currentResults.length === 0) {
      resultBox.innerHTML = '<div class="match-empty">没有匹配结果，换个片名或切换电影/电视剧再试</div>';
      return;
    }
    resultBox.innerHTML = currentResults.map((result) => `
      <button class="match-card ${selected?.id === result.id ? 'selected' : ''}" type="button" data-result-id="${esc(result.id)}" data-result-type="${esc(result.type || 'movie')}">
        <div class="match-poster">
          ${icon(result.type === 'tv' ? 'tv' : 'film')}
          ${result.poster ? `<img src="${esc(result.poster)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()" />` : ''}
        </div>
        <div class="match-copy">
          <strong>${esc(result.title)}</strong>
          <span>${result.year || '年份未知'} · ${result.type === 'tv' ? '电视剧' : '电影'}</span>
          <span class="mono">TMDB ${esc(result.id)}</span>
        </div>
      </button>
    `).join('');
    for (const card of resultBox.querySelectorAll('[data-result-id]')) {
      card.addEventListener('click', () => {
        selected = currentResults.find((result) => (
          result.id === card.dataset.resultId && (result.type || 'movie') === card.dataset.resultType
        )) || null;
        applyButton.disabled = !selected;
        renderResults();
      });
    }
  };

  const search = async () => {
    const query = queryInput.value.trim();
    if (!query) {
      toast('请输入片名', 'error');
      return;
    }
    errorBox.classList.remove('show');
    setButtonLoading(searchButton, true);
    resultBox.innerHTML = '<div class="match-empty">正在搜索 TMDB…</div>';
    try {
      const data = await api('/api/tmdb/search', {
        method: 'POST',
        body: { query, type: typeSelect.value },
      });
      currentResults = data.results || [];
      selected = null;
      applyButton.disabled = true;
      renderResults();
    } catch (error) {
      currentResults = [];
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      resultBox.innerHTML = '<div class="match-empty">搜索失败</div>';
    } finally {
      setButtonLoading(searchButton, false);
    }
  };

  searchButton.addEventListener('click', search);
  typeSelect.addEventListener('change', () => {
    if (queryInput.value.trim()) search();
  });
  queryInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      search();
    }
  });
  applyButton.addEventListener('click', async () => {
    if (!selected) return;
    const year = selected.year || item.parsedYear;
    if (!year) {
      toast('该结果没有年份，请换一个结果或手动填写', 'error');
      return;
    }
    setButtonLoading(applyButton, true);
    try {
      const result = await api(`/api/organize/targets/${target.id}/manual`, {
        method: 'POST',
        body: {
          sourceId: item.sourceId,
          kind: item.kind,
          title: selected.title,
          year,
          tmdbId: selected.id,
          mediaType: selected.type || (typeSelect.value === 'tv' ? 'tv' : 'movie'),
        },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      const left = result.target?.pendingManual?.length || 0;
      toast(left > 0 ? `已应用匹配，还剩 ${left} 个待识别` : '已应用匹配并整理', 'success');
      if (left > 0) {
        const updated = state.organize.targets.find((entry) => entry.id === target.id);
        if (updated) setTimeout(() => openManualIdentifyModal(updated), 180);
      }
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(applyButton, false);
    }
  });
  noneButton.addEventListener('click', async () => {
    setButtonLoading(noneButton, true);
    try {
      const result = await api(`/api/organize/targets/${target.id}/manual`, {
        method: 'POST',
        body: { sourceId: item.sourceId, kind: item.kind, ignore: true },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      const left = result.target?.pendingManual?.length || 0;
      toast(left > 0 ? `已标记无匹配，还剩 ${left} 个待识别` : '已标记无匹配，未修改 网盘文件', 'success');
      if (left > 0) {
        const updated = state.organize.targets.find((entry) => entry.id === target.id);
        if (updated) setTimeout(() => openManualIdentifyModal(updated), 180);
      }
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(noneButton, false);
    }
  });
  setTimeout(() => {
    if (baseTitle) search();
    else queryInput.focus();
  }, 80);
  return dialog;
}

function openOrganizeTargetModal(target = null) {
  const editing = Boolean(target);
  const value = target || {
    name: '',
    accountId: state.activeAccountId || '',
    cid: '0',
    path: '根目录',
    enabled: true,
    allowAI: true,
    autoApply: true,
    namingMode: 'movie',
    mediaType: 'auto',
    batchSize: 60,
    schedule: { mode: 'daily', time: '03:00', weekdays: [1], intervalMinutes: 1440 },
  };
  const schedule = value.schedule || {};
  const weekdays = Array.isArray(schedule.weekdays) ? schedule.weekdays : [1];
  const dialog = createDialog({
    html: `
      ${modalHeader({
        eyebrow: editing ? 'EDIT ORGANIZE TARGET' : 'NEW ORGANIZE TARGET',
        title: editing ? '编辑定时整理目录' : '添加定时整理目录',
        description: '每个目录独立保存、独立定时，到时间后自动扫描并执行整理。',
      })}
      <form id="organize-target-form">
        <div class="modal-body">
          <div class="form-error" id="organize-target-error"></div>
          <div class="form-grid">
            <div class="field">
              <label for="target-name">名称</label>
              <input class="input" id="target-name" value="${esc(value.name)}" placeholder="例如：电影整理" required maxlength="60" autocomplete="off" />
            </div>
            <div class="field">
              <label for="target-enabled-label">状态</label>
              <div class="switch-row" style="padding:0;border:0;min-height:40px">
                <div class="switch-row-copy"><strong>启用</strong><span>关闭后不参与定时</span></div>
                <button class="switch ${value.enabled !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${value.enabled !== false}" data-action="toggle-switch" id="target-enabled"></button>
              </div>
            </div>
            <div class="field">
              <label for="target-account">网盘账号</label>
              <select class="select" id="target-account">
                ${state.accounts.length
                  ? state.accounts.map((account) => `<option value="${esc(account.id)}" ${((value.accountId || state.activeAccountId) === account.id) ? 'selected' : ''}>${esc(accountOptionLabel(account))}</option>`).join('')
                  : '<option value="">未添加账号</option>'}
              </select>
              <span class="field-hint">整理扫描和重命名使用这个账号。</span>
            </div>
            <div class="field span-2">
              <label for="target-naming-mode">命名方式</label>
              <select class="select" id="target-naming-mode">
                <option value="movie" ${value.namingMode !== 'av' ? 'selected' : ''}>正常影视命名（TMDB / 年份）</option>
                <option value="av" ${value.namingMode === 'av' ? 'selected' : ''}>日本番号命名（DASD-504-C）</option>
              </select>
              <span class="field-hint">番号模式会提取字母-数字番号，保留 C / UC / U / LTX 后缀；本地无法识别时再调用 AI。</span>
            </div>
            <div class="field">
              <label for="target-media-type">媒体类型</label>
              <select class="select" id="target-media-type">
                <option value="auto" ${(!value.mediaType || value.mediaType === 'auto') ? 'selected' : ''}>自动识别</option>
                <option value="movie" ${value.mediaType === 'movie' ? 'selected' : ''}>电影</option>
                <option value="tv" ${value.mediaType === 'tv' ? 'selected' : ''}>电视剧</option>
              </select>
              <span class="field-hint">自动会按剧集结构判断；手动识别时会用这里选择的类型搜索 TMDB。</span>
            </div>
            <div class="field">
              <label for="target-batch-size">每次最多整理</label>
              <input class="input" id="target-batch-size" type="number" min="1" max="120" value="${esc(value.batchSize || 60)}" />
              <span class="field-hint">默认 60，最多 120。数量多时分批执行，剩余项目下次继续；本轮未整理的影片不会生成 STRM。</span>
            </div>
            <div class="field span-2">
              <label>整理目录</label>
              <div class="input-group">
                <input class="input" id="target-path" value="${esc(value.path || '根目录')}" readonly tabindex="-1" aria-readonly="true" />
                <button class="button" type="button" id="target-pick" style="height:40px;border-radius:0 11px 11px 0;border-left:0">${icon('folderOpen')}选择目录</button>
              </div>
              <input type="hidden" id="target-cid" value="${esc(value.cid || '0')}" />
            </div>
            <div class="field">
              <label for="target-mode">定时模式</label>
              <select class="select" id="target-mode">
                ${[['manual', '不再执行（仅手动 / 联动）'], ['daily', '每天'], ['weekly', '每周'], ['interval', '固定间隔']].map(([key, label]) => `<option value="${key}" ${schedule.mode === key ? 'selected' : ''}>${label}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="target-time">执行时间</label>
              <input class="input" id="target-time" type="time" value="${esc(schedule.time || '03:00')}" />
              <span class="field-hint">每天/每周模式使用这个时间。</span>
            </div>
            <div class="field span-2">
              <span class="field-label">星期（每周模式）</span>
              <div class="weekday-picker">
                ${['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((label, index) => `
                  <label class="weekday-chip"><input type="checkbox" value="${index}" ${weekdays.includes(index) ? 'checked' : ''} data-target-weekday />${label}</label>
                `).join('')}
              </div>
            </div>
            <div class="field">
              <label for="target-interval">间隔分钟（间隔模式）</label>
              <input class="input" id="target-interval" type="number" min="10" max="10080" value="${esc(schedule.intervalMinutes || 1440)}" />
            </div>
            <div class="field">
              <label for="target-ai-label">识别</label>
              <div class="switch-row" style="padding:0;border:0;min-height:40px">
                <div class="switch-row-copy"><strong>AI 兜底</strong><span>仅本地识别失败时调用</span></div>
                <button class="switch ${value.allowAI !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${value.allowAI !== false}" data-action="toggle-switch" id="target-allow-ai"></button>
              </div>
            </div>
          </div>
          <div style="margin-top:14px;padding:2px 14px;border:1px solid #e7eee8;border-radius:12px;background:#fbfcfb">
            <div class="switch-row">
              <div class="switch-row-copy"><strong>到点自动执行</strong><span>关闭后定时只扫描不修改；手动运行仍会执行。</span></div>
              <button class="switch ${value.autoApply !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${value.autoApply !== false}" data-action="toggle-switch" id="target-auto-apply"></button>
            </div>
          </div>
          <div class="pipeline-tip" style="margin-top:14px">${icon('alert')}<span>定时整理会直接修改 网盘文件。已符合规范的文件夹和视频会自动跳过；每个目录的定时互相独立。</span></div>
        </div>
        <div class="modal-foot">
          <span class="foot-note">保存后立即写入配置并计算下次运行时间。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="target-submit">${icon('check')}保存</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#organize-target-form');
  const errorBox = dialog.querySelector('#organize-target-error');
  dialog.querySelector('#target-account').addEventListener('change', () => {
    dialog.querySelector('#target-cid').value = '0';
    dialog.querySelector('#target-path').value = '根目录';
  });
  dialog.querySelector('#target-path').addEventListener('mousedown', (event) => event.preventDefault());
  dialog.querySelector('#target-pick').addEventListener('click', () => {
    openFolderPicker({
      accountId: dialog.querySelector('#target-account').value || '',
      initialCid: dialog.querySelector('#target-cid').value,
      initialName: dialog.querySelector('#target-path').value,
      initialPath: dialog.querySelector('#target-path').value,
      onSelect: (folder) => {
        dialog.querySelector('#target-cid').value = folder.cid;
        dialog.querySelector('#target-path').value = folder.path;
        if (!dialog.querySelector('#target-name').value.trim() && folder.name !== '根目录') {
          dialog.querySelector('#target-name').value = folder.name.split('/').pop();
        }
      },
    });
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const submit = dialog.querySelector('#target-submit');
    setButtonLoading(submit, true);
    try {
      const checkedWeekdays = $$('[data-target-weekday]:checked', dialog).map((input) => Number(input.value));
      const body = {
        name: dialog.querySelector('#target-name').value.trim(),
        accountId: dialog.querySelector('#target-account').value,
        cid: dialog.querySelector('#target-cid').value,
        path: dialog.querySelector('#target-path').value,
        enabled: dialog.querySelector('#target-enabled').getAttribute('aria-checked') === 'true',
        allowAI: dialog.querySelector('#target-allow-ai').getAttribute('aria-checked') === 'true',
        autoApply: dialog.querySelector('#target-auto-apply').getAttribute('aria-checked') === 'true',
        namingMode: dialog.querySelector('#target-naming-mode').value === 'av' ? 'av' : 'movie',
        mediaType: ['auto', 'movie', 'tv'].includes(dialog.querySelector('#target-media-type').value)
          ? dialog.querySelector('#target-media-type').value
          : 'auto',
        batchSize: Number(dialog.querySelector('#target-batch-size').value || 60),
        schedule: {
          mode: dialog.querySelector('#target-mode').value,
          time: dialog.querySelector('#target-time').value || '03:00',
          weekdays: checkedWeekdays.length > 0 ? checkedWeekdays : [1],
          intervalMinutes: Number(dialog.querySelector('#target-interval').value || 1440),
        },
      };
      if (!body.name) throw new Error('请填写名称');
      if (editing) await api(`/api/organize/targets/${target.id}`, { method: 'PUT', body });
      else await api('/api/organize/targets', { method: 'POST', body });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(editing ? '定时整理目录已更新' : '定时整理目录已添加', 'success');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });
  setTimeout(() => dialog.querySelector('#target-name')?.focus(), 80);
}

function openEmbyProxyModal(proxy = null) {
  const editing = Boolean(proxy);
  const settings = state.settingsData?.settings || {};
  const value = proxy || {
    name: 'Emby 反代',
    embyUrl: settings.embyUrl || '',
    apiKey: settings.embyApiKey || '',
    listenPort: nextProxyPort(),
    strmRoot: '',
    clientUserAgent: '',
    streamMode: 'auto',
    publicEntry: '',
    skipTlsVerify: false,
    enabled: true,
  };

  const dialog = createDialog({
    html: `
      ${modalHeader({
        eyebrow: editing ? 'EDIT EMBY PROXY' : 'NEW EMBY PROXY',
        title: editing ? '编辑 Emby 反代' : '添加 Emby 反代',
        description: '播放器连接反代入口，SmartPan 拦截 STRM 播放请求并返回网盘 302 直链。',
      })}
      <form id="emby-proxy-form">
        <div class="modal-body">
          <div class="form-error" id="proxy-error"></div>
          <div class="form-grid">
            <div class="field">
              <label for="proxy-name">配置名称</label>
              <input class="input" id="proxy-name" value="${esc(value.name)}" placeholder="例如：客厅 Emby" required maxlength="60" autocomplete="off" />
            </div>
            <div class="field">
              <label for="proxy-port">反代端口</label>
              <input class="input" id="proxy-port" type="number" min="1024" max="65535" value="${esc(value.listenPort)}" required />
              <span class="field-hint">需要和 Docker 端口映射一致，例如 18096。</span>
            </div>
            <div class="field span-2">
              <label for="proxy-emby-url">Emby 地址</label>
              <input class="input" id="proxy-emby-url" value="${esc(value.embyUrl)}" placeholder="http://192.168.1.10:8096" required autocomplete="off" />
              <span class="field-hint">SmartPan 访问 Emby 的地址，不是反代入口。注意协议：Emby 默认 8096 通常是 <span class="mono">http</span>，HTTPS 通常是 <span class="mono">8920</span>。</span>
            </div>
            <div class="field span-2">
              <label for="proxy-api-key">Emby API Key</label>
              <input class="input" id="proxy-api-key" value="${esc(value.apiKey)}" placeholder="用于查询 STRM 文件路径" required autocomplete="off" />
            </div>
            <div class="field span-2">
              <label for="proxy-strm-root">Emby 看到的 STRM 根路径</label>
              <input class="input" id="proxy-strm-root" value="${esc(value.strmRoot)}" placeholder="例如 /volume1/docker/SmartPan/strm，可留空自动匹配" autocomplete="off" />
              <span class="field-hint">Emby 媒体库指向的宿主机目录。留空时 SmartPan 会按路径后缀在 <span class="mono">/strm</span> 下查找对应 STRM。</span>
            </div>
            <div class="field span-2">
              <label for="proxy-stream-mode">播放链路</label>
              <select class="select" id="proxy-stream-mode">
                <option value="auto" ${(value.streamMode || 'auto') === 'auto' ? 'selected' : ''}>自动：播放器 UA 可直连就 302，否则中转（推荐）</option>
                <option value="relay" ${value.streamMode === 'relay' ? 'selected' : ''}>SmartPan 直连中转（兼容性最好）</option>
                <option value="redirect" ${value.streamMode === 'redirect' ? 'selected' : ''}>302 直链（强制）</option>
              </select>
              <span class="field-hint">自动模式会用播放器自己的 UA 解析网盘直链；直链能访问就 302（外网不占上行），否则由 SmartPan 中转。部分网盘直链会绑定获取时的 UA。</span>
            </div>
            <div class="field">
              <label for="proxy-client-ua">STRM 直连客户端 UA</label>
              <input class="input" id="proxy-client-ua" value="${esc(value.clientUserAgent)}" placeholder="留空使用默认 UA" autocomplete="off" />
              <span class="field-hint">如果播放器直连网盘失败，可填写播放器 UA 后重试。</span>
            </div>
            <div class="field">
              <label for="proxy-entry">对外入口（可选）</label>
              <input class="input" id="proxy-entry" value="${esc(value.publicEntry)}" placeholder="留空自动使用 当前域名:端口" autocomplete="off" />
              <span class="field-hint">用于反向代理或域名访问时展示和复制。</span>
            </div>
          </div>

          <div style="margin-top:16px;padding:2px 14px;border:1px solid #e7eee8;border-radius:12px;background:#fbfcfb">
            <div class="switch-row">
              <div class="switch-row-copy"><strong>启用反代</strong><span>关闭后停止监听端口，但保留配置。</span></div>
              <button class="switch ${value.enabled !== false ? 'on' : ''}" type="button" role="switch" aria-checked="${value.enabled !== false}" data-action="toggle-switch" id="proxy-enabled"></button>
            </div>
            <div class="switch-row">
              <div class="switch-row-copy"><strong>忽略 Emby HTTPS 证书错误</strong><span>Emby 使用自签名证书时开启。</span></div>
              <button class="switch ${value.skipTlsVerify ? 'on' : ''}" type="button" role="switch" aria-checked="${value.skipTlsVerify}" data-action="toggle-switch" id="proxy-skip-tls"></button>
            </div>
          </div>

          <div class="pipeline-tip" style="margin-top:14px">${icon('info')}<span>反代只处理 <span class="mono">Videos/{id}/stream</span> 和 <span class="mono">original</span> 请求。字幕、图片、API 和其他请求会正常转发给 Emby。Docker 需要把该端口映射到宿主机。</span></div>
        </div>
        <div class="modal-foot">
          ${editing ? `<button class="button danger sm" type="button" id="proxy-delete">${icon('trash')}删除</button>` : ''}
          <span class="foot-note">保存后自动尝试启动</span>
          <button class="button" type="button" id="proxy-test">${icon('wifi')}测试连接</button>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="proxy-submit">${icon('check')}保存</button>
        </div>
      </form>
    `,
  });

  const form = dialog.querySelector('#emby-proxy-form');
  const errorBox = dialog.querySelector('#proxy-error');

  dialog.querySelector('#proxy-test').addEventListener('click', async (event) => {
    const button = event.currentTarget;
    setButtonLoading(button, true);
    try {
      const result = await api('/api/emby/test', {
        method: 'POST',
        body: {
          url: dialog.querySelector('#proxy-emby-url').value.trim(),
          apiKey: dialog.querySelector('#proxy-api-key').value.trim(),
          skipTlsVerify: dialog.querySelector('#proxy-skip-tls').getAttribute('aria-checked') === 'true',
        },
      });
      toast(`Emby 连接成功：${result.serverName || 'Emby'} ${result.version || ''}`.trim(), 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setButtonLoading(button, false);
    }
  });

  if (editing) {
    dialog.querySelector('#proxy-delete').addEventListener('click', () => {
      const target = proxy;
      openConfirm({
        title: `删除「${target.name}」？`,
        description: '会停止反代端口并删除配置，不影响 Emby 本身和已生成的 STRM。',
        confirmText: '删除反代',
        danger: true,
        onConfirm: async () => {
          await api(`/api/emby/proxies/${target.id}`, { method: 'DELETE' });
          dialog._smartClose();
          await refreshCore();
          await renderRoute(false);
          toast('Emby 反代已删除', 'success');
        },
      });
    });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const submit = dialog.querySelector('#proxy-submit');
    setButtonLoading(submit, true);
    try {
      const body = {
        name: dialog.querySelector('#proxy-name').value.trim(),
        listenPort: Number(dialog.querySelector('#proxy-port').value),
        embyUrl: dialog.querySelector('#proxy-emby-url').value.trim(),
        apiKey: dialog.querySelector('#proxy-api-key').value.trim(),
        strmRoot: dialog.querySelector('#proxy-strm-root').value.trim(),
        clientUserAgent: dialog.querySelector('#proxy-client-ua').value.trim(),
        streamMode: dialog.querySelector('#proxy-stream-mode').value,
        publicEntry: dialog.querySelector('#proxy-entry').value.trim(),
        enabled: dialog.querySelector('#proxy-enabled').getAttribute('aria-checked') === 'true',
        skipTlsVerify: dialog.querySelector('#proxy-skip-tls').getAttribute('aria-checked') === 'true',
      };
      const result = editing
        ? await api(`/api/emby/proxies/${proxy.id}`, { method: 'PUT', body })
        : await api('/api/emby/proxies', { method: 'POST', body });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      if (result.warning) toast(result.warning, 'error', 5000);
      else toast(editing ? '反代配置已更新' : '反代配置已创建并启动', 'success');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });

  setTimeout(() => dialog.querySelector('#proxy-name')?.focus(), 80);
}

function openAccountModal(account = null) {
  const editing = Boolean(account);
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: editing ? 'EDIT 115 ACCOUNT' : 'ADD 115 ACCOUNT',
        title: editing ? '编辑 115 账号' : '添加 115 账号',
        description: '可以扫码登录，也可以直接粘贴浏览器 Cookie。',
      })}
      <form id="account-form">
        <div class="modal-body">
          <div class="form-error" id="account-error"></div>
          <div class="field">
            <label for="account-name">账号备注</label>
            <input class="input" id="account-name" value="${esc(account?.name || '')}" placeholder="例如：主账号 / 小号" maxlength="60" autocomplete="off" />
            <span class="field-hint">用于媒体库、整理目录选择账号时区分。</span>
          </div>
          <div class="field" style="margin-top:14px">
            <label for="account-cookie">115 Cookie</label>
            <textarea class="textarea" id="account-cookie" placeholder="${editing ? '留空则保持现有登录；填写则更新 Cookie' : '扫码成功后会自动保存；也可以直接粘贴 Cookie'}"></textarea>
            <span class="field-hint">保存前会验证登录状态，并刷新用户名、容量和会员到期时间。</span>
          </div>
          ${editing ? `<div class="pipeline-tip" style="margin-top:12px">${icon('info')}<span>UID ${esc(account.userId || '—')} · ${esc(accountExpireLabel(account))} · ${account.spaceTotal > 0 ? `${fmtBytes(account.spaceUsed)} / ${fmtBytes(account.spaceTotal)}` : '容量未知'}</span></div>` : ''}
        </div>
        <div class="modal-foot">
          <button class="button" type="button" id="account-qr">${icon('qr')}${editing ? '重新扫码' : '扫码添加'}</button>
          <span class="foot-note">${editing ? '只改备注可以留空 Cookie。' : '扫码登录成功后会自动添加账号。'}</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="account-submit">${icon('check')}保存</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#account-form');
  const nameInput = dialog.querySelector('#account-name');
  const cookieInput = dialog.querySelector('#account-cookie');
  const errorBox = dialog.querySelector('#account-error');
  const submit = dialog.querySelector('#account-submit');
  const qrButton = dialog.querySelector('#account-qr');

  qrButton.addEventListener('click', () => {
    const name = nameInput.value.trim();
    dialog._smartClose();
    openQrModal({ accountId: editing ? account.id : '', name, add: !editing });
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const cookie = cookieInput.value.trim();
    if (!editing && !cookie) {
      errorBox.textContent = '请先扫码登录，或粘贴 115 Cookie';
      errorBox.classList.add('show');
      return;
    }
    setButtonLoading(submit, true);
    try {
      const body = { name: nameInput.value.trim() };
      if (cookie) body.cookie = cookie;
      if (editing) await api(`/api/accounts/${account.id}`, { method: 'PUT', body });
      else await api('/api/accounts', { method: 'POST', body });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(editing ? '115 账号已更新' : '115 账号已添加', 'success');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });
  setTimeout(() => nameInput.focus(), 80);
}

function openQrModal(options = {}) {
  if (state.qr) {
    state.qr.stopped = true;
    state.qr.dialog?._smartClose?.();
    stopQr();
  }
  const accountId = String(options.accountId || '')
    || (options.add === true ? '' : String(state.activeAccountId || ''));
  const dialog = createDialog({
    className: 'modal qr-modal',
    html: `
      ${modalHeader({
        eyebrow: '115 LOGIN',
        title: accountId ? '重新登录 115 账号' : '添加 115 账号',
        description: accountId ? '扫码后会把新的 Cookie 更新到该账号。' : '使用 115 手机客户端扫码并确认，扫码成功后自动添加账号。',
      })}
      <div class="modal-body">
        <div class="qr-layout" id="qr-layout">
          <div class="qr-frame"><div class="loading-mark">${icon('loader')}</div></div>
          <div class="qr-status"><i class="dot"></i><span>正在获取二维码…</span></div>
          <p class="qr-note">SmartPan 只保存登录凭证，不会上传你的网盘内容。二维码约 5 分钟有效。</p>
        </div>
      </div>
    `,
  });

  state.qr = { dialog, id: null, stopped: false, accountId, name: String(options.name || '') };
  dialog.addEventListener('close', stopQr);
  startQr(dialog).catch((error) => {
    renderQrError(dialog, error.message);
  });
}

function stopQr() {
  if (state.qr) state.qr.stopped = true;
  state.qr = null;
}

function qr123ImageDataUrl(content) {
  const generator = globalThis.qrcode;
  if (typeof generator !== 'function') throw new Error('二维码组件未加载，请刷新页面重试');
  const qr = generator(0, 'M');
  qr.addData(content);
  qr.make();
  return qr.createDataURL(6, 2);
}

function openQr123Modal(options = {}) {
  if (state.qr123) {
    state.qr123.stopped = true;
    state.qr123.dialog?._smartClose?.();
    stopQr123();
  }
  const accountId = String(options.accountId || '');
  const dialog = createDialog({
    className: 'modal qr-modal',
    html: `
      ${modalHeader({
        eyebrow: '123PAN APP LOGIN',
        title: accountId ? '重新扫码登录 123 云盘' : '扫码添加 123 云盘',
        description: accountId
          ? '扫码后会把新的登录凭证更新到该账号。'
          : '打开 123 云盘 App 扫一扫并确认，扫码成功后自动添加账号。',
      })}
      <div class="modal-body">
        <div class="qr-layout" id="qr-123-layout">
          <div class="qr-frame"><div class="loading-mark">${icon('loader')}</div></div>
          <div class="qr-status"><i class="dot"></i><span>正在获取二维码…</span></div>
          <p class="qr-note">SmartPan 只保存登录凭证，不会保存密码，也不会上传网盘内容。请在 123 云盘 App 中扫码并确认登录。</p>
        </div>
      </div>
    `,
  });
  state.qr123 = {
    dialog,
    sessionId: null,
    stopped: false,
    accountId,
    name: String(options.name || ''),
    failures: 0,
  };
  dialog.addEventListener('close', () => {
    if (state.qr123?.dialog === dialog) stopQr123();
  });
  startQr123(dialog).catch((error) => {
    renderQr123Error(dialog, error.message);
  });
}

function stopQr123() {
  if (state.qr123) state.qr123.stopped = true;
  state.qr123 = null;
}

async function startQr123(dialog) {
  const session = state.qr123;
  if (!session || session.dialog !== dialog) return;
  const layout = dialog.querySelector('#qr-123-layout');
  if (!layout) return;
  session.stopped = false;
  session.failures = 0;
  layout.innerHTML = `
    <div class="qr-frame"><div class="loading-mark">${icon('loader')}</div></div>
    <div class="qr-status"><i class="dot"></i><span>正在获取二维码…</span></div>
    <p class="qr-note">二维码由 123 云盘生成，仅用于本次登录。</p>
  `;
  const result = await api('/api/accounts/123/qr/start', {
    method: 'POST',
    body: { accountId: session.accountId || '', name: session.name || '' },
  });
  if (!state.qr123 || state.qr123 !== session || session.stopped || !dialog.open) return;
  session.sessionId = result.sessionId;
  const imageUrl = qr123ImageDataUrl(result.qrContent || '');
  layout.innerHTML = `
    <div class="qr-frame"><img src="${esc(imageUrl)}" alt="123 云盘登录二维码" /></div>
    <div class="qr-status" id="qr-123-status"><i class="dot"></i><span>等待扫码…</span></div>
    <p class="qr-note">打开 123 云盘 App 扫一扫，扫码后请在手机上确认登录。二维码约 ${Math.max(1, Math.round((Number(result.expiresIn) || 180) / 60))} 分钟有效。</p>
  `;
  hydrate(dialog);
  runQr123Loop(dialog, session);
}

function renderQr123Error(dialog, message) {
  const layout = dialog?.querySelector?.('#qr-123-layout');
  if (!layout) return;
  layout.innerHTML = `
    <div class="qr-frame" style="color:var(--muted)">${icon('alert')}</div>
    <div class="qr-status"><i class="dot" style="background:var(--red);animation:none"></i><span>${esc(message || '登录失败')}</span></div>
    <button class="button primary" type="button" data-action="qr123-restart" style="margin-top:15px">${icon('refresh')}重新获取</button>
  `;
  hydrate(layout);
}

async function runQr123Loop(dialog, session) {
  while (state.qr123 === session && !session.stopped && dialog.open) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (state.qr123 !== session || session.stopped || !dialog.open) return;
    let result;
    try {
      result = await api('/api/accounts/123/qr/poll', {
        method: 'POST',
        body: { sessionId: session.sessionId },
      });
      session.failures = 0;
    } catch (error) {
      session.failures += 1;
      if (session.failures >= 3) {
        session.stopped = true;
        renderQr123Error(dialog, error.message);
        return;
      }
      continue;
    }
    if (state.qr123 !== session || session.stopped || !dialog.open) return;
    if (result.status === 'success') {
      session.stopped = true;
      state.qr123 = null;
      dialog._smartClose();
      resetBrowse();
      toast(
        `${session.accountId ? '账号已重新登录' : '已添加 123 云盘账号'}：${result.account?.name || result.account?.userName || '登录成功'}`,
        'success',
      );
      await refreshCore();
      await renderRoute(false);
      return;
    }
    const statusElement = dialog.querySelector('#qr-123-status');
    if (result.status === 'scanned') {
      if (statusElement) statusElement.innerHTML = '<i class="dot"></i><span>已扫码，请在手机上确认登录…</span>';
      continue;
    }
    if (result.status === 'waiting') {
      if (statusElement) statusElement.innerHTML = '<i class="dot"></i><span>等待扫码…</span>';
      continue;
    }
    session.stopped = true;
    if (result.status === 'expired') {
      renderQr123Error(dialog, '二维码已过期，请重新获取');
    } else if (result.status === 'rejected') {
      renderQr123Error(dialog, result.message || '已取消登录，请重新获取二维码');
    } else {
      renderQr123Error(dialog, '扫码登录失败，请重新获取二维码');
    }
    return;
  }
}

async function startQr(dialog) {
  const session = state.qr;
  if (!session || session.dialog !== dialog) return;
  const layout = dialog.querySelector('#qr-layout');
  layout.innerHTML = `
    <div class="qr-frame"><div class="loading-mark">${icon('loader')}</div></div>
    <div class="qr-status"><i class="dot"></i><span>正在获取二维码…</span></div>
    <p class="qr-note">二维码约 5 分钟有效，请在手机 115 客户端中确认。</p>
  `;
  const result = await api('/api/115/qrcode/start', {
    method: 'POST',
    body: { accountId: session.accountId || '', name: session.name || '' },
  });
  if (!state.qr || state.qr !== session || session.stopped) return;
  session.id = result.id;
  layout.innerHTML = `
    <div class="qr-frame"><img src="${esc(result.imageUrl)}" alt="115 登录二维码" /></div>
    <div class="qr-status" id="qr-status"><i class="dot"></i><span>等待扫码…</span></div>
    <p class="qr-note">打开 115 手机客户端扫一扫。扫码后请在手机上点击确认登录。</p>
  `;
  hydrate(dialog);
  runQrLoop(dialog, session);
}

function renderQrError(dialog, message) {
  const layout = dialog.querySelector('#qr-layout');
  if (!layout) return;
  layout.innerHTML = `
    <div class="qr-frame" style="color:var(--muted)">${icon('alert')}</div>
    <div class="qr-status"><i class="dot" style="background:var(--red);animation:none"></i><span>${esc(message)}</span></div>
    <button class="button primary" type="button" data-action="qr-restart" style="margin-top:15px">${icon('refresh')}重新获取</button>
  `;
  hydrate(layout);
}

async function runQrLoop(dialog, session) {
  let failures = 0;
  // 115 的状态接口是长轮询：没有状态变化时服务端会挂起连接，因此这里必须串行请求，不能并发轮询。
  while (state.qr === session && !session.stopped && dialog.open) {
    try {
      const result = await api(`/api/115/qrcode/poll?id=${encodeURIComponent(session.id)}`);
      failures = 0;
      if (state.qr !== session || session.stopped) return;
      if (result.status === 'success') {
        session.stopped = true;
        state.qr = null;
        dialog._smartClose();
        resetBrowse();
        toast(
          `${session.accountId ? '账号已重新登录' : '已添加 115 账号'}：${result.account?.name || result.account?.userName || '登录成功'}`,
          'success',
        );
        await refreshCore();
        await renderRoute(false);
        return;
      }
      if (result.status === 'expired') {
        session.stopped = true;
        renderQrError(dialog, result.message || '二维码已过期');
        return;
      }
      const statusElement = dialog.querySelector('#qr-status');
      if (statusElement) {
        statusElement.innerHTML = `<i class="dot"></i><span>${esc(result.message || '等待扫码…')}</span>`;
      }
    } catch (error) {
      if (state.qr !== session || session.stopped) return;
      failures += 1;
      if (failures >= 3) {
        session.stopped = true;
        renderQrError(dialog, error.message || '二维码状态查询失败');
        return;
      }
      const statusElement = dialog.querySelector('#qr-status');
      if (statusElement) {
        statusElement.innerHTML = `<i class="dot"></i><span>网络波动，正在重试…</span>`;
      }
      await new Promise((resolve) => setTimeout(resolve, 1200));
      continue;
    }
    if (state.qr === session && !session.stopped) {
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
  }
}

function showLogin(session = {}) {
  if ($('#login-page')) return;
  if (state.refreshTimer) {
    clearInterval(state.refreshTimer);
    state.refreshTimer = null;
  }
  document.body.classList.add('login-mode');
  document.body.classList.remove('booting');
  document.title = '登录 · SmartPan';
  const defaultCredentials = session.defaultCredentials === true;
  const version = String(session.version || state.system?.version || '');
  const page = document.createElement('div');
  page.id = 'login-page';
  page.className = 'login-page';
  page.innerHTML = `
    <div class="login-orb login-orb-a" aria-hidden="true"></div>
    <div class="login-orb login-orb-b" aria-hidden="true"></div>
    <div class="login-orb login-orb-c" aria-hidden="true"></div>
    <div class="login-shell">
      <section class="login-brand">
        <div class="login-brand-head">
          <span class="login-logo">${LOGIN_BRAND_LOGO}</span>
          <span class="login-brand-name">SmartPan</span>
        </div>
        <div class="login-brand-body">
          <span class="login-eyebrow">多云盘 · STRM · EMBY</span>
          <h1>把你的云盘<br><em>变成私人影院。</em></h1>
          <p>从 115 / 123 / 光鸭云盘生成 STRM 索引，让 Emby 直接播放你的电影与剧集。所有整理、刮削与自动化，都在一个安静的工作台里完成。</p>
          <div class="login-features">
            <span>${icon('cloud')}115 / 123 / 光鸭云盘</span>
            <span>${icon('database')}STRM 索引</span>
            <span>${icon('play')}Emby 直达</span>
            <span>${icon('film')}JAV 刮削</span>
            <span>${icon('download')}字幕下载</span>
            <span>${icon('image')}海报墙</span>
          </div>
        </div>
        <div class="login-brand-foot">Go beyond the cloud.</div>
      </section>
      <section class="login-card">
        <div class="login-mobile-brand">
          <span class="login-logo">${LOGIN_BRAND_LOGO}</span>
          <span>SmartPan</span>
        </div>
        <span class="login-card-eyebrow">CONTROL CONSOLE</span>
        <h2>欢迎回来</h2>
        <p class="login-card-subtitle">登录后继续管理你的媒体工作台</p>
        <form id="login-form" class="login-form" novalidate>
          <div class="login-field">
            <label for="login-username">账号</label>
            <div class="login-input-wrap">
              ${icon('user')}
              <input id="login-username" type="text" value="" autocomplete="off" placeholder="输入登录账号" required />
            </div>
          </div>
          <div class="login-field">
            <label for="login-password">密码</label>
            <div class="login-input-wrap">
              ${icon('lock')}
              <input id="login-password" type="password" autocomplete="current-password" placeholder="输入登录密码" required />
              <button class="login-eye" type="button" id="login-eye" aria-label="显示密码">${icon('eye')}</button>
            </div>
          </div>
          <div class="form-error login-error" id="login-error" role="alert"></div>
          <button class="button primary login-submit" type="submit"><span>进入控制台</span>${icon('arrowRight')}</button>
        </form>
        ${defaultCredentials ? `
          <div class="login-default-hint">
            ${icon('shield')}
            <div>
              <strong>默认账号 <b>smartpan</b> · 默认密码 <b>smartpan</b></strong>
              <span>首次登录后请立即到设置修改账号和密码</span>
            </div>
          </div>
        ` : ''}
        <div class="login-card-foot">${icon('lock')}<span>凭据只保存在本机数据目录</span></div>
      </section>
    </div>
    <div class="login-footnote">SmartPan${version ? ` · v${esc(version)}` : ''}<span>·</span>多云盘 · STRM · EMBY</div>
  `;
  document.body.prepend(page);
  const form = page.querySelector('#login-form');
  const usernameInput = page.querySelector('#login-username');
  const passwordInput = page.querySelector('#login-password');
  const eyeButton = page.querySelector('#login-eye');
  const errorBox = page.querySelector('#login-error');
  const submit = form.querySelector('button[type="submit"]');
  eyeButton.addEventListener('click', () => {
    const visible = passwordInput.type === 'text';
    passwordInput.type = visible ? 'password' : 'text';
    eyeButton.innerHTML = icon(visible ? 'eye' : 'eyeOff');
    eyeButton.setAttribute('aria-label', visible ? '显示密码' : '隐藏密码');
    passwordInput.focus();
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const enteredUsername = usernameInput.value.trim();
    const enteredPassword = passwordInput.value;
    if (!enteredUsername) {
      errorBox.textContent = '请输入登录账号';
      errorBox.classList.add('show');
      usernameInput.focus();
      return;
    }
    if (!enteredPassword) {
      errorBox.textContent = '请输入登录密码';
      errorBox.classList.add('show');
      passwordInput.focus();
      return;
    }
    setButtonLoading(submit, true);
    try {
      await api('/api/login', {
        method: 'POST',
        body: { username: enteredUsername, password: enteredPassword },
      });
      document.body.classList.remove('login-mode');
      page.remove();
      await boot();
    } catch (error) {
      errorBox.textContent = error.message || '登录失败，请重试';
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
      passwordInput.select();
    }
  });
  setTimeout(() => {
    if (usernameInput.value.trim()) passwordInput.focus();
    else usernameInput.focus();
  }, 80);
}

/* ---------- Actions ---------- */

async function syncAll(button) {
  if (automationBlocksManual()) {
    toast('自动联动正在运行，请等待完成后再手动同步', 'info');
    return;
  }
  if (!hasConnectedAccount()) {
    toast('请先连接网盘账号', 'error');
    openAccountModal();
    return;
  }
  if ((state.overview?.stats?.libraries || 0) === 0) {
    toast('请先创建媒体库', 'error');
    openLibraryModal();
    return;
  }
  setButtonLoading(button, true);
  try {
    const result = await api('/api/libraries/sync-all', { method: 'POST' });
    toast(result.tasks?.length ? `已创建 ${result.tasks.length} 个同步任务` : '没有需要同步的媒体库', 'success');
    await refreshCore();
    await renderRoute(false);
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

async function organizeScan(button) {
  if (!hasConnectedAccount()) {
    toast('请先连接网盘账号', 'error');
    openAccountModal();
    return;
  }
  if (state.organize.scanning) return;
  state.organize.scanning = true;
  state.organize.plan = null;
  state.organize.result = null;
  await renderRoute(false);
  try {
    const result = await api('/api/organize/preview', {
      method: 'POST',
      body: {
        cid: state.organize.cid,
        accountId: state.organize.accountId || state.activeAccountId || '',
        allowAI: state.organize.allowAI,
      },
    });
    state.organize.plan = result.plan;
    toast(`扫描完成：${result.plan.operations.length} 个可整理项目`, 'success');
  } catch (error) {
    toast(error.message, 'error', 6000);
  } finally {
    state.organize.scanning = false;
    await renderRoute(false);
  }
}

async function organizeApply(button) {
  const checked = $$('[data-organize-check]:checked').map((element) => element.dataset.id);
  if (checked.length === 0) {
    toast('请至少选择一个整理项目', 'error');
    return;
  }
  if (state.organize.applying) return;
  openConfirm({
    title: `执行 ${checked.length} 个整理操作？`,
    description: `这会直接重命名/移动网盘上的文件夹和视频文件，<strong>不可撤销</strong>。每个操作之间会等待 ${esc(state.settingsData?.settings?.organizeIntervalMs || 1500)} 毫秒。<br /><br />执行完成后，还需要重新同步对应媒体库，Emby 才会看到新路径。`,
    confirmText: '确认整理',
    danger: true,
    onConfirm: async () => {
      state.organize.applying = true;
      try {
        const result = await api('/api/organize/apply', {
          method: 'POST',
          body: {
            planId: state.organize.plan?.id,
            ids: checked,
          },
        });
        state.organize.plan = null;
        state.organize.result = result;
        await renderRoute(false);
        if (result.fatal) toast(result.fatal, 'error', 7000);
        else if (result.failed > 0) toast(`整理完成：成功 ${result.success}，失败 ${result.failed}`, 'error', 6000);
        else toast(`整理完成：成功 ${result.success} 项`, 'success');
      } finally {
        state.organize.applying = false;
      }
    },
  });
}


async function syncLibrary(id) {
  if (automationBlocksManual()) {
    toast('自动联动正在运行，请等待完成后再手动同步', 'info');
    return;
  }
  const library = state.overview?.libraries?.find((item) => item.id === id);
  if (!library) return;
  try {
    await api(`/api/libraries/${id}/sync`, { method: 'POST' });
    toast(`「${library.name}」同步任务已创建`, 'success');
    await refreshCore();
    await renderRoute(false);
  } catch (error) {
    toast(error.message, 'error');
  }
}

function settingsBody() {
  return {
    authUsername: $('#auth-username')?.value.trim() || '',
    authPassword: $('#auth-password')?.value || '',
    authPasswordConfirm: $('#auth-password-confirm')?.value || '',
    streamBaseUrl: $('#stream-base-url')?.value.trim() || '',
    embyUrl: $('#emby-url')?.value.trim() || '',
    embyApiKey: $('#emby-key')?.value.trim() || '',
    autoRefreshEmby: $('#auto-refresh-emby')?.getAttribute('aria-checked') === 'true',
    downloadUserAgent: $('#download-ua')?.value.trim() || '',
    maxScanDepth: Number($('#max-depth')?.value || 12),
  };
}

function organizerSettingsBody() {
  const tmdbIntervalValue = $('#org-tmdb-request-interval')?.value;
  return {
    organizeIntervalMs: Number($('#org-organize-interval')?.value || 1500),
    organizeScanDepth: Number($('#org-organize-scan-depth')?.value || 3),
    organizeAiMaxCalls: Number($('#org-ai-max-calls')?.value ?? 8),
    avPrefixes: $('#org-av-prefixes')?.value || '',
    tmdbApiKey: $('#org-tmdb-api-key')?.value.trim() || '',
    omdbApiKey: $('#org-omdb-api-key')?.value.trim() || '',
    tmdbLanguage: $('#org-tmdb-language')?.value || 'zh-CN',
    tmdbApiBase: $('#org-tmdb-api-base')?.value.trim() || 'https://api.themoviedb.org',
    tmdbImageBase: $('#org-tmdb-image-base')?.value.trim() || 'https://image.tmdb.org',
    tmdbRequestIntervalMs: tmdbIntervalValue === '' || tmdbIntervalValue === undefined ? 250 : Number(tmdbIntervalValue),
    tmdbProxyEnabled: $('#org-tmdb-proxy-enabled')?.getAttribute('aria-checked') === 'true',
    tmdbProxyUrl: $('#org-tmdb-proxy-url')?.value.trim() || '',
    tmdbProxyUsername: $('#org-tmdb-proxy-username')?.value.trim() || '',
    tmdbProxyPassword: $('#org-tmdb-proxy-password')?.value || '',
    aiBaseUrl: $('#org-ai-base-url')?.value.trim() || '',
    aiApiKey: $('#org-ai-api-key')?.value.trim() || '',
    aiModel: $('#org-ai-model')?.value.trim() || 'gpt-4o-mini',
  };
}

async function saveOrganizerSettings(form) {
  const button = form.querySelector('button[type="submit"]');
  setButtonLoading(button, true);
  try {
    await api('/api/settings', { method: 'PUT', body: organizerSettingsBody() });
    await refreshCore();
    await renderRoute(false);
    toast('整理设置已保存', 'success');
  } catch (error) {
    toast(error.message, 'error', 6000);
  } finally {
    setButtonLoading(button, false);
  }
}

async function saveSettings(form) {
  const button = form.querySelector('button[type="submit"]');
  setButtonLoading(button, true);
  try {
    const result = await api('/api/settings', { method: 'PUT', body: settingsBody() });
    toast(result.warnings?.length ? result.warnings.join('；') : '设置已保存', result.warnings?.length ? 'info' : 'success');
    await refreshCore();
    await renderRoute(false);
  } catch (error) {
    toast(error.message, 'error');
    setButtonLoading(button, false);
  }
}

async function testConnection(button) {
  setButtonLoading(button, true);
  try {
    const result = await api('/api/115/test', { method: 'POST' });
    if (state.overview) state.overview.account = result.account;
    updateChrome();
    const provider = state.overview?.account?.provider ? providerText(state.overview.account.provider) : '网盘';
    toast(`${provider} 连接正常：${result.account?.userName || '已认证'}`, 'success');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

function openAddAccountChoice() {
  const dialog = createDialog({
    html: `
      ${modalHeader({
        eyebrow: 'ADD ACCOUNT',
        title: '添加网盘账号',
        description: '选择要接入的云盘类型，添加后可在媒体库、整理目录和播放中绑定该账号。',
      })}
      <div class="modal-body">
        <div class="account-empty" style="margin-top:0;flex-wrap:wrap">
          <div style="min-width:240px">
            <strong>115 网盘</strong>
            <span>支持扫码登录或粘贴浏览器 Cookie。通过 115 官方接口浏览、播放和整理。</span>
            <div style="margin-top:12px"><button class="button primary" type="button" id="add-account-choice-115">${icon('plus')}添加 115 网盘</button></div>
          </div>
          <div style="min-width:240px">
            <strong>123 云盘</strong>
            <span>支持开放平台 Client ID / Client Secret、手机号密码，或使用 123 云盘 App 扫码登录。</span>
            <div style="margin-top:12px"><button class="button" type="button" id="add-account-choice-123">${icon('plus')}添加 123 云盘</button></div>
          </div>
          <div style="min-width:240px">
            <strong>光鸭云盘</strong>
            <span>使用手机号 + 短信验证码登录，自动保存 Access Token / Refresh Token。</span>
            <div style="margin-top:12px"><button class="button" type="button" id="add-account-choice-guangya">${icon('plus')}添加光鸭云盘</button></div>
          </div>
        </div>
      </div>
      <div class="modal-foot">
        <button class="button" type="button" data-action="close-modal">取消</button>
      </div>
    `,
  });
  dialog.querySelector('#add-account-choice-115').addEventListener('click', () => {
    dialog._smartClose();
    openAccountModal();
  });
  dialog.querySelector('#add-account-choice-123').addEventListener('click', () => {
    dialog._smartClose();
    openAccount123Modal();
  });
  dialog.querySelector('#add-account-choice-guangya').addEventListener('click', () => {
    dialog._smartClose();
    openAccountGuangyaModal();
  });
}

function openAccount123Modal(account = null) {
  const editing = Boolean(account);
  const webAccount = editing && account.loginMode === 'web';
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: editing ? (webAccount ? 'EDIT 123PAN WEB ACCOUNT' : 'EDIT 123PAN ACCOUNT') : 'ADD 123PAN ACCOUNT',
        title: editing ? (webAccount ? '编辑 123 云盘网页账号' : '编辑 123 云盘账号') : '添加 123 云盘账号',
        description: webAccount
          ? '此账号通过 123 云盘网页端登录（App 扫码或手机号密码），不保存密码。'
          : '可以使用开放平台凭证、手机号密码或 123 云盘 App 扫码登录。',
      })}
      <form id="account-123-form">
        <div class="modal-body">
          <div class="form-error" id="account-123-error"></div>
          <div class="field">
            <label for="account-123-name">账号备注</label>
            <input class="input" id="account-123-name" value="${esc(account?.name || '')}" placeholder="例如：123 主账号" maxlength="60" autocomplete="off" />
            <span class="field-hint">用于媒体库、整理目录和播放链接选择账号时区分。</span>
          </div>
          ${webAccount ? `
            <div class="pipeline-tip" style="margin-top:12px">${icon('info')}<span>123 网页端登录 · UID ${esc(account.userId || '—')} · ${esc(accountExpireLabel(account))} · ${account.spaceTotal > 0 ? `${fmtBytes(account.spaceUsed)} / ${fmtBytes(account.spaceTotal)}` : '容量未知'}</span></div>
            <p class="field-hint" style="margin-top:12px">登录凭证只保存在服务端；需要重新登录时可以使用“重新扫码登录”或“用密码重新登录”。SmartPan 不会保存密码。</p>
          ` : `
            <div class="field" style="margin-top:14px">
              <label for="account-123-client-id">Client ID</label>
              <input class="input" id="account-123-client-id" value="${esc(account?.clientId || '')}" placeholder="123 云盘开放平台 client_id" autocomplete="off" />
            </div>
            <div class="field" style="margin-top:14px">
              <label for="account-123-client-secret">Client Secret</label>
              <input class="input" id="account-123-client-secret" type="password" placeholder="${editing && account?.hasClientSecret ? '留空则保持现有 Client Secret' : '123 云盘开放平台 client_secret'}" autocomplete="new-password" />
              <span class="field-hint">Client Secret 只保存在服务端，不会回传到浏览器。编辑账号时留空表示不修改。</span>
            </div>
            ${editing ? `<div class="pipeline-tip" style="margin-top:12px">${icon('info')}<span>UID ${esc(account.userId || '—')} · ${esc(accountExpireLabel(account))} · ${account.spaceTotal > 0 ? `${fmtBytes(account.spaceUsed)} / ${fmtBytes(account.spaceTotal)}` : '容量未知'}</span></div>` : ''}
            ${editing ? `<p class="field-hint" style="margin-top:12px">如需改用网页登录，可使用下方“改用手机号密码”或“改用 App 扫码”，登录成功后会替换当前开放平台凭证。</p>` : ''}
            ${!editing ? `<p class="field-hint" style="margin-top:12px">开放平台方式需要开通开发者权益包；如果暂时没有，请使用下方的“App 扫码添加”。</p>` : ''}
          `}
        </div>
        <div class="modal-foot">
          <button class="button" type="button" id="account-123-password">${icon('shield')}${webAccount ? '用密码重新登录' : (editing ? '改用手机号密码' : '手机号密码登录')}</button>
          ${webAccount ? `<button class="button" type="button" id="account-123-qr">${icon('qr')}重新扫码登录</button>` : `<button class="button" type="button" id="account-123-qr">${icon('qr')}${editing ? '改用 App 扫码' : 'App 扫码添加'}</button>`}
          <span class="foot-note">${webAccount ? '只改备注可以直接保存。' : (editing ? '保存时会调用开放平台验证账号信息。' : '手机号密码和扫码登录不需要开发者权益包。')}</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="account-123-submit">${icon('check')}${webAccount ? '保存备注' : '保存'}</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#account-123-form');
  const nameInput = dialog.querySelector('#account-123-name');
  const clientIdInput = dialog.querySelector('#account-123-client-id');
  const clientSecretInput = dialog.querySelector('#account-123-client-secret');
  const passwordButton = dialog.querySelector('#account-123-password');
  const qrButton = dialog.querySelector('#account-123-qr');
  const errorBox = dialog.querySelector('#account-123-error');
  const submit = dialog.querySelector('#account-123-submit');
  passwordButton?.addEventListener('click', () => {
    const name = nameInput.value.trim();
    dialog._smartClose();
    openAccount123PasswordModal({ accountId: editing ? account.id : '', name });
  });
  qrButton?.addEventListener('click', () => {
    const name = nameInput.value.trim();
    dialog._smartClose();
    openQr123Modal({ accountId: editing ? account.id : '', name });
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    setButtonLoading(submit, true);
    try {
      if (webAccount) {
        await api(`/api/accounts/${account.id}`, {
          method: 'PUT',
          body: { name: nameInput.value.trim() },
        });
      } else {
        const clientId = clientIdInput?.value.trim() || '';
        const clientSecret = clientSecretInput?.value.trim() || '';
        if (!clientId) {
          errorBox.textContent = '请填写 123 云盘 Client ID';
          errorBox.classList.add('show');
          setButtonLoading(submit, false);
          return;
        }
        if (!editing && !clientSecret) {
          errorBox.textContent = '请填写 123 云盘 Client Secret';
          errorBox.classList.add('show');
          setButtonLoading(submit, false);
          return;
        }
        const body = { provider: '123', name: nameInput.value.trim(), clientId };
        if (clientSecret) body.clientSecret = clientSecret;
        if (editing) await api(`/api/accounts/${account.id}`, { method: 'PUT', body });
        else await api('/api/accounts', { method: 'POST', body });
      }
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(webAccount ? '123 云盘账号备注已更新' : (editing ? '123 云盘账号已更新' : '123 云盘账号已添加'), 'success');
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });
  setTimeout(() => nameInput.focus(), 80);
}

function openAccount123PasswordModal(options = {}) {
  const accountId = String(options.accountId || '');
  const name = String(options.name || '');
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: '123PAN WEB LOGIN',
        title: accountId ? '更新 123 云盘登录' : '手机号密码登录',
        description: '使用 123 云盘手机号 / 账号和密码登录网页端。只保存登录凭证，不保存密码。',
      })}
      <form id="account-123-password-form">
        <div class="modal-body">
          <div class="form-error" id="account-123-password-error"></div>
          <div class="field">
            <label for="account-123-password-account">手机号 / 账号</label>
            <input class="input" id="account-123-password-account" placeholder="输入 123 云盘手机号、邮箱或账号" autocomplete="username" />
          </div>
          <div class="field" style="margin-top:14px">
            <label for="account-123-password-value">密码</label>
            <input class="input" id="account-123-password-value" type="password" placeholder="输入 123 云盘登录密码" autocomplete="current-password" />
          </div>
          <p class="field-hint" style="margin-top:12px">123 云盘网页端登录接口可能触发图形验证码或安全验证；如果登录失败，请按接口提示处理后再试。SmartPan 不会保存这里输入的密码。</p>
        </div>
        <div class="modal-foot">
          <span class="foot-note">${name ? `账号备注：${esc(name)}` : '登录成功后会替换当前 123 云盘登录凭证。'}</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="account-123-password-submit">${icon('check')}${accountId ? '登录并更新' : '登录并添加'}</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#account-123-password-form');
  const accountInput = dialog.querySelector('#account-123-password-account');
  const passwordInput = dialog.querySelector('#account-123-password-value');
  const errorBox = dialog.querySelector('#account-123-password-error');
  const submit = dialog.querySelector('#account-123-password-submit');
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    const account = accountInput.value.trim();
    const password = passwordInput.value;
    if (!account) {
      errorBox.textContent = '请填写 123 云盘手机号 / 账号';
      errorBox.classList.add('show');
      return;
    }
    if (!password) {
      errorBox.textContent = '请填写 123 云盘密码';
      errorBox.classList.add('show');
      return;
    }
    setButtonLoading(submit, true);
    try {
      const result = await api('/api/accounts/123/password', {
        method: 'POST',
        body: { accountId, name, account, password },
      });
      dialog._smartClose();
      resetBrowse();
      toast(
        `${accountId ? '123 云盘账号已更新' : '123 云盘账号已添加'}：${result.account?.name || result.account?.userName || '登录成功'}`,
        'success',
      );
      await refreshCore();
      await renderRoute(false);
    } catch (error) {
      errorBox.textContent = error.message;
      errorBox.classList.add('show');
      setButtonLoading(submit, false);
    }
  });
  setTimeout(() => accountInput.focus(), 80);
}

function openAccountGuangyaModal(account = null) {
  const editing = Boolean(account);
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: editing ? 'EDIT GUANGYAPAN ACCOUNT' : 'ADD GUANGYAPAN ACCOUNT',
        title: editing ? '更新光鸭云盘账号' : '添加光鸭云盘',
        description: '使用手机短信验证码登录，登录后自动保存 Access Token 和 Refresh Token。',
      })}
      <form id="account-guangya-form">
        <div class="modal-body">
          <div class="form-error" id="account-guangya-error"></div>
          <div class="field">
            <label for="account-guangya-name">账号备注</label>
            <input class="input" id="account-guangya-name" value="${esc(account?.name || '')}" placeholder="例如：光鸭主账号" maxlength="60" autocomplete="off" />
          </div>
          <div class="field" style="margin-top:14px">
            <label for="account-guangya-client-id">Client ID</label>
            <input class="input" id="account-guangya-client-id" value="${esc(account?.clientId || GUANGYA_DEFAULT_CLIENT_ID)}" placeholder="${esc(GUANGYA_DEFAULT_CLIENT_ID)}" autocomplete="off" />
            <span class="field-hint">一般使用光鸭网页客户端默认 Client ID；只有官方变更或你有单独 Client ID 时再修改。</span>
          </div>
          <div class="field" style="margin-top:14px">
            <label for="account-guangya-phone">手机号</label>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <input class="input" id="account-guangya-phone" value="${esc(account?.phoneNumber || '')}" placeholder="13800138000 或 +86 13800138000" autocomplete="tel" style="flex:1;min-width:220px" />
              <button class="button" type="button" id="account-guangya-send">${icon('shield')}发送验证码</button>
            </div>
            <span class="field-hint" id="account-guangya-sms-status">先发送短信验证码，再输入验证码完成登录。</span>
          </div>
          <div class="field" style="margin-top:14px">
            <label for="account-guangya-code">短信验证码</label>
            <input class="input" id="account-guangya-code" inputmode="numeric" maxlength="8" disabled placeholder="发送验证码后填写" autocomplete="one-time-code" />
          </div>
          ${editing ? `<div class="pipeline-tip" style="margin-top:12px">${icon('info')}<span>当前手机号 ${esc(account.phoneNumber || '—')} · ${esc(accountExpireLabel(account))} · ${account.spaceTotal > 0 ? `${fmtBytes(account.spaceUsed)} / ${fmtBytes(account.spaceTotal)}` : '容量未知'}</span></div>` : ''}
        </div>
        <div class="modal-foot">
          ${editing ? `<button class="button" type="button" id="account-guangya-save-name">${icon('edit')}只保存备注</button>` : ''}
          <span class="foot-note">验证码 10 分钟内有效。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="account-guangya-login" disabled>${icon('check')}${editing ? '登录并更新' : '登录并添加'}</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#account-guangya-form');
  const nameInput = dialog.querySelector('#account-guangya-name');
  const clientIdInput = dialog.querySelector('#account-guangya-client-id');
  const phoneInput = dialog.querySelector('#account-guangya-phone');
  const sendButton = dialog.querySelector('#account-guangya-send');
  const codeInput = dialog.querySelector('#account-guangya-code');
  const status = dialog.querySelector('#account-guangya-sms-status');
  const loginButton = dialog.querySelector('#account-guangya-login');
  const saveNameButton = dialog.querySelector('#account-guangya-save-name');
  const errorBox = dialog.querySelector('#account-guangya-error');
  let sessionId = '';
  let cooldownTimer = null;
  let cooldownUntil = 0;

  const stopCooldown = () => {
    if (cooldownTimer) clearInterval(cooldownTimer);
    cooldownTimer = null;
    cooldownUntil = 0;
    sendButton.disabled = false;
    sendButton.innerHTML = `${icon('shield')}发送验证码`;
  };
  const startCooldown = (seconds = 60) => {
    if (cooldownTimer) clearInterval(cooldownTimer);
    cooldownUntil = Date.now() + seconds * 1000;
    const draw = () => {
      if (!dialog.isConnected) {
        clearInterval(cooldownTimer);
        return;
      }
      const left = Math.ceil((cooldownUntil - Date.now()) / 1000);
      if (left <= 0) {
        stopCooldown();
        return;
      }
      sendButton.disabled = true;
      sendButton.innerHTML = `${icon('clock')}${left} 秒后重发`;
    };
    draw();
    cooldownTimer = setInterval(draw, 1000);
  };
  const resetSmsSession = (message = '手机号或 Client ID 已修改，请重新发送验证码。') => {
    sessionId = '';
    codeInput.value = '';
    codeInput.disabled = true;
    loginButton.disabled = true;
    status.textContent = message;
    stopCooldown();
  };
  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.classList.add('show');
  };

  phoneInput.addEventListener('input', () => resetSmsSession());
  clientIdInput.addEventListener('input', () => resetSmsSession());

  sendButton.addEventListener('click', async () => {
    errorBox.classList.remove('show');
    const phoneNumber = phoneInput.value.trim();
    if (!phoneNumber) {
      showError('请填写光鸭云盘手机号');
      return;
    }
    setButtonLoading(sendButton, true);
    let sent = false;
    try {
      const result = await api('/api/accounts/guangya/sms/send', {
        method: 'POST',
        body: {
          accountId: editing ? account.id : '',
          name: nameInput.value.trim(),
          clientId: clientIdInput.value.trim(),
          phoneNumber,
        },
      });
      sessionId = result.id;
      sent = true;
      codeInput.disabled = false;
      loginButton.disabled = false;
      status.textContent = `验证码已发送到 ${result.phoneNumber || phoneNumber}，请查收短信。`;
    } catch (error) {
      showError(error.message);
    } finally {
      setButtonLoading(sendButton, false);
      if (sent) startCooldown(60);
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    if (!sessionId) {
      showError('请先发送验证码');
      return;
    }
    const code = codeInput.value.trim();
    if (!code) {
      showError('请填写短信验证码');
      return;
    }
    setButtonLoading(loginButton, true);
    try {
      const result = await api('/api/accounts/guangya/sms/complete', {
        method: 'POST',
        body: {
          id: sessionId,
          code,
          name: nameInput.value.trim(),
        },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      if (!editing && result?.account && !result.account.vip && !result.account.hasClientAccessToken) {
        toast('光鸭账号已添加；非会员播放大文件请点账号卡片上的「启用大文件播放」', 'success', 8000);
      } else {
        toast(editing ? '光鸭云盘账号已更新' : '光鸭云盘账号已添加', 'success');
      }
    } catch (error) {
      showError(error.message);
      setButtonLoading(loginButton, false);
    }
  });

  saveNameButton?.addEventListener('click', async () => {
    errorBox.classList.remove('show');
    setButtonLoading(saveNameButton, true);
    try {
      await api(`/api/accounts/${account.id}`, {
        method: 'PUT',
        body: { name: nameInput.value.trim() },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast('账号备注已保存', 'success');
    } catch (error) {
      showError(error.message);
      setButtonLoading(saveNameButton, false);
    }
  });

  dialog.addEventListener('close', () => {
    if (cooldownTimer) clearInterval(cooldownTimer);
  });
  setTimeout(() => nameInput.focus(), 80);
}

function openGuangyaClientAuthModal(account) {
  const phoneNumber = account?.phoneNumber || '';
  const updating = Boolean(account?.hasClientAccessToken || account?.hasClientRefreshToken);
  const dialog = createDialog({
    backdropClose: false,
    html: `
      ${modalHeader({
        eyebrow: 'GUANGYAPAN PLAY CHANNEL',
        title: updating ? '更新光鸭大文件播放' : '启用光鸭大文件播放',
        description: '光鸭非会员网页接口限制单个文件 10MB。启用客户端通道后，SmartPan 会用客户端凭据获取下载地址，可播放超过 10MB 的文件。',
      })}
      <form id="account-guangya-client-form">
        <div class="modal-body">
          <div class="form-error" id="account-guangya-client-error"></div>
          <div class="pipeline-tip">${icon('info')}<span>将为账号 <strong>${esc(accountDisplayName(account))}</strong> 启用备用播放通道。需要再次接收一次短信验证码；启用后会保存 Refresh Token 并自动续期。</span></div>
          <div class="field" style="margin-top:14px">
            <label for="account-guangya-client-phone">手机号</label>
            <input class="input" id="account-guangya-client-phone" value="${esc(phoneNumber)}" readonly />
          </div>
          <div class="field" style="margin-top:14px">
            <label for="account-guangya-client-code">短信验证码</label>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <input class="input" id="account-guangya-client-code" inputmode="numeric" maxlength="8" disabled placeholder="发送验证码后填写" autocomplete="one-time-code" style="flex:1;min-width:180px" />
              <button class="button" type="button" id="account-guangya-client-send"${phoneNumber ? '' : ' disabled'}>${icon('shield')}发送验证码</button>
            </div>
            <span class="field-hint" id="account-guangya-client-status">${phoneNumber ? '先发送验证码，再输入验证码启用大文件播放。' : '该账号没有保存手机号，请先重新登录光鸭主账号。'}</span>
          </div>
        </div>
        <div class="modal-foot">
          <span class="foot-note">非会员大文件播放仍受光鸭每日流量限制。</span>
          <button class="button" type="button" data-action="close-modal">取消</button>
          <button class="button primary" type="submit" id="account-guangya-client-submit" disabled>${icon('play')}${updating ? '重新验证并更新' : '启用大文件播放'}</button>
        </div>
      </form>
    `,
  });
  const form = dialog.querySelector('#account-guangya-client-form');
  const sendButton = dialog.querySelector('#account-guangya-client-send');
  const codeInput = dialog.querySelector('#account-guangya-client-code');
  const submit = dialog.querySelector('#account-guangya-client-submit');
  const status = dialog.querySelector('#account-guangya-client-status');
  const errorBox = dialog.querySelector('#account-guangya-client-error');
  let sessionId = '';
  let cooldownTimer = null;
  let cooldownUntil = 0;

  const showError = (message) => {
    errorBox.textContent = message;
    errorBox.classList.add('show');
  };
  const stopCooldown = () => {
    if (cooldownTimer) clearInterval(cooldownTimer);
    cooldownTimer = null;
    cooldownUntil = 0;
    sendButton.disabled = false;
    sendButton.innerHTML = `${icon('shield')}发送验证码`;
  };
  const startCooldown = (seconds = 60) => {
    if (cooldownTimer) clearInterval(cooldownTimer);
    cooldownUntil = Date.now() + seconds * 1000;
    const draw = () => {
      if (!dialog.isConnected) {
        clearInterval(cooldownTimer);
        return;
      }
      const left = Math.ceil((cooldownUntil - Date.now()) / 1000);
      if (left <= 0) {
        stopCooldown();
        return;
      }
      sendButton.disabled = true;
      sendButton.innerHTML = `${icon('clock')}${left} 秒后重发`;
    };
    draw();
    cooldownTimer = setInterval(draw, 1000);
  };

  sendButton.addEventListener('click', async () => {
    errorBox.classList.remove('show');
    setButtonLoading(sendButton, true);
    let sent = false;
    try {
      const result = await api('/api/accounts/guangya/play/sms/send', {
        method: 'POST',
        body: { accountId: account.id },
      });
      sessionId = result.id;
      sent = true;
      codeInput.disabled = false;
      submit.disabled = false;
      status.textContent = `验证码已发送到 ${result.phoneNumber || phoneNumber}，请查收短信。`;
    } catch (error) {
      showError(error.message);
    } finally {
      setButtonLoading(sendButton, false);
      if (sent) startCooldown(60);
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox.classList.remove('show');
    if (!sessionId) {
      showError('请先发送验证码');
      return;
    }
    const code = codeInput.value.trim();
    if (!code) {
      showError('请填写短信验证码');
      return;
    }
    setButtonLoading(submit, true);
    try {
      await api('/api/accounts/guangya/play/sms/complete', {
        method: 'POST',
        body: { id: sessionId, code },
      });
      dialog._smartClose();
      await refreshCore();
      await renderRoute(false);
      toast(updating ? '已更新光鸭大文件播放通道' : '已启用光鸭大文件播放', 'success');
    } catch (error) {
      showError(error.message);
      setButtonLoading(submit, false);
    }
  });

  dialog.addEventListener('close', () => {
    if (cooldownTimer) clearInterval(cooldownTimer);
  });
  setTimeout(() => sendButton.focus(), 80);
}

async function testEmbyConnection(button) {
  const body = {
    url: $('#emby-url')?.value.trim() || '',
    apiKey: $('#emby-key')?.value.trim() || '',
  };
  if (!body.url) {
    toast('请先填写 Emby 地址', 'error');
    return;
  }
  setButtonLoading(button, true);
  try {
    const result = await api('/api/emby/test', { method: 'POST', body });
    toast(`Emby 连接成功：${result.serverName || 'Emby'} ${result.version || ''}`.trim(), 'success');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    setButtonLoading(button, false);
  }
}

async function saveCookie(button) {
  const input = $('#cookie-input');
  const cookie = input?.value.trim();
  if (!cookie) {
    toast('请粘贴 115 Cookie', 'error');
    return;
  }
  setButtonLoading(button, true);
  try {
    const result = await api('/api/115/cookie', { method: 'POST', body: { cookie } });
    resetBrowse();
    toast(`Cookie 验证成功：${result.account?.userName || '已连接'}`, 'success');
    await refreshCore();
    await renderRoute(false);
  } catch (error) {
    toast(error.message, 'error');
    setButtonLoading(button, false);
  }
}

function openDeleteLibrary(library) {
  openConfirm({
    title: `删除「${library.name}」？`,
    description: `会删除 SmartPan 中的媒体库配置，并删除对应的 STRM 目录：<br><br><span class="mono">${esc(strmRoot().replace(/[\\/]+$/, ''))}/${esc(library.localDir)}</span><br><br>目录里的 STRM 文件会一起被删除，但<strong>不会删除网盘文件</strong>。`,
    confirmText: '删除媒体库和 STRM',
    danger: true,
    onConfirm: async () => {
      await api(`/api/libraries/${library.id}`, { method: 'DELETE' });
      await refreshCore();
      await renderRoute(false);
      toast('媒体库和对应 STRM 目录已删除', 'success');
    },
  });
}

async function rotateToken(button) {
  openConfirm({
    title: '重置播放令牌？',
    description: '所有已生成的 STRM 会立即失效，必须重新同步每个媒体库才能恢复播放。确定继续吗？',
    confirmText: '重置令牌',
    danger: true,
    onConfirm: async () => {
      const result = await api('/api/settings/rotate-token', { method: 'POST' });
      toast(result.warning || '播放令牌已重置', 'success');
      await refreshCore();
      await renderRoute(false);
    },
  });
}

function openHelp() {
  document.body.classList.remove('sidebar-open');
  createDialog({
    html: `
      ${modalHeader({
        eyebrow: 'QUICK GUIDE',
        title: '使用文档',
        description: '从连接网盘到在 Emby 中播放，通常只需要几分钟。',
      })}
      <div class="modal-body">
        <div class="help-section">
          <h3>1 · 连接网盘账号</h3>
          <p>在「设置 → 网盘账号」中添加 115 网盘（扫码或 Cookie）、123 云盘（开放平台凭证、手机号密码或 123 App 扫码）或光鸭云盘（短信验证码）。登录凭证只保存在服务端 <span class="mono">/data/config.json</span>。</p>
        </div>
        <div class="help-section">
          <h3>2 · 设置播放地址</h3>
          <p>填写 <strong>Emby 所在网络能够访问</strong>的 SmartPan 地址，例如 <span class="mono">http://192.168.1.10:8080</span>。不要填写 localhost；这个地址会被写入每一个 STRM 文件。</p>
        </div>
        <div class="help-section">
          <h3>3 · 创建媒体库并同步</h3>
          <p>进入「云端文件」选择媒体文件夹，或直接新建媒体库。同步完成后，STRM 会写入容器内的 <span class="mono">/strm/&lt;本地目录&gt;</span>。</p>
        </div>
        <div class="help-section">
          <h3>4 · 在 Emby 中添加媒体库</h3>
          <p>在 Emby 中新建「电影」或「电视节目」媒体库，文件夹指向宿主机上的 STRM 目录，例如 <span class="mono">/volume1/docker/smartpan/strm/Movies</span>。不要指向容器内的 <span class="mono">/strm</span>，除非 Emby 与 SmartPan 共享同一个挂载路径。</p>
        </div>
        <div class="help-section">
          <h3>播放模式怎么选？</h3>
          <p><strong>服务端中转</strong>兼容性最好，Emby 不接触网盘地址，但视频流量会经过 SmartPan。<strong>302 直链</strong>节省服务器带宽，但需要播放器能直接访问网盘 CDN。遇到播放失败时优先使用中转。</p>
        </div>
        <div class="help-section">
          <h3>常见问题</h3>
          <p>如果 Emby 看不到新内容：确认媒体库路径正确，然后点击「立即刷新媒体库」。如果播放 403：检查播放令牌是否被重置，重置后需要重新同步所有媒体库。如果网盘登录失效：重新添加或刷新对应账号即可。</p>
        </div>
      </div>
      <div class="modal-foot">
        <span class="foot-note">完整部署说明见项目 README。</span>
        <button class="button primary" type="button" data-action="close-modal">知道了</button>
      </div>
    `,
  });
}

function openAbout() {
  document.body.classList.remove('sidebar-open');
  const version = String(state.overview?.system?.version || state.system?.version || '');
  const update = state.update || {};
  const updateAvailable = update.updateAvailable === true;
  const latestVersion = String(update.latestVersion || '');
  const latestLabel = latestVersion || (update.error ? '暂时无法检查' : version || '未知');
  const remoteNotes = Array.isArray(update.notes) ? update.notes.filter(Boolean) : [];
  const notes = updateAvailable
    ? (remoteNotes.length > 0 ? remoteNotes : ['有新版本可用，请前往 GitHub 查看更新内容。'])
    : (RELEASE_NOTES[version] || ['界面与日志显示优化。']);
  const updateHeading = updateAvailable
    ? `新版本 ${latestVersion} 更新内容`
    : '本次版本更新';
  createDialog({
    className: 'modal about-modal',
    html: `
      ${modalHeader({ eyebrow: 'ABOUT', title: '关于 SmartPan' })}
      <div class="modal-body">
        <div class="about-hero">
          <span class="about-logo">${LOGIN_BRAND_LOGO}</span>
          <div class="about-hero-copy">
            <strong>SmartPan</strong>
            <span>当前版本 ${esc(version || '未知')}</span>
            <span class="about-latest-line">最新版本 ${esc(latestLabel)}${updateAvailable ? ' <b class="about-new-badge">NEW</b>' : ''}</span>
          </div>
          <span class="about-channel">多云盘 · STRM · EMBY</span>
        </div>
        ${updateAvailable ? `
          <div class="about-update-alert">
            ${icon('download')}
            <div>发现新版本 <strong>${esc(latestVersion)}</strong>${update.releaseUrl ? `，<a href="${esc(update.releaseUrl)}" target="_blank" rel="noopener noreferrer">查看 GitHub Release</a>` : ''}</div>
          </div>
        ` : ''}
        <div class="about-section">
          <h3>${esc(updateHeading)}</h3>
          <ul class="about-notes">
            ${notes.map((note) => `<li>${icon('check')}<span>${esc(note)}</span></li>`).join('')}
          </ul>
        </div>
        <div class="about-project">
          <span>项目地址</span>
          <a href="${PROJECT_URL}" target="_blank" rel="noopener noreferrer">${PROJECT_URL}${icon('external')}</a>
        </div>
        <p class="about-foot">把网盘变成 Emby 可以直接播放的 STRM 媒体库。</p>
      </div>
      <div class="modal-foot">
        <span class="foot-note">SmartPan · Go beyond the cloud.</span>
        <button class="button primary" type="button" data-action="close-modal">关闭</button>
      </div>
    `,
  });
}

/* ---------- Events ---------- */

document.addEventListener('change', async (event) => {
  if (event.target.id === 'browse-account') {
    state.browse.accountId = event.target.value;
    state.browse.cid = '0';
    state.browse.stack = [{ cid: '0', name: '根目录' }];
    state.browse.loaded = false;
    await renderRoute();
    return;
  }
  if (event.target.id === 'browse-select-all') {
    state.browse.selected = new Set(event.target.checked ? state.browse.items.map((item) => item.id) : []);
    await renderRoute(false);
    return;
  }
  if (event.target.matches('[data-browse-select]')) {
    const selected = new Set(state.browse.selected || []);
    if (event.target.checked) selected.add(event.target.dataset.id);
    else selected.delete(event.target.dataset.id);
    state.browse.selected = selected;
    await renderRoute(false);
    return;
  }
  if (event.target.id === 'browse-upload-files') {
    const files = [...event.target.files];
    event.target.value = '';
    await uploadBrowseFiles(files);
    return;
  }
  if (event.target.id === 'browse-upload-folder') {
    const files = [...event.target.files];
    event.target.value = '';
    await uploadBrowseFolder(files);
  }
});

document.addEventListener('click', async (event) => {
  for (const menu of $$('details.browse-menu[open]')) {
    if (!menu.contains(event.target)) menu.removeAttribute('open');
  }
  if (
    document.body.classList.contains('sidebar-open') &&
    !event.target.closest('.sidebar') &&
    !event.target.closest('[data-action="open-sidebar"]')
  ) {
    document.body.classList.remove('sidebar-open');
  }
  if (event.target.closest('.nav-item')) document.body.classList.remove('sidebar-open');
  const actionElement = event.target.closest('[data-action]');
  if (!actionElement) return;
  const action = actionElement.dataset.action;
  const id = actionElement.dataset.id;
  actionElement.closest('details.browse-menu')?.removeAttribute('open');
  if (
    ['poster-rescrape', 'poster-subtitle', 'poster-match', 'poster-jav-match'].includes(action)
    && automationBlocksManual()
  ) {
    toast('自动联动正在运行，重刮、字幕和匹配暂时不可用，请等待完成后再操作', 'info', 5000);
    return;
  }

  try {
    switch (action) {
      case 'close-modal':
        closeDialogFromEvent(actionElement);
        break;
      case 'open-sidebar':
        document.body.classList.add('sidebar-open');
        break;
      case 'close-sidebar':
        document.body.classList.remove('sidebar-open');
        break;
      case 'go-settings':
        window.location.hash = '#/settings';
        break;
      case 'open-help':
        event.preventDefault();
        openHelp();
        break;
      case 'open-about':
        event.preventDefault();
        openAbout();
        break;
      case 'go-browse':
        window.location.hash = '#/browse';
        break;
      case 'organize-pick':
        openFolderPicker({
          accountId: state.organize.accountId || state.activeAccountId || '',
          initialCid: state.organize.cid,
          initialName: state.organize.path || '根目录',
          initialPath: state.organize.path || '根目录',
          onSelect: (folder) => {
            state.organize.cid = folder.cid;
            state.organize.path = folder.path;
            state.organize.plan = null;
            state.organize.result = null;
            renderRoute(false);
          },
        });
        break;
      case 'organize-tab':
        state.organize.tab = actionElement.dataset.tab || 'targets';
        await renderRoute(false);
        break;
      case 'organize-scan':
        organizeScan();
        break;
      case 'toggle-organize-ai': {
        const next = actionElement.getAttribute('aria-checked') !== 'true';
        actionElement.setAttribute('aria-checked', String(next));
        actionElement.classList.toggle('on', next);
        state.organize.allowAI = next;
        break;
      }
      case 'organize-apply':
        organizeApply();
        break;
      case 'automation-new':
        openAutomationBuilder();
        break;
      case 'automation-edit': {
        const item = state.automations.items.find((entry) => entry.id === id);
        if (item) openAutomationBuilder(item);
        break;
      }
      case 'automation-refresh':
        await loadAutomations();
        await renderRoute(false);
        break;
      case 'automation-toggle': {
        const item = state.automations.items.find((entry) => entry.id === id);
        if (!item) break;
        const next = actionElement.getAttribute('aria-checked') !== 'true';
        actionElement.setAttribute('aria-checked', String(next));
        actionElement.classList.toggle('on', next);
        try {
          await api(`/api/automations/${item.id}`, { method: 'PUT', body: { enabled: next } });
          await loadAutomations({ withOptions: false });
          await renderRoute(false);
          toast(next ? '自动联动已启用' : '自动联动已停用', 'success');
        } catch (error) {
          actionElement.setAttribute('aria-checked', String(!next));
          actionElement.classList.toggle('on', !next);
          toast(error.message, 'error');
        }
        break;
      }
      case 'automation-run': {
        const item = state.automations.items.find((entry) => entry.id === id);
        if (!item) break;
        setButtonLoading(actionElement, true);
        try {
          await api(`/api/automations/${item.id}/run`, { method: 'POST' });
          toast(`已开始执行：${item.name}`, 'success');
          await loadAutomations({ withOptions: false });
          await renderRoute(false);
        } catch (error) {
          toast(error.message, 'error', 6000);
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'automation-delete': {
        const item = state.automations.items.find((entry) => entry.id === id);
        if (!item) break;
        openConfirm({
          title: `删除自动联动「${item.name}」？`,
          description: '只删除触发和执行配置，不会删除已经同步的 STRM、刮削文件或媒体库。',
          confirmText: '删除联动',
          danger: true,
          onConfirm: async () => {
            await api(`/api/automations/${item.id}`, { method: 'DELETE' });
            await loadAutomations();
            await renderRoute(false);
            toast('自动联动已删除', 'success');
          },
        });
        break;
      }
      case 'automation-builder-back':
        closeAutomationBuilder();
        break;
      case 'automation-builder-edit-trigger':
        openAutomationTriggerEditor();
        break;
      case 'automation-builder-choose-primary':
        openAutomationActionPicker('primary');
        break;
      case 'automation-builder-choose-linked':
        openAutomationActionPicker('linked');
        break;
      case 'automation-builder-edit-action':
        openAutomationActionSettings(actionElement.dataset.scope || 'linked', Number(actionElement.dataset.index) || 0);
        break;
      case 'automation-builder-remove-action': {
        const builder = state.automations.builder;
        if (!builder) break;
        const scope = actionElement.dataset.scope || '';
        const index = Number(actionElement.dataset.index) || 0;
        if (scope === 'primary') builder.primary = null;
        else if (scope === 'linked') {
          builder.linked.splice(index, 1);
          if (builder.linked.length < 2) builder.sortMode = false;
        }
        await renderRoute(false);
        break;
      }
      case 'automation-builder-move': {
        const builder = state.automations.builder;
        if (!builder) break;
        const index = Number(actionElement.dataset.index) || 0;
        const direction = Number(actionElement.dataset.dir) || 0;
        const next = index + direction;
        if (next < 0 || next >= builder.linked.length) break;
        const [item] = builder.linked.splice(index, 1);
        builder.linked.splice(next, 0, item);
        await renderRoute(false);
        break;
      }
      case 'automation-builder-sort': {
        if (!state.automations.builder) break;
        state.automations.builder.sortMode = !state.automations.builder.sortMode;
        await renderRoute(false);
        break;
      }
      case 'automation-builder-pick-type': {
        const builder = state.automations.builder;
        const dialog = actionElement.closest('dialog');
        if (!builder) break;
        const scope = actionElement.dataset.scope === 'primary' ? 'primary' : 'linked';
        const type = actionElement.dataset.type || '';
        if (!AUTOMATION_ACTION_CATALOG[type]) break;
        const action = newAutomationAction(type);
        if (scope === 'primary') builder.primary = action;
        else builder.linked.push(action);
        dialog?._smartClose();
        await renderRoute(false);
        const index = scope === 'primary' ? 0 : builder.linked.length - 1;
        setTimeout(() => openAutomationActionSettings(scope, index), 0);
        break;
      }
      case 'automation-builder-save':
        await saveAutomationBuilder(actionElement);
        break;
      case 'automation-add-action': {
        const dialog = actionElement.closest('dialog');
        if (dialog) addAutomationLinkedAction(dialog);
        break;
      }
      case 'automation-remove-action': {
        const dialog = actionElement.closest('dialog');
        const card = actionElement.closest('[data-automation-action]');
        if (card && card.dataset.primary !== 'true') card.remove();
        updateAutomationFlowPreview(dialog);
        break;
      }
      case 'add-organize-target':
        openOrganizeTargetModal();
        break;
      case 'refresh-organize-targets':
        await refreshCore();
        await renderRoute(false);
        break;
      case 'edit-organize-target': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (target) openOrganizeTargetModal(target);
        break;
      }
      case 'delete-organize-target': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (!target) break;
        openConfirm({
          title: `删除定时目录「${target.name}」？`,
          description: '只删除定时配置，不会删除 网盘文件，也不会撤销已经整理过的内容。',
          confirmText: '删除配置',
          danger: true,
          onConfirm: async () => {
            await api(`/api/organize/targets/${target.id}`, { method: 'DELETE' });
            await refreshCore();
            await renderRoute(false);
            toast('定时整理目录已删除', 'success');
          },
        });
        break;
      }
      case 'run-organize-target': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (!target || target.lastStatus === 'running') break;
        target.lastStatus = 'running';
        target.lastRunAt = new Date().toISOString();
        await renderRoute(false);
        try {
          const result = await api(`/api/organize/targets/${target.id}/run`, { method: 'POST' });
          const summary = result.result || {};
          toast(`整理完成：成功 ${summary.success || 0}，失败 ${summary.failed || 0}，跳过 ${summary.skipped || 0}${summary.remaining ? `，剩余 ${summary.remaining} 项下次继续` : ''}`, summary.failed ? 'error' : 'success', 6000);
        } catch (error) {
          toast(error.message, 'error', 6000);
        } finally {
          await refreshCore();
          await renderRoute(false);
        }
        break;
      }
      case 'view-target-log': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (target) openTargetLogModal(target);
        break;
      }
      case 'unorganized-target': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (target) openUnorganizedModal(target);
        break;
      }
      case 'manual-identify-target': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (target) openManualIdentifyModal(target);
        break;
      }
      case 'match-manual-item': {
        const target = state.organize.targets.find((item) => item.id === actionElement.dataset.targetId);
        const item = target?.pendingManual?.find((entry) => entry.id === actionElement.dataset.itemId);
        if (target && item) openMetadataMatchModal(target, item);
        break;
      }
      case 'match-av-item': {
        const target = state.organize.targets.find((item) => item.id === actionElement.dataset.targetId);
        const item = target?.pendingManual?.find((entry) => entry.id === actionElement.dataset.itemId);
        if (target && item) openAvManualModal(target, item);
        break;
      }
      case 'ai-av-item': {
        const target = state.organize.targets.find((item) => item.id === actionElement.dataset.targetId);
        const item = target?.pendingManual?.find((entry) => entry.id === actionElement.dataset.itemId);
        if (!target || !item) break;
        setButtonLoading(actionElement, true);
        try {
          const data = await api(`/api/organize/targets/${target.id}/ai-code`, {
            method: 'POST',
            body: { sourceId: item.sourceId },
          });
          openAvManualModal(target, item, data.code || '');
        } catch (error) {
          toast(error.message, 'error', 6000);
        } finally {
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'duplicate-conflicts-target': {
        const target = state.organize.targets.find((item) => item.id === id);
        if (target) openDuplicateConflictsModal(target);
        break;
      }
      case 'merge-duplicate': {
        const target = state.organize.targets.find((item) => item.id === actionElement.dataset.targetId);
        const item = target?.pendingDuplicates?.find((entry) => entry.sourceId === actionElement.dataset.sourceId);
        if (target && item) {
          actionElement.closest('.modal')?._smartClose();
          openMergeDuplicateModal(target, item, actionElement.dataset.mode || 'merge');
        }
        break;
      }
      case 'delete-duplicate': {
        const target = state.organize.targets.find((item) => item.id === actionElement.dataset.targetId);
        const item = target?.pendingDuplicates?.find((entry) => entry.sourceId === actionElement.dataset.sourceId);
        if (target && item) {
          actionElement.closest('.modal')?._smartClose();
          openDeleteDuplicateModal(target, item);
        }
        break;
      }
      case 'manual-apply': {
        const item = actionElement.closest('.manual-item');
        const targetId = actionElement.dataset.targetId;
        if (!item || !targetId) break;
        const title = item.querySelector('[data-manual-title]').value.trim();
        const year = item.querySelector('[data-manual-year]').value;
        const tmdbId = item.querySelector('[data-manual-tmdb]').value.trim();
        if (!title || !year) {
          toast('请填写片名和年份', 'error');
          break;
        }
        setButtonLoading(actionElement, true);
        try {
          const result = await api(`/api/organize/targets/${targetId}/manual`, {
            method: 'POST',
            body: {
              sourceId: item.dataset.sourceId,
              kind: item.dataset.kind,
              title,
              year: Number(year),
              tmdbId,
            },
          });
          actionElement.closest('.modal')?._smartClose();
          await refreshCore();
          await renderRoute(false);
          const left = result.target?.pendingManual?.length || 0;
          toast(left > 0 ? `已整理，还剩 ${left} 个待识别` : '手动识别并整理完成', 'success');
          if (left > 0) {
            const updated = state.organize.targets.find((entry) => entry.id === targetId);
            if (updated) setTimeout(() => openManualIdentifyModal(updated), 180);
          }
        } catch (error) {
          toast(error.message, 'error', 6000);
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'organize-reset':
        state.organize.plan = null;
        state.organize.result = null;
        renderRoute(false);
        break;
      case 'organize-go-libraries':
        window.location.hash = '#/libraries';
        break;
      case 'organize-current':
        state.organize.cid = state.browse.cid;
        state.organize.accountId = state.browse.accountId || state.activeAccountId;
        state.organize.path = state.browse.stack.map((item) => item.name).join('/').replace(/^根目录\/?/, '') || '根目录';
        state.organize.plan = null;
        state.organize.result = null;
        window.location.hash = '#/organize';
        break;
      case 'sync-all':
        await syncAll(actionElement);
        break;
      case 'add-library':
        if (!hasConnectedAccount()) {
          toast('先连接网盘账号，再创建媒体库', 'error');
          openAccountModal();
        } else {
          openLibraryModal();
        }
        break;
      case 'edit-library': {
        const library = state.overview?.libraries?.find((item) => item.id === id);
        if (library) openLibraryModal(library);
        break;
      }
      case 'view-library-log': {
        const library = state.overview?.libraries?.find((item) => item.id === id);
        if (!library) break;
        const data = await api(`/api/libraries/${id}/log`);
        openLibraryLogModal(library, data);
        break;
      }
      case 'delete-library': {
        const library = state.overview?.libraries?.find((item) => item.id === id);
        if (library) openDeleteLibrary(library);
        break;
      }
      case 'cleanup-orphans': {
        try {
          const data = await api('/api/strm/orphans');
          const orphans = data.orphans || [];
          if (orphans.length === 0) {
            toast('没有发现孤立 STRM 目录', 'success');
            break;
          }
          openConfirm({
            title: `发现 ${orphans.length} 个孤立目录？`,
            description: `以下目录在 STRM 根目录下，但没有对应媒体库：<br><br>${orphans.map((item) => `<span class="mono">/${esc(item.name)}</span>`).join('<br>')}<br><br>清理会<strong>递归删除这些本地目录和里面的文件</strong>，不会删除网盘文件。请确认不是手动放进去的其他文件。`,
            confirmText: `清理 ${orphans.length} 个目录`,
            danger: true,
            onConfirm: async () => {
              const result = await api('/api/strm/orphans/cleanup', {
                method: 'POST',
                body: { names: orphans.map((item) => item.name) },
              });
              await refreshCore();
              await renderRoute(false);
              toast(`已清理 ${result.removed?.length || orphans.length} 个孤立目录`, 'success');
            },
          });
        } catch (error) {
          toast(error.message, 'error', 6000);
        }
        break;
      }
      case 'sync-library':
        await syncLibrary(id);
        break;
      case 'toggle-library': {
        const library = state.overview?.libraries?.find((item) => item.id === id);
        if (!library) break;
        const next = actionElement.getAttribute('aria-checked') !== 'true';
        actionElement.setAttribute('aria-checked', String(next));
        actionElement.classList.toggle('on', next);
        try {
          await api(`/api/libraries/${id}`, { method: 'PUT', body: { enabled: next } });
          toast(next ? '媒体库已启用' : '媒体库已停用', 'success');
          await refreshCore();
          await renderRoute(false);
        } catch (error) {
          actionElement.setAttribute('aria-checked', String(!next));
          actionElement.classList.toggle('on', !next);
          toast(error.message, 'error');
        }
        break;
      }
      case 'browse-sort': {
        const field = actionElement.dataset.sort;
        if (!['name', 'size', 'updatedAt'].includes(field)) break;
        if (state.browse.sortField === field) {
          state.browse.sortOrder = state.browse.sortOrder === 'asc' ? 'desc' : 'asc';
        } else {
          state.browse.sortField = field;
          state.browse.sortOrder = field === 'name' ? 'asc' : 'desc';
        }
        await loadBrowse({
          cid: state.browse.cid,
          stack: state.browse.stack,
          offset: 0,
        });
        await renderRoute(false);
        break;
      }
      case 'browse-offline-tasks':
        openBrowseOfflineTasksModal();
        break;
      case 'browse-upload-tasks':
        openBrowseUploadTasksModal();
        break;
      case 'browse-new-folder':
        openBrowseNewFolderModal();
        break;
      case 'browse-upload-file':
        $('#browse-upload-files')?.click();
        break;
      case 'browse-upload-folder':
        $('#browse-upload-folder')?.click();
        break;
      case 'browse-offline':
        openBrowseOfflineModal();
        break;
      case 'browse-rename': {
        const item = state.browse.items.find((entry) => entry.id === id);
        openBrowseRenameModal(item);
        break;
      }
      case 'browse-move': {
        const item = state.browse.items.find((entry) => entry.id === id);
        openBrowseTransferModal(item, 'move');
        break;
      }
      case 'browse-copy': {
        const item = state.browse.items.find((entry) => entry.id === id);
        openBrowseTransferModal(item, 'copy');
        break;
      }
      case 'browse-delete': {
        const item = state.browse.items.find((entry) => entry.id === id);
        openBrowseDeleteConfirm(item);
        break;
      }
      case 'browse-batch-rename':
        openBrowseBatchRenameModal(browseSelectedItems());
        break;
      case 'browse-batch-move':
        openBrowseTransferModal(browseSelectedItems(), 'move');
        break;
      case 'browse-batch-copy':
        openBrowseTransferModal(browseSelectedItems(), 'copy');
        break;
      case 'browse-transfer-tasks':
        openTransferJobsModal();
        break;
      case 'browse-batch-delete':
        openBrowseDeleteConfirm(browseSelectedItems());
        break;
      case 'browse-clear-selection':
        state.browse.selected = new Set();
        await renderRoute(false);
        break;
      case 'browse-library': {
        const library = state.overview?.libraries?.find((item) => item.id === id);
        if (!library) break;
        state.browse = {
          ...state.browse,
          cid: library.remoteCid,
          stack: [{ cid: '0', name: '根目录' }, { cid: library.remoteCid, name: library.remotePath || library.name }],
          offset: 0,
          loaded: false,
          items: [],
        };
        if (window.location.hash !== '#/browse') window.location.hash = '#/browse';
        else await renderRoute();
        break;
      }
      case 'browse-enter': {
        const nextStack = [...state.browse.stack, { cid: actionElement.dataset.id, name: actionElement.dataset.name }];
        await loadBrowse({ cid: actionElement.dataset.id, stack: nextStack, offset: 0 });
        await renderRoute(false);
        break;
      }
      case 'browse-crumb': {
        const index = Number(actionElement.dataset.index);
        const stack = state.browse.stack.slice(0, index + 1);
        const current = stack[stack.length - 1];
        await loadBrowse({ cid: current.cid, stack, offset: 0 });
        await renderRoute(false);
        break;
      }
      case 'browse-prev': {
        const offset = Math.max(0, state.browse.offset - state.browse.limit);
        await loadBrowse({ cid: state.browse.cid, stack: state.browse.stack, offset });
        await renderRoute(false);
        break;
      }
      case 'browse-next': {
        const offset = state.browse.offset + state.browse.limit;
        await loadBrowse({ cid: state.browse.cid, stack: state.browse.stack, offset });
        await renderRoute(false);
        break;
      }
      case 'browse-refresh':
        await loadBrowse({ cid: state.browse.cid, stack: state.browse.stack, offset: state.browse.offset });
        await renderRoute(false);
        break;
      case 'browse-create-library': {
        const current = state.browse.stack[state.browse.stack.length - 1] || { cid: '0', name: '根目录' };
        const path = state.browse.stack.map((item) => item.name).join('/').replace(/^根目录\/?/, '') || '根目录';
        if (!hasConnectedAccount()) {
          toast('请先连接网盘账号', 'error');
          openAccountModal();
        } else {
          openLibraryModal(null, { remoteCid: current.cid, remotePath: path, accountId: state.browse.accountId || state.activeAccountId });
        }
        break;
      }
      case 'add-emby-proxy':
        openEmbyProxyModal();
        break;
      case 'edit-emby-proxy': {
        const proxy = state.embyProxies.find((item) => item.id === id);
        if (proxy) openEmbyProxyModal(proxy);
        break;
      }
      case 'refresh-emby-proxy': {
        setButtonLoading(actionElement, true);
        try {
          await api(`/api/emby/proxies/${id}/refresh`, { method: 'POST' });
          toast('已请求 Emby 刷新媒体库', 'success');
        } catch (error) {
          toast(error.message, 'error');
        } finally {
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'connect-qr':
        openQrModal();
        break;
      case 'save-mounts': {
        setButtonLoading(actionElement, true);
        try {
          await api('/api/mounts', {
            method: 'PUT',
            body: {
              enabled: $('#mounts-enabled')?.getAttribute('aria-checked') === 'true',
              cache: {
                enabled: $('#mount-cache-enabled')?.getAttribute('aria-checked') === 'true',
                maxSizeGb: Number($('#mount-cache-size')?.value || 10),
                maxAgeDays: Number($('#mount-cache-days')?.value || 7),
              },
            },
          });
          await refreshCore();
          await renderRoute(false);
          toast('本地挂载设置已保存', 'success');
        } catch (error) {
          toast(error.message, 'error', 6000);
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'add-mount-point':
        openMountModal();
        break;
      case 'edit-mount-point': {
        const point = state.mounts?.points?.find((item) => item.id === id);
        if (point) openMountModal(point);
        break;
      }
      case 'delete-mount-point': {
        const point = state.mounts?.points?.find((item) => item.id === id);
        if (!point) break;
        openConfirm({
          title: `删除挂载点「${point.name}」？`,
          description: '会先停止挂载，再删除配置和 mounts 下的对应文件夹；不会删除网盘文件。',
          confirmText: '删除挂载点',
          danger: true,
          onConfirm: async () => {
            await api(`/api/mounts/${point.id}`, { method: 'DELETE' });
            await refreshCore();
            await renderRoute(false);
            toast('挂载点已删除', 'success');
          },
        });
        break;
      }
      case 'start-mount':
      case 'stop-mount':
      case 'restart-mount': {
        setButtonLoading(actionElement, true);
        const actionName = action.replace('-mount', '');
        try {
          await api(`/api/mounts/${id}/${actionName}`, { method: 'POST' });
          await refreshCore();
          await renderRoute(false);
          toast(actionName === 'stop' ? '挂载已停止' : '挂载操作完成', 'success');
        } catch (error) {
          toast(error.message, 'error', 7000);
          await refreshCore();
          await renderRoute(false);
        }
        break;
      }
      case 'share-tab':
        state.share.tab = actionElement.dataset.tab === 'mount' ? 'mount' : 'webdav';
        await renderRoute(false);
        break;
      case 'save-webdav': {
        const enabled = $('#webdav-enabled')?.getAttribute('aria-checked') === 'true';
        const username = $('#webdav-username')?.value.trim() || '';
        const password = $('#webdav-password')?.value || '';
        setButtonLoading(actionElement, true);
        try {
          const body = { enabled, username };
          if (password) body.password = password;
          state.webdav = await api('/api/webdav', { method: 'PUT', body });
          await refreshCore();
          await renderRoute(false);
          toast(enabled ? 'WebDAV 已保存并启动' : 'WebDAV 已关闭', 'success');
        } catch (error) {
          toast(error.message, 'error', 6000);
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'restart-webdav':
        setButtonLoading(actionElement, true);
        try {
          state.webdav = await api('/api/webdav/restart', { method: 'POST' });
          await refreshCore();
          await renderRoute(false);
          toast(state.webdav.running ? 'WebDAV 服务已重启' : state.webdav.error || 'WebDAV 未启动', state.webdav.running ? 'success' : 'error', 6000);
        } catch (error) {
          toast(error.message, 'error', 6000);
          setButtonLoading(actionElement, false);
        }
        break;
      case 'add-account':
        openAccountModal();
        break;
      case 'add-account-choice':
        openAddAccountChoice();
        break;
      case 'add-account-123':
        openAccount123Modal();
        break;
      case 'add-account-guangya':
        openAccountGuangyaModal();
        break;
      case 'enable-guangya-client': {
        const account = state.accounts.find((item) => item.id === id);
        if (account) openGuangyaClientAuthModal(account);
        break;
      }
      case 'edit-account': {
        const account = state.accounts.find((item) => item.id === id);
        if (account) {
          if (accountProviderOf(account) === '123') openAccount123Modal(account);
          else if (accountProviderOf(account) === 'guangya') openAccountGuangyaModal(account);
          else openAccountModal(account);
        }
        break;
      }
      case 'activate-account': {
        setButtonLoading(actionElement, true);
        try {
          await api(`/api/accounts/${id}/active`, { method: 'POST' });
          resetBrowse();
          await refreshCore();
          await renderRoute(false);
          toast('已切换当前网盘账号', 'success');
        } catch (error) {
          toast(error.message, 'error');
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'refresh-account': {
        setButtonLoading(actionElement, true);
        try {
          const result = await api(`/api/accounts/${id}/refresh`, { method: 'POST' });
          await refreshCore();
          await renderRoute(false);
          toast(`账号信息已刷新：${result.account?.userName || ''}`, 'success');
        } catch (error) {
          toast(error.message, 'error', 6000);
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'delete-account': {
        const account = state.accounts.find((item) => item.id === id);
        if (!account) break;
        openConfirm({
          title: `删除 ${providerText(account)}账号「${account.name}」？`,
          description: `只删除 SmartPan 保存的 ${providerText(account)}账号配置，不会删除网盘文件。仍被媒体库或整理目录使用时需要先切换绑定账号。`,
          confirmText: '删除账号',
          danger: true,
          onConfirm: async () => {
            await api(`/api/accounts/${account.id}`, { method: 'DELETE' });
            await refreshCore();
            await renderRoute(false);
            toast(`${providerText(account)}账号已删除`, 'success');
          },
        });
        break;
      }
      case 'save-cookie':
        await saveCookie(actionElement);
        break;
      case 'test-connection':
        await testConnection(actionElement);
        break;
      case 'test-emby':
        await testEmbyConnection(actionElement);
        break;
      case 'test-tmdb': {
        setButtonLoading(actionElement, true);
        try {
          await api('/api/tmdb/test', { method: 'POST' });
          toast('TMDB 连接正常', 'success');
        } catch (error) {
          toast(error.message, 'error', 6000);
        } finally {
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'test-ai': {
        setButtonLoading(actionElement, true);
        try {
          const result = await api('/api/ai/test', { method: 'POST' });
          toast(`AI 连接正常：${result.title} (${result.year})`, 'success', 5000);
        } catch (error) {
          toast(error.message, 'error', 7000);
        } finally {
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'refresh-emby': {
        setButtonLoading(actionElement, true);
        try {
          await api('/api/emby/refresh', { method: 'POST' });
          toast('已请求 Emby 刷新媒体库', 'success');
        } catch (error) {
          toast(error.message, 'error');
        } finally {
          setButtonLoading(actionElement, false);
        }
        break;
      }
      case 'toggle-switch': {
        const next = actionElement.getAttribute('aria-checked') !== 'true';
        actionElement.setAttribute('aria-checked', String(next));
        actionElement.classList.toggle('on', next);
        break;
      }
      case 'use-suggestion': {
        const input = $('#stream-base-url');
        if (input) input.value = actionElement.dataset.value;
        $$('.chip[data-action="use-suggestion"]').forEach((chip) => chip.classList.toggle('selected', chip === actionElement));
        break;
      }
      case 'copy-token':
        await copyText(state.settingsData?.settings?.streamToken || '');
        break;
      case 'copy-text':
        await copyText(actionElement.dataset.copy || '');
        break;
      case 'copy-path': {
        const library = state.overview?.libraries?.find((item) => item.id === id);
        await copyText(library ? `${strmRoot()}/${library.localDir}` : '');
        break;
      }
      case 'rotate-token':
        await rotateToken(actionElement);
        break;
      case 'disconnect': {
        openConfirm({
          title: '退出网盘登录？',
          description: '只会清除 SmartPan 保存的当前账号登录凭证，已经在智能电视 / Emby 中播放的内容不受影响。',
          confirmText: '退出登录',
          danger: true,
          onConfirm: async () => {
            await api('/api/115/logout', { method: 'POST' });
            resetBrowse();
            await refreshCore();
            await renderRoute(false);
            toast('已退出网盘登录', 'success');
          },
        });
        break;
      }
      case 'refresh-settings':
        await refreshCore();
        await renderRoute(false);
        toast('已恢复为已保存的设置', 'success');
        break;
      case 'poster-job-log': {
        openPosterJobLogModal();
        break;
      }
      case 'poster-detail': {
        const item = state.poster.items.find((entry) => entry.id === id);
        if (item) openPosterDetailModal(item);
        break;
      }
      case 'poster-rescrape': {
        const item = state.poster.items.find((entry) => entry.id === id);
        if (!item) break;
        try {
          await startPosterScrape({
            libraryId: state.poster.libraryId,
            itemId: item.id,
            force: true,
          });
          toast(`开始重刮：${item.name}`, 'info');
        } catch (error) {
          toast(error.message, 'error');
        }
        break;
      }
      case 'poster-subtitle': {
        const item = state.poster.items.find((entry) => entry.id === id);
        if (item) openPosterSubtitleModal(item);
        break;
      }
      case 'poster-match': {
        const item = state.poster.items.find((entry) => entry.id === id);
        if (item) openPosterMatchModal(item);
        break;
      }
      case 'poster-jav-match': {
        const item = state.poster.items.find((entry) => entry.id === id);
        if (item) openPosterJavMatchModal(item);
        break;
      }
      case 'poster-status':
        state.poster.status = actionElement.dataset.status || 'all';
        if (state.poster.searchTimer) {
          clearTimeout(state.poster.searchTimer);
          state.poster.searchTimer = null;
        }
        await loadPosterWall(state.poster.libraryId || '');
        await renderRoute(false);
        break;
      case 'poster-type':
        state.poster.type = actionElement.dataset.type || 'all';
        if (state.poster.searchTimer) {
          clearTimeout(state.poster.searchTimer);
          state.poster.searchTimer = null;
        }
        await loadPosterWall(state.poster.libraryId || '');
        await renderRoute(false);
        break;
      case 'poster-stop': {
        try {
          const result = await api('/api/posterwall/stop', { method: 'POST' });
          state.poster.job = result.job || state.poster.job;
          await renderRoute(false);
          toast('已请求停止刮削', 'info');
        } catch (error) {
          toast(error.message, 'error');
        }
        break;
      }
      case 'poster-clean-cache':
        openConfirm({
          title: '清理海报墙缓存',
          description: '会扫描全部媒体库，并删除已经不存在的影片对应的缩略图和季集缓存。不会删除原始海报、NFO、STRM 或视频。',
          confirmText: '开始清理',
          onConfirm: async () => {
            const result = await api('/api/posterwall/cache/clean', { method: 'POST' });
            await loadPosterWall(state.poster.libraryId || '', { refresh: true });
            await renderRoute(false);
            const parts = [];
            if (result.removedThumbs) parts.push(`${result.removedThumbs} 个缩略图`);
            if (result.removedSeasons) parts.push(`${result.removedSeasons} 条季集缓存`);
            toast(parts.length ? `已清理 ${parts.join('、')}` : '海报墙缓存已是最新', 'success');
          },
        });
        break;
      case 'poster-refresh':
        await loadPosterWall(state.poster.libraryId || '', { refresh: true });
        await renderRoute(false);
        break;
      case 'poster-settings':
        openPosterSettingsModal();
        break;
      case 'poster-scrape':
        if (state.poster.job?.running) break;
        try {
          const result = await api('/api/posterwall/scrape', {
            method: 'POST',
            body: { libraryId: state.poster.libraryId || '' },
          });
          state.poster.job = result.job;
          await renderRoute(false);
          toast('开始刮削，缺少海报或 NFO 的条目正在处理', 'info');
        } catch (error) {
          toast(error.message, 'error');
        }
        break;
      case 'logout-panel':
        await api('/api/logout', { method: 'POST' });
        window.location.reload();
        break;
      case 'refresh-tasks':
        await renderRoute(false);
        break;
      case 'refresh-logs':
        await loadLogs();
        await renderRoute(false);
        break;
      case 'log-filter':
        state.logs.type = actionElement.dataset.filter || 'all';
        await loadLogs();
        await renderRoute(false);
        break;
      case 'clear-logs':
        openConfirm({
          title: '清空运行日志？',
          description: '会清空同步、目录整理、数据刮削和系统日志，不影响同步任务、整理配置和媒体库数据。',
          confirmText: '清空日志',
          danger: true,
          onConfirm: async () => {
            await api('/api/logs/clear', { method: 'POST', body: { types: ['sync', 'organize', 'posterwall', 'system'] } });
            state.logs.items = [];
            await renderRoute(false);
            toast('日志已清空', 'success');
          },
        });
        break;
      case 'clear-tasks': {
        const result = await api('/api/tasks/clear', { method: 'POST' });
        toast(result.removed ? `已清理 ${result.removed} 条任务记录` : '没有可清理的记录', 'success');
        await renderRoute(false);
        break;
      }
      case 'task-filter':
        state.taskFilter = actionElement.dataset.filter || 'all';
        await renderRoute(false);
        break;
      case 'cancel-task':
        try {
          await api(`/api/tasks/${id}/cancel`, { method: 'POST' });
          toast('正在取消任务…', 'info');
          await renderRoute(false);
        } catch (error) {
          toast(error.message, 'error');
        }
        break;
      case 'qr-restart': {
        const dialog = actionElement.closest('dialog');
        const previous = state.qr;
        if (state.qr) state.qr.stopped = true;
        state.qr = {
          dialog,
          id: null,
          stopped: false,
          accountId: previous?.accountId || '',
          name: previous?.name || '',
        };
        startQr(dialog).catch((error) => {
          renderQrError(dialog, error.message);
        });
        break;
      }
      case 'qr123-restart': {
        const dialog = actionElement.closest('dialog');
        const previous = state.qr123;
        if (state.qr123) state.qr123.stopped = true;
        state.qr123 = {
          dialog,
          sessionId: null,
          stopped: false,
          accountId: previous?.accountId || '',
          name: previous?.name || '',
          failures: 0,
        };
        startQr123(dialog).catch((error) => {
          renderQr123Error(dialog, error.message);
        });
        break;
      }
      default:
        break;
    }
  } catch (error) {
    toast(error.message || '操作失败', 'error');
  }
});

document.addEventListener('submit', async (event) => {
  if (event.target.id === 'settings-form') {
    event.preventDefault();
    await saveSettings(event.target);
  }
  if (event.target.id === 'organize-settings-form') {
    event.preventDefault();
    await saveOrganizerSettings(event.target);
  }
});

document.addEventListener('change', (event) => {
  if (event.target.id === 'organize-check-all') {
    for (const checkbox of $$('[data-organize-check]')) {
      checkbox.checked = event.target.checked;
    }
  }
  if (event.target.id === 'poster-library') {
    state.poster.libraryId = event.target.value;
    state.poster.renderDeferred = false;
    if (state.poster.searchTimer) {
      clearTimeout(state.poster.searchTimer);
      state.poster.searchTimer = null;
    }
    loadPosterWall(state.poster.libraryId)
      .then(() => renderRoute(false))
      .catch((error) => toast(error.message, 'error'));
  }
});

document.addEventListener('focusout', () => {
  if (!state.poster.renderDeferred) return;
  setTimeout(() => {
    if (!state.poster.renderDeferred) return;
    state.poster.renderDeferred = false;
    if (state.route === 'posters') renderRoute(false);
  }, 0);
});

document.addEventListener('input', (event) => {
  if (event.target.matches('[data-builder-name]') && state.automations.builder) {
    state.automations.builder.name = event.target.value;
    updateAutomationBuilderStatus();
    return;
  }
  if (event.target.id !== 'poster-search') return;
  state.poster.search = event.target.value;
  if (state.poster.searchTimer) clearTimeout(state.poster.searchTimer);
  state.poster.searchTimer = setTimeout(async () => {
    state.poster.searchTimer = null;
    if (state.route !== 'posters') return;
    try {
      await loadPosterWall(state.poster.libraryId || '');
      updatePosterResultsDom();
    } catch (error) {
      toast(error.message, 'error');
    }
  }, 250);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.body.classList.contains('sidebar-open')) {
    document.body.classList.remove('sidebar-open');
  }
});

document.addEventListener('error', (event) => {
  if (event.target?.matches?.('img[data-poster-image]')) {
    const fallback = event.target.dataset.posterFallback;
    if (fallback && event.target.dataset.fallbackTried !== '1') {
      event.target.dataset.fallbackTried = '1';
      event.target.src = fallback;
      return;
    }
    event.target.remove();
  }
}, true);

window.addEventListener('hashchange', () => {
  if (state.coreLoaded) renderRoute().catch((error) => toast(error.message, 'error'));
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 900) document.body.classList.remove('sidebar-open');
});

/* ---------- Boot ---------- */

async function boot() {
  document.body.classList.add('booting');
  hydrate();
  try {
    const session = await api('/api/session');
    if (session.authRequired && !session.authenticated) {
      showLogin(session);
      return;
    }
    await refreshCore();
    await renderRoute();
    startPolling();
  } catch (error) {
    if (error.code === 'unauthorized') return;
    $('#view').innerHTML = `<div class="page-loading"><div class="loading-mark" style="color:var(--red);background:var(--red-soft)">${icon('alert')}</div><p>${esc(error.message)}</p><button class="button" type="button" id="boot-retry">重新加载</button></div>`;
    $('#boot-retry')?.addEventListener('click', () => window.location.reload());
  } finally {
    document.body.classList.remove('booting');
  }
}

function librarySignature(overview) {
  if (!overview) return '';
  return (overview.libraries || []).map((library) => [
    library.id,
    library.enabled === false ? 0 : 1,
    library.lastStatus || '',
    Number(library.fileCount) || 0,
    Number(library.totalBytes) || 0,
    Number(library.logCount) || 0,
    library.activeTask ? `${library.activeTask.status}:${library.activeTask.progress || 0}` : '',
    JSON.stringify(library.schedule || {}),
    library.automationScheduleBackup ? 'automation-managed' : '',
  ].join('|')).join('~');
}

function startPolling() {
  if (state.refreshTimer) clearInterval(state.refreshTimer);
  state.refreshTimer = setInterval(async () => {
    if (document.hidden) return;
    const previousBlocked = automationBlocksManual();
    try {
      const data = await api('/api/automations/status');
      state.automationStatus = {
        ...(data.status || { running: false, active: null, queue: [], runtimeBusy: [], runtimeOccupied: false }),
        manualBlocked: data.manualBlocked === true,
      };
    } catch {
      // 状态获取失败时沿用上一次结果
    }
    if (
      automationBlocksManual() !== previousBlocked
      && ['libraries', 'organize', 'posters'].includes(state.route)
    ) {
      try {
        await renderRoute(false);
      } catch {
        // 下一次轮询或操作会重新渲染
      }
    }
    if (state.route === 'libraries' || state.route === 'dashboard') {
      try {
        const before = librarySignature(state.overview);
        await refreshOverview();
        if (librarySignature(state.overview) !== before) await renderRoute(false);
      } catch {
        // 静默失败，下一次轮询会重试
      }
      return;
    }
    if (state.route === 'posters' && state.poster.job?.running) {
      try {
        const data = await api('/api/posterwall/status');
        state.poster.job = data.job || state.poster.job;
        state.poster.polledProcessed = Number(data.job?.processed) || 0;
        if (data.job?.running) {
          updatePosterProgressUi(data.job);
          return;
        }
        try {
          await loadPosterWall(state.poster.libraryId);
        } catch (error) {
          toast(error.message, 'error');
        }
        await renderRoute(false);
      } catch {
        // 静默失败，下一次轮询会重试
      }
      return;
    }
    if (state.route === 'automations') {
      if (state.automations.builder) return;
      try {
        await loadAutomations({ withOptions: false });
        await renderRoute(false);
      } catch {
        // 静默失败，下一次轮询会重试
      }
      return;
    }
    if (state.route === 'organize' && state.organize.tab === 'targets') {
      try {
        const localRunning = state.organize.targets.some((target) => target.lastStatus === 'running');
        const activeAction = state.automationStatus?.active?.actionType || '';
        const organizerActive = ['organize_refresh', 'organize_run'].includes(activeAction);
        if (localRunning || organizerActive) {
          const data = await api('/api/organize/targets');
          state.organize.targets = data.targets || [];
          await renderRoute(false);
        }
      } catch {
        // 静默失败，下一次轮询会重试
      }
      return;
    }
    if (state.route === 'settings') {
      await refreshStaleAccounts();
      return;
    }
    if (!['tasks', 'logs'].includes(state.route)) return;
    try {
      await renderRoute(false);
    } catch {
      // 静默失败，下一次轮询会重试
    }
  }, 2000);
}

boot();
