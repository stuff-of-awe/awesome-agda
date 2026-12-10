# SPDX-License-Identifier: MPL-2.0
# SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell (hyperpolymath)
set -euo pipefail
detector="$(cd "$(dirname "$0")/../.github/scripts" && pwd)/codeql-languages.sh"
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
cd "$scratch"
git init -q
check() {
  local actual
  actual=$(bash "$detector")
  [[ "$actual" == "$1" ]] || { printf 'Expected %s; got %s\n' "$1" "$actual" >&2; exit 1; }
}
check '{"language":["actions"]}'
mkdir -p tests
printf 'pass\n' > tests/check.py
git add tests/check.py
check '{"language":["actions","python"]}'
printf 'export {}\n' > tests/check.js
git add tests/check.js
check '{"language":["actions","python","javascript-typescript"]}'
git rm -q -f tests/check.py
check '{"language":["actions","javascript-typescript"]}'
git rm -q -f tests/check.js
printf 'pass\n' > untracked.py
check '{"language":["actions"]}'
mkdir -p tests
printf 'export {}\n' > tests/check.mts
git add tests/check.mts
check '{"language":["actions","javascript-typescript"]}'
printf 'All 6 CodeQL language selection controls passed.\n'
