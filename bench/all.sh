#!/bin/zsh
set -e
usage='usage: bench/all.sh <work folder> [claude gemini-agy qwen]'
[[ -n "$1" ]] || { print -u2 "$usage"; exit 2; }
mkdir -p "$1"; work=${1:A}; shift
ais=(${@:-claude gemini-agy qwen})
[[ $# -gt 0 ]] || ais=(claude gemini-agy qwen)
here=${0:A:h}; src=$work/src; mkdir -p "$src"
for repo in fangz-cs/ClarifyCodeBench allenai/IFBench BenWilcox8/arctic-qa; do
  [[ -d "$src/${repo:t}" ]] || git clone -q --depth 1 "https://github.com/$repo.git" "$src/${repo:t}"
done
[[ -x "$src/venv/bin/python" ]] || { python3 -m venv "$src/venv"; "$src/venv/bin/pip" install -q -r "$src/IFBench/requirements.txt" setuptools; }
python3 -I "$here/prepare.py" "$src" "$src/main.json"
versions=$(cd "$here/.." && node -e 'import("./src/versions.js").then((m) => console.log(m.versions().slice(-3).join(",")))')
export BENCH_SOURCES=$src BENCH_URL=http://127.0.0.1:${BENCH_PORT:-8199}
RATE_LIMIT=100000 PORT=${BENCH_PORT:-8199} HOST=127.0.0.1 node "$here/../src/web/server.js" >"$work/server.log" 2>&1 &
server=$!
trap 'kill $server' EXIT
sleep 1
jobs=()
for ai in $ais; do
  { node "$here/run.mjs" $ai $versions "$here/habits.json" "$work/habits" 2 new-vague,new-clear; node "$here/run.mjs" $ai $versions "$src/main.json" "$work/runs" 1; } >"$work/$ai.log" 2>&1 &
  jobs+=($!)
done
wait $jobs
node "$here/judge.mjs" "$src/main.json" "$work/runs"
node "$here/report.mjs" "$work/runs" "$work/habits" "$here/results.json"
