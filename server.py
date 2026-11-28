#!/usr/bin/env python3
"""
Y性代数·不止Y数 (Y-Linear Algebra Society) Official Portal & Membership System
HTTP server with SQLite persistence (users, sessions, seminars, RSVPs),
email-based registration & authentication, profile management, and admin console.
"""

import os
import re
import json
import sqlite3
import hashlib
import secrets
import mimetypes
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse
from datetime import datetime, timedelta

PORT = int(os.environ.get("PORT", 8088))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.environ.get("DB_PATH", os.path.join(BASE_DIR, "data.db"))
STATIC_DIR = os.path.join(BASE_DIR, "static")

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
SESSION_DAYS = 30


def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def hash_password(password: str, salt: str = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"pbkdf2:{salt}:{dk.hex()}"


def verify_password(stored: str, password: str) -> bool:
    try:
        if stored.startswith("pbkdf2:"):
            _, salt, expected_hex = stored.split(":", 2)
            dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
            return secrets.compare_digest(dk.hex(), expected_hex)
        # Backward compatibility with legacy salt:sha256 format
        salt, expected_hash = stored.split(":", 1)
        legacy = hashlib.sha256(f"{salt}{password}".encode("utf-8")).hexdigest()
        return secrets.compare_digest(legacy, expected_hash)
    except Exception:
        return False


def format_user_row(row) -> dict:
    return {
        "id": row["id"],
        "email": row["email"],
        "name": row["name"],
        "role": row["role"],
        "academic_interest": row["academic_interest"] or "",
        "affiliation": row["affiliation"] or "",
        "bio": row["bio"] or "",
        "status": row["status"],
        "created_at": row["created_at"],
    }


def create_session(conn, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    now = datetime.now()
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    exp_str = (now + timedelta(days=SESSION_DAYS)).strftime("%Y-%m-%d %H:%M:%S")
    conn.execute(
        "INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, now_str, exp_str),
    )
    return token


def init_db():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'member',
        academic_interest TEXT DEFAULT '线性代数与学术研讨',
        affiliation TEXT DEFAULT '艳系数学类学院',
        bio TEXT DEFAULT '致力于学术研讨交流，推动集体共同进步。',
        status TEXT DEFAULT 'active',
        created_at TEXT NOT NULL
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sessions (
        token TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS seminars (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        speaker TEXT NOT NULL,
        date TEXT NOT NULL,
        location TEXT NOT NULL,
        description TEXT NOT NULL,
        tags TEXT NOT NULL
    )
    """)

    cursor.execute("""
    CREATE TABLE IF NOT EXISTS seminar_rsvps (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        seminar_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(seminar_id, user_id),
        FOREIGN KEY (seminar_id) REFERENCES seminars(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )
    """)

    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    # Seed admin account
    cursor.execute("SELECT id FROM users WHERE email = 'admin@yxingdaishu.org'")
    if not cursor.fetchone():
        cursor.execute("""
        INSERT INTO users (email, password_hash, name, role, academic_interest, affiliation, bio, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            "admin@yxingdaishu.org",
            hash_password("lh660680"),
            "社团信息库主管",
            "admin",
            "代数几何与群体协同研讨",
            "月月办公室 · 社团管理处",
            "负责社团学术资源统筹与成员信息库管理，推动集体学术共进。",
            "active",
            now_str,
        ))

        authentic_members = [
            (
                "wang.prof@yanshu.edu",
                "王教授 (兵王)",
                "admin",
                "艳数理论与哲学代数",
                "艳数师范大学哲学系 / 艳系数学类学院",
                "2023年毕业于艳数师范大学哲学系，2024-2025海外深造，2026年首次提出“艳数”概念并与李教授共同创立“Y性代数”，曾获最受学生爱戴奖、创新发明奖、跨学科实践奖，现担任助教和指导员。",
            ),
            (
                "li.prof@yanshu.edu",
                "李教授",
                "admin",
                "高阶线性代数与证明体系",
                "月系数学类学院",
                "月系数学类学院杰出毕业生，Y性代数联合创始人，历届优秀主指导讲师。",
            ),
            (
                "qiuqiu@yanshu.edu",
                "rqnj (球球)",
                "admin",
                "矩阵分析与学术统筹",
                "艳系数学类学院",
                "2026年作为首批核心成员加入Y数，社团重要负责人，积极推动Y数事业蓬勃发展。",
            ),
            (
                "rolex.prof@yanshu.edu",
                "劳力士教授 (Dc. Rolex)",
                "member",
                "数理经济与矩阵博弈",
                "艳数师范大学经济系",
                "2026年毕业于艳数师范大学经济系，现任主讲教授，曾荣获最受学生爱戴奖。",
            ),
            (
                "aminoacid.prof@yanshu.edu",
                "氨基酸教授 (Dc. AminoAcid)",
                "member",
                "分子代数与化学生物建模",
                "艳数大学化学系 / 艳数师范大学生物系",
                "2025年毕业于艳数大学化学系，2026年研究生毕业于艳数师范大学生物系，现任主讲教授。",
            ),
            (
                "sun.prof@yanshu.edu",
                "孙教授 (Dc. Zhehan Sun)",
                "member",
                "人体生理建模与连续动力学",
                "艳数师范大学人体生理学系 / 艳数集团讲师团",
                "2026年毕业于艳数师范大学人体生理学系，获誉“Air Cup”，以特招身份加入艳数集团讲师团，现任主讲教授。",
            ),
            (
                "jia.xiang@yanshu.edu",
                "贾响同学 (Stu. Xiang Jia)",
                "member",
                "贯通数学与算法推演",
                "艳数3+2贯通实验班",
                "学习态度端正，勤奋认真，2026年考入“艳数3+2贯通实验班”，获誉“二号同学”。",
            ),
            (
                "norman@yanshu.edu",
                "诺尔曼同学 (Stu. Norman)",
                "member",
                "线性空间与严谨证明",
                "艳数3+2贯通实验班",
                "求知欲旺盛，严谨求实，2026年考入“艳数3+2贯通实验班”，优秀学生代表。",
            ),
            (
                "liuruyan@yanshu.edu",
                "柳如烟同学 (NEW.LRY)",
                "member",
                "跨界研讨与文学创作",
                "2026特招新生后备军",
                "2026年经特招选拔加入Y性代数，勤奋刻苦，严谨求实，社团新生力量与后备军。",
            ),
            (
                "hejingwen@yanshu.edu",
                "贺靖雯同学 (NEW.HJW)",
                "member",
                "社史文献与文学编纂",
                "2026特招新生后备军",
                "2026年经特招选拔加入Y性代数，整理编纂社团文学作品《艳月后宫传》。",
            ),
        ]
        for email, name, role, interest, aff, bio in authentic_members:
            cursor.execute("""
            INSERT OR IGNORE INTO users (email, password_hash, name, role, academic_interest, affiliation, bio, status, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)
            """, (email, hash_password("Member123456"), name, role, interest, aff, bio, now_str))

    # Replace any legacy fabricated seminars if present, or seed initial authentic seminars
    cursor.execute("DELETE FROM seminars WHERE speaker LIKE '%陈研%' OR speaker LIKE '%林张量%'")
    cursor.execute("SELECT COUNT(*) as cnt FROM seminars")
    if cursor.fetchone()["cnt"] == 0:
        seminars = [
            (
                "【核心论题研读】“不止Y数”研讨实践：把证明写在同一张纸上",
                "王教授 & 李教授",
                "每周四 19:00",
                "呼和浩特 · 月月办公室",
                "带来一个真实的问题，离开时留下可以复查的步骤。允许打断，也要求把话说完；理解要能被下一个人接住，才算研讨完成。",
                "艳数理论,逻辑证明,集体共进",
            ),
            (
                "【跨学科专题】数理经济矩阵博弈与化学生物分子方程研讨",
                "劳力士教授 & 氨基酸教授",
                "双周六 14:30",
                "艳系数学类学院第一研讨室",
                "结合线性映射 φ: V → W 与可逆方阵 det(A) ≠ 0 的结构性质，探讨经济学均衡模型及化学反应计量空间的代数不变量。",
                "矩阵博弈,分子代数,跨院系交流",
            ),
            (
                "【贯通实验班沙龙】生理连续动力学、“J论”与“J化论”前沿交流",
                "孙教授 & rqnj (球球)",
                "每月首个周五 16:00",
                "艳数3+2贯通实验班研习室",
                "面向三大学校、四大学院成员与特招新生开放，围绕高维空间直觉、动力学建模与社团最新学说展开专题推演。",
                "连续动力学,J化论,实验班共学",
            ),
        ]
        for title, speaker, date, loc, desc, tags in seminars:
            cursor.execute(
                "INSERT INTO seminars (title, speaker, date, location, description, tags) VALUES (?, ?, ?, ?, ?, ?)",
                (title, speaker, date, loc, desc, tags),
            )

    # Clean expired sessions on startup
    cursor.execute("DELETE FROM sessions WHERE expires_at < ?", (now_str,))
    conn.commit()
    conn.close()


class AppRequestHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        # Clean concise server logs
        print(f"[{datetime.now().strftime('%H:%M:%S')}] {self.address_string()} - {fmt % args}")

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, HEAD")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.end_headers()

    def do_HEAD(self):
        self.do_GET(head_only=True)

    def send_json(self, status_code: int, data: dict, extra_headers: list = None):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if extra_headers:
            for k, v in extra_headers:
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def parse_json_body(self):
        try:
            content_length = int(self.headers.get("Content-Length", 0))
            if content_length == 0:
                return {}
            if content_length > 1_048_576:
                return None
            raw = self.rfile.read(content_length).decode("utf-8")
            return json.loads(raw)
        except Exception:
            return None

    def extract_tokens(self, body: dict = None) -> list:
        tokens = []
        auth_header = self.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            tok = auth_header[7:].strip()
            if tok:
                tokens.append(tok)

        cookie = self.headers.get("Cookie", "")
        for part in cookie.split(";"):
            item = part.strip()
            if item.startswith("session="):
                tok = item.split("=", 1)[1].strip()
                if tok and tok not in tokens:
                    tokens.append(tok)

        if isinstance(body, dict):
            tok = (body.get("token") or "").strip()
            if tok and tok not in tokens:
                tokens.append(tok)
        return tokens

    def get_current_user(self):
        tokens = self.extract_tokens()
        if not tokens:
            return None
        now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        conn = get_db()
        try:
            for tok in tokens:
                row = conn.execute("""
                    SELECT u.*, s.expires_at
                    FROM sessions s
                    JOIN users u ON u.id = s.user_id
                    WHERE s.token = ?
                """, (tok,)).fetchone()
                if not row:
                    continue
                if row["expires_at"] < now_str or row["status"] != "active":
                    conn.execute("DELETE FROM sessions WHERE token = ?", (tok,))
                    conn.commit()
                    continue
                return format_user_row(row)
            return None
        finally:
            conn.close()

    def do_GET(self, head_only: bool = False):
        url = urlparse(self.path)
        path = url.path

        if path == "/api/me":
            user = self.get_current_user()
            if not user:
                return self.send_json(401, {"error": "未登录或会话已过期"})
            return self.send_json(200, {"user": user})

        if path == "/api/stats":
            conn = get_db()
            try:
                total_users = conn.execute("SELECT COUNT(*) as c FROM users").fetchone()["c"]
                active_members = conn.execute("SELECT COUNT(*) as c FROM users WHERE status = 'active'").fetchone()["c"]
                total_seminars = conn.execute("SELECT COUNT(*) as c FROM seminars").fetchone()["c"]
            finally:
                conn.close()
            return self.send_json(200, {
                "total_users": total_users,
                "active_members": active_members,
                "total_seminars": total_seminars,
                "club_name": "Y性代数·不止Y数",
                "version": "Beta 0.2.3",
            })

        if path == "/api/seminars":
            user = self.get_current_user()
            user_id = user["id"] if user else None
            conn = get_db()
            try:
                rows = conn.execute("SELECT * FROM seminars ORDER BY id ASC").fetchall()
                seminars = []
                for r in rows:
                    item = dict(r)
                    cnt = conn.execute(
                        "SELECT COUNT(*) as c FROM seminar_rsvps WHERE seminar_id = ?",
                        (r["id"],),
                    ).fetchone()["c"]
                    is_rsvped = False
                    if user_id:
                        chk = conn.execute(
                            "SELECT 1 FROM seminar_rsvps WHERE seminar_id = ? AND user_id = ?",
                            (r["id"], user_id),
                        ).fetchone()
                        is_rsvped = chk is not None
                    item["rsvp_count"] = cnt
                    item["is_rsvped"] = is_rsvped
                    seminars.append(item)
            finally:
                conn.close()
            return self.send_json(200, {"seminars": seminars})

        if path == "/api/admin/members":
            user = self.get_current_user()
            if not user or user.get("role") != "admin":
                return self.send_json(403, {"error": "权限不足：需要信息库管理员权限"})
            conn = get_db()
            try:
                rows = conn.execute(
                    "SELECT id, email, name, role, academic_interest, affiliation, bio, status, created_at FROM users ORDER BY id DESC"
                ).fetchall()
                members = [dict(r) for r in rows]
            finally:
                conn.close()
            return self.send_json(200, {"members": members})

        # Static file serving (with path traversal protection)
        clean_path = path.lstrip("/") or "index.html"
        target_path = os.path.realpath(os.path.join(STATIC_DIR, clean_path))
        static_root = os.path.realpath(STATIC_DIR)

        if not target_path.startswith(static_root + os.sep) and target_path != static_root:
            self.send_response(403)
            self.end_headers()
            return

        if not (os.path.exists(target_path) and os.path.isfile(target_path)):
            target_path = os.path.join(static_root, "index.html")

        if os.path.exists(target_path) and os.path.isfile(target_path):
            content_type, _ = mimetypes.guess_type(target_path)
            if not content_type:
                content_type = "application/octet-stream"
            with open(target_path, "rb") as f:
                content = f.read()
            self.send_response(200)
            if content_type.startswith("text/") or content_type in ("application/javascript", "application/json"):
                self.send_header("Content-Type", f"{content_type}; charset=utf-8")
            else:
                self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            if not head_only:
                self.wfile.write(content)
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        url = urlparse(self.path)
        path = url.path
        body = self.parse_json_body()
        if body is None:
            return self.send_json(400, {"error": "无效的请求数据格式"})

        if path == "/api/register":
            email = (body.get("email") or "").strip().lower()
            password = body.get("password") or ""
            confirm_password = body.get("confirm_password")
            name = (body.get("name") or "").strip()
            affiliation = (body.get("affiliation") or "艳系数学类学院").strip() or "艳系数学类学院"
            academic_interest = (body.get("academic_interest") or "线性代数与学术研讨").strip() or "线性代数与学术研讨"
            bio = (body.get("bio") or "致力于学术研讨与交流，推动集体共同进步。").strip()

            if not email or not EMAIL_REGEX.match(email):
                return self.send_json(400, {"error": "请输入有效的电子邮箱地址（如 name@example.com）"})
            if not name:
                return self.send_json(400, {"error": "请填写您的姓名或学术代号"})
            if len(name) > 40:
                return self.send_json(400, {"error": "姓名或代号长度不能超过 40 个字符"})
            if len(password) < 6:
                return self.send_json(400, {"error": "登录密码长度至少需要 6 位字符"})
            if confirm_password is not None and password != confirm_password:
                return self.send_json(400, {"error": "两次输入的密码不一致，请重新核对"})

            now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            conn = get_db()
            try:
                if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                    return self.send_json(400, {"error": "该邮箱已注册社团账号，请直接登录"})

                pwd_hash = hash_password(password)
                cur = conn.execute("""
                    INSERT INTO users (email, password_hash, name, role, academic_interest, affiliation, bio, status, created_at)
                    VALUES (?, ?, ?, 'member', ?, ?, ?, 'active', ?)
                """, (email, pwd_hash, name, academic_interest, affiliation, bio, now_str))
                user_id = cur.lastrowid
                token = create_session(conn, user_id)
                conn.commit()

                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                user_data = format_user_row(row)
            finally:
                conn.close()

            cookie_val = f"session={token}; Path=/; Max-Age={SESSION_DAYS * 86400}; HttpOnly; SameSite=Lax"
            return self.send_json(
                200,
                {
                    "message": f"注册成功！欢迎 {name} 加入 Y性代数·不止Y数！",
                    "token": token,
                    "user": user_data,
                },
                extra_headers=[("Set-Cookie", cookie_val)],
            )

        if path == "/api/login":
            email = (body.get("email") or "").strip().lower()
            password = body.get("password") or ""

            if not email or not password:
                return self.send_json(400, {"error": "请输入电子邮箱和登录密码"})
            if not EMAIL_REGEX.match(email):
                return self.send_json(400, {"error": "邮箱格式不正确，请使用有效电子邮箱登录"})

            conn = get_db()
            try:
                row = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
                if not row or not verify_password(row["password_hash"], password):
                    return self.send_json(401, {"error": "邮箱或密码错误，请核对后重试"})
                if row["status"] == "inactive":
                    return self.send_json(403, {"error": "该账号已被停用，请联系社团管理员"})

                token = create_session(conn, row["id"])
                conn.commit()
                user_data = format_user_row(row)
            finally:
                conn.close()

            cookie_val = f"session={token}; Path=/; Max-Age={SESSION_DAYS * 86400}; HttpOnly; SameSite=Lax"
            return self.send_json(
                200,
                {
                    "message": f"欢迎回来，{user_data['name']}！",
                    "token": token,
                    "user": user_data,
                },
                extra_headers=[("Set-Cookie", cookie_val)],
            )

        if path == "/api/logout":
            tokens = self.extract_tokens(body)
            if tokens:
                conn = get_db()
                try:
                    for tok in tokens:
                        conn.execute("DELETE FROM sessions WHERE token = ?", (tok,))
                    conn.commit()
                finally:
                    conn.close()
            clear_cookie = "session=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax"
            return self.send_json(
                200,
                {"message": "您已安全退出登录"},
                extra_headers=[("Set-Cookie", clear_cookie)],
            )

        if path == "/api/profile/update":
            current_user = self.get_current_user()
            if not current_user:
                return self.send_json(401, {"error": "请先登录后再修改个人资料"})

            name = (body.get("name") or current_user["name"]).strip()
            affiliation = (body.get("affiliation") or current_user["affiliation"]).strip()
            academic_interest = (body.get("academic_interest") or current_user["academic_interest"]).strip()
            bio = (body.get("bio") if body.get("bio") is not None else current_user["bio"]).strip()
            current_password = body.get("current_password") or ""
            new_password = body.get("new_password") or ""

            if not name or len(name) > 40:
                return self.send_json(400, {"error": "姓名/代号不能为空且不超过 40 个字符"})

            conn = get_db()
            try:
                row = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
                if not row:
                    return self.send_json(404, {"error": "用户不存在"})

                if new_password:
                    if len(new_password) < 6:
                        return self.send_json(400, {"error": "新密码长度至少需要 6 位字符"})
                    if not current_password or not verify_password(row["password_hash"], current_password):
                        return self.send_json(400, {"error": "当前密码验证不正确，无法修改密码"})
                    new_hash = hash_password(new_password)
                    conn.execute("""
                        UPDATE users
                        SET name = ?, affiliation = ?, academic_interest = ?, bio = ?, password_hash = ?
                        WHERE id = ?
                    """, (name, affiliation, academic_interest, bio, new_hash, current_user["id"]))
                else:
                    conn.execute("""
                        UPDATE users
                        SET name = ?, affiliation = ?, academic_interest = ?, bio = ?
                        WHERE id = ?
                    """, (name, affiliation, academic_interest, bio, current_user["id"]))

                conn.commit()
                updated = conn.execute("SELECT * FROM users WHERE id = ?", (current_user["id"],)).fetchone()
                user_data = format_user_row(updated)
            finally:
                conn.close()

            return self.send_json(200, {"message": "个人资料已保存更新", "user": user_data})

        if path == "/api/seminars/rsvp":
            current_user = self.get_current_user()
            if not current_user:
                return self.send_json(401, {"error": "请先登录社团账号后再预约研讨席位"})

            seminar_id = body.get("seminar_id")
            if not seminar_id:
                return self.send_json(400, {"error": "缺少研讨活动编号"})

            conn = get_db()
            try:
                sem = conn.execute("SELECT id, title FROM seminars WHERE id = ?", (seminar_id,)).fetchone()
                if not sem:
                    return self.send_json(404, {"error": "未找到该场学术研讨"})

                existing = conn.execute(
                    "SELECT id FROM seminar_rsvps WHERE seminar_id = ? AND user_id = ?",
                    (seminar_id, current_user["id"]),
                ).fetchone()
                if existing:
                    conn.execute("DELETE FROM seminar_rsvps WHERE id = ?", (existing["id"],))
                    conn.commit()
                    action = "cancelled"
                    msg = f"已取消预约：{sem['title']}"
                else:
                    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                    conn.execute(
                        "INSERT INTO seminar_rsvps (seminar_id, user_id, created_at) VALUES (?, ?, ?)",
                        (seminar_id, current_user["id"], now_str),
                    )
                    conn.commit()
                    action = "booked"
                    msg = f"预约成功！已为您 ({current_user['email']}) 保留席位"
            finally:
                conn.close()

            return self.send_json(200, {"action": action, "message": msg})

        if path == "/api/admin/members/add":
            current_user = self.get_current_user()
            if not current_user or current_user.get("role") != "admin":
                return self.send_json(403, {"error": "权限不足：需要信息库管理员权限"})

            email = (body.get("email") or "").strip().lower()
            name = (body.get("name") or "").strip()
            role = body.get("role", "member")
            if role not in ("admin", "member"):
                role = "member"
            affiliation = (body.get("affiliation") or "艳系数学类学院").strip() or "艳系数学类学院"
            academic_interest = (body.get("academic_interest") or "线性代数与学术研讨").strip() or "线性代数与学术研讨"
            password = body.get("password") or "Member@2026"

            if not email or not EMAIL_REGEX.match(email):
                return self.send_json(400, {"error": "添加失败：请输入有效的电子邮箱"})
            if len(password) < 6:
                return self.send_json(400, {"error": "初始密码长度至少需要 6 位"})
            if not name:
                name = email.split("@")[0]

            now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
            conn = get_db()
            try:
                if conn.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone():
                    return self.send_json(400, {"error": "该邮箱成员已在信息库中"})

                cur = conn.execute("""
                    INSERT INTO users (email, password_hash, name, role, academic_interest, affiliation, bio, status, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, '社团学术研讨成员', 'active', ?)
                """, (email, hash_password(password), name, role, academic_interest, affiliation, now_str))
                user_id = cur.lastrowid
                conn.commit()
                row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
                member_data = format_user_row(row)
            finally:
                conn.close()

            return self.send_json(200, {
                "message": f"成功录入成员：{name} ({email})",
                "member": member_data,
            })

        if path == "/api/admin/members/remove":
            current_user = self.get_current_user()
            if not current_user or current_user.get("role") != "admin":
                return self.send_json(403, {"error": "权限不足：需要信息库管理员权限"})

            member_id = body.get("id")
            if not member_id:
                return self.send_json(400, {"error": "缺少成员 ID"})
            if int(member_id) == current_user["id"]:
                return self.send_json(400, {"error": "无法移除当前登录的管理员自身账号"})

            conn = get_db()
            try:
                row = conn.execute("SELECT id, name FROM users WHERE id = ?", (member_id,)).fetchone()
                if not row:
                    return self.send_json(404, {"error": "未找到该成员"})
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (member_id,))
                conn.execute("DELETE FROM users WHERE id = ?", (member_id,))
                conn.commit()
            finally:
                conn.close()

            return self.send_json(200, {"message": f"已从信息库移除成员：{row['name']}"})

        if path == "/api/admin/members/toggle-role":
            current_user = self.get_current_user()
            if not current_user or current_user.get("role") != "admin":
                return self.send_json(403, {"error": "权限不足：需要信息库管理员权限"})

            member_id = body.get("id")
            new_role = body.get("role")
            if not member_id or new_role not in ("admin", "member"):
                return self.send_json(400, {"error": "参数无效"})
            if int(member_id) == current_user["id"] and new_role != "admin":
                return self.send_json(400, {"error": "不能取消当前登录账号自身的管理员权限"})

            conn = get_db()
            try:
                conn.execute("UPDATE users SET role = ? WHERE id = ?", (new_role, member_id))
                conn.commit()
            finally:
                conn.close()

            label = "管理员" if new_role == "admin" else "研讨成员"
            return self.send_json(200, {"message": f"已更新成员权限为：{label}"})

        if path == "/api/admin/members/toggle-status":
            current_user = self.get_current_user()
            if not current_user or current_user.get("role") != "admin":
                return self.send_json(403, {"error": "权限不足：需要信息库管理员权限"})

            member_id = body.get("id")
            status = body.get("status")
            if not member_id or status not in ("active", "inactive"):
                return self.send_json(400, {"error": "参数无效"})
            if int(member_id) == current_user["id"] and status != "active":
                return self.send_json(400, {"error": "不能停用当前登录的管理员账号"})

            conn = get_db()
            try:
                conn.execute("UPDATE users SET status = ? WHERE id = ?", (status, member_id))
                if status == "inactive":
                    conn.execute("DELETE FROM sessions WHERE user_id = ?", (member_id,))
                conn.commit()
            finally:
                conn.close()

            return self.send_json(200, {"message": f"账号状态已更新为：{'正常' if status == 'active' else '已停用'}"})

        return self.send_json(404, {"error": "请求的 API 端点不存在"})


def main():
    os.makedirs(STATIC_DIR, exist_ok=True)
    init_db()
    server_address = ("0.0.0.0", PORT)
    httpd = ThreadingHTTPServer(server_address, AppRequestHandler)
    print(f"🚀 Y性代数·不止Y数 门户服务已启动: http://0.0.0.0:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n正在关闭服务...")
        httpd.server_close()


if __name__ == "__main__":
    main()
