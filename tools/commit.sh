#!/usr/bin/env bash
# Commit only the given paths, while others may work in the same checkout.
#   tools/commit.sh "Subject line" path1 [path2 ...]
#
# Why this exists: `git commit -- <paths>` (a path-limited commit) always
# creates a temporary index and then UNLINKS .git/index.lock and
# .git/next-index-*.lock. Where a folder may be shared without the right to
# delete, every such commit would leave stale locks.
# This script builds the commit with plumbing in a private index instead, so
# git only ever creates and renames files, never deletes any. It also takes a
# flock (lock file in tmp/, not .git) so commits queue instead of colliding.
# Never rm .git/*.lock by hand.
#
# Two settings of a checkout, both optional:
#   git config rome.check <command>   run as `<command> <parent> <tree>` before each commit; if it fails, nothing is saved
#   git config rome.second <git dir>  a second repository over the same folder, for files that this one ignores: those of
#                                     the given paths are committed there
set -u
[ $# -ge 2 ] || { echo "usage: $0 \"message\" path..." >&2; exit 2; }
msg=$1; shift
cd "$(git rev-parse --show-toplevel)" || exit 1
mkdir -p tmp
exec 9>>tmp/.git-commit.lock
flock -w 600 9 || { echo "could not get commit lock after 600 s" >&2; exit 1; }
export GIT_OPTIONAL_LOCKS=0
: "${GIT_AUTHOR_NAME:=Claude}" "${GIT_AUTHOR_EMAIL:=noreply@anthropic.com}"
export GIT_AUTHOR_NAME GIT_AUTHOR_EMAIL GIT_COMMITTER_NAME=${GIT_COMMITTER_NAME:-$GIT_AUTHOR_NAME} GIT_COMMITTER_EMAIL=${GIT_COMMITTER_EMAIL:-$GIT_AUTHOR_EMAIL}
err=tmp/.commit.err
retry() { # retry a command while git reports a lock held by another process
  local i
  for i in $(seq 1 20); do
    "$@" 2>"$err" && return 0
    grep -q '\.lock' "$err" || { cat "$err" >&2; return 1; }
    sleep 3
  done
  cat "$err" >&2; echo "still locked; see 'pgrep -a git'. Do not delete the lock." >&2; return 1
}

save() { # save <git dir> path...: one commit in that repository
export GIT_DIR=$1 GIT_WORK_TREE=$PWD; shift
idx=tmp/commit-index-$$-$(date +%s%N)   # private index; a new name each time, as a lock may stay behind
parent=$(git rev-parse -q --verify HEAD) || parent=
export GIT_INDEX_FILE=$idx
if [ -n "$parent" ]; then retry git read-tree HEAD || exit 1; fi
retry git add -A -- "$@" || exit 1  # -A here only means "also stage removals" inside the given paths
tree=$(git write-tree) || exit 1
if [ -n "$parent" ] && [ "$tree" = "$(git rev-parse HEAD^{tree})" ]; then
  echo "nothing to commit for the given paths"; : >"$idx"; unset GIT_INDEX_FILE; return 0
fi
check=$(git config rome.check)
if [ -n "$check" ]; then
  $check "${parent:--}" "$tree" || { echo "Not saved. Repair the lines above and run this again." >&2; : >"$idx"; exit 1; }
fi
if [ -n "$parent" ]; then new=$(git commit-tree "$tree" -p "$parent" -m "$msg"); else new=$(git commit-tree "$tree" -m "$msg"); fi
[ -n "$new" ] || exit 1
unset GIT_INDEX_FILE
# Move the branch ref with a rename. `git update-ref` on the checked-out branch
# locks HEAD.lock for the HEAD reflog and then unlinks it (a delete), so write
# the ref file ourselves: the flock above makes this safe among our commits.
branch=$(git symbolic-ref -q HEAD) || { echo "detached HEAD: not supported" >&2; exit 1; }
gitdir=$(git rev-parse --git-dir)
cur=$(git rev-parse -q --verify "$branch" || true)
[ "$cur" = "$parent" ] || { echo "branch moved during commit; rerun" >&2; exit 1; }
printf '%s\n' "$new" >"$gitdir/$branch.new.$$" && mv -f "$gitdir/$branch.new.$$" "$gitdir/$branch" || exit 1
printf '%s %s %s <%s> %s +0000\tcommit: %s\n' "${parent:-0000000000000000000000000000000000000000}" "$new" "$GIT_AUTHOR_NAME" "$GIT_AUTHOR_EMAIL" "$(date +%s)" "$msg" >>"$gitdir/logs/$branch"
retry git add -A -- "$@"            # refresh the real index for these paths only
: >"$idx"                           # cannot delete; ignored scratch (tmp/)
git log --oneline -1
}

main=$(git rev-parse --absolute-git-dir)
second=$(git config rome.second)
if [ -n "$second" ] && [ -d "$second" ]; then
  mine=(); other=()
  for p in "$@"; do if git check-ignore -q -- "$p"; then other+=("$p"); else mine+=("$p"); fi; done
  [ ${#other[@]} -eq 0 ] || save "$PWD/$second" "${other[@]}"
  [ ${#mine[@]} -eq 0 ] || save "$main" "${mine[@]}"
  left=$(git --git-dir="$PWD/$second" --work-tree="$PWD" status --short)
  [ -z "$left" ] || printf 'Not saved yet in %s:\n%s\n' "$second" "$left"
  export GIT_DIR=$main
else
  save "$main" "$@"
fi

# City data holds everybody's changes at once, so it tends to be left: say so.
rest=$(git status --short -- data/city)
[ -z "$rest" ] || printf 'City data still waits to be saved. Unless you are in the middle of changing it, commit it too:\n%s\n' "$rest"
