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
exam=${BENCH_EXAM:?set BENCH_EXAM to a new word, so that nobody has seen the tasks}
python3 -I "$here/prepare.py" "$src" "$src/public.json" "$exam"
python3 "$here/work.py" "$exam" 16 "$src/work.json"
python3 -c 'import json,sys; json.dump(sum((json.load(open(p)) for p in sys.argv[2:]), []), open(sys.argv[1], "w"), ensure_ascii=False)' "$src/exam.json" "$src/public.json" "$src/work.json" "$here/quality.json"
versions=$(cd "$here/.." && node -e 'import("./src/versions.js").then((m) => console.log(m.versions().slice(-3).join(",")))')
export BENCH_SOURCES=$src BENCH_URL=http://127.0.0.1:${BENCH_PORT:-8199}
RATE_LIMIT=100000 PORT=${BENCH_PORT:-8199} HOST=127.0.0.1 node "$here/../src/web/server.js" >"$work/server.log" 2>&1 &
server=$!
trap 'kill $server' EXIT
sleep 1
stage() {
  local jobs=() ai
  for ai in $ais; do
    { node "$here/run.mjs" $ai $2 "$1" "$3" 1; } >>"$work/$ai.log" 2>&1 &
    jobs+=($!)
  done
  wait $jobs
  node "$here/judge.mjs" "$1" "$3"
  node "$here/read.mjs" "$1" "$3"
}
newest=(${(s:,:)versions})
if [[ "${BENCH_FULL:-0}" != 1 ]] && (( ${#newest} > 1 )); then
  node "$here/gate.mjs" pick "$src/exam.json" "$src/small.json"
  stage "$src/small.json" "$newest[-2],$newest[-1]" "$work/small"
  passed=0
  node "$here/gate.mjs" check "$work/small" $newest[-2] $newest[-1] "$src/small.json" || passed=$?
  if (( passed )); then
    print "full exam not started; to run it anyway: BENCH_FULL=1"
    exit $(( passed == 1 ? 0 : passed ))
  fi
fi
stage "$src/exam.json" 0,$versions "$work/runs"
node "$here/report.mjs" "$work/runs" "$here/results.json"
