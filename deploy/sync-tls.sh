#!/usr/bin/env bash
# =============================================================================
# deploy/sync-tls.sh
# 同步 Let's Encrypt IP 证书至 /opt/powermarket/tls 并平滑重载 powermarket-gateway
# 对齐同机 inwork-assistant-tls-sync 运维规范
# =============================================================================

set -euo pipefail

SRC_DIR="${TLS_SRC_DIR:-/opt/order-ai-test-20261001/runtime/tls-public/current}"
DST_DIR="${TLS_DST_DIR:-/opt/powermarket/tls}"
CONTAINER_NAME="${GATEWAY_CONTAINER:-powermarket-gateway}"

# Resolve source cert & key filenames (support both fullchain/privkey and cert/key conventions)
if [[ -f "${SRC_DIR}/fullchain.pem" && -f "${SRC_DIR}/privkey.pem" ]]; then
  SRC_CERT="${SRC_DIR}/fullchain.pem"
  SRC_KEY="${SRC_DIR}/privkey.pem"
elif [[ -f "${SRC_DIR}/cert.pem" && -f "${SRC_DIR}/key.pem" ]]; then
  SRC_CERT="${SRC_DIR}/cert.pem"
  SRC_KEY="${SRC_DIR}/key.pem"
else
  echo "[powermarket-tls-sync] ERROR: TLS certificate files not found in ${SRC_DIR}" >&2
  exit 1
fi

if [[ ! -s "${SRC_CERT}" || ! -s "${SRC_KEY}" ]]; then
  echo "[powermarket-tls-sync] ERROR: Source TLS files in ${SRC_DIR} are empty" >&2
  exit 1
fi

mkdir -p "${DST_DIR}"
chmod 755 "${DST_DIR}"

DST_CERT="${DST_DIR}/cert.pem"
DST_KEY="${DST_DIR}/key.pem"

sha_of() {
  if [[ -f "$1" ]]; then
    sha256sum "$1" | awk '{print $1}'
  else
    echo ""
  fi
}

CHANGED=0
if [[ "$(sha_of "${SRC_CERT}")" != "$(sha_of "${DST_CERT}")" ]]; then
  install -m 0644 "${SRC_CERT}" "${DST_CERT}.tmp"
  mv -f "${DST_CERT}.tmp" "${DST_CERT}"
  CHANGED=1
fi

if [[ "$(sha_of "${SRC_KEY}")" != "$(sha_of "${DST_KEY}")" ]]; then
  install -m 0600 "${SRC_KEY}" "${DST_KEY}.tmp"
  mv -f "${DST_KEY}.tmp" "${DST_KEY}"
  CHANGED=1
fi

if [[ "${CHANGED}" -eq 1 ]]; then
  echo "[powermarket-tls-sync] Updated TLS certificate in ${DST_DIR}"
  if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -qx "${CONTAINER_NAME}"; then
    docker exec "${CONTAINER_NAME}" nginx -t
    docker exec "${CONTAINER_NAME}" nginx -s reload
    echo "[powermarket-tls-sync] Gracefully reloaded ${CONTAINER_NAME}"
  else
    echo "[powermarket-tls-sync] Container ${CONTAINER_NAME} not running yet; skipped reload"
  fi
else
  echo "[powermarket-tls-sync] TLS certificate unchanged; no reload needed"
fi
