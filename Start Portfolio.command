#!/bin/zsh

cd -- "${0:A:h}" || exit 1

url="http://127.0.0.1:8000/"
if /usr/sbin/lsof -nP -iTCP:8000 -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Port 8000 is already in use. Opening the existing local server."
  open "$url"
  exit 0
fi

echo "Starting Portfolio at $url"
echo "Keep this window open. Press Control+C to stop the server."

python3 -m http.server 8000 --bind 127.0.0.1 &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null' EXIT
trap 'exit 0' INT TERM HUP

for attempt in {1..30}; do
  if ! kill -0 "$server_pid" 2>/dev/null; then
    wait "$server_pid"
    exit $?
  fi
  if curl --silent --fail --output /dev/null "$url"; then
    open "$url"
    wait "$server_pid"
    exit $?
  fi
  sleep 0.1
done

echo "The server is still starting. Open $url when it is ready."
wait "$server_pid"
