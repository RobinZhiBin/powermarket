#!/usr/bin/env python3
"""
deploy/auth_server.py
=====================
PMS·LAB 电力现货市场与交易研学系统 — 零外部依赖服务端统一鉴权服务 (Python 3.12 stdlib)

功能特性：
- PBKDF2-HMAC-SHA256 密码哈希校验 + hmac.compare_digest 恒定时间比对（防时序探测）
- HMAC-SHA256 签名无状态会话 Cookie (`pms_session`; HttpOnly; SameSite=Lax; Secure 可配)
- 按客户端 IP (X-Real-IP) 滑动时间窗口限流防暴力破解（默认 5 分钟 10 次失败 -> HTTP 429）
- 原生适配 Nginx `auth_request` 子请求 (`GET /api/auth/check`)
- 内置 CLI 密码哈希工具：
    python3 deploy/auth_server.py --hash-password
    python3 deploy/auth_server.py --generate-secret
"""

from __future__ import annotations

import argparse
import base64
import collections
import datetime
import getpass
import hashlib
import hmac
import http.cookies
import json
import os
import pathlib
import secrets
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Deque, Dict, Optional, Tuple
from urllib.parse import urlsplit


COOKIE_NAME = "pms_session"
MAX_BODY_BYTES = 4096
DEFAULT_PBKDF2_ITERS = 260_000
DEFAULT_STATS_FILE = "/data/login_count.json"
FALLBACK_STATS_FILE = "/tmp/pms_login_count.json"


# ---------------------------------------------------------------------------
# Crypto & Password Hashing Helpers
# ---------------------------------------------------------------------------

def b64url_encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64url_decode(text: str) -> bytes:
    pad = "=" * (-len(text) % 4)
    return base64.urlsafe_b64decode(text + pad)


def hash_password_pbkdf2(password: str, iterations: int = DEFAULT_PBKDF2_ITERS) -> str:
    if not password:
        raise ValueError("Password must not be empty")
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return f"pbkdf2_sha256${iterations}${salt.hex()}${dk.hex()}"


def parse_password_hash(encoded: str) -> Tuple[int, bytes, bytes]:
    cleaned = encoded.strip().strip("'").strip('"')
    parts = cleaned.split("$")
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        raise ValueError("AUTH_PASSWORD_HASH must have format pbkdf2_sha256$<iters>$<salt_hex>$<dk_hex>")
    iters = int(parts[1])
    if iters < 10_000:
        raise ValueError("PBKDF2 iterations must be >= 10000")
    salt = bytes.fromhex(parts[2])
    dk = bytes.fromhex(parts[3])
    if len(salt) < 8 or len(dk) < 16:
        raise ValueError("Invalid salt or derived key length in AUTH_PASSWORD_HASH")
    return iters, salt, dk


def verify_password_pbkdf2(password: str, iters: int, salt: bytes, expected_dk: bytes) -> bool:
    computed = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iters)
    return hmac.compare_digest(computed, expected_dk)


def parse_bool_env(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


# ---------------------------------------------------------------------------
# Persistent Login Counter (Thread-Safe + Atomic Write + Graceful Fallback)
# ---------------------------------------------------------------------------

class LoginCounterStore:
    def __init__(self, primary_path: str, fallback_path: str = FALLBACK_STATS_FILE) -> None:
        self._lock = threading.Lock()
        self._fallback_path = pathlib.Path(fallback_path)
        self._path = self._resolve_writable_path(pathlib.Path(primary_path))
        self._count = self._load_count(self._path)

    def _resolve_writable_path(self, candidate: pathlib.Path) -> pathlib.Path:
        if self._can_write_path(candidate):
            return candidate
        sys.stderr.write(
            f"[pms-auth] WARN: STATS_FILE path '{candidate}' is not writable; "
            f"falling back to '{self._fallback_path}'\n"
        )
        sys.stderr.flush()
        return self._fallback_path

    @staticmethod
    def _can_write_path(target: pathlib.Path) -> bool:
        try:
            parent = target.parent
            parent.mkdir(parents=True, exist_ok=True)
            probe = parent / f".pms_probe_{os.getpid()}_{threading.get_ident()}"
            with open(probe, "wb") as f:
                f.write(b"ok")
            probe.unlink(missing_ok=True)
            return True
        except Exception:
            return False

    @staticmethod
    def _load_count(path: pathlib.Path) -> int:
        try:
            if not path.exists():
                return 0
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                val = int(data.get("loginCount", 0))
                return max(0, val)
        except Exception as exc:
            sys.stderr.write(f"[pms-auth] WARN: Failed to read stats file '{path}': {exc}\n")
            sys.stderr.flush()
        return 0

    def _atomic_write(self, path: pathlib.Path, count: int) -> None:
        payload = {
            "loginCount": count,
            "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        }
        raw = (json.dumps(payload, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.parent / f".{path.name}.tmp.{os.getpid()}.{threading.get_ident()}"
        with open(tmp, "wb") as f:
            f.write(raw)
            f.flush()
            os.fsync(f.fileno())
        os.replace(tmp, path)

    @property
    def active_path(self) -> str:
        return str(self._path)

    def get_count(self) -> int:
        with self._lock:
            return self._count

    def increment(self) -> int:
        with self._lock:
            self._count += 1
            try:
                self._atomic_write(self._path, self._count)
            except Exception as exc:
                sys.stderr.write(
                    f"[pms-auth] WARN: Failed writing '{self._path}' ({exc}); "
                    f"retrying fallback '{self._fallback_path}'\n"
                )
                sys.stderr.flush()
                if self._path != self._fallback_path:
                    self._path = self._fallback_path
                    try:
                        self._atomic_write(self._path, self._count)
                    except Exception as exc2:
                        sys.stderr.write(f"[pms-auth] WARN: Fallback write failed: {exc2}\n")
                        sys.stderr.flush()
            return self._count


# ---------------------------------------------------------------------------
# Auth Service State (Config + Session Signing + Sliding-Window Rate Limiter)
# ---------------------------------------------------------------------------

class AuthConfig:
    def __init__(self) -> None:
        self.host = os.environ.get("AUTH_HOST", "0.0.0.0").strip() or "0.0.0.0"
        self.port = int(os.environ.get("AUTH_PORT", "8000"))

        self.username = os.environ.get("AUTH_USERNAME", "").strip()
        raw_hash = os.environ.get("AUTH_PASSWORD_HASH", "").strip()
        self.session_secret = os.environ.get("SESSION_SECRET", "").strip()

        if not self.username:
            raise RuntimeError("Missing required environment variable: AUTH_USERNAME")
        if not raw_hash:
            raise RuntimeError("Missing required environment variable: AUTH_PASSWORD_HASH")
        if not self.session_secret or len(self.session_secret) < 16:
            raise RuntimeError("Missing or too-short environment variable: SESSION_SECRET (min 16 chars)")

        self.pbkdf2_iters, self.pbkdf2_salt, self.pbkdf2_dk = parse_password_hash(raw_hash)
        self.username_bytes = self.username.encode("utf-8")
        self.secret_bytes = self.session_secret.encode("utf-8")

        self.session_ttl_sec = max(300, int(float(os.environ.get("SESSION_TTL_HOURS", "24")) * 3600))
        self.remember_ttl_sec = max(
            self.session_ttl_sec,
            int(float(os.environ.get("SESSION_REMEMBER_TTL_HOURS", "168")) * 3600),
        )
        self.cookie_secure = parse_bool_env("COOKIE_SECURE", True)

        self.rate_window_sec = max(30, int(os.environ.get("RATE_LIMIT_WINDOW_SEC", "300")))
        self.rate_max_failures = max(1, int(os.environ.get("RATE_LIMIT_MAX_FAILURES", "10")))

        stats_file = os.environ.get("STATS_FILE", DEFAULT_STATS_FILE).strip() or DEFAULT_STATS_FILE
        self.counter = LoginCounterStore(stats_file)

        self._lock = threading.Lock()
        self._failures: Dict[str, Deque[float]] = {}

    def verify_credentials(self, username: str, password: str) -> bool:
        # Always run PBKDF2 even if username mismatches to avoid timing side-channel
        user_ok = hmac.compare_digest(username.encode("utf-8"), self.username_bytes)
        pwd_ok = verify_password_pbkdf2(password, self.pbkdf2_iters, self.pbkdf2_salt, self.pbkdf2_dk)
        return user_ok and pwd_ok

    def check_rate_limit(self, client_ip: str) -> Tuple[bool, int]:
        """Returns (allowed, retry_after_sec)."""
        now = time.monotonic()
        cutoff = now - self.rate_window_sec
        with self._lock:
            dq = self._failures.get(client_ip)
            if not dq:
                return True, 0
            while dq and dq[0] <= cutoff:
                dq.popleft()
            if not dq:
                self._failures.pop(client_ip, None)
                return True, 0
            if len(dq) >= self.rate_max_failures:
                retry_after = max(1, int(self.rate_window_sec - (now - dq[0])) + 1)
                return False, retry_after
            return True, 0

    def record_failure(self, client_ip: str) -> None:
        now = time.monotonic()
        cutoff = now - self.rate_window_sec
        with self._lock:
            dq = self._failures.setdefault(client_ip, collections.deque())
            while dq and dq[0] <= cutoff:
                dq.popleft()
            dq.append(now)
            # Prevent unbounded memory growth under distributed scans
            if len(self._failures) > 10_000:
                stale = [ip for ip, q in self._failures.items() if not q or q[-1] <= cutoff]
                for ip in stale:
                    self._failures.pop(ip, None)

    def clear_failures(self, client_ip: str) -> None:
        with self._lock:
            self._failures.pop(client_ip, None)

    def issue_token(self, account: str, ttl_sec: int) -> str:
        now = int(time.time())
        payload = {
            "sub": account,
            "iat": now,
            "exp": now + ttl_sec,
            "v": 1,
        }
        payload_b64 = b64url_encode(json.dumps(payload, separators=(",", ":"), ensure_ascii=False).encode("utf-8"))
        sig = hmac.new(self.secret_bytes, payload_b64.encode("ascii"), hashlib.sha256).digest()
        return f"{payload_b64}.{b64url_encode(sig)}"

    def verify_token(self, token: str) -> Optional[Dict[str, object]]:
        if not token or "." not in token or len(token) > 2048:
            return None
        parts = token.split(".")
        if len(parts) != 2:
            return None
        payload_b64, sig_b64 = parts
        expected_sig = hmac.new(self.secret_bytes, payload_b64.encode("ascii"), hashlib.sha256).digest()
        try:
            got_sig = b64url_decode(sig_b64)
        except Exception:
            return None
        if not hmac.compare_digest(got_sig, expected_sig):
            return None
        try:
            payload = json.loads(b64url_decode(payload_b64).decode("utf-8"))
        except Exception:
            return None
        if not isinstance(payload, dict):
            return None
        sub = payload.get("sub")
        exp = payload.get("exp")
        if not isinstance(sub, str) or not isinstance(exp, int):
            return None
        if exp <= int(time.time()):
            return None
        if not hmac.compare_digest(sub.encode("utf-8"), self.username_bytes):
            return None
        return payload

    def build_set_cookie(self, token: str, ttl_sec: int) -> str:
        attrs = [
            f"{COOKIE_NAME}={token}",
            "Path=/",
            "HttpOnly",
            "SameSite=Lax",
            f"Max-Age={ttl_sec}",
        ]
        if self.cookie_secure:
            attrs.append("Secure")
        return "; ".join(attrs)

    def build_clear_cookie(self) -> str:
        attrs = [
            f"{COOKIE_NAME}=",
            "Path=/",
            "HttpOnly",
            "SameSite=Lax",
            "Max-Age=0",
            "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
        ]
        if self.cookie_secure:
            attrs.append("Secure")
        return "; ".join(attrs)


# ---------------------------------------------------------------------------
# HTTP Request Handler
# ---------------------------------------------------------------------------

def make_handler(cfg: AuthConfig):
    class AuthHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"
        server_version = "PMSAuth/1.0"

        def log_message(self, fmt: str, *args) -> None:
            # Structured minimal access log (never logs passwords or cookies)
            client_ip = self._client_ip()
            sys.stdout.write(f"[pms-auth] {client_ip} - {fmt % args}\n")
            sys.stdout.flush()

        def _client_ip(self) -> str:
            x_real = (self.headers.get("X-Real-IP") or "").strip()
            if x_real:
                return x_real
            xff = (self.headers.get("X-Forwarded-For") or "").strip()
            if xff:
                return xff.split(",")[0].strip()
            return self.client_address[0] if self.client_address else "unknown"

        def _extract_session_payload(self) -> Optional[Dict[str, object]]:
            raw_cookie = self.headers.get("Cookie", "")
            if not raw_cookie:
                return None
            jar = http.cookies.SimpleCookie()
            try:
                jar.load(raw_cookie)
            except Exception:
                return None
            morsel = jar.get(COOKIE_NAME)
            if not morsel:
                return None
            return cfg.verify_token(morsel.value)

        def _send_json(
            self,
            status: int,
            body: Dict[str, object],
            extra_headers: Optional[Dict[str, str]] = None,
        ) -> None:
            raw = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
            self.send_header("Pragma", "no-cache")
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:
            path = urlsplit(self.path).path

            if path == "/api/auth/health":
                self._send_json(200, {"status": "ok"})
                return

            if path == "/api/auth/stats":
                self._send_json(200, {"loginCount": cfg.counter.get_count()})
                return

            if path == "/api/auth/check":
                payload = self._extract_session_payload()
                if payload:
                    self._send_json(
                        200,
                        {"authenticated": True, "account": payload["sub"]},
                        extra_headers={"X-Auth-User": str(payload["sub"])},
                    )
                else:
                    self._send_json(401, {"authenticated": False})
                return

            if path == "/api/auth/session":
                payload = self._extract_session_payload()
                count = cfg.counter.get_count()
                if payload:
                    self._send_json(
                        200,
                        {
                            "authenticated": True,
                            "account": payload["sub"],
                            "expiresAt": payload["exp"],
                            "loginCount": count,
                        },
                    )
                else:
                    self._send_json(401, {"authenticated": False, "loginCount": count})
                return

            self._send_json(404, {"error": "not_found"})

        def do_POST(self) -> None:
            path = urlsplit(self.path).path

            if path == "/api/auth/logout":
                self._send_json(
                    200,
                    {"authenticated": False},
                    extra_headers={"Set-Cookie": cfg.build_clear_cookie()},
                )
                return

            if path == "/api/auth/login":
                client_ip = self._client_ip()
                allowed, retry_after = cfg.check_rate_limit(client_ip)
                if not allowed:
                    self._send_json(
                        429,
                        {
                            "authenticated": False,
                            "error": "too_many_requests",
                            "message": "登录尝试过于频繁，请稍后再试",
                        },
                        extra_headers={"Retry-After": str(retry_after)},
                    )
                    return

                try:
                    length = int(self.headers.get("Content-Length", "0"))
                except ValueError:
                    self._send_json(400, {"authenticated": False, "error": "invalid_content_length"})
                    return

                if length <= 0 or length > MAX_BODY_BYTES:
                    self._send_json(400, {"authenticated": False, "error": "invalid_body_size"})
                    return

                raw = self.rfile.read(length)
                try:
                    data = json.loads(raw.decode("utf-8"))
                except Exception:
                    self._send_json(400, {"authenticated": False, "error": "invalid_json"})
                    return

                if not isinstance(data, dict):
                    self._send_json(400, {"authenticated": False, "error": "invalid_payload"})
                    return

                username = str(data.get("username", "")).strip()
                password = str(data.get("password", ""))
                remember = bool(data.get("remember", False))

                if not username or not password:
                    cfg.record_failure(client_ip)
                    self._send_json(
                        401,
                        {"authenticated": False, "error": "invalid_credentials"},
                    )
                    return

                if not cfg.verify_credentials(username, password):
                    cfg.record_failure(client_ip)
                    self._send_json(
                        401,
                        {"authenticated": False, "error": "invalid_credentials"},
                    )
                    return

                cfg.clear_failures(client_ip)
                new_count = cfg.counter.increment()
                ttl = cfg.remember_ttl_sec if remember else cfg.session_ttl_sec
                token = cfg.issue_token(cfg.username, ttl)
                self._send_json(
                    200,
                    {
                        "authenticated": True,
                        "account": cfg.username,
                        "expiresIn": ttl,
                        "loginCount": new_count,
                    },
                    extra_headers={"Set-Cookie": cfg.build_set_cookie(token, ttl)},
                )
                return

            self._send_json(404, {"error": "not_found"})

    return AuthHandler


# ---------------------------------------------------------------------------
# CLI Entrypoint
# ---------------------------------------------------------------------------

def main() -> None:
    parser = argparse.ArgumentParser(description="PMS·LAB Zero-Dependency Auth Server & Hash Tool")
    parser.add_argument(
        "--hash-password",
        nargs="?",
        const="__PROMPT__",
        default=None,
        help="Generate a pbkdf2_sha256 hash (pass password arg, pipe via stdin, or enter interactively)",
    )
    parser.add_argument(
        "--iterations",
        type=int,
        default=DEFAULT_PBKDF2_ITERS,
        help=f"PBKDF2-SHA256 iteration count (default: {DEFAULT_PBKDF2_ITERS})",
    )
    parser.add_argument(
        "--generate-secret",
        action="store_true",
        help="Generate a random 64-hex-char SESSION_SECRET",
    )
    args = parser.parse_args()

    if args.generate_secret:
        print(secrets.token_hex(32))
        return

    if args.hash_password is not None:
        if args.hash_password != "__PROMPT__":
            pwd = args.hash_password
        elif not sys.stdin.isatty():
            pwd = sys.stdin.read().rstrip("\r\n")
        else:
            pwd = getpass.getpass("Password to hash: ")
        if not pwd:
            print("Error: password cannot be empty", file=sys.stderr)
            sys.exit(2)
        print(hash_password_pbkdf2(pwd, iterations=args.iterations))
        return

    cfg = AuthConfig()
    httpd = ThreadingHTTPServer((cfg.host, cfg.port), make_handler(cfg))
    httpd.daemon_threads = True
    sys.stdout.write(
        f"[pms-auth] Listening on http://{cfg.host}:{cfg.port} "
        f"(user={cfg.username}, secure_cookie={cfg.cookie_secure}, "
        f"ttl={cfg.session_ttl_sec // 3600}h/{cfg.remember_ttl_sec // 3600}h, "
        f"stats={cfg.counter.active_path}, loginCount={cfg.counter.get_count()})\n"
    )
    sys.stdout.flush()
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
