/**
 * Y性代数·不止Y数 — Official Portal Client Application (GitHub Pages + Supabase)
 * Features:
 * - Supabase Auth (persistSession, autoRefreshToken, PKCE, onAuthStateChange)
 * - Cloud Profiles (nickname, avatar, role, affiliation, interest, bio, preferences)
 * - Cloud Seminars & RSVPs with Supabase Realtime multi-device sync
 * - Deduplicated Map/Set state, visibilitychange/online resync, clean channel teardown
 * - Admin Member Console (RLS-protected) & Interactive 2D Linear Transformation Lab
 */

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/+esm';
import { SUPABASE_CONFIG, isSupabaseConfigured } from './supabase-config.js';

const APP_CONFIGURED = isSupabaseConfigured();

const supabase = APP_CONFIGURED
  ? createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        storageKey: 'yxingdaishu_club_auth_v1'
      }
    })
  : null;

function createEphemeralClient() {
  if (!APP_CONFIGURED) return null;
  return createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'yxingdaishu_ephemeral_auth_v1'
    }
  });
}

function getAuthRedirectUrl() {
  if (
    window.location.hostname === 'lihe060222-creator.github.io' &&
    SUPABASE_CONFIG.redirectUrl
  ) {
    return SUPABASE_CONFIG.redirectUrl;
  }
  return new URL('./', window.location.href).href;
}

const state = {
  session: null,
  user: null,
  seminarsMap: new Map(),
  rsvpSeminarIds: new Set(),
  membersMap: new Map(),
  members: [],
  pendingRsvpIds: new Set(),
  authMode: 'login',
  realtimeChannel: null,
  realtimeSubscribed: false,
  reconnectTimer: null,
  reconnectAttempt: 0,
  statsRefreshTimer: null,
  lastResumeSyncAt: 0,
  appliedUserPrefForId: null
};

// ============================================================================
// Initialization, Lifecycle Hooks & Global Shortcuts
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  initLabCanvas();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAuthModal();
      closeProfileModal();
      closeAddMemberModal();
      closePosterModal();
    }
  });

  if (!APP_CONFIGURED) {
    showUnconfiguredState();
    return;
  }

  initSupabaseApp();
});

function showUnconfiguredState() {
  const banner = document.getElementById('supabase-config-banner');
  if (banner) banner.classList.remove('hidden');

  const seminarsEl = document.getElementById('seminars-container');
  if (seminarsEl) {
    seminarsEl.innerHTML = `
      <div class="card" style="text-align:center;color:var(--text-secondary);">
        <div style="font-weight:700;color:#fde68a;margin-bottom:6px;">
          <i class="fa-solid fa-database"></i> 尚未连接 Supabase 云端数据库
        </div>
        <div style="font-size:13px;color:var(--text-muted);">
          请在 <code>static/supabase-config.js</code> 或 GitHub Secrets 中填入公开的
          <code>SUPABASE_URL</code> 与 <code>SUPABASE_ANON_KEY</code>，并运行 <code>supabase_setup.sql</code>。
        </div>
      </div>
    `;
  }
  updateAuthUI(null);
}

async function initSupabaseApp() {
  // 1. Register auth listener BEFORE reading session so all events are captured
  supabase.auth.onAuthStateChange((event, session) => {
    // Defer async Supabase queries outside the auth callback to avoid lock deadlocks
    queueMicrotask(() => {
      handleAuthStateTransition(event, session);
    });
  });

  // 2. Lifecycle cleanup & resume resync hooks
  window.addEventListener('beforeunload', teardownRealtimeSubscriptions);
  window.addEventListener('pagehide', teardownRealtimeSubscriptions);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      handleAppResume(false);
    }
  });

  window.addEventListener('online', () => {
    handleAppResume(true);
  });

  // 3. Initial public data load + realtime bootstrap
  await Promise.all([fetchStats(), fetchSeminars()]);
  setupRealtimeSubscriptions();

  // 4. Hydrate existing persisted session (covers reload / PKCE redirect return)
  try {
    const { data, error } = await supabase.auth.getSession();
    if (!error) {
      await handleAuthStateTransition('INITIAL_SESSION', data.session);
    }
  } catch (err) {
    updateAuthUI(null);
  }
}

async function handleAuthStateTransition(event, session) {
  state.session = session || null;

  if (!session || !session.user) {
    const wasAdmin = state.user?.role === 'admin';
    state.user = null;
    state.rsvpSeminarIds.clear();
    state.membersMap.clear();
    state.members = [];
    state.appliedUserPrefForId = null;
    updateAuthUI(null);
    await fetchSeminars();
    if (wasAdmin || !state.realtimeSubscribed) {
      setupRealtimeSubscriptions();
    }
    return;
  }

  const profile = await fetchUserProfileWithRetry(session.user.id);
  if (!profile || profile.status !== 'active') {
    await supabase.auth.signOut();
    state.session = null;
    state.user = null;
    state.rsvpSeminarIds.clear();
    state.membersMap.clear();
    state.members = [];
    updateAuthUI(null);
    showToast('该账号已被停用或移除，请联系社团管理员', 'error');
    return;
  }

  const prevRole = state.user?.role;
  const prevId = state.user?.id;
  state.user = profile;
  updateAuthUI(profile);
  applyUserPreferences(profile);

  await Promise.all([
    fetchStats(),
    fetchSeminars(),
    profile.role === 'admin' ? fetchAdminMembers() : Promise.resolve()
  ]);

  if (prevId !== profile.id || prevRole !== profile.role || !state.realtimeSubscribed) {
    setupRealtimeSubscriptions();
  }

  // Clean OAuth/PKCE code query params from URL after successful sign-in
  if (event === 'SIGNED_IN' && window.location.search.includes('code=')) {
    const cleanUrl = `${window.location.pathname}${window.location.hash || ''}`;
    history.replaceState(null, '', cleanUrl);
  }
}

async function fetchUserProfileWithRetry(userId) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) return data;
    if (attempt === 0) {
      await new Promise((r) => setTimeout(r, 350));
    }
  }
  return null;
}

async function handleAppResume(fromOnlineEvent = false) {
  if (!supabase) return;
  const now = Date.now();
  if (!fromOnlineEvent && now - state.lastResumeSyncAt < 2000) return;
  state.lastResumeSyncAt = now;

  try {
    const { data } = await supabase.auth.getSession();
    state.session = data?.session || null;

    if (state.session?.user) {
      const profile = await fetchUserProfileWithRetry(state.session.user.id);
      if (profile && profile.status === 'active') {
        state.user = profile;
        updateAuthUI(profile);
      } else if (state.user) {
        await supabase.auth.signOut();
      }
    }

    await Promise.all([
      fetchStats(),
      fetchSeminars(),
      state.user?.role === 'admin' ? fetchAdminMembers() : Promise.resolve()
    ]);

    if (!state.realtimeSubscribed || fromOnlineEvent) {
      setupRealtimeSubscriptions();
    }

    if (fromOnlineEvent) {
      showToast('网络已恢复，已自动同步云端最新数据', 'info');
    }
  } catch (err) {
    // Silent recovery; next visibility/online event will retry
  }
}

// ============================================================================
// Supabase Realtime Multi-Device Sync (Deduplicated + Auto-Reconnect)
// ============================================================================
function teardownRealtimeSubscriptions() {
  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }
  if (state.realtimeChannel && supabase) {
    try {
      supabase.removeChannel(state.realtimeChannel);
    } catch (err) {
      // ignore teardown errors during page unload
    }
  }
  state.realtimeChannel = null;
  state.realtimeSubscribed = false;
}

function setupRealtimeSubscriptions() {
  if (!supabase) return;
  teardownRealtimeSubscriptions();

  const channel = supabase
    .channel('yxingdaishu-realtime-sync')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'seminars' },
      handleSeminarRealtimeEvent
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'seminar_rsvps' },
      handleRsvpRealtimeEvent
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'profiles' },
      handleProfileRealtimeEvent
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        state.realtimeSubscribed = true;
        state.reconnectAttempt = 0;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        state.realtimeSubscribed = false;
        scheduleRealtimeReconnect();
      }
    });

  state.realtimeChannel = channel;
}

function scheduleRealtimeReconnect() {
  if (!supabase || !navigator.onLine || document.visibilityState === 'hidden') return;
  if (state.reconnectTimer) return;

  const delayMs = Math.min(30000, 1500 * Math.pow(2, state.reconnectAttempt));
  state.reconnectAttempt += 1;
  state.reconnectTimer = setTimeout(() => {
    state.reconnectTimer = null;
    if (navigator.onLine) {
      setupRealtimeSubscriptions();
    }
  }, delayMs);
}

function scheduleStatsRefresh() {
  if (state.statsRefreshTimer) clearTimeout(state.statsRefreshTimer);
  state.statsRefreshTimer = setTimeout(() => {
    state.statsRefreshTimer = null;
    fetchStats();
  }, 300);
}

function handleSeminarRealtimeEvent(payload) {
  const { eventType, new: nextRow, old: prevRow } = payload;
  if (eventType === 'INSERT' && nextRow?.id != null) {
    const id = Number(nextRow.id);
    const existed = state.seminarsMap.has(id);
    state.seminarsMap.set(id, nextRow);
    renderSeminarsFromMap();
    scheduleStatsRefresh();
    const remindEnabled = state.user?.preferences?.seminarReminder !== false;
    if (!existed && remindEnabled) {
      showToast(`新研讨排期已同步：${nextRow.title}`, 'info');
    }
  } else if (eventType === 'UPDATE' && nextRow?.id != null) {
    state.seminarsMap.set(Number(nextRow.id), nextRow);
    renderSeminarsFromMap();
  } else if (eventType === 'DELETE' && prevRow?.id != null) {
    const id = Number(prevRow.id);
    state.seminarsMap.delete(id);
    state.rsvpSeminarIds.delete(id);
    renderSeminarsFromMap();
    scheduleStatsRefresh();
  }
}

function handleRsvpRealtimeEvent(payload) {
  if (!state.user) return;
  const { eventType, new: nextRow, old: prevRow } = payload;
  const currentUserId = state.user.id;

  if (eventType === 'INSERT' && nextRow?.user_id === currentUserId) {
    state.rsvpSeminarIds.add(Number(nextRow.seminar_id));
    renderSeminarsFromMap();
  } else if (eventType === 'DELETE' && prevRow?.user_id === currentUserId) {
    state.rsvpSeminarIds.delete(Number(prevRow.seminar_id));
    renderSeminarsFromMap();
  }
}

async function handleProfileRealtimeEvent(payload) {
  const { eventType, new: nextRow, old: prevRow } = payload;
  scheduleStatsRefresh();

  if (state.user) {
    if (eventType === 'DELETE' && prevRow?.id === state.user.id) {
      await supabase.auth.signOut();
      showToast('您的账号已被管理员移除', 'error');
      return;
    }

    if ((eventType === 'UPDATE' || eventType === 'INSERT') && nextRow?.id === state.user.id) {
      if (nextRow.status !== 'active') {
        await supabase.auth.signOut();
        showToast('您的账号已被管理员停用', 'error');
        return;
      }
      const becameAdmin = state.user.role !== 'admin' && nextRow.role === 'admin';
      const lostAdmin = state.user.role === 'admin' && nextRow.role !== 'admin';
      state.user = nextRow;
      updateAuthUI(nextRow);
      if (becameAdmin) {
        await fetchAdminMembers();
        showToast('您的账号权限已实时升级为管理员', 'success');
      } else if (lostAdmin) {
        state.membersMap.clear();
        state.members = [];
        showToast('您的管理员权限已被调整', 'info');
      }
    }
  }

  if (state.user?.role === 'admin') {
    if ((eventType === 'INSERT' || eventType === 'UPDATE') && nextRow?.id) {
      state.membersMap.set(nextRow.id, nextRow);
      syncMembersArrayAndRender();
    } else if (eventType === 'DELETE' && prevRow?.id) {
      state.membersMap.delete(prevRow.id);
      syncMembersArrayAndRender();
    }
  }
}

// ============================================================================
// UI Notifications & Modal Helpers
// ============================================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast-item toast-${type}`;

  let iconClass = 'fa-circle-info';
  let iconColor = '#38bdf8';
  if (type === 'success') {
    iconClass = 'fa-circle-check';
    iconColor = '#34d399';
  } else if (type === 'error') {
    iconClass = 'fa-circle-exclamation';
    iconColor = '#fb7185';
  }

  toast.innerHTML = `
    <i class="fa-solid ${iconClass}" style="color:${iconColor};font-size:16px;"></i>
    <span>${escapeHtml(message)}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(8px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3400);
}

function handleBackdropClick(event, modalId) {
  if (event.target && event.target.id === modalId) {
    document.getElementById(modalId).classList.add('hidden');
  }
}

function renderAvatarElement(el, user) {
  if (!el) return;
  const displayName = user?.name || user?.email?.split('@')[0] || 'Y';
  const initial = displayName.charAt(0).toUpperCase();
  const avatarUrl = (user?.avatar_url || '').trim();

  if (avatarUrl && /^https?:\/\//i.test(avatarUrl)) {
    el.innerHTML = '';
    const img = document.createElement('img');
    img.src = avatarUrl;
    img.alt = displayName;
    img.referrerPolicy = 'no-referrer';
    img.onerror = () => {
      el.textContent = initial;
    };
    el.appendChild(img);
  } else {
    el.textContent = initial;
  }
}

function applyUserPreferences(profile) {
  if (!profile || state.appliedUserPrefForId === profile.id) return;
  state.appliedUserPrefForId = profile.id;

  const prefFilter = profile.preferences?.defaultPeopleFilter;
  if (prefFilter && ['all', 'founder', 'professor', 'student'].includes(prefFilter)) {
    const targetBtn = Array.from(document.querySelectorAll('.filter-tab')).find((btn) =>
      (btn.getAttribute('onclick') || '').includes(`'${prefFilter}'`)
    );
    if (targetBtn) {
      filterPeople(prefFilter, targetBtn);
    }
  }
}

// ============================================================================
// Authentication: Email Login, Registration & Logout (Supabase Auth)
// ============================================================================
function updateAuthUI(user) {
  const loggedOut = document.getElementById('auth-logged-out');
  const loggedIn = document.getElementById('auth-logged-in');
  const mobileLoggedOut = document.getElementById('mobile-auth-logged-out');
  const mobileLoggedIn = document.getElementById('mobile-auth-logged-in');
  const heroLoggedOut = document.getElementById('hero-cta-logged-out');
  const heroLoggedIn = document.getElementById('hero-cta-logged-in');
  const navAdminLink = document.getElementById('nav-admin-link');
  const mobileAdminLink = document.getElementById('mobile-admin-link');
  const adminPanel = document.getElementById('admin-panel');

  if (user) {
    loggedOut.classList.add('hidden');
    loggedIn.classList.remove('hidden');
    mobileLoggedOut.classList.add('hidden');
    mobileLoggedIn.classList.remove('hidden');
    heroLoggedOut.classList.add('hidden');
    heroLoggedIn.classList.remove('hidden');

    const displayName = user.name || user.email.split('@')[0];

    renderAvatarElement(document.getElementById('user-avatar-initial'), user);
    document.getElementById('user-display-name').textContent = displayName;
    document.getElementById('mobile-user-name').textContent = `${displayName} · 个人中心`;
    document.getElementById('hero-welcome-btn-text').textContent = `${displayName} · 个人社团名片`;

    const roleChip = document.getElementById('user-role-text');
    if (user.role === 'admin') {
      roleChip.textContent = '管理员';
      roleChip.className = 'user-role-chip admin';
      navAdminLink.classList.remove('hidden');
      mobileAdminLink.classList.remove('hidden');
      adminPanel.classList.remove('hidden');
    } else {
      roleChip.textContent = '研讨成员';
      roleChip.className = 'user-role-chip';
      navAdminLink.classList.add('hidden');
      mobileAdminLink.classList.add('hidden');
      adminPanel.classList.add('hidden');
    }
  } else {
    loggedOut.classList.remove('hidden');
    loggedIn.classList.add('hidden');
    mobileLoggedOut.classList.remove('hidden');
    mobileLoggedIn.classList.add('hidden');
    heroLoggedOut.classList.remove('hidden');
    heroLoggedIn.classList.add('hidden');
    navAdminLink.classList.add('hidden');
    mobileAdminLink.classList.add('hidden');
    adminPanel.classList.add('hidden');
  }
}

function setAuthError(msg) {
  const box = document.getElementById('auth-error-box');
  if (!box) return;
  if (!msg) {
    box.textContent = '';
    box.classList.add('hidden');
  } else {
    box.textContent = msg;
    box.classList.remove('hidden');
  }
}

function openAuthModal(mode = 'login') {
  switchAuthTab(mode);
  document.getElementById('auth-modal').classList.remove('hidden');
  setTimeout(() => {
    const firstInput = document.getElementById(mode === 'register' ? 'reg-email' : 'login-email');
    if (firstInput) firstInput.focus();
  }, 60);
}

function closeAuthModal() {
  document.getElementById('auth-modal').classList.add('hidden');
  setAuthError('');
}

function switchAuthTab(mode) {
  state.authMode = mode;
  setAuthError('');

  const tabLogin = document.getElementById('tab-login');
  const tabRegister = document.getElementById('tab-register');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  if (mode === 'register') {
    tabRegister.classList.add('active');
    tabLogin.classList.remove('active');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  } else {
    tabLogin.classList.add('active');
    tabRegister.classList.remove('active');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
  }
}

function togglePasswordVisibility(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  if (input.type === 'password') {
    input.type = 'text';
    btn.textContent = '隐藏';
  } else {
    input.type = 'password';
    btn.textContent = '显示';
  }
}

function mapSupabaseAuthError(err) {
  const msg = (err?.message || '').toLowerCase();
  if (msg.includes('invalid login credentials')) return '邮箱或密码错误，请核对后重试';
  if (msg.includes('email not confirmed')) return '该邮箱尚未完成验证，请先查收验证邮件并点击确认链接';
  if (msg.includes('user already registered')) return '该邮箱已注册社团账号，请直接登录';
  if (msg.includes('password should be at least')) return '密码长度至少需要 6 位字符';
  if (msg.includes('rate limit') || msg.includes('too many requests')) return '请求过于频繁，请稍候片刻再试';
  return err?.message || '操作失败，请稍后重试';
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  setAuthError('');

  if (!supabase) {
    setAuthError('尚未配置 Supabase，请先在 static/supabase-config.js 中填入项目配置');
    return;
  }

  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;
  const submitBtn = document.getElementById('login-submit-btn');
  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  if (!email || !password) {
    setAuthError('请输入电子邮箱和登录密码');
    return;
  }
  if (!emailPattern.test(email)) {
    setAuthError('邮箱格式不正确，请使用有效电子邮箱登录');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = '正在登录...';

  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthError(mapSupabaseAuthError(error));
      return;
    }

    const profile = await fetchUserProfileWithRetry(data.user.id);
    if (!profile || profile.status !== 'active') {
      await supabase.auth.signOut();
      setAuthError('该账号已被停用或移除，请联系社团管理员');
      return;
    }

    document.getElementById('login-form').reset();
    closeAuthModal();
    showToast(`欢迎回来，${profile.name}！`, 'success');
  } catch (err) {
    setAuthError('网络连接异常，请检查网络或 Supabase 配置后重试');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '立即登录';
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  setAuthError('');

  if (!supabase) {
    setAuthError('尚未配置 Supabase，请先在 static/supabase-config.js 中填入项目配置');
    return;
  }

  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const name = document.getElementById('reg-name').value.trim();
  const affiliation = document.getElementById('reg-affiliation').value;
  const academic_interest = document.getElementById('reg-interest').value.trim() || '线性代数与学术研讨';
  const password = document.getElementById('reg-password').value;
  const confirm_password = document.getElementById('reg-confirm-password').value;
  const submitBtn = document.getElementById('register-submit-btn');

  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailPattern.test(email)) {
    setAuthError('请输入格式正确的电子邮箱地址（如 user@example.com）');
    return;
  }
  if (!name) {
    setAuthError('请填写您的姓名或学术代号');
    return;
  }
  if (name.length > 40) {
    setAuthError('姓名或代号长度不能超过 40 个字符');
    return;
  }
  if (password.length < 6) {
    setAuthError('密码长度至少需要 6 位字符');
    return;
  }
  if (password !== confirm_password) {
    setAuthError('两次输入的密码不一致，请重新确认');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = '正在创建云端账号...';

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: {
          name,
          affiliation,
          academic_interest
        }
      }
    });

    if (error) {
      setAuthError(mapSupabaseAuthError(error));
      return;
    }

    // Supabase returns empty identities array if the email is already registered (when anti-enumeration is on)
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      setAuthError('该邮箱已注册社团账号，请直接登录');
      return;
    }

    document.getElementById('register-form').reset();
    closeAuthModal();

    if (data?.session) {
      showToast(`注册成功！欢迎 ${name} 加入 Y性代数·不止Y数！`, 'success');
    } else {
      showToast('注册成功！请查收确认邮件，点击验证链接后即可登录。', 'info');
    }
  } catch (err) {
    setAuthError('网络连接异常，请稍后重试');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '完成邮箱注册并加入社团';
  }
}

async function handleLogout() {
  closeProfileModal();
  closeAddMemberModal();

  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      // Force local cleanup even if network drops
    }
  }

  state.session = null;
  state.user = null;
  state.rsvpSeminarIds.clear();
  state.membersMap.clear();
  state.members = [];
  state.appliedUserPrefForId = null;
  updateAuthUI(null);
  renderSeminarsFromMap();

  if (window.location.hash === '#admin-panel') {
    history.replaceState(null, '', window.location.pathname);
  }
  showToast('您已安全退出登录', 'info');
}

function openAdminLoginShortcut() {
  if (state.user && state.user.role === 'admin') {
    const panel = document.getElementById('admin-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  openAuthModal('login');
  setTimeout(() => {
    const emailInput = document.getElementById('login-email');
    if (emailInput) emailInput.focus();
  }, 80);
}

// ============================================================================
// User Profile Modal (Cloud Profiles + Preferences + Password Update)
// ============================================================================
function openProfileModal() {
  if (!state.user) {
    openAuthModal('login');
    return;
  }
  const u = state.user;
  renderAvatarElement(document.getElementById('profile-modal-avatar'), u);
  document.getElementById('profile-modal-title').textContent = `${u.name} 的社团名片`;
  document.getElementById('profile-modal-email').textContent = `${u.email} · ${u.role === 'admin' ? '信息库管理员' : '认证研讨成员'}`;

  document.getElementById('prof-name').value = u.name || '';
  document.getElementById('prof-affiliation').value = u.affiliation || '';
  document.getElementById('prof-interest').value = u.academic_interest || '';
  document.getElementById('prof-avatar-url').value = u.avatar_url || '';
  document.getElementById('prof-pref-filter').value = u.preferences?.defaultPeopleFilter || 'all';
  document.getElementById('prof-pref-reminder').checked = u.preferences?.seminarReminder !== false;
  document.getElementById('prof-bio').value = u.bio || '';
  document.getElementById('prof-cur-pwd').value = '';
  document.getElementById('prof-new-pwd').value = '';

  document.getElementById('profile-modal').classList.remove('hidden');
}

function closeProfileModal() {
  document.getElementById('profile-modal').classList.add('hidden');
}

async function handleProfileUpdate(e) {
  e.preventDefault();
  if (!state.user || !supabase) return;

  const name = (document.getElementById('prof-name').value || state.user.name).trim();
  const affiliation = document.getElementById('prof-affiliation').value.trim();
  const academic_interest = document.getElementById('prof-interest').value.trim();
  const avatar_url = document.getElementById('prof-avatar-url').value.trim();
  const defaultPeopleFilter = document.getElementById('prof-pref-filter').value || 'all';
  const seminarReminder = Boolean(document.getElementById('prof-pref-reminder').checked);
  const bio = document.getElementById('prof-bio').value.trim();
  const current_password = document.getElementById('prof-cur-pwd').value;
  const new_password = document.getElementById('prof-new-pwd').value;

  if (!name || name.length > 40) {
    showToast('姓名/代号不能为空且不超过 40 个字符', 'error');
    return;
  }
  if (avatar_url && !/^https?:\/\//i.test(avatar_url)) {
    showToast('头像链接需以 http:// 或 https:// 开头', 'error');
    return;
  }

  try {
    if (new_password) {
      if (new_password.length < 6) {
        showToast('新密码长度至少需要 6 位字符', 'error');
        return;
      }
      if (!current_password) {
        showToast('修改密码前请先输入当前密码进行验证', 'error');
        return;
      }
      const verifier = createEphemeralClient();
      const { error: verifyErr } = await verifier.auth.signInWithPassword({
        email: state.user.email,
        password: current_password
      });
      if (verifyErr) {
        showToast('当前密码验证不正确，无法修改密码', 'error');
        return;
      }
      const { error: pwdErr } = await supabase.auth.updateUser({ password: new_password });
      if (pwdErr) {
        showToast(mapSupabaseAuthError(pwdErr), 'error');
        return;
      }
    }

    const nextPreferences = {
      ...(state.user.preferences || {}),
      defaultPeopleFilter,
      seminarReminder
    };

    const { data, error } = await supabase
      .from('profiles')
      .update({
        name,
        affiliation,
        academic_interest,
        avatar_url,
        bio,
        preferences: nextPreferences
      })
      .eq('id', state.user.id)
      .select('*')
      .single();

    if (error) {
      showToast(error.message || '保存资料失败', 'error');
      return;
    }

    state.user = data;
    state.appliedUserPrefForId = null;
    updateAuthUI(data);
    applyUserPreferences(data);
    closeProfileModal();
    showToast('个人资料与偏好已同步至云端', 'success');

    if (data.role === 'admin') {
      state.membersMap.set(data.id, data);
      syncMembersArrayAndRender();
    }
  } catch (err) {
    showToast('网络请求异常，请稍后再试', 'error');
  }
}

// ============================================================================
// Mobile Menu, People Filter, Literature Toggle & Poster Lightbox
// ============================================================================
function toggleMobileMenu() {
  document.getElementById('mobile-nav').classList.toggle('hidden');
}

function closeMobileMenu() {
  document.getElementById('mobile-nav').classList.add('hidden');
}

function filterPeople(group, btn) {
  document.querySelectorAll('.filter-tab').forEach((b) => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  document.querySelectorAll('.person-card').forEach((card) => {
    if (group === 'all' || card.dataset.group === group) {
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });
}

function toggleMoreLiterature() {
  const moreGrid = document.getElementById('lit-more-grid');
  const btn = document.getElementById('toggle-lit-btn');
  const isHidden = moreGrid.classList.toggle('hidden');
  btn.innerHTML = isHidden
    ? '<span>展开全部人物志</span> <i class="fa-solid fa-chevron-down"></i>'
    : '<span>收起部分人物志</span> <i class="fa-solid fa-chevron-up"></i>';
}

function openPosterModal() {
  document.getElementById('poster-modal').classList.remove('hidden');
}

function closePosterModal() {
  document.getElementById('poster-modal').classList.add('hidden');
}

// ============================================================================
// Cloud Stats & Seminars (Supabase PostgreSQL + Realtime RSVP Sync)
// ============================================================================
async function fetchStats() {
  if (!supabase) return;
  try {
    const { data, error } = await supabase.rpc('get_club_stats');
    if (!error && data && typeof data.total_users === 'number') {
      const elTotal = document.getElementById('stat-total-users');
      if (elTotal) elTotal.textContent = `${data.total_users}`;
    }
  } catch (err) {
    // Keep existing stat text on transient failure
  }
}

async function fetchSeminars() {
  if (!supabase) return;
  try {
    const { data: seminarRows, error: semErr } = await supabase
      .from('seminars')
      .select('*')
      .order('id', { ascending: true });

    if (semErr) {
      renderSeminarsError('研讨排期加载失败，请确认已执行 supabase_setup.sql 并刷新重试。');
      return;
    }

    state.seminarsMap.clear();
    (seminarRows || []).forEach((row) => {
      state.seminarsMap.set(Number(row.id), row);
    });

    state.rsvpSeminarIds.clear();
    if (state.user) {
      const { data: myRsvps, error: rsvpErr } = await supabase
        .from('seminar_rsvps')
        .select('seminar_id')
        .eq('user_id', state.user.id);

      if (!rsvpErr && Array.isArray(myRsvps)) {
        myRsvps.forEach((r) => state.rsvpSeminarIds.add(Number(r.seminar_id)));
      }
    }

    renderSeminarsFromMap();
  } catch (err) {
    renderSeminarsError('网络连接异常，暂时无法拉取云端研讨排期。');
  }
}

function renderSeminarsError(message) {
  const container = document.getElementById('seminars-container');
  if (!container) return;
  container.innerHTML = `<div class="card" style="text-align:center;color:var(--text-muted);">${escapeHtml(message)}</div>`;
}

function renderSeminarsFromMap() {
  const seminars = Array.from(state.seminarsMap.values())
    .sort((a, b) => Number(a.id) - Number(b.id))
    .map((s) => ({
      ...s,
      rsvp_count: Number(s.rsvp_count || 0),
      is_rsvped: state.rsvpSeminarIds.has(Number(s.id))
    }));
  renderSeminars(seminars);
}

function renderSeminars(seminars) {
  const container = document.getElementById('seminars-container');
  if (!container) return;

  if (!seminars.length) {
    container.innerHTML = '<div class="card" style="text-align:center;color:var(--text-muted);">近期研讨排期整理中...</div>';
    return;
  }

  container.innerHTML = seminars.map((s) => {
    const tagsHtml = (s.tags || '')
      .split(',')
      .filter(Boolean)
      .map((t) => `<span class="mini-tag">${escapeHtml(t.trim())}</span>`)
      .join('');

    const booked = Boolean(s.is_rsvped);
    const pending = state.pendingRsvpIds.has(Number(s.id));
    const btnClass = booked ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
    const btnIcon = booked ? 'fa-check' : 'fa-calendar-plus';
    const btnText = booked ? `已预约 (${s.rsvp_count || 1})` : `预约席位${s.rsvp_count ? ` (${s.rsvp_count})` : ''}`;

    return `
      <div class="seminar-item">
        <div style="max-width:620px;">
          <div class="seminar-meta">
            <span class="seminar-time font-mono"><i class="fa-regular fa-clock"></i> ${escapeHtml(s.date)}</span>
            <span class="seminar-loc"><i class="fa-solid fa-location-dot"></i> ${escapeHtml(s.location)}</span>
          </div>
          <h3 class="seminar-title">${escapeHtml(s.title)}</h3>
          <p class="seminar-desc">${escapeHtml(s.description)}</p>
          <div class="seminar-footer">
            <span class="seminar-speaker">主讲领读：${escapeHtml(s.speaker)}</span>
            ${tagsHtml}
          </div>
        </div>
        <div style="flex-shrink:0;">
          <button type="button" onclick="toggleSeminarRsvp(${Number(s.id)})" class="${btnClass}" ${pending ? 'disabled' : ''}>
            <i class="fa-solid ${btnIcon}"></i>
            <span>${btnText}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function toggleSeminarRsvp(seminarId) {
  const id = Number(seminarId);
  if (!supabase) {
    showToast('请先完成 Supabase 配置后再预约席位', 'info');
    return;
  }
  if (!state.user) {
    showToast('请先登录或通过邮箱注册账号后再预约研讨席位', 'info');
    openAuthModal('login');
    return;
  }
  if (state.pendingRsvpIds.has(id)) return;

  const seminar = state.seminarsMap.get(id);
  if (!seminar) {
    showToast('未找到该场学术研讨', 'error');
    return;
  }

  state.pendingRsvpIds.add(id);
  renderSeminarsFromMap();

  try {
    const alreadyBooked = state.rsvpSeminarIds.has(id);
    if (alreadyBooked) {
      const { error } = await supabase
        .from('seminar_rsvps')
        .delete()
        .eq('seminar_id', id)
        .eq('user_id', state.user.id);

      if (error) {
        showToast(error.message || '取消预约失败', 'error');
        return;
      }
      state.rsvpSeminarIds.delete(id);
      showToast(`已取消预约：${seminar.title}`, 'info');
    } else {
      const { error } = await supabase
        .from('seminar_rsvps')
        .insert({ seminar_id: id, user_id: state.user.id });

      // 23505 = unique_violation (already reserved from another device)
      if (error && error.code !== '23505') {
        showToast(error.message || '预约失败', 'error');
        return;
      }
      state.rsvpSeminarIds.add(id);
      showToast(`预约成功！已为您 (${state.user.email}) 保留席位`, 'success');
    }

    // Re-read authoritative seminar row so count is exact even if realtime lags
    const { data: refreshed } = await supabase
      .from('seminars')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (refreshed) {
      state.seminarsMap.set(id, refreshed);
    }
  } catch (err) {
    showToast('网络请求失败，请稍后重试', 'error');
  } finally {
    state.pendingRsvpIds.delete(id);
    renderSeminarsFromMap();
  }
}

// ============================================================================
// Admin Member Management (RLS-Protected Supabase Cloud Console)
// ============================================================================
async function fetchAdminMembers() {
  if (!supabase || !state.user || state.user.role !== 'admin') return;

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      showToast('读取云端成员信息库失败：' + error.message, 'error');
      return;
    }

    state.membersMap.clear();
    (data || []).forEach((m) => state.membersMap.set(m.id, m));
    syncMembersArrayAndRender();
  } catch (err) {
    showToast('读取云端成员信息库失败', 'error');
  }
}

function syncMembersArrayAndRender() {
  state.members = Array.from(state.membersMap.values()).sort((a, b) =>
    String(b.created_at || '').localeCompare(String(a.created_at || ''))
  );
  filterMembersTable();
}

function formatTimestamp(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function renderMembersTable(members) {
  const tbody = document.getElementById('members-table-body');
  const footer = document.getElementById('members-count-footer');
  if (!tbody) return;

  if (!members.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="7" style="text-align:center;padding:32px;color:var(--text-muted);">未检索到匹配的成员记录</td>
      </tr>
    `;
    footer.textContent = '共 0 条匹配记录';
    return;
  }

  tbody.innerHTML = members.map((m) => {
    const isAdmin = m.role === 'admin';
    const isCurrent = state.user && state.user.id === m.id;
    const isActive = m.status === 'active';
    const shortId = String(m.id || '').slice(0, 8);
    const safeId = escapeHtml(m.id);

    return `
      <tr>
        <td>
          <div style="font-weight:700;color:#ffffff;">
            ${escapeHtml(m.name)}
            ${isCurrent ? '<span class="mini-tag font-mono" style="margin-left:6px;color:var(--accent-cyan-light);">当前账号</span>' : ''}
          </div>
          <div style="font-size:12px;color:var(--text-muted);">#${escapeHtml(shortId)} · ${escapeHtml(m.affiliation || '社团成员')}</div>
        </td>
        <td class="font-mono" style="font-size:12.5px;color:#bae6fd;">${escapeHtml(m.email)}</td>
        <td>
          <span class="user-role-chip ${isAdmin ? 'admin' : ''}">
            ${isAdmin ? '管理员' : '研讨成员'}
          </span>
        </td>
        <td style="font-size:12.5px;color:var(--text-secondary);max-width:220px;">${escapeHtml(m.academic_interest || '-')}</td>
        <td style="font-size:12.5px;color:${isActive ? '#34d399' : '#94a3b8'};">
          ${isActive ? '● 正常' : '○ 已停用'}
        </td>
        <td class="font-mono" style="font-size:12px;color:var(--text-muted);white-space:nowrap;">${escapeHtml(formatTimestamp(m.created_at))}</td>
        <td style="text-align:right;white-space:nowrap;">
          ${!isCurrent ? `
            <div class="action-btn-group">
              <button type="button" class="table-btn" data-member-id="${safeId}" onclick="toggleMemberRole(this.dataset.memberId, '${isAdmin ? 'member' : 'admin'}')">
                ${isAdmin ? '设为成员' : '设为管理员'}
              </button>
              <button type="button" class="table-btn" data-member-id="${safeId}" onclick="toggleMemberStatus(this.dataset.memberId, '${isActive ? 'inactive' : 'active'}')">
                ${isActive ? '停用' : '启用'}
              </button>
              <button type="button" class="table-btn danger" data-member-id="${safeId}" data-member-name="${escapeHtml(m.name)}" onclick="removeMember(this.dataset.memberId, this.dataset.memberName)">
                移除
              </button>
            </div>
          ` : '<span style="font-size:12px;color:var(--text-muted);">当前登录中</span>'}
        </td>
      </tr>
    `;
  }).join('');

  footer.innerHTML = `
    <span>当前展示 <strong>${members.length}</strong> / 总计 <strong>${state.members.length}</strong> 位成员</span>
    <span class="font-mono">云端实时同步：${new Date().toLocaleTimeString()}</span>
  `;
}

function filterMembersTable() {
  const query = (document.getElementById('member-search-input')?.value || '').toLowerCase().trim();
  const roleFilter = document.getElementById('member-filter-role')?.value || 'all';

  const filtered = state.members.filter((m) => {
    const matchQuery = !query ||
      (m.email && m.email.toLowerCase().includes(query)) ||
      (m.name && m.name.toLowerCase().includes(query)) ||
      (m.affiliation && m.affiliation.toLowerCase().includes(query)) ||
      (m.academic_interest && m.academic_interest.toLowerCase().includes(query));
    const matchRole = roleFilter === 'all' || m.role === roleFilter;
    return matchQuery && matchRole;
  });

  renderMembersTable(filtered);
}

function openAddMemberModal() {
  document.getElementById('add-member-modal').classList.remove('hidden');
}

function closeAddMemberModal() {
  document.getElementById('add-member-modal').classList.add('hidden');
}

async function handleAdminAddMember(e) {
  e.preventDefault();
  if (!supabase || !state.user || state.user.role !== 'admin') {
    showToast('权限不足：需要信息库管理员权限', 'error');
    return;
  }

  const email = document.getElementById('new-member-email').value.trim().toLowerCase();
  const rawName = document.getElementById('new-member-name').value.trim();
  const role = document.getElementById('new-member-role').value === 'admin' ? 'admin' : 'member';
  const affiliation = document.getElementById('new-member-affiliation').value.trim() || '艳系数学类学院';
  const academic_interest = document.getElementById('new-member-interest').value.trim() || '线性代数与学术研讨';
  const password = document.getElementById('new-member-pwd').value || 'Member@2026';

  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email || !emailPattern.test(email)) {
    showToast('添加失败：请输入有效的电子邮箱', 'error');
    return;
  }
  if (password.length < 6) {
    showToast('初始密码长度至少需要 6 位', 'error');
    return;
  }

  const name = rawName || email.split('@')[0];

  try {
    // Use an isolated ephemeral client so signUp never overwrites the admin's active session
    const ephemeral = createEphemeralClient();
    const { data, error } = await ephemeral.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: getAuthRedirectUrl(),
        data: {
          name,
          affiliation,
          academic_interest,
          bio: '社团学术研讨成员'
        }
      }
    });

    if (error) {
      showToast(mapSupabaseAuthError(error), 'error');
      return;
    }

    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      showToast('该邮箱成员已在信息库中', 'error');
      return;
    }

    if (role === 'admin' && data?.user?.id) {
      await supabase
        .from('profiles')
        .update({ role: 'admin' })
        .eq('id', data.user.id);
    }

    e.target.reset();
    document.getElementById('new-member-affiliation').value = '艳系数学类学院';
    document.getElementById('new-member-pwd').value = 'Member@2026';
    closeAddMemberModal();
    showToast(`成功录入成员：${name} (${email})`, 'success');
    await Promise.all([fetchAdminMembers(), fetchStats()]);
  } catch (err) {
    showToast('录入成员失败，请稍后重试', 'error');
  }
}

async function removeMember(id, name) {
  if (!supabase || !state.user || state.user.role !== 'admin') return;
  if (id === state.user.id) {
    showToast('无法移除当前登录的管理员自身账号', 'error');
    return;
  }
  if (!confirm(`确定要从社团信息库中移除成员「${name}」吗？移除后该账号将无法继续登录。`)) return;

  try {
    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', id);

    if (error) {
      showToast(error.message || '移除失败', 'error');
      return;
    }

    state.membersMap.delete(id);
    syncMembersArrayAndRender();
    fetchStats();
    showToast(`已从信息库移除成员：${name}`, 'success');
  } catch (err) {
    showToast('网络错误，移除失败', 'error');
  }
}

async function toggleMemberRole(id, newRole) {
  if (!supabase || !state.user || state.user.role !== 'admin') return;
  if (newRole !== 'admin' && newRole !== 'member') return;
  if (id === state.user.id && newRole !== 'admin') {
    showToast('不能取消当前登录账号自身的管理员权限', 'error');
    return;
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      showToast(error.message || '权限调整失败', 'error');
      return;
    }

    state.membersMap.set(data.id, data);
    syncMembersArrayAndRender();
    const label = newRole === 'admin' ? '管理员' : '研讨成员';
    showToast(`已更新成员权限为：${label}`, 'success');
  } catch (err) {
    showToast('网络错误，权限调整失败', 'error');
  }
}

async function toggleMemberStatus(id, newStatus) {
  if (!supabase || !state.user || state.user.role !== 'admin') return;
  if (newStatus !== 'active' && newStatus !== 'inactive') return;
  if (id === state.user.id && newStatus !== 'active') {
    showToast('不能停用当前登录的管理员账号', 'error');
    return;
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .update({ status: newStatus })
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      showToast(error.message || '状态更新失败', 'error');
      return;
    }

    state.membersMap.set(data.id, data);
    syncMembersArrayAndRender();
    fetchStats();
    showToast(`账号状态已更新为：${newStatus === 'active' ? '正常' : '已停用'}`, 'success');
  } catch (err) {
    showToast('网络错误，状态更新失败', 'error');
  }
}

function exportMembersCSV() {
  if (!state.members.length) {
    showToast('暂无可导出的成员数据', 'info');
    return;
  }

  let csv = '\uFEFFID,电子邮箱,成员姓名,角色权限,所属机构,研讨方向,账号状态,加入时间\n';
  state.members.forEach((m) => {
    const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    csv += [
      m.id,
      m.email,
      m.name,
      m.role,
      m.affiliation,
      m.academic_interest,
      m.status,
      formatTimestamp(m.created_at)
    ].map(esc).join(',') + '\n';
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Y性代数_成员信息库_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showToast('成员信息库 CSV 导出完成', 'success');
}

// ============================================================================
// Interactive 2D Linear Transformation Lab
// ============================================================================
function initLabCanvas() {
  const canvas = document.getElementById('lab-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  const pA = document.getElementById('param-a');
  const pB = document.getElementById('param-b');
  const pC = document.getElementById('param-c');
  const pD = document.getElementById('param-d');

  function renderLab() {
    const a = parseFloat(pA.value);
    const b = parseFloat(pB.value);
    const c = parseFloat(pC.value);
    const d = parseFloat(pD.value);

    document.getElementById('val-a').textContent = a.toFixed(1);
    document.getElementById('val-b').textContent = b.toFixed(1);
    document.getElementById('val-c').textContent = c.toFixed(1);
    document.getElementById('val-d').textContent = d.toFixed(1);

    const det = a * d - b * c;
    const tr = a + d;
    document.getElementById('lab-det').textContent = `${det.toFixed(2)} ${Math.abs(det) < 1e-6 ? '(不可逆)' : det > 0 ? '(保向)' : '(反向)'}`;
    document.getElementById('lab-trace').textContent = tr.toFixed(2);

    const disc = tr * tr - 4 * det;
    if (disc >= 0) {
      const l1 = (tr + Math.sqrt(disc)) / 2;
      const l2 = (tr - Math.sqrt(disc)) / 2;
      document.getElementById('lab-eigen').textContent = `${l1.toFixed(2)}, ${l2.toFixed(2)}`;
    } else {
      const real = (tr / 2).toFixed(2);
      const imag = (Math.sqrt(-disc) / 2).toFixed(2);
      document.getElementById('lab-eigen').textContent = `${real} ± ${imag}i`;
    }

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const scale = 68;

    ctx.clearRect(0, 0, w, h);

    // Base Cartesian axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    // Reference unit circle S^1
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.beginPath();
    ctx.arc(cx, cy, scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Transformed coordinate grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let u = -4; u <= 4; u++) {
      ctx.beginPath();
      ctx.moveTo(cx + (a * u + b * -4) * scale, cy - (c * u + d * -4) * scale);
      ctx.lineTo(cx + (a * u + b * 4) * scale, cy - (c * u + d * 4) * scale);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + (a * -4 + b * u) * scale, cy - (c * -4 + d * u) * scale);
      ctx.lineTo(cx + (a * 4 + b * u) * scale, cy - (c * 4 + d * u) * scale);
      ctx.stroke();
    }

    // Transformed unit circle -> Ellipse phi(S^1)
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
    ctx.fillStyle = 'rgba(6, 182, 212, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.05) {
      const ux = Math.cos(t);
      const uy = Math.sin(t);
      const px = cx + (a * ux + b * uy) * scale;
      const py = cy - (c * ux + d * uy) * scale;
      if (t === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Transformed basis vectors
    drawVector(ctx, cx, cy, cx + a * scale, cy - c * scale, '#f43f5e', `A·î (${a.toFixed(1)}, ${c.toFixed(1)})`);
    drawVector(ctx, cx, cy, cx + b * scale, cy - d * scale, '#10b981', `A·ĵ (${b.toFixed(1)}, ${d.toFixed(1)})`);
  }

  [pA, pB, pC, pD].forEach((el) => el.addEventListener('input', renderLab));
  renderLab();
}

function setLabPreset(a, b, c, d) {
  document.getElementById('param-a').value = a;
  document.getElementById('param-b').value = b;
  document.getElementById('param-c').value = c;
  document.getElementById('param-d').value = d;
  document.getElementById('param-a').dispatchEvent(new Event('input'));
}

function drawVector(ctx, fromX, fromY, toX, toY, color, label) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

  const headlen = 10;
  const angle = Math.atan2(dy, dx);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.5;

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6), toY - headlen * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6), toY - headlen * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '12px "Fira Code", monospace';
    ctx.fillStyle = color;
    ctx.fillText(label, toX + 8, toY - 6);
  }
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// ============================================================================
// Expose Handlers to Window for Inline HTML Attributes (ES Module Compatibility)
// ============================================================================
Object.assign(window, {
  handleBackdropClick,
  openAuthModal,
  closeAuthModal,
  switchAuthTab,
  togglePasswordVisibility,
  handleLoginSubmit,
  handleRegisterSubmit,
  handleLogout,
  openAdminLoginShortcut,
  openProfileModal,
  closeProfileModal,
  handleProfileUpdate,
  toggleMobileMenu,
  closeMobileMenu,
  filterPeople,
  toggleMoreLiterature,
  openPosterModal,
  closePosterModal,
  toggleSeminarRsvp,
  fetchAdminMembers,
  filterMembersTable,
  openAddMemberModal,
  closeAddMemberModal,
  handleAdminAddMember,
  removeMember,
  toggleMemberRole,
  toggleMemberStatus,
  exportMembersCSV,
  setLabPreset
});
