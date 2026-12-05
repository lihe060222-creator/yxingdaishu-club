/**
 * Y性代数·不止Y数 — Official Portal Client Application
 * Features: Email Registration, Persistent Auth & Reliable Logout,
 * Profile Management, Seminar RSVP, Admin Member Console, Matrix Lab
 */

const TOKEN_STORAGE_KEY = 'y_auth_token';
const USERS_STORAGE_KEY = 'y_static_users_v1';
const SEMINARS_STORAGE_KEY = 'y_static_seminars_v1';

const ADMIN_SEED_HASH = 'd1175712c71490c62d09dda9e35f1072bd304e9c0d01995518d145f974a4ee74';
const MEMBER_SEED_HASH = '185217c2630c41abcbd7cec477642a06422d9ea60a97bf10029225ae24c79de3';

const DEFAULT_SEMINARS = [
  {
    id: 1,
    title: '【核心论题研读】“不止Y数”研讨实践：把证明写在同一张纸上',
    speaker: '王教授 & 李教授',
    date: '每周四 19:00',
    location: '呼和浩特 · 月月办公室',
    description: '带来一个真实的问题，离开时留下可以复查的步骤。允许打断，也要求把话说完；理解要能被下一个人接住，才算研讨完成。',
    tags: '艳数理论,逻辑证明,集体共进',
    rsvp_user_ids: []
  },
  {
    id: 2,
    title: '【跨学科专题】数理经济矩阵博弈与化学生物分子方程研讨',
    speaker: '劳力士教授 & 氨基酸教授',
    date: '双周六 14:30',
    location: '艳系数学类学院第一研讨室',
    description: '结合线性映射 φ: V → W 与可逆方阵 det(A) ≠ 0 的结构性质，探讨经济学均衡模型及化学反应计量空间的代数不变量。',
    tags: '矩阵博弈,分子代数,跨院系交流',
    rsvp_user_ids: []
  },
  {
    id: 3,
    title: '【贯通实验班沙龙】生理连续动力学、“J论”与“J化论”前沿交流',
    speaker: '孙教授 & rqnj (球球)',
    date: '每月首个周五 16:00',
    location: '艳数3+2贯通实验班研习室',
    description: '面向三大学校、四大学院成员与特招新生开放，围绕高维空间直觉、动力学建模与社团最新学说展开专题推演。',
    tags: '连续动力学,J化论,实验班共学',
    rsvp_user_ids: []
  }
];

const DEFAULT_USERS = [
  {
    id: 1,
    email: 'admin@yxingdaishu.org',
    password_hash: ADMIN_SEED_HASH,
    name: '社团信息库主管',
    role: 'admin',
    academic_interest: '代数几何与群体协同研讨',
    affiliation: '月月办公室 · 社团管理处',
    bio: '负责社团学术资源统筹与成员信息库管理，推动集体学术共进。',
    status: 'active',
    created_at: '2026-09-01 09:00:00'
  },
  {
    id: 2,
    email: 'wang.prof@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '王教授 (兵王)',
    role: 'admin',
    academic_interest: '艳数理论与哲学代数',
    affiliation: '艳数师范大学哲学系 / 艳系数学类学院',
    bio: '2023年毕业于艳数师范大学哲学系，2024-2025海外深造，2026年首次提出“艳数”概念并与李教授共同创立“Y性代数”。',
    status: 'active',
    created_at: '2026-09-01 09:10:00'
  },
  {
    id: 3,
    email: 'li.prof@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '李教授',
    role: 'admin',
    academic_interest: '高阶线性代数与证明体系',
    affiliation: '月系数学类学院',
    bio: '月系数学类学院杰出毕业生，Y性代数联合创始人，历届优秀主指导讲师。',
    status: 'active',
    created_at: '2026-09-01 09:15:00'
  },
  {
    id: 4,
    email: 'qiuqiu@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: 'rqnj (球球)',
    role: 'admin',
    academic_interest: '矩阵分析与学术统筹',
    affiliation: '艳系数学类学院',
    bio: '2026年作为首批核心成员加入Y数，社团重要负责人，积极推动Y数事业蓬勃发展。',
    status: 'active',
    created_at: '2026-09-01 09:20:00'
  },
  {
    id: 5,
    email: 'rolex.prof@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '劳力士教授 (Dc. Rolex)',
    role: 'member',
    academic_interest: '数理经济与矩阵博弈',
    affiliation: '艳数师范大学经济系',
    bio: '2026年毕业于艳数师范大学经济系，现任主讲教授，曾荣获最受学生爱戴奖。',
    status: 'active',
    created_at: '2026-09-02 10:00:00'
  },
  {
    id: 6,
    email: 'aminoacid.prof@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '氨基酸教授 (Dc. AminoAcid)',
    role: 'member',
    academic_interest: '分子代数与化学生物建模',
    affiliation: '艳数大学化学系 / 艳数师范大学生物系',
    bio: '2025年毕业于艳数大学化学系，2026年研究生毕业于艳数师范大学生物系，现任主讲教授。',
    status: 'active',
    created_at: '2026-09-02 10:05:00'
  },
  {
    id: 7,
    email: 'sun.prof@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '孙教授 (Dc. Zhehan Sun)',
    role: 'member',
    academic_interest: '人体生理建模与连续动力学',
    affiliation: '艳数师范大学人体生理学系 / 艳数集团讲师团',
    bio: '2026年毕业于艳数师范大学人体生理学系，获誉“Air Cup”，以特招身份加入艳数集团讲师团，现任主讲教授。',
    status: 'active',
    created_at: '2026-09-02 10:10:00'
  },
  {
    id: 8,
    email: 'jia.xiang@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '贾响同学 (Stu. Xiang Jia)',
    role: 'member',
    academic_interest: '贯通数学与算法推演',
    affiliation: '艳数3+2贯通实验班',
    bio: '学习态度端正，勤奋认真，2026年考入“艳数3+2贯通实验班”，获誉“二号同学”。',
    status: 'active',
    created_at: '2026-09-03 14:00:00'
  },
  {
    id: 9,
    email: 'norman@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '诺尔曼同学 (Stu. Norman)',
    role: 'member',
    academic_interest: '线性空间与严谨证明',
    affiliation: '艳数3+2贯通实验班',
    bio: '求知欲旺盛，严谨求实，2026年考入“艳数3+2贯通实验班”，优秀学生代表。',
    status: 'active',
    created_at: '2026-09-03 14:05:00'
  },
  {
    id: 10,
    email: 'liuruyan@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '柳如烟同学 (NEW.LRY)',
    role: 'member',
    academic_interest: '跨界研讨与文学创作',
    affiliation: '2026特招新生后备军',
    bio: '2026年经特招选拔加入Y性代数，勤奋刻苦，严谨求实，社团新生力量与后备军。',
    status: 'active',
    created_at: '2026-09-05 16:00:00'
  },
  {
    id: 11,
    email: 'hejingwen@yanshu.edu',
    password_hash: MEMBER_SEED_HASH,
    name: '贺靖雯同学 (NEW.HJW)',
    role: 'member',
    academic_interest: '社史文献与文学编纂',
    affiliation: '2026特招新生后备军',
    bio: '2026年经特招选拔加入Y性代数，整理编纂社团文学作品《艳月后宫传》。',
    status: 'active',
    created_at: '2026-09-05 16:05:00'
  }
];

const state = {
  token: localStorage.getItem(TOKEN_STORAGE_KEY) || null,
  user: null,
  members: [],
  seminars: [],
  authMode: 'login'
};

// ============================================================================
// Pure-Static LocalStorage Persistence & Crypto Helpers (No Backend Required)
// ============================================================================
function sha256Hex(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const bytes = new TextEncoder().encode(ascii);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const hash = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < 64; i++) {
      const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + k[i] + w[i]) >>> 0;
      const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    hash[0] = (hash[0] + a) >>> 0;
    hash[1] = (hash[1] + b) >>> 0;
    hash[2] = (hash[2] + c) >>> 0;
    hash[3] = (hash[3] + d) >>> 0;
    hash[4] = (hash[4] + e) >>> 0;
    hash[5] = (hash[5] + f) >>> 0;
    hash[6] = (hash[6] + g) >>> 0;
    hash[7] = (hash[7] + h) >>> 0;
  }

  return hash.map(n => n.toString(16).padStart(8, '0')).join('');
}

function formatNowStr() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function loadUsersStore() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch (err) {
    // fallback to seed
  }
  const seeded = DEFAULT_USERS.map(u => ({ ...u }));
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveUsersStore(users) {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

function loadSeminarsStore() {
  try {
    const raw = localStorage.getItem(SEMINARS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) return parsed;
    }
  } catch (err) {
    // fallback to seed
  }
  const seeded = DEFAULT_SEMINARS.map(s => ({ ...s, rsvp_user_ids: [...s.rsvp_user_ids] }));
  localStorage.setItem(SEMINARS_STORAGE_KEY, JSON.stringify(seeded));
  return seeded;
}

function saveSeminarsStore(seminars) {
  localStorage.setItem(SEMINARS_STORAGE_KEY, JSON.stringify(seminars));
}

function sanitizeUser(u) {
  if (!u) return null;
  const { password_hash, ...safe } = u;
  return safe;
}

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

// ============================================================================
// Authentication, Email Registration & Reliable Logout (Local Static Mode)
// ============================================================================
function checkAuth() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  state.token = token;
  if (token) {
    const userId = parseInt(token.split(':')[0], 10);
    const users = loadUsersStore();
    const found = users.find(u => u.id === userId && u.status === 'active');
    if (found) {
      state.user = sanitizeUser(found);
      updateAuthUI(state.user);
      if (state.user.role === 'admin') {
        fetchAdminMembers();
      }
      fetchSeminars();
      return;
    }
  }
  clearClientAuthState();
  updateAuthUI(null);
  fetchSeminars();
}

function handleBackdropClick(event, modalId) {
  if (event.target && event.target.id === modalId) {
    document.getElementById(modalId).classList.add('hidden');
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

function handleLoginSubmit(e) {
  e.preventDefault();
  setAuthError('');

  const email = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;
  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  if (!email || !password) {
    setAuthError('请输入电子邮箱和登录密码');
    return;
  }
  if (!emailPattern.test(email)) {
    setAuthError('邮箱格式不正确，请使用有效电子邮箱登录');
    return;
  }

  const users = loadUsersStore();
  const found = users.find(u => u.email.toLowerCase() === email);
  if (!found || found.password_hash !== sha256Hex(password)) {
    setAuthError('邮箱或密码错误，请核对后重试');
    return;
  }
  if (found.status === 'inactive') {
    setAuthError('该账号已被停用，请联系社团管理员');
    return;
  }

  const token = `${found.id}:${Date.now()}`;
  state.token = token;
  state.user = sanitizeUser(found);
  localStorage.setItem(TOKEN_STORAGE_KEY, token);

  document.getElementById('login-form').reset();
  updateAuthUI(state.user);
  closeAuthModal();
  showToast(`欢迎回来，${state.user.name}！`, 'success');

  fetchSeminars();
  fetchStats();
  if (state.user.role === 'admin') {
    fetchAdminMembers();
  }
}

function handleRegisterSubmit(e) {
  e.preventDefault();
  setAuthError('');

  const email = document.getElementById('reg-email').value.trim().toLowerCase();
  const name = document.getElementById('reg-name').value.trim();
  const affiliation = document.getElementById('reg-affiliation').value;
  const academic_interest = document.getElementById('reg-interest').value.trim() || '线性代数与学术研讨';
  const password = document.getElementById('reg-password').value;
  const confirm_password = document.getElementById('reg-confirm-password').value;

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

  const users = loadUsersStore();
  if (users.some(u => u.email.toLowerCase() === email)) {
    setAuthError('该邮箱已注册社团账号，请直接登录');
    return;
  }

  const nextId = users.reduce((maxId, u) => Math.max(maxId, u.id || 0), 0) + 1;
  const newUser = {
    id: nextId,
    email,
    password_hash: sha256Hex(password),
    name,
    role: 'member',
    academic_interest,
    affiliation,
    bio: '致力于学术研讨与交流，推动集体共同进步。',
    status: 'active',
    created_at: formatNowStr()
  };

  users.push(newUser);
  saveUsersStore(users);

  const token = `${newUser.id}:${Date.now()}`;
  state.token = token;
  state.user = sanitizeUser(newUser);
  localStorage.setItem(TOKEN_STORAGE_KEY, token);

  document.getElementById('register-form').reset();
  updateAuthUI(state.user);
  closeAuthModal();
  showToast(`注册成功！欢迎 ${name} 加入 Y性代数·不止Y数！`, 'success');

  fetchSeminars();
  fetchStats();
}

function handleLogout() {
  clearClientAuthState();
  closeProfileModal();
  closeAddMemberModal();
  updateAuthUI(null);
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

function handleProfileUpdate(e) {
  e.preventDefault();
  if (!state.user) return;

  const name = (document.getElementById('prof-name').value || state.user.name).trim();
  const affiliation = document.getElementById('prof-affiliation').value.trim();
  const academic_interest = document.getElementById('prof-interest').value.trim();
  const bio = document.getElementById('prof-bio').value.trim();
  const current_password = document.getElementById('prof-cur-pwd').value;
  const new_password = document.getElementById('prof-new-pwd').value;

  if (!name || name.length > 40) {
    showToast('姓名/代号不能为空且不超过 40 个字符', 'error');
    return;
  }

  const users = loadUsersStore();
  const idx = users.findIndex(u => u.id === state.user.id);
  if (idx === -1) {
    showToast('用户不存在', 'error');
    return;
  }

  if (new_password) {
    if (new_password.length < 6) {
      showToast('新密码长度至少需要 6 位字符', 'error');
      return;
    }
    if (!current_password || users[idx].password_hash !== sha256Hex(current_password)) {
      showToast('当前密码验证不正确，无法修改密码', 'error');
      return;
    }
    users[idx].password_hash = sha256Hex(new_password);
  }

  users[idx].name = name;
  users[idx].affiliation = affiliation;
  users[idx].academic_interest = academic_interest;
  users[idx].bio = bio;
  saveUsersStore(users);

  state.user = sanitizeUser(users[idx]);
  updateAuthUI(state.user);
  closeProfileModal();
  showToast('个人资料已保存更新', 'success');

  if (state.user.role === 'admin') {
    fetchAdminMembers();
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
// Stats & Seminars (Static Built-in Data + LocalStorage RSVP Toggle)
// ============================================================================
function fetchStats() {
  const users = loadUsersStore();
  const elTotal = document.getElementById('stat-total-users');
  if (elTotal) elTotal.textContent = `${users.length}`;
}

function fetchSeminars() {
  const rawSeminars = loadSeminarsStore();
  const currentUserId = state.user ? state.user.id : null;
  state.seminars = rawSeminars.map(s => {
    const rsvpIds = Array.isArray(s.rsvp_user_ids) ? s.rsvp_user_ids : [];
    return {
      ...s,
      rsvp_count: rsvpIds.length,
      is_rsvped: currentUserId ? rsvpIds.includes(currentUserId) : false
    };
  });
  renderSeminars(state.seminars);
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

function toggleSeminarRsvp(seminarId) {
  if (!state.user) {
    showToast('请先登录或通过邮箱注册账号后再预约研讨席位', 'info');
    openAuthModal('login');
    return;
  }

  const seminars = loadSeminarsStore();
  const idx = seminars.findIndex(s => s.id === seminarId);
  if (idx === -1) {
    showToast('未找到该场学术研讨', 'error');
    return;
  }

  const rsvpIds = Array.isArray(seminars[idx].rsvp_user_ids) ? [...seminars[idx].rsvp_user_ids] : [];
  const existingPos = rsvpIds.indexOf(state.user.id);
  if (existingPos >= 0) {
    rsvpIds.splice(existingPos, 1);
    seminars[idx].rsvp_user_ids = rsvpIds;
    saveSeminarsStore(seminars);
    showToast(`已取消预约：${seminars[idx].title}`, 'info');
  } else {
    rsvpIds.push(state.user.id);
    seminars[idx].rsvp_user_ids = rsvpIds;
    saveSeminarsStore(seminars);
    showToast(`预约成功！已为您 (${state.user.email}) 保留席位`, 'success');
  }
  fetchSeminars();
}

// ============================================================================
// Admin Member Management (Local Static Mode)
// ============================================================================
function fetchAdminMembers() {
  if (!state.user || state.user.role !== 'admin') return;

  const users = loadUsersStore()
    .map(sanitizeUser)
    .sort((a, b) => (b.id || 0) - (a.id || 0));
  state.members = users;
  filterMembersTable();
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

function handleAdminAddMember(e) {
  e.preventDefault();
  if (!state.user || state.user.role !== 'admin') {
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

  const users = loadUsersStore();
  if (users.some(u => u.email.toLowerCase() === email)) {
    showToast('该邮箱成员已在信息库中', 'error');
    return;
  }

  const name = rawName || email.split('@')[0];
  const nextId = users.reduce((maxId, u) => Math.max(maxId, u.id || 0), 0) + 1;
  users.push({
    id: nextId,
    email,
    password_hash: sha256Hex(password),
    name,
    role,
    academic_interest,
    affiliation,
    bio: '社团学术研讨成员',
    status: 'active',
    created_at: formatNowStr()
  });
  saveUsersStore(users);

  e.target.reset();
  document.getElementById('new-member-affiliation').value = '艳系数学类学院';
  document.getElementById('new-member-pwd').value = 'Member@2026';
  closeAddMemberModal();
  showToast(`成功录入成员：${name} (${email})`, 'success');
  fetchAdminMembers();
  fetchStats();
}

function removeMember(id, name) {
  if (!state.user || state.user.role !== 'admin') return;
  if (id === state.user.id) {
    showToast('无法移除当前登录的管理员自身账号', 'error');
    return;
  }
  if (!confirm(`确定要从社团信息库中移除成员「${name}」吗？`)) return;

  const users = loadUsersStore();
  const nextUsers = users.filter(u => u.id !== id);
  if (nextUsers.length === users.length) {
    showToast('未找到该成员', 'error');
    return;
  }
  saveUsersStore(nextUsers);
  showToast(`已从信息库移除成员：${name}`, 'success');
  fetchAdminMembers();
  fetchStats();
}

function toggleMemberRole(id, newRole) {
  if (!state.user || state.user.role !== 'admin') return;
  if (newRole !== 'admin' && newRole !== 'member') return;
  if (id === state.user.id && newRole !== 'admin') {
    showToast('不能取消当前登录账号自身的管理员权限', 'error');
    return;
  }

  const users = loadUsersStore();
  const target = users.find(u => u.id === id);
  if (!target) return;
  target.role = newRole;
  saveUsersStore(users);

  const label = newRole === 'admin' ? '管理员' : '研讨成员';
  showToast(`已更新成员权限为：${label}`, 'success');
  fetchAdminMembers();
}

function toggleMemberStatus(id, newStatus) {
  if (!state.user || state.user.role !== 'admin') return;
  if (newStatus !== 'active' && newStatus !== 'inactive') return;
  if (id === state.user.id && newStatus !== 'active') {
    showToast('不能停用当前登录的管理员账号', 'error');
    return;
  }

  const users = loadUsersStore();
  const target = users.find(u => u.id === id);
  if (!target) return;
  target.status = newStatus;
  saveUsersStore(users);

  showToast(`账号状态已更新为：${newStatus === 'active' ? '正常' : '已停用'}`, 'success');
  fetchAdminMembers();
  fetchStats();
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
