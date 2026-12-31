const DEFAULT_CLOUD_CONFIG = {
  url: 'https://kvnukkeapwjzpyocpyxt.supabase.co',
  key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt2bnVra2VhcHdqenB5b2NweXh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMzQ1ODcsImV4cCI6MjExMjcxMDU4N30.bgjFHLsXKz3c8e9-HTiqkFuKWHVLAmFp2gEHEnQs2YQ',
  vapidPublicKey: 'BDeUH1fI46m9x6JxjFq944yCjTwbP7UJM1_QTtH-1ehQ4deHeIF5wf33smJuCQcBVthzPmeDHUNPwTOnazv1sOw',
};

const STORAGE_KEYS = {
  SESSION: 'whisper_chat_session_v1',
  ACCOUNT_AUTH: 'whisper_chat_account_auth_v1',
  AUTH_SESSION: 'whisper_chat_auth_session_v1',
  KNOWN_ROOMS: 'whisper_chat_known_rooms_v1',
  LAST_PROFILE: 'whisper_chat_last_profile_v1',
  ROOM_MEMBERSHIP: 'whisper_chat_room_membership_v1',
  CLOUD: 'whisper_chat_cloud_v1',
  CLOUD_DISABLED: 'whisper_chat_cloud_disabled_v1',
  PREFS: 'whisper_chat_prefs_v1',
  WALLPAPER: 'whisper_chat_wallpaper_v1',
  STICKERS: 'whisper_chat_stickers_v1',
  MESSAGES_PREFIX: 'whisper_chat_msgs_v1_',
  RECEIPTS_PREFIX: 'whisper_chat_receipts_v1_',
};

const BUILTIN_EMOJIS = [
  '❤️', '🥰', '😘', '😍', '🥹', '😊', '😂', '🤣',
  '🫂', '🤗', '🫶', '💕', '💖', '🌹', '🌷', '✨',
  '🥺', '😭', '😤', '😡', '😴', '🥱', '🤒', '🤕',
  '👍', '👌', '🙏', '🎉', '🎂', '🍜', '☕', '🌙',
];

const state = {
  account: null, // { senderId, email, nickname, avatar } 已登录邮箱账号
  authSession: null, // { access_token, refresh_token, expires_at, user_id, email } Supabase Auth 会话
  session: null, // { senderId, email, nickname, avatar, roomId, cloudRoomId } 当前正在聊天的房间
  activeHomeTab: 'rooms', // 'rooms' | 'mine'
  knownRooms: [], // [{ cloudRoomId, titleIndex, unreadCount, lastMsgAt }]
  unlockedRoomCodes: {}, // 仅存当前内存 { [cloudRoomId]: rawRoomId }，熄屏/切后台立即清空
  pendingUnlockCloudRoomId: null,
  homePollTimer: null,
  cloud: null,   // { url, key, vapidPublicKey }
  prefs: { soundEnabled: true, autoLeaveOnHide: true },
  isPickingFile: false,
  idleLockTimer: null,
  stickers: [],  // [{ id, url }]
  emojiPanelOpen: false,
  pushSubscribed: false,
  messages: [],
  readReceipts: {}, // { [readerId]: isoTimestamp }
  lastMarkedReadAt: null,
  peerPresence: null, // { is_online, last_seen_at }
  presenceTimer: null,
  currentWallpaperRef: '',
  replyTarget: null, // { id, sender_name, type, preview }
  editingMsg: null,  // 正在编辑的消息对象
  actionMenuMsg: null, // 长按操作菜单当前选中的消息
  voiceMode: false,
  isRecording: false,
  mediaRecorder: null,
  mediaStream: null,
  recordChunks: [],
  recordStartedAt: 0,
  recordTimer: null,
  playingAudio: null,
  playingMsgId: null,
  pollTimer: null,
  lastCloudSyncAt: null,
  isFetchingMessages: false,
  fetchSeq: 0,
  syncConsecutiveErrors: 0,
  pendingOutgoingIds: new Set(),
  channel: null,
};

const els = {
  authView: document.getElementById('auth-view'),
  homeView: document.getElementById('home-view'),
  chatView: document.getElementById('chat-view'),
  tabPaneRooms: document.getElementById('tab-pane-rooms'),
  tabPaneMine: document.getElementById('tab-pane-mine'),
  navRoomsBtn: document.getElementById('nav-rooms-btn'),
  navMineBtn: document.getElementById('nav-mine-btn'),
  navUnreadDot: document.getElementById('nav-unread-dot'),
  homeRoomInput: document.getElementById('home-room-input'),
  homeEnterRoomBtn: document.getElementById('home-enter-room-btn'),
  refreshRoomsBtn: document.getElementById('refresh-rooms-btn'),
  roomList: document.getElementById('room-list'),
  mineAvatarPreview: document.getElementById('mine-avatar-preview'),
  mineNicknameDisplay: document.getElementById('mine-nickname-display'),
  mineEmailDisplay: document.getElementById('mine-email-display'),
  logoutAccountBtn: document.getElementById('logout-account-btn'),

  tabLogin: document.getElementById('tab-login'),
  tabRegister: document.getElementById('tab-register'),
  enterForm: document.getElementById('enter-form'),
  emailInput: document.getElementById('email-input'),
  passcodeInput: document.getElementById('passcode-input'),
  confirmPasscodeGroup: document.getElementById('confirm-passcode-group'),
  confirmPasscodeInput: document.getElementById('confirm-passcode-input'),
  registerProfileFields: document.getElementById('register-profile-fields'),
  nicknameInput: document.getElementById('nickname-input'),
  authSubmitBtn: document.getElementById('auth-submit-btn'),
  avatarPicker: document.getElementById('avatar-picker'),
  authAvatarPreview: document.getElementById('auth-avatar-preview'),
  authAvatarFile: document.getElementById('auth-avatar-file'),

  headerRoomName: document.getElementById('header-room-name'),
  headerSubtitle: document.getElementById('header-subtitle'),
  syncBadge: document.getElementById('sync-badge'),
  openRoomSettingsBtn: document.getElementById('open-room-settings-btn'),
  leaveRoomBtn: document.getElementById('leave-room-btn'),

  messageList: document.getElementById('message-list'),
  replyBar: document.getElementById('reply-bar'),
  replyBarSender: document.getElementById('reply-bar-sender'),
  replyBarText: document.getElementById('reply-bar-text'),
  cancelReplyBtn: document.getElementById('cancel-reply-btn'),
  messageInput: document.getElementById('message-input'),
  sendBtn: document.getElementById('send-btn'),
  imageInput: document.getElementById('image-input'),
  toggleEmojiBtn: document.getElementById('toggle-emoji-btn'),
  emojiPanel: document.getElementById('emoji-panel'),
  emojiTabContent: document.getElementById('emoji-tab-content'),
  stickersTabContent: document.getElementById('stickers-tab-content'),
  stickerGrid: document.getElementById('sticker-grid'),
  stickerFileInput: document.getElementById('sticker-file-input'),
  toggleVoiceBtn: document.getElementById('toggle-voice-btn'),
  voiceIcon: document.getElementById('voice-icon'),
  keyboardIcon: document.getElementById('keyboard-icon'),
  recordBtn: document.getElementById('record-btn'),
  recordBtnLabel: document.getElementById('record-btn-label'),

  roomSettingsModal: document.getElementById('room-settings-modal'),
  closeRoomSettingsBtn: document.getElementById('close-room-settings-btn'),
  unlockRoomModal: document.getElementById('unlock-room-modal'),
  closeUnlockModalBtn: document.getElementById('close-unlock-modal-btn'),
  unlockModalInput: document.getElementById('unlock-modal-input'),
  confirmUnlockRoomBtn: document.getElementById('confirm-unlock-room-btn'),

  settingsAvatarFile: document.getElementById('settings-avatar-file'),
  settingsAvatarPicker: document.getElementById('settings-avatar-picker'),
  settingsNicknameInput: document.getElementById('settings-nickname-input'),
  saveProfileBtn: document.getElementById('save-profile-btn'),
  copyInviteBtn: document.getElementById('copy-invite-btn'),
  pushStatusPill: document.getElementById('push-status-pill'),
  enablePushBtn: document.getElementById('enable-push-btn'),
  wallpaperFileInput: document.getElementById('wallpaper-file-input'),
  resetWallpaperBtn: document.getElementById('reset-wallpaper-btn'),
  wallpaperStatusSub: document.getElementById('wallpaper-status-sub'),
  toggleSoundBtn: document.getElementById('toggle-sound-btn'),
  toggleAutoLockBtn: document.getElementById('toggle-autolock-btn'),
  supabaseUrlInput: document.getElementById('supabase-url-input'),
  supabaseKeyInput: document.getElementById('supabase-key-input'),
  vapidKeyInput: document.getElementById('vapid-key-input'),
  saveCloudBtn: document.getElementById('save-cloud-btn'),
  clearCloudBtn: document.getElementById('clear-cloud-btn'),
  clearLocalMsgsBtn: document.getElementById('clear-local-msgs-btn'),
  forceUpdateBtn: document.getElementById('force-update-btn'),
  oldPwdInput: document.getElementById('old-pwd-input'),
  newPwdInput: document.getElementById('new-pwd-input'),
  confirmNewPwdInput: document.getElementById('confirm-new-pwd-input'),
  changePwdBtn: document.getElementById('change-pwd-btn'),
  openForgotBtn: document.getElementById('open-forgot-btn'),
  resetModal: document.getElementById('reset-modal'),
  closeResetBtn: document.getElementById('close-reset-btn'),
  resetStepSend: document.getElementById('reset-step-send'),
  resetStepNewPwd: document.getElementById('reset-step-newpwd'),
  resetEmailInput: document.getElementById('reset-email-input'),
  sendResetEmailBtn: document.getElementById('send-reset-email-btn'),
  resetVerifiedEmail: document.getElementById('reset-verified-email'),
  resetNewPwdInput: document.getElementById('reset-new-pwd-input'),
  resetConfirmPwdInput: document.getElementById('reset-confirm-pwd-input'),
  confirmResetPwdBtn: document.getElementById('confirm-reset-pwd-btn'),
  msgActionModal: document.getElementById('msg-action-modal'),
  actionReplyBtn: document.getElementById('action-reply-btn'),
  actionCopyBtn: document.getElementById('action-copy-btn'),
  actionEditBtn: document.getElementById('action-edit-btn'),
  actionCancelBtn: document.getElementById('action-cancel-btn'),

  imageLightbox: document.getElementById('image-lightbox'),
  lightboxImg: document.getElementById('lightbox-img'),
  toast: document.getElementById('toast'),
};

let selectedAvatar = '🌷';
let editingAvatar = '🌷';
let authMode = 'login'; // 'login' | 'register'
let pendingResetAuth = null; // { accessToken, email }
let toastTimer = null;

function getAllowedCloudHost() {
  const raw = (state.cloud && state.cloud.url) || DEFAULT_CLOUD_CONFIG.url || '';
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function isAllowedMediaUrl(urlStr, { allowBlob = true, allowDataImage = true, allowDataAudio = false } = {}) {
  if (typeof urlStr !== 'string') return false;
  const trimmed = urlStr.trim();
  if (!trimmed || /[\r\n"'()<>\\]/.test(trimmed)) return false;

  // 允许当前站点的相对静态资源路径（如 ./icon-512.png）
  if (/^\.\/[a-zA-Z0-9._/-]+$/.test(trimmed)) return true;

  if (allowBlob && /^blob:/i.test(trimmed)) return true;
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) return true;
  if (allowDataAudio && /^data:audio\/[a-z0-9.+-]+(?:;[a-z0-9=._-]+)*;base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) return true;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const allowedHost = getAllowedCloudHost();
    if (!allowedHost || parsed.hostname.toLowerCase() !== allowedHost) return false;
    return parsed.pathname.startsWith('/storage/v1/object/public/chat-media/');
  } catch {
    return false;
  }
}

function isImageAvatar(val) {
  return isAllowedMediaUrl(val, { allowBlob: false, allowDataImage: true, allowDataAudio: false });
}

function renderAvatarInto(el, avatarVal) {
  if (!el) return;
  const val = avatarVal || '🌷';
  if (isImageAvatar(val)) {
    el.innerHTML = '';
    const img = document.createElement('img');
    img.className = 'avatar-img';
    img.src = val.trim();
    img.alt = '头像';
    el.appendChild(img);
  } else if (typeof val === 'string' && /^(https?:\/\/|data:|blob:|javascript:)/i.test(val.trim())) {
    el.textContent = '🌷';
  } else {
    el.textContent = val;
  }
}

function syncAvatarPickerSelection(pickerEl, avatarVal) {
  if (!pickerEl) return;
  pickerEl.querySelectorAll('.avatar-option').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.avatar === avatarVal);
  });
}

function cropAvatarImage(file, size = 480, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const minSide = Math.min(img.width, img.height);
      const sx = Math.floor((img.width - minSide) / 2);
      const sy = Math.floor((img.height - minSide) / 2);
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('头像处理失败'));
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取所选照片'));
    };
    img.src = url;
  });
}

async function processAvatarUpload(file) {
  const blob = await cropAvatarImage(file);
  if (isCloudEnabled()) {
    await ensureFreshAuthToken();
    const baseUrl = state.cloud.url.replace(/\/+$/, '');
    const path = `avatars/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
    const res = await fetch(`${baseUrl}/storage/v1/object/chat-media/${path}`, {
      method: 'POST',
      headers: getSupabaseHeaders({
        'Content-Type': 'image/jpeg',
        'x-upsert': 'false',
      }),
      body: blob,
    });
    if (res.ok) {
      return `${baseUrl}/storage/v1/object/public/chat-media/${path}`;
    }
  }
  return blobToDataURL(blob);
}

function showToast(text, duration = 2200) {
  els.toast.textContent = text;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, duration);
}

function generateId() {
  if (crypto && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// 按房间暗号 + 昵称生成稳定身份 ID：临时退出重进或换设备后，自己发过的消息仍在右侧
function deriveStableSenderId(roomId, nickname) {
  const raw = `${roomId.trim().toLowerCase()}::${nickname.trim().toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i += 1) {
    hash ^= raw.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `member_${(hash >>> 0).toString(36)}`;
}

function loadJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage 保存失败:', err);
  }
}

function formatTime(isoString) {
  const date = new Date(isoString);
  const now = new Date();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const isSameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (isSameDay) return `${hh}:${mm}`;
  return `${date.getMonth() + 1}月${date.getDate()}日 ${hh}:${mm}`;
}

function formatClockOnly(isoString) {
  const date = new Date(isoString);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function renderPeerPresenceUI() {
  if (!els.headerSubtitle || !state.session) return;
  const p = state.peerPresence;
  if (!p || !p.last_seen_at) {
    els.headerSubtitle.innerHTML = `<span class="presence-dot"></span><span>等待对方上线</span>`;
    return;
  }
  const diffMs = Date.now() - new Date(p.last_seen_at).getTime();
  const isOnline = Boolean(p.is_online) && diffMs < 25000;
  if (isOnline) {
    els.headerSubtitle.innerHTML = `<span class="presence-dot online"></span><span>对方在线</span>`;
  } else {
    els.headerSubtitle.innerHTML = `<span class="presence-dot"></span><span>最近离开 ${formatTime(p.last_seen_at)}</span>`;
  }
}

async function reportMyPresence(isOnline, { keepalive = false } = {}) {
  if (!state.session) return;
  const nowIso = new Date().toISOString();

  if (state.channel) {
    state.channel.postMessage({
      type: 'presence',
      payload: { member_id: state.session.senderId, is_online: isOnline, last_seen_at: nowIso },
    });
  }

  if (!isCloudEnabled()) return;
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  if (!cloudRoomId) return;

  try {
    await fetch(`${baseUrl}/rest/v1/room_presence?on_conflict=room_id,member_id`, {
      method: 'POST',
      keepalive,
      headers: getSupabaseHeaders({
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify({
        room_id: cloudRoomId,
        member_id: state.session.senderId,
        is_online: isOnline,
        last_seen_at: nowIso,
        updated_at: nowIso,
      }),
    });
  } catch {
    // 忽略偶发网络抖动
  }
}

async function fetchPeerPresence() {
  if (!isCloudEnabled() || !state.session) return;
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  if (!cloudRoomId) return;
  const params = new URLSearchParams({
    room_id: `eq.${cloudRoomId}`,
    member_id: `neq.${state.session.senderId}`,
    select: 'member_id,is_online,last_seen_at',
    order: 'last_seen_at.desc',
    limit: '1',
  });
  try {
    const res = await fetch(`${baseUrl}/rest/v1/room_presence?${params.toString()}`, {
      headers: getSupabaseHeaders(),
    });
    if (!res.ok) return;
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      state.peerPresence = rows[0];
    }
    renderPeerPresenceUI();
  } catch {
    // ignore
  }
}

function getLocalMessagesKey(roomId) {
  return `${STORAGE_KEYS.MESSAGES_PREFIX}${roomId}`;
}

function loadLocalMessages(roomId) {
  return loadJSON(getLocalMessagesKey(roomId)) || [];
}

function saveLocalMessages(roomId, messages) {
  // 限制本地缓存最多保留 150 条，避免超出浏览器存储配额
  const trimmed = messages.slice(-150);
  saveJSON(getLocalMessagesKey(roomId), trimmed);
}

function getLocalReceiptsKey(roomId) {
  return `${STORAGE_KEYS.RECEIPTS_PREFIX}${roomId}`;
}

function loadLocalReceipts(roomId) {
  return loadJSON(getLocalReceiptsKey(roomId)) || {};
}

function saveLocalReceipts(roomId, receipts) {
  saveJSON(getLocalReceiptsKey(roomId), receipts);
}

function isMessageReadByOther(msg) {
  if (!state.session) return false;
  const msgMs = new Date(msg.created_at).getTime();
  for (const [readerId, readAt] of Object.entries(state.readReceipts || {})) {
    if (readerId !== state.session.senderId && readAt) {
      if (new Date(readAt).getTime() >= msgMs) return true;
    }
  }
  return false;
}

function mergeReceipts(incomingMap) {
  if (!incomingMap || !state.session) return false;
  let changed = false;
  for (const [readerId, readAt] of Object.entries(incomingMap)) {
    if (!readAt) continue;
    const prev = state.readReceipts[readerId];
    if (!prev || new Date(readAt).getTime() > new Date(prev).getTime()) {
      state.readReceipts[readerId] = readAt;
      changed = true;
    }
  }
  if (changed) {
    saveLocalReceipts(state.session.roomId, state.readReceipts);
  }
  return changed;
}

async function markRoomAsRead() {
  if (!state.session || document.hidden || !state.messages.length) return;
  const latestMsg = state.messages[state.messages.length - 1];
  const latestAt = latestMsg.created_at;
  if (state.lastMarkedReadAt && new Date(latestAt).getTime() <= new Date(state.lastMarkedReadAt).getTime()) {
    return;
  }

  state.lastMarkedReadAt = latestAt;
  const readerId = state.session.senderId;
  mergeReceipts({ [readerId]: latestAt });

  if (state.channel) {
    state.channel.postMessage({
      type: 'read_receipt',
      payload: { readerId, lastReadAt: latestAt },
    });
  }

  if (isCloudEnabled()) {
    const baseUrl = state.cloud.url.replace(/\/+$/, '');
    const cloudRoomId = await getActiveCloudRoomId();
    try {
      await fetch(`${baseUrl}/rest/v1/read_receipts?on_conflict=room_id,reader_id`, {
        method: 'POST',
        headers: getSupabaseHeaders({
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates,return=minimal',
        }),
        body: JSON.stringify({
          room_id: cloudRoomId,
          reader_id: readerId,
          last_read_at: latestAt,
          updated_at: new Date().toISOString(),
        }),
      });
    } catch {
      // 忽略网络波动，下次同步会自动重试
    }
  }
}

async function fetchCloudReceipts() {
  if (!isCloudEnabled() || !state.session) return;
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  const params = new URLSearchParams({
    room_id: `eq.${cloudRoomId}`,
    select: 'reader_id,last_read_at',
  });
  try {
    const res = await fetch(`${baseUrl}/rest/v1/read_receipts?${params.toString()}`, {
      headers: getSupabaseHeaders(),
    });
    if (!res.ok) return;
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      const incoming = {};
      for (const row of rows) {
        if (row.reader_id && row.last_read_at) {
          incoming[row.reader_id] = row.last_read_at;
        }
      }
      if (mergeReceipts(incoming)) {
        renderMessages({ scrollToBottom: false });
      }
    }
  } catch {
    // ignore
  }
}

function isCloudEnabled() {
  return Boolean(state.cloud && state.cloud.url && state.cloud.key);
}

// 喜鹊「喳-喳-喳」清脆叫声（纯 Web Audio API 合成，零外链音频、iPhone 外放清晰响亮）
function playSoftChime() {
  if (!state.prefs.soundEnabled) return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-10, now);
    compressor.ratio.setValueAtTime(6, now);
    compressor.connect(ctx.destination);

    // 模拟喜鹊标志性的三连短促「喳-喳-喳」（放大音量适配手机外放）
    const chirps = [
      { offset: 0.0, dur: 0.105, fStart: 2150, fPeak: 3350, fEnd: 2400, vol: 0.65 },
      { offset: 0.155, dur: 0.10, fStart: 2300, fPeak: 3500, fEnd: 2500, vol: 0.72 },
      { offset: 0.305, dur: 0.125, fStart: 2100, fPeak: 3250, fEnd: 2250, vol: 0.62 },
    ];

    // 预生成一小段白噪声，用于模拟喜鹊叫声中清脆略带砂感的「喳」音色
    const noiseLen = Math.floor(ctx.sampleRate * 0.15);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const noiseData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i += 1) {
      noiseData[i] = Math.random() * 2 - 1;
    }

    for (const c of chirps) {
      const t0 = now + c.offset;
      const tMid = t0 + c.dur * 0.36;
      const tEnd = t0 + c.dur;

      // 主音调 + 快速调频（产生喜鹊特有的清亮颤音）
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(c.fStart, t0);
      osc.frequency.exponentialRampToValueAtTime(c.fPeak, tMid);
      osc.frequency.exponentialRampToValueAtTime(c.fEnd, tEnd);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(66, t0);
      modGain.gain.setValueAtTime(260, t0);
      mod.connect(modGain);
      modGain.connect(osc.frequency);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2800, t0);
      filter.Q.setValueAtTime(1.6, t0);

      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(c.vol, t0 + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, tEnd);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(compressor);

      osc.start(t0);
      mod.start(t0);
      osc.stop(tEnd + 0.01);
      mod.stop(tEnd + 0.01);

      // 叠加带通噪声，增强「喳」的逼真鸟鸣质感
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuf;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(3100, t0);
      nFilter.Q.setValueAtTime(2.0, t0);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, t0);
      nGain.gain.exponentialRampToValueAtTime(c.vol * 0.5, t0 + 0.012);
      nGain.gain.exponentialRampToValueAtTime(0.001, tEnd);

      noise.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(compressor);
      noise.start(t0);
      noise.stop(tEnd + 0.01);
    }

    setTimeout(() => ctx.close().catch(() => {}), 800);
  } catch {
    // 浏览器未交互前可能静音，忽略即可
  }
}

function isIOSDevice() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
}

function isStandalonePWA() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function refreshPushStatusUI() {
  if (els.toggleSoundBtn) {
    els.toggleSoundBtn.textContent = state.prefs.soundEnabled ? '已开启' : '已关闭';
    els.toggleSoundBtn.classList.toggle('primary', state.prefs.soundEnabled);
  }
  if (els.toggleAutoLockBtn) {
    const autoOn = state.prefs.autoLeaveOnHide !== false;
    els.toggleAutoLockBtn.textContent = autoOn ? '已开启' : '已关闭';
    els.toggleAutoLockBtn.classList.toggle('primary', autoOn);
  }

  let statusText = '未开启';
  let active = false;

  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    statusText = isIOSDevice() && !isStandalonePWA()
      ? '请先添加到主屏幕后开启'
      : '当前浏览器不支持';
  } else if (Notification.permission === 'denied') {
    statusText = '系统已拒绝（请在设置允许）';
  } else if ('PushManager' in window) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        active = true;
        statusText = '已开启 ✓';
      } else if (Notification.permission === 'granted') {
        statusText = '待绑定订阅';
      }
    } catch {
      // ignore
    }
  }

  state.pushSubscribed = active;
  if (els.pushStatusPill) els.pushStatusPill.textContent = statusText;
  if (els.enablePushBtn) {
    els.enablePushBtn.textContent = active ? '已开启' : '开启';
    els.enablePushBtn.classList.toggle('primary', !active);
  }
  if (els.pushBellBtn) {
    els.pushBellBtn.classList.toggle('push-active', active);
    els.pushBellBtn.title = statusText;
  }
}

async function savePushSubscriptionToSupabase(subscription) {
  if (!isCloudEnabled() || !state.session) return;
  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  const json = subscription.toJSON();
  const p256dh = json.keys && json.keys.p256dh ? json.keys.p256dh : '';
  const auth = json.keys && json.keys.auth ? json.keys.auth : '';

  const rpcRes = await fetch(`${baseUrl}/rest/v1/rpc/upsert_push_subscription`, {
    method: 'POST',
    headers: getSupabaseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      p_endpoint: json.endpoint,
      p_room_id: cloudRoomId,
      p_sender_id: state.session.senderId,
      p_p256dh: p256dh,
      p_auth: auth,
    }),
  });

  if (rpcRes.ok) {
    return;
  }

  const errText = await rpcRes.text();
  throw new Error(`保存推送订阅失败(${rpcRes.status}): ${errText}`);
}

async function enablePushNotifications() {
  const setStatus = (msg) => {
    if (els.pushStatusPill) els.pushStatusPill.textContent = msg;
  };

  if (isIOSDevice() && !isStandalonePWA()) {
    setStatus('请从桌面「小窝」图标打开后再开启');
    showToast('请从桌面「小窝」图标打开后再开启', 3200);
    return;
  }
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    setStatus('当前环境不支持锁屏推送');
    showToast('当前环境不支持 Web Push（需从桌面图标打开）');
    return;
  }

  try {
    setStatus('正在请求通知权限...');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      setStatus('未允许通知（请在 iPhone 设置中打开）');
      showToast('未获得通知权限，请在手机设置中允许通知');
      return;
    }

    if (!isCloudEnabled() || !state.cloud.vapidPublicKey) {
      setStatus('缺少云端推送密钥');
      showToast('请先在高级设置中确认云端配置');
      return;
    }

    setStatus('正在启动推送服务...');
    let reg = await navigator.serviceWorker.getRegistration();
    if (!reg) {
      reg = await navigator.serviceWorker.register('./sw.js');
    }
    reg = await navigator.serviceWorker.ready;

    setStatus('正在绑定本机推送...');
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(state.cloud.vapidPublicKey.trim()),
      });
    }

    setStatus('正在同步到云端...');
    await savePushSubscriptionToSupabase(sub);
    await refreshPushStatusUI();
    showToast('锁屏加密提醒已开启 ✓');
  } catch (err) {
    console.error(err);
    const reason = (err && err.message) ? err.message.slice(0, 48) : '未知错误';
    setStatus(`开启失败：${reason}`);
    showToast(`开启失败：${reason}`, 3500);
  }
}

async function triggerCloudPush(msg, attempt = 0) {
  if (!isCloudEnabled() || !state.cloud.vapidPublicKey) return;
  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();

  try {
    const res = await fetch(`${baseUrl}/functions/v1/send-push`, {
      method: 'POST',
      keepalive: true,
      headers: getSupabaseHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        roomId: cloudRoomId,
      }),
    });
    if (!res.ok) {
      throw new Error(`send-push HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn(`锁屏推送触发失败 (attempt ${attempt + 1}):`, err);
    if (attempt < 1) {
      setTimeout(() => {
        triggerCloudPush(msg, attempt + 1);
      }, 1200);
    }
  }
}

const E2EE_PREFIX = 'enc:v1:';
const E2EE_MEDIA_PREFIX = 'encmedia:v1:';
const roomCryptoKeyCache = new Map();
const cloudRoomIdCache = new Map();
const decryptedMediaCache = new Map(); // encryptedMediaRef -> Promise<objectUrl>

// 邮箱哈希 & 密码慢哈希（本地不可逆计算，云端绝不存明文邮箱和明文密码）
async function hashEmail(email) {
  const normalized = (email || '').trim().toLowerCase();
  const data = new TextEncoder().encode(`whisper-email-v1:${normalized}`);
  const buf = await window.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPasswordForEmail(email, password) {
  const normalizedEmail = (email || '').trim().toLowerCase();
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(`whisper-pwd-v1:${normalizedEmail}`),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

let authRefreshPromise = null;

function getSavedAuthSession() {
  const s = loadJSON(STORAGE_KEYS.AUTH_SESSION);
  return s && s.access_token && s.refresh_token ? s : null;
}

function saveAuthSession(data) {
  if (!data || !data.access_token || !data.refresh_token) return null;
  const expiresAt = data.expires_at
    ? (data.expires_at > 1e12 ? data.expires_at : data.expires_at * 1000)
    : Date.now() + Number(data.expires_in || 3600) * 1000;
  const normalized = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: expiresAt,
    user_id: (data.user && data.user.id) || data.user_id || '',
    email: ((data.user && data.user.email) || data.email || '').trim().toLowerCase(),
  };
  state.authSession = normalized;
  saveJSON(STORAGE_KEYS.AUTH_SESSION, normalized);
  return normalized;
}

function clearAuthSession() {
  state.authSession = null;
  localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
}

function promptReloginForAuth(reasonMsg = '登录态已过期，请用原邮箱和密码重新登录一次') {
  const savedAcc = state.account || getSavedAccountAuth();
  clearIdleLockTimer();
  stopSyncLoops();
  stopHomePoll();
  clearAuthSession();
  state.session = null;
  state.messages = [];
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  if (els.homeView) els.homeView.classList.add('hidden');
  els.chatView.classList.add('hidden');
  els.authView.classList.remove('hidden');
  setAuthMode('login');
  if (savedAcc && savedAcc.email && els.emailInput && !els.emailInput.value) {
    els.emailInput.value = savedAcc.email;
  }
  showToast(reasonMsg, 4200);
}

async function ensureFreshAuthToken({ force = false } = {}) {
  if (!isCloudEnabled()) return '';
  const current = state.authSession || getSavedAuthSession();
  if (!current) return '';
  state.authSession = current;

  if (!force && current.expires_at && current.expires_at - Date.now() > 120000) {
    return current.access_token;
  }

  if (authRefreshPromise) {
    return authRefreshPromise;
  }

  authRefreshPromise = (async () => {
    try {
      const baseUrl = state.cloud.url.replace(/\/+$/, '');
      const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: {
          apikey: state.cloud.key,
          Authorization: `Bearer ${state.cloud.key}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refresh_token: current.refresh_token }),
      });
      if (!res.ok) {
        if (res.status === 400 || res.status === 401) {
          promptReloginForAuth('登录状态已过期，请重新登录');
        }
        return '';
      }
      const data = await res.json();
      const saved = saveAuthSession(data);
      return saved ? saved.access_token : '';
    } catch {
      return current.access_token || '';
    } finally {
      authRefreshPromise = null;
    }
  })();

  return authRefreshPromise;
}

async function supabaseSignInWithPassword(email, password) {
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: state.cloud.key,
      Authorization: `Bearer ${state.cloud.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function supabaseSignUpWithPassword(email, password) {
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/auth/v1/signup`, {
    method: 'POST',
    headers: {
      apikey: state.cloud.key,
      Authorization: `Bearer ${state.cloud.key}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function callAccountRpc(fnName, body) {
  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const res = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: getSupabaseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body || {}),
  });
  if (res.status === 401) {
    const refreshed = await ensureFreshAuthToken({ force: true });
    if (refreshed) {
      const retryRes = await fetch(`${baseUrl}/rest/v1/rpc/${fnName}`, {
        method: 'POST',
        headers: getSupabaseHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body || {}),
      });
      if (retryRes.ok) return retryRes.json();
    }
  }
  if (!res.ok) {
    throw new Error(`账号服务请求失败(${res.status})`);
  }
  return res.json();
}

function getSavedAccountAuth() {
  const acc = loadJSON(STORAGE_KEYS.ACCOUNT_AUTH);
  return acc && acc.senderId ? acc : null;
}

function saveAccountAuth(acc) {
  if (!acc || !acc.senderId) return;
  saveJSON(STORAGE_KEYS.ACCOUNT_AUTH, {
    senderId: acc.senderId,
    email: acc.email || '',
    nickname: acc.nickname || '',
    avatar: acc.avatar || '🌷',
  });
}

function showQuickUnlockViewIfLoggedIn() {
  const acc = getSavedAccountAuth();
  if (acc && els.quickUnlockBox && els.fullAuthBox) {
    renderAvatarInto(els.unlockAvatarPreview, acc.avatar || '🌷');
    if (els.unlockWelcomeText) {
      els.unlockWelcomeText.textContent = `欢迎回来，${acc.nickname || acc.email.split('@')[0]}`;
    }
    if (els.unlockRoomInput) els.unlockRoomInput.value = '';
    els.quickUnlockBox.classList.remove('hidden');
    els.fullAuthBox.classList.add('hidden');
    return true;
  }
  if (els.quickUnlockBox) els.quickUnlockBox.classList.add('hidden');
  if (els.fullAuthBox) els.fullAuthBox.classList.remove('hidden');
  return false;
}

function setAuthMode(mode) {
  authMode = mode === 'register' ? 'register' : 'login';
  const isReg = authMode === 'register';
  if (els.tabLogin) els.tabLogin.classList.toggle('active', !isReg);
  if (els.tabRegister) els.tabRegister.classList.toggle('active', isReg);
  if (els.confirmPasscodeGroup) els.confirmPasscodeGroup.classList.toggle('hidden', !isReg);
  if (els.registerProfileFields) els.registerProfileFields.classList.toggle('hidden', !isReg);
  if (els.confirmPasscodeInput) els.confirmPasscodeInput.required = isReg;
  if (els.nicknameInput) els.nicknameInput.required = isReg;
  if (els.openForgotBtn) els.openForgotBtn.classList.toggle('hidden', isReg);
  if (els.authSubmitBtn) {
    els.authSubmitBtn.textContent = isReg ? '注册并进入小窝' : '登录进入小窝';
  }
}

function openResetModal(step = 'send') {
  if (!els.resetModal) return;
  const isNewPwd = step === 'newpwd';
  if (els.resetStepSend) els.resetStepSend.classList.toggle('hidden', isNewPwd);
  if (els.resetStepNewPwd) els.resetStepNewPwd.classList.toggle('hidden', !isNewPwd);
  if (!isNewPwd && els.resetEmailInput && els.emailInput && els.emailInput.value) {
    els.resetEmailInput.value = els.emailInput.value.trim();
  }
  els.resetModal.classList.remove('hidden');
}

function closeResetModal() {
  if (els.resetModal) els.resetModal.classList.add('hidden');
}

async function handleEmailResetCallbackIfPresent() {
  const hash = window.location.hash || '';
  if (!hash.includes('access_token=')) return;
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  if (!accessToken || !isCloudEnabled()) return;

  // 立刻清掉 URL 里的敏感 token
  try {
    window.history.replaceState(null, '', `${window.location.origin}${window.location.pathname}`);
  } catch {
    // ignore
  }

  try {
    const baseUrl = state.cloud.url.replace(/\/+$/, '');
    const res = await fetch(`${baseUrl}/auth/v1/user`, {
      headers: {
        apikey: state.cloud.key,
        Authorization: `Bearer ${accessToken}`,
      },
    });
    if (!res.ok) {
      showToast('找回链接已过期，请重新发送找回邮件', 3500);
      return;
    }
    const user = await res.json();
    const verifiedEmail = (user && user.email ? user.email : '').trim().toLowerCase();
    if (!verifiedEmail) return;

    pendingResetAuth = { accessToken, email: verifiedEmail };
    if (els.resetVerifiedEmail) {
      els.resetVerifiedEmail.textContent = `已验证邮箱：${verifiedEmail}`;
    }
    openResetModal('newpwd');
  } catch {
    showToast('验证找回链接失败，请重试');
  }
}

// 按房间暗号 + 个人专属密码生成跨设备永久唯一 ID（不可逆 SHA-256，与昵称彻底解耦）
async function derivePermanentMemberId(roomId, passcode) {
  const normalizedRoom = (roomId || '').trim();
  const normalizedPass = (passcode || '').trim();
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(`whisper-member-v2:${normalizedRoom}::${normalizedPass}`);
    const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 20);
    return `id_${hex}`;
  }
  return deriveStableSenderId(normalizedRoom, normalizedPass);
}

// 将明文房间暗号做不可逆 SHA-256 哈希，云端只存哈希值，绝不存明文暗号
async function deriveCloudRoomId(rawRoomId) {
  const normalized = (rawRoomId || '').trim();
  if (!normalized) return '';
  if (cloudRoomIdCache.has(normalized)) return cloudRoomIdCache.get(normalized);
  if (window.crypto && window.crypto.subtle) {
    const data = new TextEncoder().encode(`whisper-room-hash-v1:${normalized}`);
    const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .slice(0, 28);
    const hashed = `rm_${hex}`;
    cloudRoomIdCache.set(normalized, hashed);
    return hashed;
  }
  return `rm_${deriveStableSenderId(normalized, 'room')}`;
}

async function getActiveCloudRoomId() {
  if (!state.session) return '';
  if (!state.session.cloudRoomId) {
    state.session.cloudRoomId = await deriveCloudRoomId(state.session.roomId);
    saveJSON(STORAGE_KEYS.SESSION, state.session);
  }
  return state.session.cloudRoomId;
}

async function encryptBlobForRoom(blob, roomId) {
  const key = await getRoomCryptoKey(roomId);
  if (!key) return { blob, encrypted: false };
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const plainBuf = await blob.arrayBuffer();
  const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBuf);
  const combined = new Uint8Array(iv.byteLength + cipherBuf.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipherBuf), iv.byteLength);
  return {
    blob: new Blob([combined], { type: 'application/octet-stream' }),
    encrypted: true,
    originalMime: blob.type || 'application/octet-stream',
  };
}

function resolveMediaUrl(mediaRef, roomId) {
  if (!mediaRef || typeof mediaRef !== 'string' || !mediaRef.startsWith(E2EE_MEDIA_PREFIX)) {
    return Promise.resolve(mediaRef);
  }
  const cacheKey = `${roomId}::${mediaRef}`;
  if (decryptedMediaCache.has(cacheKey)) {
    return decryptedMediaCache.get(cacheKey);
  }
  const task = (async () => {
    const rest = mediaRef.slice(E2EE_MEDIA_PREFIX.length);
    const sep = rest.indexOf('|');
    if (sep === -1) return mediaRef;
    const mime = rest.slice(0, sep) || 'application/octet-stream';
    const rawUrl = rest.slice(sep + 1);
    if (!isAllowedMediaUrl(rawUrl, { allowBlob: false, allowDataImage: false, allowDataAudio: false })) {
      throw new Error('已拦截非白名单媒体地址');
    }
    const key = await getRoomCryptoKey(roomId);
    if (!key) throw new Error('当前环境不支持媒体解密');
    const res = await fetch(rawUrl);
    if (!res.ok) throw new Error(`拉取加密媒体失败(${res.status})`);
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.byteLength <= 12) throw new Error('加密媒体数据异常');
    const iv = bytes.slice(0, 12);
    const cipherBytes = bytes.slice(12);
    const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
    const plainBlob = new Blob([plainBuf], { type: mime });
    return URL.createObjectURL(plainBlob);
  })().catch((err) => {
    decryptedMediaCache.delete(cacheKey);
    throw err;
  });
  decryptedMediaCache.set(cacheKey, task);
  return task;
}

function bytesToBase64(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function getRoomCryptoKey(roomId) {
  if (!window.crypto || !window.crypto.subtle) return null;
  if (roomCryptoKeyCache.has(roomId)) return roomCryptoKeyCache.get(roomId);
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(roomId),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  const aesKey = await window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: enc.encode(`whisper-chat-e2ee-v1:${roomId}`),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  roomCryptoKeyCache.set(roomId, aesKey);
  return aesKey;
}

async function encryptTextForRoom(plainText, roomId) {
  if (!plainText || plainText.startsWith(E2EE_PREFIX)) return plainText;
  const key = await getRoomCryptoKey(roomId);
  if (!key) return plainText;
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);
  const cipherBuf = await window.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return `${E2EE_PREFIX}${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipherBuf))}`;
}

async function decryptTextForRoom(maybeCipher, roomId) {
  if (!maybeCipher || typeof maybeCipher !== 'string' || !maybeCipher.startsWith(E2EE_PREFIX)) {
    return maybeCipher;
  }
  const key = await getRoomCryptoKey(roomId);
  if (!key) return '[当前环境不支持解密]';
  try {
    const payload = maybeCipher.slice(E2EE_PREFIX.length);
    const [ivB64, dataB64] = payload.split('.');
    if (!ivB64 || !dataB64) return maybeCipher;
    const iv = base64ToBytes(ivB64);
    const data = base64ToBytes(dataB64);
    const plainBuf = await window.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return new TextDecoder().decode(plainBuf);
  } catch {
    return '[加密消息 · 暗号不匹配]';
  }
}

async function decryptMessageObject(msg, roomId) {
  if (!msg) return msg;
  const copy = { ...msg };
  if (copy.sender_name && typeof copy.sender_name === 'string' && copy.sender_name.startsWith(E2EE_PREFIX)) {
    copy.sender_name = await decryptTextForRoom(copy.sender_name, roomId);
  }
  if (copy.content && typeof copy.content === 'string' && copy.content.startsWith(E2EE_PREFIX)) {
    copy.content = await decryptTextForRoom(copy.content, roomId);
  }
  if (copy.reply_to) {
    const nextReply = { ...copy.reply_to };
    if (nextReply.sender_name && typeof nextReply.sender_name === 'string' && nextReply.sender_name.startsWith(E2EE_PREFIX)) {
      nextReply.sender_name = await decryptTextForRoom(nextReply.sender_name, roomId);
    }
    if (nextReply.preview && typeof nextReply.preview === 'string' && nextReply.preview.startsWith(E2EE_PREFIX)) {
      nextReply.preview = await decryptTextForRoom(nextReply.preview, roomId);
    }
    copy.reply_to = nextReply;
  }
  return copy;
}

function updateHeaderUI() {
  if (!state.session) return;
  if (els.headerAvatar) renderAvatarInto(els.headerAvatar, './icon-512.png');
  els.headerRoomName.textContent = '小窝';
  renderPeerPresenceUI();
  if (els.syncBadge) {
    if (isCloudEnabled()) {
      els.syncBadge.textContent = '🔒 AES-256 已开启';
      els.syncBadge.className = 'sync-badge cloud';
    } else {
      els.syncBadge.textContent = '本地体验';
      els.syncBadge.className = 'sync-badge local';
    }
  }
  if (els.currentSessionInfo) {
    els.currentSessionInfo.textContent = `${state.session.nickname} · 暗号已隐藏`;
  }
}

function mergeMessages(incomingList) {
  if (!incomingList || !incomingList.length) return false;
  const map = new Map(state.messages.map((m) => [m.id, m]));
  let changed = false;
  for (const msg of incomingList) {
    if (!map.has(msg.id)) {
      map.set(msg.id, msg);
      changed = true;
    }
  }
  if (changed) {
    state.messages = Array.from(map.values()).sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    );
    if (state.session) {
      saveLocalMessages(state.session.roomId, state.messages);
    }
  }
  return changed;
}

function getMessagePreviewText(msg) {
  if (!msg) return '';
  if (msg.type === 'image') return '[图片]';
  if (msg.type === 'audio') return `[语音 ${Math.max(1, Math.round(msg.duration || 1))}"]`;
  return (msg.content || '').replace(/\s+/g, ' ').trim().slice(0, 50) || '[消息]';
}

function setReplyTarget(msg) {
  if (!msg) {
    state.replyTarget = null;
    if (!state.editingMsg) {
      els.replyBar.classList.add('hidden');
    }
    return;
  }
  state.editingMsg = null;
  state.replyTarget = {
    id: msg.id,
    sender_name: msg.sender_name || '对方',
    type: msg.type,
    preview: getMessagePreviewText(msg),
  };
  els.replyBarSender.textContent = `回复 ${state.replyTarget.sender_name}`;
  els.replyBarText.textContent = state.replyTarget.preview;
  els.replyBar.classList.remove('hidden');
  if (state.voiceMode) setVoiceMode(false);
  els.messageInput.focus();
}

function setEditingTarget(msg) {
  if (!msg) {
    state.editingMsg = null;
    if (!state.replyTarget) {
      els.replyBar.classList.add('hidden');
    }
    return;
  }
  state.replyTarget = null;
  state.editingMsg = msg;
  els.replyBarSender.textContent = '✏️ 正在编辑消息';
  els.replyBarText.textContent = getMessagePreviewText(msg);
  els.replyBar.classList.remove('hidden');
  if (state.voiceMode) setVoiceMode(false);
  els.messageInput.value = msg.content || '';
  els.messageInput.style.height = 'auto';
  els.messageInput.style.height = `${Math.min(els.messageInput.scrollHeight, 112)}px`;
  els.messageInput.focus();
}

function openMsgActionMenu(msg) {
  if (!msg || !els.msgActionModal) return;
  state.actionMenuMsg = msg;
  const isMe = Boolean(state.session && msg.sender_id === state.session.senderId);
  const isText = msg.type === 'text';
  if (els.actionCopyBtn) els.actionCopyBtn.classList.toggle('hidden', !isText);
  if (els.actionEditBtn) els.actionEditBtn.classList.toggle('hidden', !(isMe && isText));
  if (els.actionDeleteBtn) els.actionDeleteBtn.classList.toggle('hidden', !isMe);
  els.msgActionModal.classList.remove('hidden');
}

function closeMsgActionMenu() {
  state.actionMenuMsg = null;
  if (els.msgActionModal) els.msgActionModal.classList.add('hidden');
}

async function submitEditMessage(msg, newText) {
  if (!state.session || !msg) return;
  const trimmed = newText.trim();
  if (!trimmed) {
    showToast('消息内容不能为空');
    return;
  }
  const nowIso = new Date().toISOString();
  const target = state.messages.find((m) => m.id === msg.id);
  if (target) {
    target.content = trimmed;
    target.edited_at = nowIso;
    saveLocalMessages(state.session.roomId, state.messages);
    renderMessages({ scrollToBottom: false });
  }
  if (state.channel) {
    state.channel.postMessage({
      type: 'edit_message',
      payload: { id: msg.id, content: trimmed, edited_at: nowIso },
    });
  }
  if (isCloudEnabled()) {
    try {
      const cloudRoomId = await getActiveCloudRoomId();
      const encContent = await encryptTextForRoom(trimmed, state.session.roomId);
      const result = await callAccountRpc('edit_room_message', {
        p_room_id: cloudRoomId,
        p_msg_id: msg.id,
        p_sender_id: state.session.senderId,
        p_new_content: encContent,
      });
      if (!result || !result.ok) {
        showToast((result && result.message) || '云端编辑失败');
        return;
      }
      showToast('已修改 ✓');
    } catch {
      showToast('云端编辑失败，请检查网络');
    }
  }
}

async function submitDeleteMessage(msg) {
  if (!state.session || !msg) return;
  state.messages = state.messages.filter((m) => m.id !== msg.id);
  saveLocalMessages(state.session.roomId, state.messages);
  renderMessages({ scrollToBottom: false });

  if (state.channel) {
    state.channel.postMessage({ type: 'delete_message', payload: { id: msg.id } });
  }
  if (isCloudEnabled()) {
    try {
      const cloudRoomId = await getActiveCloudRoomId();
      const result = await callAccountRpc('delete_room_message', {
        p_room_id: cloudRoomId,
        p_msg_id: msg.id,
        p_sender_id: state.session.senderId,
      });
      if (!result || !result.ok) {
        showToast((result && result.message) || '云端删除失败');
        return;
      }
      showToast('已撤回并删除 ✓');
    } catch {
      showToast('云端删除失败，请检查网络');
    }
  }
}

function scrollToQuotedMessage(msgId) {
  if (!msgId) return;
  const targetRow = els.messageList.querySelector(`[data-msg-id="${CSS.escape(msgId)}"]`);
  if (!targetRow) {
    showToast('原消息不在当前列表范围内');
    return;
  }
  targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  targetRow.classList.add('highlight');
  setTimeout(() => targetRow.classList.remove('highlight'), 1400);
}

function renderMessages({ scrollToBottom = true } = {}) {
  const list = els.messageList;
  list.innerHTML = '';

  if (!state.messages.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.innerHTML = `
      <div class="empty-emoji">💌</div>
      <p>小窝已经准备好了。<br/>发一句悄悄话、一张照片，或按麦克风发一条语音吧。</p>
    `;
    list.appendChild(empty);
    return;
  }

  let lastTimeMs = 0;

  for (const msg of state.messages) {
    const msgTimeMs = new Date(msg.created_at).getTime();
    if (msgTimeMs - lastTimeMs > 5 * 60 * 1000) {
      const divider = document.createElement('div');
      divider.className = 'time-divider';
      divider.textContent = formatTime(msg.created_at);
      list.appendChild(divider);
      lastTimeMs = msgTimeMs;
    }

    const isMe = state.session && msg.sender_id === state.session.senderId;
    const row = document.createElement('div');
    row.className = `msg-row ${isMe ? 'me' : 'other'}`;
    row.dataset.msgId = msg.id;

    const avatarEl = document.createElement('div');
    avatarEl.className = 'msg-avatar';
    const displayAvatar = isMe && state.session ? state.session.avatar : (msg.sender_avatar || '🌷');
    renderAvatarInto(avatarEl, displayAvatar);
    avatarEl.title = '点击查看头像大图';
    avatarEl.addEventListener('click', () => {
      if (isImageAvatar(displayAvatar)) {
        els.lightboxImg.src = displayAvatar;
        els.imageLightbox.classList.remove('hidden');
      } else {
        showToast(`当前使用的是表情头像 ${displayAvatar}`);
      }
    });

    const wrap = document.createElement('div');
    wrap.className = 'msg-content-wrap';

    if (!isMe) {
      const senderEl = document.createElement('div');
      senderEl.className = 'msg-sender';
      senderEl.textContent = msg.sender_name || '对方';
      wrap.appendChild(senderEl);
    }

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    // 长按气泡弹出操作菜单（引用 / 复制 / 编辑 / 删除）
    let pressTimer = null;
    bubble.addEventListener('touchstart', () => {
      bubble.classList.add('pressing');
      pressTimer = setTimeout(() => {
        bubble.classList.remove('pressing');
        openMsgActionMenu(msg);
      }, 380);
    }, { passive: true });
    bubble.addEventListener('touchend', () => {
      bubble.classList.remove('pressing');
      clearTimeout(pressTimer);
    });
    bubble.addEventListener('touchmove', () => {
      bubble.classList.remove('pressing');
      clearTimeout(pressTimer);
    });
    bubble.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openMsgActionMenu(msg);
    });

    if (msg.reply_to && msg.reply_to.preview) {
      const quoteEl = document.createElement('div');
      quoteEl.className = 'msg-quote';
      quoteEl.innerHTML = `<div class="msg-quote-sender"></div><div class="msg-quote-text"></div>`;
      quoteEl.querySelector('.msg-quote-sender').textContent = msg.reply_to.sender_name || '引用消息';
      quoteEl.querySelector('.msg-quote-text').textContent = msg.reply_to.preview;
      quoteEl.addEventListener('click', (e) => {
        e.stopPropagation();
        scrollToQuotedMessage(msg.reply_to.id);
      });
      bubble.appendChild(quoteEl);
    }

    if (msg.type === 'image') {
      if (!msg.reply_to) bubble.classList.add('image-bubble');
      const img = document.createElement('img');
      img.className = 'msg-image';
      img.alt = '聊天图片';
      img.loading = 'lazy';
      const roomId = state.session ? state.session.roomId : msg.room_id;
      if (msg.media_url && msg.media_url.startsWith(E2EE_MEDIA_PREFIX)) {
        resolveMediaUrl(msg.media_url, roomId)
          .then((objUrl) => {
            img.src = objUrl;
          })
          .catch(() => {
            img.alt = '加密图片解密失败';
          });
      } else if (isAllowedMediaUrl(msg.media_url, { allowBlob: true, allowDataImage: true })) {
        img.src = msg.media_url.trim();
      } else {
        img.alt = '已拦截非白名单图片链接';
      }
      img.addEventListener('click', () => {
        if (!img.src) return;
        els.lightboxImg.src = img.src;
        els.imageLightbox.classList.remove('hidden');
      });
      bubble.appendChild(img);
    } else if (msg.type === 'audio') {
      bubble.classList.add('voice-bubble');
      if (state.playingMsgId === msg.id) {
        bubble.classList.add('playing');
      }
      const durationSec = Math.max(1, Math.round(msg.duration || 1));
      const voiceWrap = document.createElement('div');
      voiceWrap.className = 'voice-bubble';
      voiceWrap.innerHTML = `
        <span class="voice-play-icon">${state.playingMsgId === msg.id ? '⏸' : '▶'}</span>
        <span class="voice-waves">
          <span></span><span></span><span></span><span></span><span></span>
        </span>
        <span class="voice-duration">${durationSec}"</span>
      `;
      voiceWrap.addEventListener('click', () => togglePlayVoice(msg));
      bubble.classList.remove('voice-bubble');
      bubble.appendChild(voiceWrap);
    } else {
      const textEl = document.createElement('div');
      textEl.textContent = msg.content || '';
      bubble.appendChild(textEl);
    }

    wrap.appendChild(bubble);

    const statusEl = document.createElement('div');
    const clockText = formatClockOnly(msg.created_at);
    const editedTag = msg.edited_at ? ' · 已编辑' : '';
    if (isMe) {
      const read = isMessageReadByOther(msg);
      statusEl.className = `msg-status ${read ? 'read' : ''}`;
      statusEl.innerHTML = `<span class="msg-time">${clockText}${editedTag}</span> · ${read ? '✓ 已读' : '未读'}`;
    } else {
      statusEl.className = 'msg-status';
      statusEl.textContent = `${clockText}${editedTag}`;
    }
    wrap.appendChild(statusEl);

    row.appendChild(avatarEl);
    row.appendChild(wrap);
    list.appendChild(row);
  }

  if (scrollToBottom) {
    requestAnimationFrame(() => {
      list.scrollTop = list.scrollHeight;
    });
  }
}

async function togglePlayVoice(msg) {
  if (state.playingAudio) {
    state.playingAudio.pause();
    state.playingAudio = null;
    const prevId = state.playingMsgId;
    state.playingMsgId = null;
    renderMessages({ scrollToBottom: false });
    if (prevId === msg.id) return;
  }

  let playSrc = msg.media_url;
  if (playSrc && playSrc.startsWith(E2EE_MEDIA_PREFIX)) {
    try {
      const roomId = state.session ? state.session.roomId : msg.room_id;
      playSrc = await resolveMediaUrl(playSrc, roomId);
    } catch {
      showToast('加密语音解密失败，请检查暗号或网络');
      return;
    }
  }

  if (!isAllowedMediaUrl(playSrc, { allowBlob: true, allowDataImage: false, allowDataAudio: true })) {
    showToast('已拦截非白名单语音地址');
    return;
  }

  const audio = new Audio(playSrc);
  state.playingAudio = audio;
  state.playingMsgId = msg.id;
  renderMessages({ scrollToBottom: false });

  audio.addEventListener('ended', () => {
    state.playingAudio = null;
    state.playingMsgId = null;
    renderMessages({ scrollToBottom: false });
  });

  audio.addEventListener('error', () => {
    state.playingAudio = null;
    state.playingMsgId = null;
    renderMessages({ scrollToBottom: false });
    showToast('语音播放失败，请检查网络');
  });

  audio.play().catch(() => {
    state.playingAudio = null;
    state.playingMsgId = null;
    renderMessages({ scrollToBottom: false });
    showToast('请再次点击播放语音');
  });
}

// ==================== Supabase 云端同步 ====================
function getSupabaseHeaders(extra = {}) {
  const auth = state.authSession || getSavedAuthSession();
  const bearer = (auth && auth.access_token) || state.cloud.key;
  return {
    apikey: state.cloud.key,
    Authorization: `Bearer ${bearer}`,
    ...extra,
  };
}

async function uploadMediaToSupabase(blob, ext, { encrypt = true } = {}) {
  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  let uploadBlob = blob;
  let uploadExt = ext;
  let originalMime = blob.type || 'application/octet-stream';
  let didEncrypt = false;

  if (encrypt && state.session && state.session.roomId) {
    const encResult = await encryptBlobForRoom(blob, state.session.roomId);
    if (encResult.encrypted) {
      uploadBlob = encResult.blob;
      uploadExt = 'enc';
      originalMime = encResult.originalMime;
      didEncrypt = true;
    }
  }

  const cloudRoomId = await getActiveCloudRoomId();
  const path = `${encodeURIComponent(cloudRoomId)}/${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}.${uploadExt}`;

  const res = await fetch(`${baseUrl}/storage/v1/object/chat-media/${path}`, {
    method: 'POST',
    headers: getSupabaseHeaders({
      'Content-Type': uploadBlob.type || 'application/octet-stream',
      'x-upsert': 'false',
    }),
    body: uploadBlob,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`上传媒体失败(${res.status}): ${errText}`);
  }

  const publicUrl = `${baseUrl}/storage/v1/object/public/chat-media/${path}`;
  return didEncrypt ? `${E2EE_MEDIA_PREFIX}${originalMime}|${publicUrl}` : publicUrl;
}

async function pushMessageToSupabase(msg) {
  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  const payload = { ...msg, room_id: cloudRoomId };
  if (payload.sender_name) {
    payload.sender_name = await encryptTextForRoom(payload.sender_name, state.session.roomId);
  }
  if (payload.content) {
    payload.content = await encryptTextForRoom(payload.content, state.session.roomId);
  }
  if (payload.reply_to) {
    const encReply = { ...payload.reply_to };
    if (encReply.sender_name) {
      encReply.sender_name = await encryptTextForRoom(encReply.sender_name, state.session.roomId);
    }
    if (encReply.preview) {
      encReply.preview = await encryptTextForRoom(encReply.preview, state.session.roomId);
    }
    payload.reply_to = encReply;
  }

  const res = await fetch(`${baseUrl}/rest/v1/messages`, {
    method: 'POST',
    headers: getSupabaseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'return=minimal',
    }),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`发送失败(${res.status}): ${errText}`);
  }
}

function updateSyncHealthUI(isHealthy) {
  if (!els.syncBadge || !isCloudEnabled()) return;
  if (isHealthy) {
    els.syncBadge.textContent = '🔒 AES-256 已开启';
    els.syncBadge.className = 'sync-badge cloud';
  } else {
    els.syncBadge.textContent = '同步波动，重试中…';
    els.syncBadge.className = 'sync-badge local';
  }
}

async function fetchCloudMessages({ full = false } = {}) {
  if (!isCloudEnabled() || !state.session) return;
  if (state.isFetchingMessages && !full) return;

  const seq = ++state.fetchSeq;
  state.isFetchingMessages = true;

  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const roomIdAtStart = state.session.roomId;
  const cloudRoomId = await getActiveCloudRoomId();
  const params = new URLSearchParams({
    room_id: `eq.${cloudRoomId}`,
    order: 'created_at.desc',
    limit: '200',
  });

  try {
    const res = await fetch(`${baseUrl}/rest/v1/messages?${params.toString()}`, {
      headers: getSupabaseHeaders(),
    });
    if (seq !== state.fetchSeq || !state.session || state.session.roomId !== roomIdAtStart) {
      return;
    }
    if (!res.ok) {
      state.syncConsecutiveErrors += 1;
      if (state.syncConsecutiveErrors >= 2) updateSyncHealthUI(false);
      return;
    }
    const rawRows = await res.json();
    if (seq !== state.fetchSeq || !state.session || state.session.roomId !== roomIdAtStart) {
      return;
    }
    if (state.syncConsecutiveErrors > 0) {
      state.syncConsecutiveErrors = 0;
      updateSyncHealthUI(true);
    }
    if (Array.isArray(rawRows)) {
      // 倒序拉取最新 200 条，再反转为时间正序渲染，确保聊超 150 条后新消息永远可见
      const rows = rawRows.slice().reverse();
      const decryptedRows = await Promise.all(
        rows.map((row) => decryptMessageObject(row, roomIdAtStart))
      );
      if (seq !== state.fetchSeq || !state.session || state.session.roomId !== roomIdAtStart) {
        return;
      }

      // 保留本地刚刚发出、仍在上传云端中的消息，避免被旧快照误覆盖消失
      const cloudIdSet = new Set(decryptedRows.map((r) => r.id));
      const pendingLocals = state.messages.filter(
        (m) => state.pendingOutgoingIds.has(m.id) && !cloudIdSet.has(m.id)
      );
      const mergedRows = pendingLocals.length
        ? decryptedRows.concat(pendingLocals).sort(
            (a, b) => new Date(a.created_at) - new Date(b.created_at)
          )
        : decryptedRows;

      const prevMap = new Map(state.messages.map((m) => [m.id, m]));
      let hasNewMsg = false;
      let hasOtherNew = false;
      let hasAnyDiff = mergedRows.length !== state.messages.length;

      for (const r of mergedRows) {
        const old = prevMap.get(r.id);
        if (!old) {
          hasNewMsg = true;
          hasAnyDiff = true;
          if (!full && state.session && r.sender_id !== state.session.senderId) {
            hasOtherNew = true;
          }
        } else if (old.content !== r.content || old.edited_at !== r.edited_at) {
          hasAnyDiff = true;
        }
      }

      if (hasAnyDiff) {
        state.messages = mergedRows;
        saveLocalMessages(roomIdAtStart, state.messages);
        renderMessages({ scrollToBottom: hasNewMsg || full });
        if (hasOtherNew) playSoftChime();
        if (hasNewMsg) markRoomAsRead();
      }
      if (decryptedRows.length > 0) {
        state.lastCloudSyncAt = decryptedRows[decryptedRows.length - 1].created_at;
      }
    }
  } catch (err) {
    state.syncConsecutiveErrors += 1;
    if (state.syncConsecutiveErrors >= 2) updateSyncHealthUI(false);
    console.warn('云端同步暂时波动:', err);
  } finally {
    if (seq === state.fetchSeq) {
      state.isFetchingMessages = false;
    }
  }
  fetchCloudReceipts();
  fetchPeerPresence();
  fetchCloudWallpaper();
}

function stopSyncLoops() {
  if (state.pollTimer) {
    clearInterval(state.pollTimer);
    state.pollTimer = null;
  }
  if (state.presenceTimer) {
    clearInterval(state.presenceTimer);
    state.presenceTimer = null;
  }
  if (state.channel) {
    state.channel.close();
    state.channel = null;
  }
}

function startSyncLoops() {
  stopSyncLoops();
  if (!state.session) return;

  // 同浏览器跨标签页实时通道（本地体验模式随时可用）
  if (typeof BroadcastChannel !== 'undefined') {
    state.channel = new BroadcastChannel(`whisper_room_${state.session.roomId}`);
    state.channel.onmessage = (event) => {
      if (event.data && event.data.type === 'new_message') {
        const incoming = event.data.payload;
        const changed = mergeMessages([incoming]);
        if (changed) {
          renderMessages({ scrollToBottom: true });
          if (state.session && incoming.sender_id !== state.session.senderId) {
            playSoftChime();
            markRoomAsRead();
          }
        }
      } else if (event.data && event.data.type === 'read_receipt') {
        const { readerId, lastReadAt } = event.data.payload || {};
        if (readerId && lastReadAt && mergeReceipts({ [readerId]: lastReadAt })) {
          renderMessages({ scrollToBottom: false });
        }
      } else if (event.data && event.data.type === 'edit_message') {
        const { id, content, edited_at } = event.data.payload || {};
        const target = state.messages.find((m) => m.id === id);
        if (target) {
          target.content = content;
          target.edited_at = edited_at;
          saveLocalMessages(state.session.roomId, state.messages);
          renderMessages({ scrollToBottom: false });
        }
      } else if (event.data && event.data.type === 'delete_message') {
        const { id } = event.data.payload || {};
        state.messages = state.messages.filter((m) => m.id !== id);
        saveLocalMessages(state.session.roomId, state.messages);
        renderMessages({ scrollToBottom: false });
      } else if (event.data && event.data.type === 'presence') {
        const p = event.data.payload;
        if (p && state.session && p.member_id !== state.session.senderId) {
          state.peerPresence = p;
          renderPeerPresenceUI();
        }
      }
    };
  }

  reportMyPresence(true);
  state.presenceTimer = setInterval(() => {
    if (!document.hidden && state.session) {
      reportMyPresence(true);
    }
  }, 10000);

  if (isCloudEnabled()) {
    state.lastCloudSyncAt = null;
    fetchCloudMessages({ full: true });
    state.pollTimer = setInterval(() => {
      if (!document.hidden) {
        fetchCloudMessages({ full: false });
      }
    }, 2500);
  }
}

// ==================== 发送消息（文字 / 图片 / 语音条） ====================
async function sendMessage({ type, content = '', mediaUrl = '', duration = 0 }) {
  if (!state.session) return;

  const msg = {
    id: generateId(),
    room_id: state.session.roomId,
    sender_id: state.session.senderId,
    sender_name: state.session.nickname,
    sender_avatar: state.session.avatar,
    type,
    content,
    media_url: mediaUrl,
    duration,
    reply_to: state.replyTarget ? { ...state.replyTarget } : null,
    created_at: new Date().toISOString(),
  };

  setReplyTarget(null);

  mergeMessages([msg]);
  renderMessages({ scrollToBottom: true });

  if (state.channel) {
    state.channel.postMessage({ type: 'new_message', payload: msg });
  }

  if (isCloudEnabled()) {
    state.pendingOutgoingIds.add(msg.id);
    try {
      await pushMessageToSupabase(msg);
      state.lastCloudSyncAt = msg.created_at;
      triggerCloudPush(msg);
    } catch (err) {
      console.error(err);
      showToast('云端发送失败，请检查 Supabase 配置与网络');
    } finally {
      state.pendingOutgoingIds.delete(msg.id);
    }
  }
}

function handleSendText() {
  const text = els.messageInput.value.trim();
  if (!text) return;
  els.messageInput.value = '';
  els.messageInput.style.height = 'auto';
  if (state.editingMsg) {
    const editing = state.editingMsg;
    setEditingTarget(null);
    submitEditMessage(editing, text);
    return;
  }
  sendMessage({ type: 'text', content: text });
}

function compressImage(file, maxSide = 1200, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxSide || height > maxSide) {
        const ratio = Math.min(maxSide / width, maxSide / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) return reject(new Error('图片压缩失败'));
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('无法读取该图片'));
    };
    img.src = url;
  });
}

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function handleImageSelected(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;

  try {
    showToast('正在处理图片...');
    let mediaUrl;
    if (file.type === 'image/gif') {
      if (isCloudEnabled()) {
        mediaUrl = await uploadMediaToSupabase(file, 'gif');
      } else {
        mediaUrl = await blobToDataURL(file);
      }
    } else {
      const compressedBlob = await compressImage(file);
      if (isCloudEnabled()) {
        mediaUrl = await uploadMediaToSupabase(compressedBlob, 'jpg');
      } else {
        mediaUrl = await blobToDataURL(compressedBlob);
      }
    }
    await sendMessage({ type: 'image', mediaUrl });
  } catch (err) {
    console.error(err);
    showToast(err.message || '图片发送失败');
  }
}

// ==================== 表情与自定义表情包 ====================
function toggleEmojiPanel(forceOpen) {
  const next = typeof forceOpen === 'boolean' ? forceOpen : !state.emojiPanelOpen;
  state.emojiPanelOpen = next;
  els.emojiPanel.classList.toggle('hidden', !next);
  if (next && state.voiceMode) {
    setVoiceMode(false);
  }
}

function renderEmojiGrid() {
  els.emojiTabContent.innerHTML = '';
  for (const emoji of BUILTIN_EMOJIS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'emoji-item';
    btn.textContent = emoji;
    btn.addEventListener('click', () => {
      const input = els.messageInput;
      input.value = `${input.value}${emoji}`;
      input.style.height = 'auto';
      input.style.height = `${Math.min(input.scrollHeight, 112)}px`;
    });
    els.emojiTabContent.appendChild(btn);
  }
}

function renderStickerGrid() {
  els.stickerGrid.innerHTML = '';

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'sticker-add-btn';
  addBtn.innerHTML = '<span>＋</span><span>添加表情包</span>';
  addBtn.addEventListener('click', () => els.stickerFileInput.click());
  els.stickerGrid.appendChild(addBtn);

  for (const sticker of state.stickers) {
    const card = document.createElement('div');
    card.className = 'sticker-card';
    const img = document.createElement('img');
    img.alt = '表情包';
    img.loading = 'lazy';
    if (sticker.url && sticker.url.startsWith(E2EE_MEDIA_PREFIX) && state.session) {
      resolveMediaUrl(sticker.url, state.session.roomId)
        .then((objUrl) => {
          img.src = objUrl;
        })
        .catch(() => {});
    } else if (isAllowedMediaUrl(sticker.url, { allowBlob: true, allowDataImage: true })) {
      img.src = sticker.url.trim();
    }
    card.appendChild(img);

    card.addEventListener('click', () => {
      sendMessage({ type: 'image', mediaUrl: sticker.url });
      toggleEmojiPanel(false);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'sticker-del-btn';
    delBtn.textContent = '✕';
    delBtn.title = '删除这个表情包';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.stickers = state.stickers.filter((s) => s.id !== sticker.id);
      saveJSON(STORAGE_KEYS.STICKERS, state.stickers);
      renderStickerGrid();
      showToast('已移除表情包');
    });
    card.appendChild(delBtn);

    els.stickerGrid.appendChild(card);
  }
}

async function handleAddSticker(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;

  try {
    showToast('正在收藏表情包...');
    let url;
    if (file.type === 'image/gif') {
      if (isCloudEnabled()) {
        url = await uploadMediaToSupabase(file, 'gif');
      } else {
        url = await blobToDataURL(file);
      }
    } else {
      const compressed = await compressImage(file, 512, 0.82);
      if (isCloudEnabled()) {
        url = await uploadMediaToSupabase(compressed, 'jpg');
      } else {
        url = await blobToDataURL(compressed);
      }
    }
    state.stickers.unshift({ id: generateId(), url });
    state.stickers = state.stickers.slice(0, 40);
    saveJSON(STORAGE_KEYS.STICKERS, state.stickers);
    renderStickerGrid();
    showToast('已添加到我的表情包 ✓');
  } catch (err) {
    console.error(err);
    showToast('添加表情包失败');
  }
}

// ==================== 语音条录制 ====================
function pickSupportedAudioMime() {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

async function startRecording() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    showToast('当前环境不支持录音（需 HTTPS 或本地访问）');
    return;
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = pickSupportedAudioMime();
    const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);

    state.mediaStream = stream;
    state.mediaRecorder = recorder;
    state.recordChunks = [];
    state.recordStartedAt = Date.now();
    state.isRecording = true;

    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) state.recordChunks.push(e.data);
    };

    recorder.onstop = async () => {
      const durationSec = Math.max(1, Math.round((Date.now() - state.recordStartedAt) / 1000));
      cleanupRecorderStream();

      const actualType = recorder.mimeType || mimeType || 'audio/mp4';
      const blob = new Blob(state.recordChunks, { type: actualType });
      if (blob.size < 400) {
        showToast('说话时间太短啦');
        return;
      }

      try {
        showToast('正在发送语音条...');
        const ext = actualType.includes('mp4') ? 'm4a' : actualType.includes('ogg') ? 'ogg' : 'webm';
        let mediaUrl;
        if (isCloudEnabled()) {
          mediaUrl = await uploadMediaToSupabase(blob, ext);
        } else {
          mediaUrl = await blobToDataURL(blob);
        }
        await sendMessage({ type: 'audio', mediaUrl, duration: durationSec });
      } catch (err) {
        console.error(err);
        showToast('语音条发送失败');
      }
    };

    recorder.start();
    els.recordBtn.classList.add('recording');
    els.recordBtnLabel.textContent = '录音中 0s · 点击发送';

    state.recordTimer = setInterval(() => {
      const sec = Math.floor((Date.now() - state.recordStartedAt) / 1000);
      els.recordBtnLabel.textContent = `录音中 ${sec}s · 点击发送`;
      if (sec >= 60) {
        stopRecording();
      }
    }, 300);
  } catch (err) {
    console.error(err);
    showToast('请允许使用麦克风权限');
  }
}

function cleanupRecorderStream() {
  clearInterval(state.recordTimer);
  state.recordTimer = null;
  state.isRecording = false;
  els.recordBtn.classList.remove('recording');
  els.recordBtnLabel.textContent = '点击开始录音';
  if (state.mediaStream) {
    state.mediaStream.getTracks().forEach((track) => track.stop());
    state.mediaStream = null;
  }
  state.mediaRecorder = null;
}

function stopRecording() {
  if (state.mediaRecorder && state.mediaRecorder.state !== 'inactive') {
    state.mediaRecorder.stop();
  } else {
    cleanupRecorderStream();
  }
}

function setVoiceMode(enabled) {
  state.voiceMode = enabled;
  if (enabled) {
    els.messageInput.classList.add('hidden');
    els.recordBtn.classList.remove('hidden');
    els.voiceIcon.classList.add('hidden');
    els.keyboardIcon.classList.remove('hidden');
  } else {
    if (state.isRecording) stopRecording();
    els.messageInput.classList.remove('hidden');
    els.recordBtn.classList.add('hidden');
    els.voiceIcon.classList.remove('hidden');
    els.keyboardIcon.classList.add('hidden');
  }
}

// ==================== 页面切换与初始化 ====================
async function verifyAndJoinCloudRoom(cloudRoomId, memberId) {
  if (!isCloudEnabled()) return { allowed: true };
  await ensureFreshAuthToken();
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  try {
    const res = await fetch(`${baseUrl}/rest/v1/rpc/join_private_room`, {
      method: 'POST',
      headers: getSupabaseHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        p_room_id: cloudRoomId,
        p_member_id: memberId,
      }),
    });
    if (res.status === 401) {
      promptReloginForAuth('登录状态已过期，请重新登录');
      return { allowed: false, authExpired: true };
    }
    if (!res.ok) return { allowed: false };
    const data = await res.json();
    return data && typeof data.allowed === 'boolean' ? data : { allowed: false };
  } catch {
    return { allowed: false };
  }
}

const IDLE_LOCK_MS = 2 * 60 * 1000; // 2 分钟无操作自动退出防偷看

function clearIdleLockTimer() {
  if (state.idleLockTimer) {
    clearTimeout(state.idleLockTimer);
    state.idleLockTimer = null;
  }
}

function resetIdleLockTimer() {
  clearIdleLockTimer();
  if (!state.session || state.prefs.autoLeaveOnHide === false) return;
  state.idleLockTimer = setTimeout(() => {
    if (state.session && !state.isPickingFile && state.prefs.autoLeaveOnHide !== false) {
      leaveChatTemporarily({ silent: true, lockPasscode: true });
    }
  }, IDLE_LOCK_MS);
}

function getRoomWallpaperCacheKey(cloudRoomId) {
  return `${STORAGE_KEYS.WALLPAPER}_${cloudRoomId || 'default'}`;
}

async function applyChatWallpaper(mediaRef, { cloudRoomId = '' } = {}) {
  if (!els.messageList) return;
  const activeCloudId = cloudRoomId || (state.session && state.session.cloudRoomId) || '';
  state.currentWallpaperRef = mediaRef || '';
  if (!mediaRef) {
    els.messageList.style.backgroundImage = '';
    els.messageList.classList.remove('has-wallpaper');
    if (els.wallpaperStatusSub) els.wallpaperStatusSub.textContent = '默认暖米色';
    if (activeCloudId) localStorage.removeItem(getRoomWallpaperCacheKey(activeCloudId));
    return;
  }
  try {
    const roomId = state.session ? state.session.roomId : '';
    let displayUrl = mediaRef;
    if (mediaRef.startsWith(E2EE_MEDIA_PREFIX) && roomId) {
      displayUrl = await resolveMediaUrl(mediaRef, roomId);
      // 顺手把解密后的背景图转存一份本机 DataURL，下次进房间 0ms 秒开
      if (activeCloudId) {
        fetch(displayUrl)
          .then((r) => r.blob())
          .then((b) => blobToDataURL(b))
          .then((dUrl) => {
            saveJSON(getRoomWallpaperCacheKey(activeCloudId), { ref: mediaRef, dataUrl: dUrl });
          })
          .catch(() => {});
      }
    }
    if (!isAllowedMediaUrl(displayUrl, { allowBlob: true, allowDataImage: true })) {
      throw new Error('已拦截非白名单背景地址');
    }
    els.messageList.style.backgroundImage = `linear-gradient(rgba(250, 246, 241, 0.42), rgba(250, 246, 241, 0.42)), url("${displayUrl.trim()}")`;
    els.messageList.classList.add('has-wallpaper');
    if (els.wallpaperStatusSub) els.wallpaperStatusSub.textContent = '双方已同步自定义背景';
  } catch {
    // 解密失败或非白名单地址保持默认背景
  }
}

function applyCachedRoomWallpaperInstant(cloudRoomId) {
  if (!els.messageList || !cloudRoomId) return;
  const cached = loadJSON(getRoomWallpaperCacheKey(cloudRoomId));
  if (cached && cached.dataUrl && isAllowedMediaUrl(cached.dataUrl, { allowBlob: false, allowDataImage: true })) {
    state.currentWallpaperRef = cached.ref || '';
    els.messageList.style.backgroundImage = `linear-gradient(rgba(250, 246, 241, 0.42), rgba(250, 246, 241, 0.42)), url("${cached.dataUrl.trim()}")`;
    els.messageList.classList.add('has-wallpaper');
    if (els.wallpaperStatusSub) els.wallpaperStatusSub.textContent = '双方已同步自定义背景';
  } else {
    state.currentWallpaperRef = '';
    els.messageList.style.backgroundImage = '';
    els.messageList.classList.remove('has-wallpaper');
    if (els.wallpaperStatusSub) els.wallpaperStatusSub.textContent = '默认暖米色';
  }
}

async function saveCloudWallpaper(wallpaperRef) {
  if (!isCloudEnabled() || !state.session) return;
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  await fetch(`${baseUrl}/rest/v1/room_settings?on_conflict=room_id`, {
    method: 'POST',
    headers: getSupabaseHeaders({
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=minimal',
    }),
    body: JSON.stringify({
      room_id: cloudRoomId,
      wallpaper_ref: wallpaperRef || '',
      updated_at: new Date().toISOString(),
    }),
  });
}

async function fetchCloudWallpaper() {
  if (!isCloudEnabled() || !state.session) return;
  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const cloudRoomId = await getActiveCloudRoomId();
  const params = new URLSearchParams({
    room_id: `eq.${cloudRoomId}`,
    select: 'wallpaper_ref',
    limit: '1',
  });
  try {
    const res = await fetch(`${baseUrl}/rest/v1/room_settings?${params.toString()}`, {
      headers: getSupabaseHeaders(),
    });
    if (!res.ok) return;
    const rows = await res.json();
    const nextRef = (Array.isArray(rows) && rows[0] && rows[0].wallpaper_ref) || '';
    if (nextRef !== state.currentWallpaperRef) {
      applyChatWallpaper(nextRef);
    }
  } catch {
    // ignore
  }
}

function saveRoomSenderId(cloudRoomId, senderId) {
  if (!cloudRoomId || !senderId) return;
  const map = loadJSON(STORAGE_KEYS.ROOM_MEMBERSHIP) || {};
  map[cloudRoomId] = senderId;
  saveJSON(STORAGE_KEYS.ROOM_MEMBERSHIP, map);
}

function loadKnownRooms() {
  const list = loadJSON(STORAGE_KEYS.KNOWN_ROOMS);
  return Array.isArray(list) ? list : [];
}

function saveKnownRooms(list) {
  saveJSON(STORAGE_KEYS.KNOWN_ROOMS, list.slice(0, 20));
}

function rememberKnownRoom(cloudRoomId) {
  if (!cloudRoomId) return;
  let rooms = loadKnownRooms();
  const idx = rooms.findIndex((r) => r.cloudRoomId === cloudRoomId);
  if (idx === -1) {
    rooms.unshift({
      cloudRoomId,
      titleIndex: rooms.length + 1,
      unreadCount: 0,
      lastMsgAt: new Date().toISOString(),
    });
  } else {
    const [item] = rooms.splice(idx, 1);
    rooms.unshift(item);
  }
  state.knownRooms = rooms;
  saveKnownRooms(rooms);
}

function setHomeTab(tab) {
  state.activeHomeTab = tab === 'mine' ? 'mine' : 'rooms';
  const isMine = state.activeHomeTab === 'mine';
  if (els.tabPaneRooms) els.tabPaneRooms.classList.toggle('hidden', isMine);
  if (els.tabPaneMine) els.tabPaneMine.classList.toggle('hidden', !isMine);
  if (els.navRoomsBtn) els.navRoomsBtn.classList.toggle('active', !isMine);
  if (els.navMineBtn) els.navMineBtn.classList.toggle('active', isMine);
  if (isMine) {
    refreshMineTabUI();
  } else {
    refreshKnownRoomsUnread();
  }
}

function refreshMineTabUI() {
  const acc = state.account || getSavedAccountAuth();
  if (acc) {
    editingAvatar = acc.avatar || '🌷';
    renderAvatarInto(els.mineAvatarPreview, editingAvatar);
    syncAvatarPickerSelection(els.settingsAvatarPicker, editingAvatar);
    if (els.mineNicknameDisplay) {
      els.mineNicknameDisplay.textContent = acc.nickname || (acc.email ? acc.email.split('@')[0] : '我的小窝');
    }
    if (els.mineEmailDisplay) {
      els.mineEmailDisplay.textContent = acc.email || '已验证邮箱账号';
    }
    if (els.settingsNicknameInput) {
      els.settingsNicknameInput.value = acc.nickname || '';
    }
  }
  if (els.supabaseUrlInput) els.supabaseUrlInput.value = (state.cloud && state.cloud.url) || '';
  if (els.supabaseKeyInput) els.supabaseKeyInput.value = (state.cloud && state.cloud.key) || '';
  if (els.vapidKeyInput) els.vapidKeyInput.value = (state.cloud && state.cloud.vapidPublicKey) || '';
  if (els.syncBadge) {
    els.syncBadge.textContent = isCloudEnabled() ? '🔒 AES-256 已开启' : '本地体验';
    els.syncBadge.className = `sync-badge ${isCloudEnabled() ? 'cloud' : 'local'}`;
  }
  refreshPushStatusUI();
}

function renderRoomList() {
  if (!els.roomList) return;
  const rooms = state.knownRooms || [];
  els.roomList.innerHTML = '';

  let totalUnread = 0;
  for (const r of rooms) totalUnread += Number(r.unreadCount || 0);
  if (els.navUnreadDot) {
    if (totalUnread > 0) {
      els.navUnreadDot.textContent = totalUnread > 99 ? '99+' : String(totalUnread);
      els.navUnreadDot.classList.remove('hidden');
    } else {
      els.navUnreadDot.classList.add('hidden');
    }
  }

  if (!rooms.length) {
    const empty = document.createElement('div');
    empty.className = 'room-list-empty';
    empty.innerHTML = '还没有进入过加密房间<br/>在上方输入你们约定的专属房间暗号即可进入 🏠';
    els.roomList.appendChild(empty);
    return;
  }

  rooms.forEach((room, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'room-swipe-wrap';

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'room-swipe-delete';
    delBtn.textContent = '删除';
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      state.knownRooms = state.knownRooms.filter((r) => r.cloudRoomId !== room.cloudRoomId);
      saveKnownRooms(state.knownRooms);
      renderRoomList();
      showToast('已从列表移除（云端记录仍安全保留）');
    });

    const card = document.createElement('div');
    card.className = 'room-row-card';
    card.dataset.cloudRoomId = room.cloudRoomId;
    const unread = Number(room.unreadCount || 0);
    const timeStr = room.lastMsgAt ? formatTime(room.lastMsgAt) : '';

    card.innerHTML = `
      <div class="room-row-icon">
        <img src="./icon-512.png" alt="小窝" />
      </div>
      <div class="room-row-body">
        <div class="room-row-title-blur">
          <span class="room-row-label">私密小窝 ${rooms.length > 1 ? `#${idx + 1}` : ''}</span>
          <span class="room-blur-mask">••••••••</span>
        </div>
        <div class="room-row-preview-blur">
          <span class="room-blur-mask">端到端加密聊天内容已隐藏</span>
        </div>
      </div>
      <div class="room-row-right">
        <span class="room-unread-pill ${unread > 0 ? '' : 'zero'}">${unread > 0 ? `${unread} 条未读` : '暂无未读'}</span>
        ${timeStr ? `<span class="room-time-sub">${timeStr}</span>` : ''}
      </div>
    `;

    // 右滑露出左侧「删除」按钮，左滑或点击复位
    let startX = 0;
    let startY = 0;
    let swiping = false;
    let suppressClick = false;

    card.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      startX = t.clientX;
      startY = t.clientY;
      swiping = false;
      suppressClick = false;
    }, { passive: true });

    card.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 16) {
        swiping = true;
        suppressClick = true;
        if (dx > 28) {
          els.roomList.querySelectorAll('.room-row-card.swiped').forEach((el) => {
            if (el !== card) el.classList.remove('swiped');
          });
          card.classList.add('swiped');
        } else if (dx < -20) {
          card.classList.remove('swiped');
        }
      }
    }, { passive: true });

    card.addEventListener('click', () => {
      if (suppressClick) {
        suppressClick = false;
        return;
      }
      if (card.classList.contains('swiped')) {
        card.classList.remove('swiped');
        return;
      }
      const cachedCode = state.unlockedRoomCodes && state.unlockedRoomCodes[room.cloudRoomId];
      if (cachedCode) {
        openRoomByPasscode(cachedCode, room.cloudRoomId);
      } else {
        openUnlockRoomModal(room.cloudRoomId);
      }
    });

    wrap.appendChild(delBtn);
    wrap.appendChild(card);
    els.roomList.appendChild(wrap);
  });
}

async function refreshKnownRoomsUnread({ forceRender = false } = {}) {
  const prevList = state.knownRooms || [];
  const stored = loadKnownRooms();
  const prevIds = prevList.map((r) => r.cloudRoomId).join(',');
  const storedIds = stored.map((r) => r.cloudRoomId).join(',');

  if (forceRender || prevIds !== storedIds || !els.roomList.children.length) {
    state.knownRooms = stored;
    renderRoomList();
  }

  const acc = state.account || getSavedAccountAuth();
  if (!isCloudEnabled() || !acc || !state.knownRooms.length) return;
  await ensureFreshAuthToken();
  if (!state.authSession) return;

  const baseUrl = state.cloud.url.replace(/\/+$/, '');
  const updated = await Promise.all(
    state.knownRooms.map(async (room) => {
      try {
        const recParams = new URLSearchParams({
          room_id: `eq.${room.cloudRoomId}`,
          reader_id: `eq.${acc.senderId}`,
          select: 'last_read_at',
          limit: '1',
        });
        const recRes = await fetch(`${baseUrl}/rest/v1/read_receipts?${recParams.toString()}`, {
          headers: getSupabaseHeaders(),
        });
        let myLastRead = '';
        if (recRes.ok) {
          const recRows = await recRes.json();
          if (Array.isArray(recRows) && recRows[0]) myLastRead = recRows[0].last_read_at || '';
        }

        const msgParams = new URLSearchParams({
          room_id: `eq.${room.cloudRoomId}`,
          select: 'sender_id,created_at',
          order: 'created_at.desc',
          limit: '100',
        });
        const msgRes = await fetch(`${baseUrl}/rest/v1/messages?${msgParams.toString()}`, {
          headers: getSupabaseHeaders(),
        });
        let unreadCount = 0;
        let lastMsgAt = room.lastMsgAt || '';
        if (msgRes.ok) {
          const msgRows = await msgRes.json();
          if (Array.isArray(msgRows) && msgRows.length > 0) {
            lastMsgAt = msgRows[0].created_at;
            const lastReadMs = myLastRead ? new Date(myLastRead).getTime() : 0;
            unreadCount = msgRows.filter(
              (m) => m.sender_id !== acc.senderId && new Date(m.created_at).getTime() > lastReadMs
            ).length;
          }
        }
        return { ...room, unreadCount, lastMsgAt };
      } catch {
        return room;
      }
    })
  );

  // 仅在未读数或时间有变化时原地更新文字节点，绝不重建 <img> 防止头像闪烁
  let changed = updated.length !== state.knownRooms.length;
  for (let i = 0; i < updated.length; i += 1) {
    const oldItem = state.knownRooms[i];
    if (!oldItem || oldItem.unreadCount !== updated[i].unreadCount || oldItem.lastMsgAt !== updated[i].lastMsgAt) {
      changed = true;
      break;
    }
  }

  state.knownRooms = updated;
  if (!changed) return;

  saveKnownRooms(updated);
  let totalUnread = 0;
  for (const room of updated) {
    const unread = Number(room.unreadCount || 0);
    totalUnread += unread;
    const card = els.roomList.querySelector(`[data-cloud-room-id="${CSS.escape(room.cloudRoomId)}"]`);
    if (card) {
      const pill = card.querySelector('.room-unread-pill');
      if (pill) {
        pill.textContent = unread > 0 ? `${unread} 条未读` : '暂无未读';
        pill.classList.toggle('zero', unread <= 0);
      }
      const timeEl = card.querySelector('.room-time-sub');
      if (timeEl && room.lastMsgAt) {
        timeEl.textContent = formatTime(room.lastMsgAt);
      }
    }
  }
  if (els.navUnreadDot) {
    if (totalUnread > 0) {
      els.navUnreadDot.textContent = totalUnread > 99 ? '99+' : String(totalUnread);
      els.navUnreadDot.classList.remove('hidden');
    } else {
      els.navUnreadDot.classList.add('hidden');
    }
  }
}

function stopHomePoll() {
  if (state.homePollTimer) {
    clearInterval(state.homePollTimer);
    state.homePollTimer = null;
  }
}

function enterHomeView(tab = 'rooms') {
  stopSyncLoops();
  clearIdleLockTimer();
  closeRoomSettingsModal();
  closeUnlockRoomModal();
  els.authView.classList.add('hidden');
  els.chatView.classList.add('hidden');
  if (els.homeView) els.homeView.classList.remove('hidden');

  setHomeTab(tab);
  refreshMineTabUI();
  refreshKnownRoomsUnread();

  stopHomePoll();
  state.homePollTimer = setInterval(() => {
    if (!document.hidden && !state.session && state.account) {
      refreshKnownRoomsUnread();
    }
  }, 5000);
}

function openRoomSettingsModal() {
  if (els.roomSettingsModal) els.roomSettingsModal.classList.remove('hidden');
}

function closeRoomSettingsModal() {
  if (els.roomSettingsModal) els.roomSettingsModal.classList.add('hidden');
}

function openUnlockRoomModal(cloudRoomId) {
  state.pendingUnlockCloudRoomId = cloudRoomId;
  if (els.unlockModalInput) els.unlockModalInput.value = '';
  if (els.unlockRoomModal) els.unlockRoomModal.classList.remove('hidden');
  setTimeout(() => {
    if (els.unlockModalInput) els.unlockModalInput.focus();
  }, 100);
}

function closeUnlockRoomModal() {
  state.pendingUnlockCloudRoomId = null;
  if (els.unlockRoomModal) els.unlockRoomModal.classList.add('hidden');
}

async function openRoomByPasscode(rawRoomId, expectedCloudRoomId = null) {
  const acc = state.account || getSavedAccountAuth();
  if (!acc) {
    showToast('请先登录邮箱账号');
    return false;
  }
  const roomId = (rawRoomId || '').trim();
  if (!roomId) {
    showToast('请输入房间暗号');
    return false;
  }
  const cloudRoomId = await deriveCloudRoomId(roomId);
  if (expectedCloudRoomId && cloudRoomId !== expectedCloudRoomId) {
    showToast('房间暗号不对，请重新输入');
    return false;
  }

  if (isCloudEnabled()) {
    const joinCheck = await verifyAndJoinCloudRoom(cloudRoomId, acc.senderId);
    if (!joinCheck.allowed) {
      if (!joinCheck.authExpired) {
        showToast('该小窝已满员（仅限 2 人进入）🔒', 3500);
      }
      return false;
    }
    try {
      const prof = await callAccountRpc('get_account_profile', { p_member_id: acc.senderId });
      if (prof && prof.ok) {
        if (prof.avatar_url) acc.avatar = prof.avatar_url;
        if (prof.nickname) {
          const decNick = await decryptTextForRoom(prof.nickname, roomId);
          if (decNick && !decNick.startsWith('[加密消息')) {
            acc.nickname = decNick;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  state.account = acc;
  saveAccountAuth(acc);
  rememberKnownRoom(cloudRoomId);
  saveRoomSenderId(cloudRoomId, acc.senderId);
  state.unlockedRoomCodes[cloudRoomId] = roomId;

  state.session = {
    senderId: acc.senderId,
    email: acc.email || '',
    nickname: acc.nickname || (acc.email ? acc.email.split('@')[0] : '我'),
    avatar: acc.avatar || '🌷',
    roomId,
    cloudRoomId,
  };
  saveJSON(STORAGE_KEYS.SESSION, state.session);
  closeUnlockRoomModal();
  enterChatView();
  return true;
}

function enterChatView() {
  stopHomePoll();
  els.authView.classList.add('hidden');
  if (els.homeView) els.homeView.classList.add('hidden');
  els.chatView.classList.remove('hidden');
  updateHeaderUI();
  applyCachedRoomWallpaperInstant(state.session.cloudRoomId);
  state.messages = loadLocalMessages(state.session.roomId);
  state.readReceipts = loadLocalReceipts(state.session.roomId);
  state.lastMarkedReadAt = null;
  renderMessages({ scrollToBottom: true });
  startSyncLoops();
  markRoomAsRead();
  resetIdleLockTimer();
  // 如果已开启过锁屏推送，静默把订阅同步到当前哈希 room_id
  if (isCloudEnabled() && 'serviceWorker' in navigator && 'PushManager' in window) {
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) return savePushSubscriptionToSupabase(sub);
      })
      .catch(() => {});
  }
}

// 离开聊天框返回「小窝」列表：
// lockPasscode=false（手动点返回）：保留当前内存解锁态，再点进来无需重输暗号
// lockPasscode=true（熄屏/切后台/2分钟无操作）：销毁内存暗号，再次进入必须重输暗号
function leaveChatTemporarily({ silent = false, lockPasscode = false } = {}) {
  clearIdleLockTimer();
  reportMyPresence(false, { keepalive: true });
  if (state.isRecording) stopRecording();
  if (state.playingAudio) {
    state.playingAudio.pause();
    state.playingAudio = null;
    state.playingMsgId = null;
  }
  stopSyncLoops();
  closeRoomSettingsModal();
  toggleEmojiPanel(false);
  setReplyTarget(null);
  setEditingTarget(null);

  if (state.session) {
    state.account = {
      senderId: state.session.senderId,
      email: state.session.email || '',
      nickname: state.session.nickname,
      avatar: state.session.avatar,
    };
    saveAccountAuth(state.account);
    if (state.session.cloudRoomId) {
      rememberKnownRoom(state.session.cloudRoomId);
      if (!lockPasscode && state.session.roomId) {
        state.unlockedRoomCodes[state.session.cloudRoomId] = state.session.roomId;
      }
    }
  }

  if (lockPasscode) {
    state.unlockedRoomCodes = {};
  }

  state.session = null;
  state.messages = [];
  localStorage.removeItem(STORAGE_KEYS.SESSION);

  if (state.account || getSavedAccountAuth()) {
    enterHomeView('rooms');
    if (!silent) {
      showToast(lockPasscode ? '已锁定，再次进入需输入房间暗号' : '已返回小窝列表');
    }
  } else {
    els.chatView.classList.add('hidden');
    if (els.homeView) els.homeView.classList.add('hidden');
    els.authView.classList.remove('hidden');
    setAuthMode('login');
  }
}

function logoutEmailAccount() {
  clearIdleLockTimer();
  stopSyncLoops();
  stopHomePoll();
  if (isCloudEnabled() && state.authSession && state.authSession.access_token) {
    const baseUrl = state.cloud.url.replace(/\/+$/, '');
    fetch(`${baseUrl}/auth/v1/logout`, {
      method: 'POST',
      headers: getSupabaseHeaders(),
      keepalive: true,
    }).catch(() => {});
  }
  clearAuthSession();
  state.session = null;
  state.account = null;
  state.messages = [];
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  localStorage.removeItem(STORAGE_KEYS.ACCOUNT_AUTH);
  if (els.homeView) els.homeView.classList.add('hidden');
  els.chatView.classList.add('hidden');
  els.authView.classList.remove('hidden');
  setAuthMode('login');
  showToast('已退出登录');
}

function bindEvents() {
  // 封面页头像选择 & 上传照片
  els.avatarPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.avatar-option');
    if (!btn) return;
    selectedAvatar = btn.dataset.avatar;
    renderAvatarInto(els.authAvatarPreview, selectedAvatar);
    syncAvatarPickerSelection(els.avatarPicker, selectedAvatar);
  });

  els.authAvatarFile.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      showToast('正在裁剪头像...');
      selectedAvatar = await processAvatarUpload(file);
      renderAvatarInto(els.authAvatarPreview, selectedAvatar);
      syncAvatarPickerSelection(els.avatarPicker, selectedAvatar);
      showToast('照片头像已选好');
    } catch (err) {
      showToast(err.message || '头像上传失败');
    }
  });

  // 「我的」页面修改头像和昵称
  els.settingsAvatarPicker.addEventListener('click', (e) => {
    const btn = e.target.closest('.avatar-option');
    if (!btn) return;
    editingAvatar = btn.dataset.avatar;
    renderAvatarInto(els.mineAvatarPreview, editingAvatar);
    syncAvatarPickerSelection(els.settingsAvatarPicker, editingAvatar);
  });

  els.settingsAvatarFile.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      showToast('正在裁剪照片头像...');
      editingAvatar = await processAvatarUpload(file);
      renderAvatarInto(els.mineAvatarPreview, editingAvatar);
      syncAvatarPickerSelection(els.settingsAvatarPicker, editingAvatar);
      showToast('照片已选好，点击保存资料生效');
    } catch (err) {
      showToast(err.message || '头像上传失败');
    }
  });

  els.saveProfileBtn.addEventListener('click', async () => {
    const acc = state.account || getSavedAccountAuth();
    if (!acc) return;
    const newNickname = els.settingsNicknameInput.value.trim() || acc.nickname || '我';
    acc.avatar = editingAvatar;
    acc.nickname = newNickname;
    selectedAvatar = editingAvatar;
    state.account = acc;
    saveAccountAuth(acc);

    if (state.session) {
      state.session.avatar = editingAvatar;
      state.session.nickname = newNickname;
      saveJSON(STORAGE_KEYS.SESSION, state.session);
    }

    if (isCloudEnabled()) {
      try {
        await callAccountRpc('update_account_profile', {
          p_member_id: acc.senderId,
          p_nickname: newNickname,
          p_avatar_url: acc.avatar,
        });
      } catch {
        // ignore
      }
    }
    refreshMineTabUI();
    showToast('头像和昵称已永久保存到云端 ✓');
  });

  // 底部双 Tab 切换（小窝 / 我的）
  if (els.navRoomsBtn) els.navRoomsBtn.addEventListener('click', () => setHomeTab('rooms'));
  if (els.navMineBtn) els.navMineBtn.addEventListener('click', () => setHomeTab('mine'));
  if (els.refreshRoomsBtn) {
    els.refreshRoomsBtn.addEventListener('click', () => {
      refreshKnownRoomsUnread();
      showToast('已刷新未读消息');
    });
  }
  if (els.logoutAccountBtn) els.logoutAccountBtn.addEventListener('click', logoutEmailAccount);

  // 「小窝」顶部输入暗号进入房间
  const handleHomeEnterRoom = async () => {
    const raw = els.homeRoomInput ? els.homeRoomInput.value.trim() : '';
    if (!raw) {
      showToast('请输入专属房间暗号');
      return;
    }
    if (els.homeEnterRoomBtn) els.homeEnterRoomBtn.disabled = true;
    try {
      const ok = await openRoomByPasscode(raw);
      if (ok && els.homeRoomInput) els.homeRoomInput.value = '';
    } finally {
      if (els.homeEnterRoomBtn) els.homeEnterRoomBtn.disabled = false;
    }
  };
  if (els.homeEnterRoomBtn) els.homeEnterRoomBtn.addEventListener('click', handleHomeEnterRoom);
  if (els.homeRoomInput) {
    els.homeRoomInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleHomeEnterRoom();
      }
    });
  }

  // 点击模糊房间行后的暗号验证弹窗
  if (els.closeUnlockModalBtn) els.closeUnlockModalBtn.addEventListener('click', closeUnlockRoomModal);
  if (els.unlockRoomModal) {
    els.unlockRoomModal.addEventListener('click', (e) => {
      if (e.target === els.unlockRoomModal) closeUnlockRoomModal();
    });
  }
  const handleConfirmUnlockRoom = async () => {
    const raw = els.unlockModalInput ? els.unlockModalInput.value.trim() : '';
    if (!raw) {
      showToast('请输入房间暗号');
      return;
    }
    if (els.confirmUnlockRoomBtn) els.confirmUnlockRoomBtn.disabled = true;
    try {
      await openRoomByPasscode(raw, state.pendingUnlockCloudRoomId);
    } finally {
      if (els.confirmUnlockRoomBtn) els.confirmUnlockRoomBtn.disabled = false;
    }
  };
  if (els.confirmUnlockRoomBtn) els.confirmUnlockRoomBtn.addEventListener('click', handleConfirmUnlockRoom);
  if (els.unlockModalInput) {
    els.unlockModalInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleConfirmUnlockRoom();
      }
    });
  }

  // 登录 / 首次注册切换
  if (els.tabLogin) els.tabLogin.addEventListener('click', () => setAuthMode('login'));
  if (els.tabRegister) els.tabRegister.addEventListener('click', () => setAuthMode('register'));

  // 邮箱账号登录 / 首次注册（成功后直接进入底部双 Tab 主界面）
  els.enterForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = els.emailInput ? els.emailInput.value.trim().toLowerCase() : '';
    const passcode = els.passcodeInput ? els.passcodeInput.value.trim() : '';
    const confirmPasscode = els.confirmPasscodeInput ? els.confirmPasscodeInput.value.trim() : '';
    const inputNickname = els.nicknameInput.value.trim();
    const nickname = inputNickname || email.split('@')[0] || '我';

    if (!email || !email.includes('@')) {
      showToast('请输入正确的邮箱地址');
      return;
    }
    if (passcode.length < 6) {
      showToast('登录密码请至少输入 6 位');
      return;
    }
    if (authMode === 'register') {
      if (passcode !== confirmPasscode) {
        showToast('两次输入的登录密码不一致');
        return;
      }
      if (!inputNickname) {
        showToast('请填写你的昵称');
        return;
      }
    }

    let senderId = '';
    let finalNickname = nickname;
    let finalAvatar = selectedAvatar;

    if (isCloudEnabled()) {
      try {
        if (els.authSubmitBtn) els.authSubmitBtn.disabled = true;
        showToast(authMode === 'register' ? '正在注册安全账号...' : '正在安全登录...');
        const baseUrl = state.cloud.url.replace(/\/+$/, '');

        if (authMode === 'register') {
          const signUpRes = await supabaseSignUpWithPassword(email, passcode);
          if (!signUpRes.ok) {
            const msg = signUpRes.data.msg || signUpRes.data.error_description || signUpRes.data.message || '';
            if (/already registered|user already/i.test(msg)) {
              showToast('该邮箱已注册，请切到「登录账号」直接登录', 3500);
            } else if (/signups not allowed|disabled/i.test(msg)) {
              showToast('当前小窝已关闭新用户注册 🔒', 3500);
            } else {
              showToast(msg || '注册失败，请稍后重试', 3500);
            }
            return;
          }
          if (!signUpRes.data.access_token) {
            showToast('验证邮件已发送，请去邮箱点击确认链接后再登录 ✓', 4500);
            setAuthMode('login');
            return;
          }
          saveAuthSession(signUpRes.data);
        } else {
          let signInRes = await supabaseSignInWithPassword(email, passcode);
          if (!signInRes.ok) {
            // 若为 v46 老账号首次登录，自动调用 auth-migrate 无感升级至 Supabase Auth
            const migRes = await fetch(`${baseUrl}/functions/v1/auth-migrate`, {
              method: 'POST',
              headers: {
                apikey: state.cloud.key,
                Authorization: `Bearer ${state.cloud.key}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ email, password: passcode }),
            });
            const migData = await migRes.json().catch(() => ({}));
            if (migRes.ok && migData.ok && migData.migrated) {
              signInRes = await supabaseSignInWithPassword(email, passcode);
            } else if (migData && migData.message) {
              showToast(migData.message, 3200);
              return;
            }
          }
          if (!signInRes.ok || !signInRes.data.access_token) {
            const msg = signInRes.data.error_description || signInRes.data.msg || '';
            if (/email not confirmed/i.test(msg)) {
              showToast('邮箱尚未完成验证，请先去邮箱点击确认链接', 3800);
            } else {
              showToast('邮箱或密码错误，请重新输入', 3200);
            }
            return;
          }
          saveAuthSession(signInRes.data);
        }

        const synced = await callAccountRpc('sync_auth_account', {
          p_nickname: authMode === 'register' ? finalNickname : null,
          p_avatar_url: authMode === 'register' ? finalAvatar : null,
        });
        if (!synced || !synced.ok || !synced.member_id) {
          showToast((synced && synced.message) || '同步账号资料失败，请重试', 3200);
          return;
        }
        senderId = synced.member_id;
        if (synced.avatar_url) finalAvatar = synced.avatar_url;
        if (synced.nickname && !synced.nickname.startsWith(E2EE_PREFIX)) {
          finalNickname = synced.nickname;
        }
      } catch (err) {
        console.error(err);
        showToast('网络波动，请稍后重试');
        return;
      } finally {
        if (els.authSubmitBtn) els.authSubmitBtn.disabled = false;
      }
    } else {
      senderId = await derivePermanentMemberId('local', `${email}:${passcode}`);
    }

    state.account = {
      senderId,
      email,
      nickname: finalNickname,
      avatar: finalAvatar,
    };
    saveAccountAuth(state.account);
    if (els.passcodeInput) els.passcodeInput.value = '';
    if (els.confirmPasscodeInput) els.confirmPasscodeInput.value = '';
    enterHomeView('rooms');
  });

  // 忘记密码找回弹窗
  if (els.openForgotBtn) {
    els.openForgotBtn.addEventListener('click', () => openResetModal('send'));
  }
  if (els.closeResetBtn) {
    els.closeResetBtn.addEventListener('click', closeResetModal);
  }
  if (els.resetModal) {
    els.resetModal.addEventListener('click', (e) => {
      if (e.target === els.resetModal) closeResetModal();
    });
  }
  if (els.sendResetEmailBtn) {
    els.sendResetEmailBtn.addEventListener('click', async () => {
      const email = els.resetEmailInput ? els.resetEmailInput.value.trim().toLowerCase() : '';
      if (!email || !email.includes('@')) {
        showToast('请输入正确的注册邮箱');
        return;
      }
      if (!isCloudEnabled()) {
        showToast('本地模式不支持发送邮件');
        return;
      }
      try {
        els.sendResetEmailBtn.disabled = true;
        showToast('正在发送找回邮件...');
        const baseUrl = state.cloud.url.replace(/\/+$/, '');
        const redirectUrl = `${window.location.origin}${window.location.pathname}`;
        const res = await fetch(`${baseUrl}/auth/v1/recover`, {
          method: 'POST',
          headers: {
            apikey: state.cloud.key,
            Authorization: `Bearer ${state.cloud.key}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email,
            redirect_to: redirectUrl,
          }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          showToast(errData.msg || errData.error_description || '发送过于频繁，请稍后再试', 3500);
          return;
        }
        showToast('找回邮件已发送，请去邮箱点击确认链接 ✓', 4000);
      } catch {
        showToast('发送失败，请检查网络');
      } finally {
        els.sendResetEmailBtn.disabled = false;
      }
    });
  }
  if (els.confirmResetPwdBtn) {
    els.confirmResetPwdBtn.addEventListener('click', async () => {
      if (!pendingResetAuth) {
        showToast('邮箱验证已失效，请重新发送找回邮件');
        openResetModal('send');
        return;
      }
      const newPwd = els.resetNewPwdInput ? els.resetNewPwdInput.value.trim() : '';
      const confirmPwd = els.resetConfirmPwdInput ? els.resetConfirmPwdInput.value.trim() : '';
      if (newPwd.length < 6) {
        showToast('新密码请至少输入 6 位');
        return;
      }
      if (newPwd !== confirmPwd) {
        showToast('两次输入的新密码不一致');
        return;
      }
      try {
        els.confirmResetPwdBtn.disabled = true;
        showToast('正在重置密码...');
        const baseUrl = state.cloud.url.replace(/\/+$/, '');
        const res = await fetch(`${baseUrl}/auth/v1/user`, {
          method: 'PUT',
          headers: {
            apikey: state.cloud.key,
            Authorization: `Bearer ${pendingResetAuth.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ password: newPwd }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          showToast(data.msg || data.message || '重置失败，请重新发送找回邮件', 3500);
          return;
        }
        if (els.emailInput) els.emailInput.value = pendingResetAuth.email;
        if (els.resetNewPwdInput) els.resetNewPwdInput.value = '';
        if (els.resetConfirmPwdInput) els.resetConfirmPwdInput.value = '';
        pendingResetAuth = null;
        closeResetModal();
        setAuthMode('login');
        showToast('密码已重置成功，请用新密码登录 ✓', 3500);
      } catch {
        showToast('网络波动，请稍后重试');
      } finally {
        els.confirmResetPwdBtn.disabled = false;
      }
    });
  }

  // 发送文字 & 取消引用/编辑（阻止发送按钮抢走焦点，避免 iPhone 键盘每次发送后自动收起）
  els.cancelReplyBtn.addEventListener('click', () => {
    if (state.editingMsg) {
      setEditingTarget(null);
      els.messageInput.value = '';
      els.messageInput.style.height = 'auto';
    } else {
      setReplyTarget(null);
    }
  });

  // 长按消息操作菜单按钮
  if (els.actionCancelBtn) els.actionCancelBtn.addEventListener('click', closeMsgActionMenu);
  if (els.msgActionModal) {
    els.msgActionModal.addEventListener('click', (e) => {
      if (e.target === els.msgActionModal) closeMsgActionMenu();
    });
  }
  if (els.actionReplyBtn) {
    els.actionReplyBtn.addEventListener('click', () => {
      const msg = state.actionMenuMsg;
      closeMsgActionMenu();
      if (msg) setReplyTarget(msg);
    });
  }
  if (els.actionCopyBtn) {
    els.actionCopyBtn.addEventListener('click', async () => {
      const msg = state.actionMenuMsg;
      closeMsgActionMenu();
      if (!msg || !msg.content) return;
      try {
        await navigator.clipboard.writeText(msg.content);
        showToast('已复制文字');
      } catch {
        showToast('复制失败');
      }
    });
  }
  if (els.actionEditBtn) {
    els.actionEditBtn.addEventListener('click', () => {
      const msg = state.actionMenuMsg;
      closeMsgActionMenu();
      if (msg) setEditingTarget(msg);
    });
  }
  if (els.actionDeleteBtn) {
    els.actionDeleteBtn.addEventListener('click', () => {
      const msg = state.actionMenuMsg;
      closeMsgActionMenu();
      if (msg) submitDeleteMessage(msg);
    });
  }
  els.sendBtn.addEventListener('mousedown', (e) => e.preventDefault());
  els.sendBtn.addEventListener('touchstart', (e) => {
    if (document.activeElement === els.messageInput) {
      e.preventDefault();
      handleSendText();
    }
  }, { passive: false });
  els.sendBtn.addEventListener('click', handleSendText);
  els.messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendText();
    }
  });
  els.messageInput.addEventListener('input', () => {
    els.messageInput.style.height = 'auto';
    els.messageInput.style.height = `${Math.min(els.messageInput.scrollHeight, 112)}px`;
  });

  // 快捷暖心条
  document.querySelectorAll('.quick-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const text = chip.dataset.text;
      if (text) sendMessage({ type: 'text', content: text });
    });
  });

  // 标记正在调用手机相册选图，避免触发切后台自动退出
  const markFilePicking = () => {
    state.isPickingFile = true;
    setTimeout(() => {
      state.isPickingFile = false;
    }, 30000);
  };
  [els.imageInput, els.authAvatarFile, els.settingsAvatarFile, els.stickerFileInput, els.wallpaperFileInput].forEach((inputEl) => {
    if (!inputEl) return;
    inputEl.addEventListener('click', markFilePicking);
    inputEl.addEventListener('change', () => {
      state.isPickingFile = false;
    });
  });

  // 双人同步加密聊天背景（端到端加密上传，双方实时同步）
  if (els.wallpaperFileInput) {
    els.wallpaperFileInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        showToast('正在加密并同步聊天背景...');
        const compressed = await compressImage(file, 1080, 0.78);
        let wallpaperRef = '';
        if (isCloudEnabled()) {
          wallpaperRef = await uploadMediaToSupabase(compressed, 'jpg', { encrypt: true });
          await saveCloudWallpaper(wallpaperRef);
        } else {
          wallpaperRef = await blobToDataURL(compressed);
          localStorage.setItem(STORAGE_KEYS.WALLPAPER, wallpaperRef);
        }
        await applyChatWallpaper(wallpaperRef);
        showToast('已加密同步到双人聊天背景 ✓');
      } catch (err) {
        console.error(err);
        showToast('背景设置失败，请检查网络后重试');
      }
    });
  }
  if (els.resetWallpaperBtn) {
    els.resetWallpaperBtn.addEventListener('click', async () => {
      localStorage.removeItem(STORAGE_KEYS.WALLPAPER);
      try {
        if (isCloudEnabled()) await saveCloudWallpaper('');
      } catch {
        // ignore
      }
      applyChatWallpaper('');
      showToast('双方已恢复默认暖米色背景');
    });
  }

  // 图片发送 & 表情包面板
  els.imageInput.addEventListener('change', handleImageSelected);
  els.toggleEmojiBtn.addEventListener('click', () => toggleEmojiPanel());
  els.stickerFileInput.addEventListener('change', handleAddSticker);
  els.messageInput.addEventListener('focus', () => toggleEmojiPanel(false));

  document.querySelectorAll('.emoji-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.tab;
      document.querySelectorAll('.emoji-tab').forEach((b) => {
        b.classList.toggle('active', b === tabBtn);
      });
      els.emojiTabContent.classList.toggle('hidden', target !== 'emoji');
      els.stickersTabContent.classList.toggle('hidden', target !== 'stickers');
    });
  });

  // 语音条模式
  els.toggleVoiceBtn.addEventListener('click', () => setVoiceMode(!state.voiceMode));
  els.recordBtn.addEventListener('click', () => {
    if (state.isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  });

  // 设置抽屉与锁屏推送
  if (els.pushBellBtn) els.pushBellBtn.addEventListener('click', enablePushNotifications);
  els.enablePushBtn.addEventListener('click', enablePushNotifications);
  els.toggleSoundBtn.addEventListener('click', () => {
    state.prefs.soundEnabled = !state.prefs.soundEnabled;
    saveJSON(STORAGE_KEYS.PREFS, state.prefs);
    refreshPushStatusUI();
    if (state.prefs.soundEnabled) playSoftChime();
  });
  if (els.toggleAutoLockBtn) {
    els.toggleAutoLockBtn.addEventListener('click', () => {
      state.prefs.autoLeaveOnHide = state.prefs.autoLeaveOnHide === false;
      saveJSON(STORAGE_KEYS.PREFS, state.prefs);
      refreshPushStatusUI();
      if (state.prefs.autoLeaveOnHide) {
        resetIdleLockTimer();
        showToast('已开启：切后台或 2 分钟无操作自动退出');
      } else {
        clearIdleLockTimer();
        showToast('已关闭自动防偷看退出');
      }
    });
  }

  // 用户有交互动作时重置 2 分钟闲置计时器
  ['touchstart', 'pointerdown', 'keydown', 'scroll'].forEach((evtName) => {
    window.addEventListener(evtName, () => {
      if (state.session) resetIdleLockTimer();
    }, { passive: true });
  });
  if (els.openRoomSettingsBtn) els.openRoomSettingsBtn.addEventListener('click', openRoomSettingsModal);
  if (els.closeRoomSettingsBtn) els.closeRoomSettingsBtn.addEventListener('click', closeRoomSettingsModal);
  if (els.roomSettingsModal) {
    els.roomSettingsModal.addEventListener('click', (e) => {
      if (e.target === els.roomSettingsModal) closeRoomSettingsModal();
    });
  }
  if (els.leaveRoomBtn) els.leaveRoomBtn.addEventListener('click', () => leaveChatTemporarily());

  if (els.copyInviteBtn) {
    els.copyInviteBtn.addEventListener('click', async () => {
      const cleanUrl = `${window.location.origin}${window.location.pathname}`;
      try {
        await navigator.clipboard.writeText(cleanUrl);
        showToast('已复制纯网址（不含房间暗号）');
      } catch {
        showToast('复制失败，请手动复制浏览器地址');
      }
    });
  }

  if (els.saveCloudBtn) {
    els.saveCloudBtn.addEventListener('click', () => {
      const url = els.supabaseUrlInput.value.trim();
      const key = els.supabaseKeyInput.value.trim();
      const vapidPublicKey = els.vapidKeyInput.value.trim();
      if (!url || !key) {
        showToast('请填全 Supabase URL 和 Anon Key');
        return;
      }
      state.cloud = { url, key, vapidPublicKey };
      localStorage.removeItem(STORAGE_KEYS.CLOUD_DISABLED);
      saveJSON(STORAGE_KEYS.CLOUD, state.cloud);
      refreshMineTabUI();
      showToast('已连接云端实时同步');
    });
  }

  if (els.clearCloudBtn) {
    els.clearCloudBtn.addEventListener('click', () => {
      state.cloud = null;
      localStorage.removeItem(STORAGE_KEYS.CLOUD);
      localStorage.setItem(STORAGE_KEYS.CLOUD_DISABLED, '1');
      refreshMineTabUI();
      showToast('已切回本地体验模式');
    });
  }

  if (els.clearLocalMsgsBtn) {
    els.clearLocalMsgsBtn.addEventListener('click', () => {
      if (!state.session) return;
      localStorage.removeItem(getLocalMessagesKey(state.session.roomId));
      state.messages = [];
      renderMessages();
      closeRoomSettingsModal();
      showToast('本地缓存已清空');
    });
  }

  if (els.changePwdBtn) {
    els.changePwdBtn.addEventListener('click', async () => {
      const acc = state.account || getSavedAccountAuth();
      if (!acc || !acc.email) {
        showToast('请先用邮箱登录后再修改密码');
        return;
      }
      const oldPwd = els.oldPwdInput ? els.oldPwdInput.value.trim() : '';
      const newPwd = els.newPwdInput ? els.newPwdInput.value.trim() : '';
      const confirmNewPwd = els.confirmNewPwdInput ? els.confirmNewPwdInput.value.trim() : '';
      if (!oldPwd || newPwd.length < 6) {
        showToast('请填写原密码及 6 位以上新密码');
        return;
      }
      if (newPwd !== confirmNewPwd) {
        showToast('两次输入的新密码不一致');
        return;
      }
      try {
        showToast('正在修改密码...');
        const verifyRes = await supabaseSignInWithPassword(acc.email, oldPwd);
        if (!verifyRes.ok || !verifyRes.data.access_token) {
          showToast('原密码不正确');
          return;
        }
        saveAuthSession(verifyRes.data);
        const baseUrl = state.cloud.url.replace(/\/+$/, '');
        const updateRes = await fetch(`${baseUrl}/auth/v1/user`, {
          method: 'PUT',
          headers: getSupabaseHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ password: newPwd }),
        });
        if (!updateRes.ok) {
          const errData = await updateRes.json().catch(() => ({}));
          showToast(errData.msg || errData.message || '修改密码失败，请重试');
          return;
        }
        if (els.oldPwdInput) els.oldPwdInput.value = '';
        if (els.newPwdInput) els.newPwdInput.value = '';
        if (els.confirmNewPwdInput) els.confirmNewPwdInput.value = '';
        showToast('登录密码已修改 ✓');
      } catch {
        showToast('修改密码失败，请检查网络');
      }
    });
  }

  if (els.forceUpdateBtn) {
    els.forceUpdateBtn.addEventListener('click', async () => {
      showToast('正在拉取最新版本...');
      try {
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.update()));
        }
      } catch {
        // ignore
      }
      const url = new URL(window.location.href);
      url.searchParams.set('_v', String(Date.now()));
      window.location.replace(url.toString());
    });
  }

  // 大图预览关闭
  els.imageLightbox.addEventListener('click', () => {
    els.imageLightbox.classList.add('hidden');
    els.lightboxImg.src = '';
  });

  // 切回前台时立即上报在线并同步；切后台/锁屏时清空内存暗号并锁回模糊列表
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (state.isPickingFile) return;
      state.unlockedRoomCodes = {};
      if (!state.session) return;
      if (state.prefs.autoLeaveOnHide !== false) {
        leaveChatTemporarily({ silent: true, lockPasscode: true });
      } else {
        reportMyPresence(false, { keepalive: true });
      }
    } else {
      state.isPickingFile = false;
      if (!state.session) return;
      reportMyPresence(true);
      markRoomAsRead();
      if (isCloudEnabled()) {
        fetchCloudMessages({ full: false });
      }
    }
  });

  window.addEventListener('pagehide', () => {
    if (state.isPickingFile) return;
    state.unlockedRoomCodes = {};
    if (!state.session) return;
    if (state.prefs.autoLeaveOnHide !== false) {
      leaveChatTemporarily({ silent: true, lockPasscode: true });
    } else {
      reportMyPresence(false, { keepalive: true });
    }
  });
}

function init() {
  const cloudDisabled = localStorage.getItem(STORAGE_KEYS.CLOUD_DISABLED) === '1';
  const savedCloud = loadJSON(STORAGE_KEYS.CLOUD);
  if (!cloudDisabled) {
    if (savedCloud && savedCloud.url && savedCloud.key) {
      state.cloud = {
        ...savedCloud,
        vapidPublicKey: savedCloud.vapidPublicKey || DEFAULT_CLOUD_CONFIG.vapidPublicKey,
      };
    } else {
      state.cloud = { ...DEFAULT_CLOUD_CONFIG };
    }
  } else {
    state.cloud = null;
  }
  const savedPrefs = loadJSON(STORAGE_KEYS.PREFS);
  if (savedPrefs) state.prefs = { ...state.prefs, ...savedPrefs };
  state.stickers = loadJSON(STORAGE_KEYS.STICKERS) || [];
  const savedSession = loadJSON(STORAGE_KEYS.SESSION);
  const savedAccount = getSavedAccountAuth();
  state.authSession = getSavedAuthSession();
  state.knownRooms = loadKnownRooms();

  renderEmojiGrid();
  renderStickerGrid();
  applyChatWallpaper(localStorage.getItem(STORAGE_KEYS.WALLPAPER) || '');
  bindEvents();
  refreshPushStatusUI();

  if (isCloudEnabled() && (savedSession || savedAccount) && !state.authSession) {
    // 从 v46 升级到 v47：保留本地邮箱与房间列表，引导用原邮箱密码登录一次即自动完成 Supabase Auth 升级
    const prevEmail = (savedSession && savedSession.email) || (savedAccount && savedAccount.email) || '';
    state.session = null;
    localStorage.removeItem(STORAGE_KEYS.SESSION);
    setAuthMode('login');
    if (prevEmail && els.emailInput) els.emailInput.value = prevEmail;
    showToast('安全已升级至 v47，请用原邮箱和密码登录一次（记录完整保留）', 4500);
  } else if (savedSession) {
    state.session = savedSession;
    state.account = {
      senderId: savedSession.senderId,
      email: savedSession.email || (savedAccount && savedAccount.email) || '',
      nickname: savedSession.nickname,
      avatar: savedSession.avatar || '🌷',
    };
    saveAccountAuth(state.account);
    if (savedSession.cloudRoomId) rememberKnownRoom(savedSession.cloudRoomId);
    if (isCloudEnabled()) ensureFreshAuthToken();
    enterChatView();
  } else if (savedAccount) {
    state.account = savedAccount;
    if (isCloudEnabled()) ensureFreshAuthToken();
    enterHomeView('rooms');
  } else {
    setAuthMode('login');
  }

  // 锁钉 iOS 软键盘可视视口，防止输入文字时顶部标题和上方消息向上飘移
  if (window.visualViewport) {
    const syncVisualViewport = () => {
      const vv = window.visualViewport;
      document.documentElement.style.setProperty('--vv-height', `${Math.round(vv.height)}px`);
      document.documentElement.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`);
      if (window.scrollY !== 0) window.scrollTo(0, 0);
      if (state.session && els.messageList && document.activeElement === els.messageInput) {
        requestAnimationFrame(() => {
          els.messageList.scrollTop = els.messageList.scrollHeight;
        });
      }
    };
    window.visualViewport.addEventListener('resize', syncVisualViewport);
    window.visualViewport.addEventListener('scroll', syncVisualViewport);
    syncVisualViewport();
  }

  // 注册 Service Worker（支持离线外壳缓存和 PWA 安装）
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // 检测是否从邮箱找回密码链接跳回
  handleEmailResetCallbackIfPresent();
}

init();
