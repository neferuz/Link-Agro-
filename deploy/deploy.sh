#!/usr/bin/env bash
# Выкладка: npm run build && deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
HOST=root@169.58.93.179
SSH=(ssh -o BatchMode=yes -o ConnectTimeout=8)
"${SSH[@]}" $HOST 'mkdir -p /opt/karals'
rsync -a -e "${SSH[*]}" --relative --exclude __pycache__ dist server/app server/requirements.txt deploy $HOST:/opt/karals/
"${SSH[@]}" $HOST 'bash -s' <<'R'
set -euo pipefail
cd /opt/karals
docker compose -f deploy/compose.yml up -d --build 2>&1 | tail -4
for _ in $(seq 20); do curl -sf http://127.0.0.1:3420/health >/dev/null && ok=1 && break; sleep 1; done
[ "${ok:-}" ] || { docker logs --tail 20 karals-web-1; exit 1; }
SITE=karals.bronly-hub.uz.conf
if [ ! -e /etc/nginx/sites-enabled/$SITE ]; then
  cp deploy/$SITE /etc/nginx/sites-available/
  ln -s /etc/nginx/sites-available/$SITE /etc/nginx/sites-enabled/
  nginx -t 2>/dev/null || { rm /etc/nginx/sites-enabled/$SITE; echo "nginx: ошибка, откат"; exit 1; }
  systemctl reload nginx
fi
echo "Готово"
R
