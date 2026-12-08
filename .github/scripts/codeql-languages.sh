# SPDX-License-Identifier: MPL-2.0
# SPDX-FileCopyrightText: 2026 Jonathan D.A. Jewell (hyperpolymath)
set -euo pipefail

# Inspect tracked files, never execute the source being analysed. The Actions
# language always applies because this repository contains this workflow.
languages='"actions"'
if [[ -n "$(git ls-files -- '*.py' '*.pyi')" ]]; then
  languages+=',"python"'
fi
if [[ -n "$(git ls-files -- '*.js' '*.jsx' '*.mjs' '*.cjs' '*.ts' '*.tsx' '*.mts' '*.cts')" ]]; then
  languages+=',"javascript-typescript"'
fi
printf '{"language":[%s]}\n' "$languages"
