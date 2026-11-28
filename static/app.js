/**
 * Y性代数·不止Y数 — Official Portal Client Application
 * Features: Email Registration, Persistent Auth & Reliable Logout,
 * Profile Management, Seminar RSVP, Admin Member Console, Matrix Lab
 */

const TOKEN_STORAGE_KEY = 'y_auth_token';

const state = {
  token: localStorage.getItem(TOKEN_STORAGE_KEY) || null,
  user: null,
  members: [],
  seminars: [],
  authMode: 'login'
};

// ============================================================================
// Initialization & Global Shortcuts
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  initLabCanvas();
  fetchStats();
  checkAuth();

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAuthModal();
      closeProfileModal();
      closeAddMemberModal();
      closePosterModal();
    }
  });
});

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

function authHeaders(extra = {}) {
  const headers = { ...extra };
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }
  return headers;
}

function handleBackdropClick(event, modalId) {
  if (event.target && event.target.id === modalId) {
    document.getElementById(modalId).classList.add('hidden');
  }
}

// ============================================================================
// Authentication, Email Registration & Reliable Logout
// ============================================================================
async function checkAuth() {
  try {
    const res = await fetch('/api/me', {
      headers: authHeaders(),
      credentials: 'same-origin'
    });
    if (res.ok) {
      const data = await res.json();
      state.user = data.user;
      updateAuthUI(state.user);
      if (state.user.role === 'admin') {
        fetchAdminMembers();
      }
    } else {
      clearClientAuthState();
      updateAuthUI(null);
    }
  } catch (err) {
    clearClientAuthState();
    updateAuthUI(null);
  } finally {
    fetchSeminars();
  }
}

function clearClientAuthState() {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  state.token = null;
  state.user = null;
  state.members = [];
}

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
    const initial = displayName.charAt(0).toUpperCase();

    document.getElementById('user-avatar-initial').textContent = initial;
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

async function handleLoginSubmit(e) {
  e.preventDefault();
  setAuthError('');

  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;
  const submitBtn = document.getElementById('login-submit-btn');

  submitBtn.disabled = true;
  submitBtn.textContent = '正在登录...';

  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ email, password })
    });
    const data = await res.json();

    if (!res.ok) {
      setAuthError(data.error || '登录失败，请检查邮箱和密码');
      return;
    }

    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);

    document.getElementById('login-form').reset();
    updateAuthUI(state.user);
    closeAuthModal();
    showToast(data.message || '登录成功！', 'success');

    fetchSeminars();
    fetchStats();
    if (state.user.role === 'admin') {
      fetchAdminMembers();
    }
  } catch (err) {
    setAuthError('网络连接异常，请稍后重试');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '立即登录';
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  setAuthError('');

  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const name = document.getElementById('reg-name').value.trim();
  const affiliation = document.getElementById('reg-affiliation').value;
  const academic_interest = document.getElementById('reg-interest').value.trim();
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
  if (password.length < 6) {
    setAuthError('密码长度至少需要 6 位字符');
    return;
  }
  if (password !== confirm_password) {
    setAuthError('两次输入的密码不一致，请重新确认');
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = '正在创建账号...';

  try {
    const res = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        email,
        name,
        affiliation,
        academic_interest,
        password,
        confirm_password
      })
    });
    const data = await res.json();

    if (!res.ok) {
      setAuthError(data.error || '注册失败，请核对填写信息');
      return;
    }

    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);

    document.getElementById('register-form').reset();
    updateAuthUI(state.user);
    closeAuthModal();
    showToast(data.message || '注册成功，已自动登录！', 'success');

    fetchSeminars();
    fetchStats();
  } catch (err) {
    setAuthError('网络连接异常，请稍后重试');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = '完成邮箱注册并加入社团';
  }
}

async function handleLogout() {
  const tokenToRevoke = state.token;

  // Immediately clear client state & UI so logout feels instant and never gets stuck
  clearClientAuthState();
  closeProfileModal();
  closeAddMemberModal();
  updateAuthUI(null);

  try {
    await fetch('/api/logout', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(tokenToRevoke ? { 'Authorization': `Bearer ${tokenToRevoke}` } : {})
      },
      credentials: 'same-origin',
      body: JSON.stringify({ token: tokenToRevoke || '' })
    });
  } catch (err) {
    // Server revocation best-effort; local token & UI are already cleared
  }

  fetchSeminars();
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
  const emailInput = document.getElementById('login-email');
  if (emailInput && !emailInput.value) {
    emailInput.value = 'admin@yxingdaishu.org';
  }
  setTimeout(() => {
    const pwd = document.getElementById('login-password');
    if (pwd) pwd.focus();
  }, 80);
}

// ============================================================================
// User Profile Modal
// ============================================================================
function openProfileModal() {
  if (!state.user) {
    openAuthModal('login');
    return;
  }
  const u = state.user;
  document.getElementById('profile-modal-avatar').textContent = (u.name || u.email).charAt(0).toUpperCase();
  document.getElementById('profile-modal-title').textContent = `${u.name} 的社团名片`;
  document.getElementById('profile-modal-email').textContent = `${u.email} · ${u.role === 'admin' ? '信息库管理员' : '认证研讨成员'}`;

  document.getElementById('prof-name').value = u.name || '';
  document.getElementById('prof-affiliation').value = u.affiliation || '';
  document.getElementById('prof-interest').value = u.academic_interest || '';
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
  if (!state.user) return;

  const payload = {
    name: document.getElementById('prof-name').value.trim(),
    affiliation: document.getElementById('prof-affiliation').value.trim(),
    academic_interest: document.getElementById('prof-interest').value.trim(),
    bio: document.getElementById('prof-bio').value.trim(),
    current_password: document.getElementById('prof-cur-pwd').value,
    new_password: document.getElementById('prof-new-pwd').value
  };

  try {
    const res = await fetch('/api/profile/update', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'same-origin',
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '保存失败', 'error');
      return;
    }

    state.user = data.user;
    updateAuthUI(state.user);
    closeProfileModal();
    showToast(data.message || '个人资料已更新', 'success');

    if (state.user.role === 'admin') {
      fetchAdminMembers();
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
  document.querySelectorAll('.filter-tab').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');

  document.querySelectorAll('.person-card').forEach(card => {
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
// Stats & Seminars (with Real RSVP Toggle)
// ============================================================================
async function fetchStats() {
  try {
    const res = await fetch('/api/stats');
    if (res.ok) {
      const data = await res.json();
      const elTotal = document.getElementById('stat-total-users');
      if (elTotal) elTotal.textContent = `${data.total_users}`;
    }
  } catch (err) {
    // ignore
  }
}

async function fetchSeminars() {
  try {
    const res = await fetch('/api/seminars', {
      headers: authHeaders(),
      credentials: 'same-origin'
    });
    if (res.ok) {
      const data = await res.json();
      state.seminars = data.seminars || [];
      renderSeminars(state.seminars);
    }
  } catch (err) {
    // ignore
  }
}

function renderSeminars(seminars) {
  const container = document.getElementById('seminars-container');
  if (!container) return;

  if (!seminars.length) {
    container.innerHTML = '<div class="card" style="text-align:center;color:var(--text-muted);">近期研讨排期整理中...</div>';
    return;
  }

  container.innerHTML = seminars.map(s => {
    const tagsHtml = (s.tags || '')
      .split(',')
      .filter(Boolean)
      .map(t => `<span class="mini-tag">${escapeHtml(t.trim())}</span>`)
      .join('');

    const booked = Boolean(s.is_rsvped);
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
          <button type="button" onclick="toggleSeminarRsvp(${s.id})" class="${btnClass}">
            <i class="fa-solid ${btnIcon}"></i>
            <span>${btnText}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');
}

async function toggleSeminarRsvp(seminarId) {
  if (!state.user) {
    showToast('请先登录或通过邮箱注册账号后再预约研讨席位', 'info');
    openAuthModal('login');
    return;
  }

  try {
    const res = await fetch('/api/seminars/rsvp', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'same-origin',
      body: JSON.stringify({ seminar_id: seminarId })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '操作失败', 'error');
      return;
    }
    showToast(data.message, data.action === 'booked' ? 'success' : 'info');
    fetchSeminars();
  } catch (err) {
    showToast('网络请求失败，请稍后重试', 'error');
  }
}

// ============================================================================
// Admin Member Management
// ============================================================================
async function fetchAdminMembers() {
  if (!state.user || state.user.role !== 'admin') return;

  try {
    const res = await fetch('/api/admin/members', {
      headers: authHeaders(),
      credentials: 'same-origin'
    });
    if (res.ok) {
      const data = await res.json();
      state.members = data.members || [];
      filterMembersTable();
    }
  } catch (err) {
    showToast('读取成员信息库失败', 'error');
  }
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

  tbody.innerHTML = members.map(m => {
    const isAdmin = m.role === 'admin';
    const isCurrent = state.user && state.user.id === m.id;
    const isActive = m.status === 'active';

    return `
      <tr>
        <td>
          <div style="font-weight:700;color:#ffffff;">
            ${escapeHtml(m.name)}
            ${isCurrent ? '<span class="mini-tag font-mono" style="margin-left:6px;color:var(--accent-cyan-light);">当前账号</span>' : ''}
          </div>
          <div style="font-size:12px;color:var(--text-muted);">#${m.id} · ${escapeHtml(m.affiliation || '社团成员')}</div>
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
        <td class="font-mono" style="font-size:12px;color:var(--text-muted);white-space:nowrap;">${escapeHtml(m.created_at || '-')}</td>
        <td style="text-align:right;white-space:nowrap;">
          ${!isCurrent ? `
            <div class="action-btn-group">
              <button type="button" class="table-btn" onclick="toggleMemberRole(${m.id}, '${isAdmin ? 'member' : 'admin'}')">
                ${isAdmin ? '设为成员' : '设为管理员'}
              </button>
              <button type="button" class="table-btn" onclick="toggleMemberStatus(${m.id}, '${isActive ? 'inactive' : 'active'}')">
                ${isActive ? '停用' : '启用'}
              </button>
              <button type="button" class="table-btn danger" data-member-name="${escapeHtml(m.name)}" onclick="removeMember(${m.id}, this.dataset.memberName)">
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
    <span class="font-mono">同步时间：${new Date().toLocaleTimeString()}</span>
  `;
}

function filterMembersTable() {
  const query = (document.getElementById('member-search-input')?.value || '').toLowerCase().trim();
  const roleFilter = document.getElementById('member-filter-role')?.value || 'all';

  const filtered = state.members.filter(m => {
    const matchQuery = !query ||
      m.email.toLowerCase().includes(query) ||
      m.name.toLowerCase().includes(query) ||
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
  const email = document.getElementById('new-member-email').value.trim().toLowerCase();
  const name = document.getElementById('new-member-name').value.trim();
  const role = document.getElementById('new-member-role').value;
  const affiliation = document.getElementById('new-member-affiliation').value.trim();
  const academic_interest = document.getElementById('new-member-interest').value.trim();
  const password = document.getElementById('new-member-pwd').value;

  try {
    const res = await fetch('/api/admin/members/add', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'same-origin',
      body: JSON.stringify({ email, name, role, affiliation, academic_interest, password })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '录入失败', 'error');
      return;
    }

    e.target.reset();
    document.getElementById('new-member-affiliation').value = '艳系数学类学院';
    document.getElementById('new-member-pwd').value = 'Member@2026';
    closeAddMemberModal();
    showToast(data.message || '成员已录入', 'success');
    fetchAdminMembers();
    fetchStats();
  } catch (err) {
    showToast('网络请求异常', 'error');
  }
}

async function removeMember(id, name) {
  if (!confirm(`确定要从社团信息库中移除成员「${name}」吗？`)) return;

  try {
    const res = await fetch('/api/admin/members/remove', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'same-origin',
      body: JSON.stringify({ id })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '移除失败', 'error');
      return;
    }
    showToast(data.message, 'success');
    fetchAdminMembers();
    fetchStats();
  } catch (err) {
    showToast('网络错误', 'error');
  }
}

async function toggleMemberRole(id, newRole) {
  try {
    const res = await fetch('/api/admin/members/toggle-role', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'same-origin',
      body: JSON.stringify({ id, role: newRole })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '权限调整失败', 'error');
      return;
    }
    showToast(data.message, 'success');
    fetchAdminMembers();
  } catch (err) {
    showToast('网络错误', 'error');
  }
}

async function toggleMemberStatus(id, newStatus) {
  try {
    const res = await fetch('/api/admin/members/toggle-status', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      credentials: 'same-origin',
      body: JSON.stringify({ id, status: newStatus })
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || '状态更新失败', 'error');
      return;
    }
    showToast(data.message, 'success');
    fetchAdminMembers();
    fetchStats();
  } catch (err) {
    showToast('网络错误', 'error');
  }
}

function exportMembersCSV() {
  if (!state.members.length) {
    showToast('暂无可导出的成员数据', 'info');
    return;
  }

  let csv = '\uFEFFID,电子邮箱,成员姓名,角色权限,所属机构,研讨方向,账号状态,加入时间\n';
  state.members.forEach(m => {
    const esc = (v) => `"${String(v || '').replace(/"/g, '""')}"`;
    csv += [m.id, m.email, m.name, m.role, m.affiliation, m.academic_interest, m.status, m.created_at].map(esc).join(',') + '\n';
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

  [pA, pB, pC, pD].forEach(el => el.addEventListener('input', renderLab));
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
