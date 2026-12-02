#!/bin/sh
# Local preview at http://localhost:4000 (uses the Jekyll gems installed with `gem install --user-install`).
cd "$(dirname "$0")" || exit 1
export PATH="$(ruby -e 'print Gem.user_dir')/bin:$PATH"
exec jekyll serve --livereload "$@"
