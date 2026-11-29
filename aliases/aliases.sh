####
#
# Bash Aliases
#
####

# General
alias q='exit 0'
alias :q='q'

alias ..='cd ../'
alias ll='ls -lah'

# Enable aliases to be sudo’ed
alias sudo='sudo '

# Claude Code: prompt only for plain interactive starts; flags, pipes and subcommands pass through.
unalias claude 2>/dev/null
claude() {
  local agent="architect"
  local subcommands=" agents attach auth auto-mode doctor gateway import install logs mcp plugin plugins purge respawn rm setup-token stop kill ultrareview update upgrade "
  local arg answer

  if [ -t 0 ] && [ -t 1 ] && [ -t 2 ]; then
    case "$subcommands" in
      *" ${1-} "*) [ -n "${1-}" ] && { command claude "$@"; return; } ;;
    esac
    for arg in "$@"; do
      case "$arg" in
        -p|--print|--agent|--agent=*|-h|--help|-v|--version) command claude "$@"; return ;;
      esac
    done
    printf 'Start as %s agent? [Y/n] ' "$agent" >&2
    read -r answer || { printf '\n' >&2; return 1; }
    case "$answer" in
      n|N|no|NO|No) command claude "$@" ;;
      *) command claude --agent "$agent" "$@" ;;
    esac
  else
    command claude "$@"
  fi
}

# Gateway implementer switch: claude-gw on|off|status
alias claude-gw='"$HOME/.claude/bin/claude-gw"'

# Folders
alias www='cd ~/Code ; ll'
alias www-bitcuket='cd ~/Code-bitbucket ; ll'
alias desk='cd ~/Desktop'
alias k='cd ~/Desktop'

alias ips="ifconfig -a | grep -o 'inet6\? \(addr:\)\?\s\?\(\(\([0-9]\+\.\)\{3\}[0-9]\+\)\|[a-fA-F0-9:]\+\)' | awk '{ sub(/inet6? (addr:)? ?/, \"\"); print }'"
alias curlt='curl -sS -o /dev/null -w "%{time_starttransfer}\n"'

alias cls='clear'

loop () {
    local count="$1"
    local i

    shift

    if [ -z "$count" ] || [ "$#" -eq 0 ]; then
        echo "Usage: loop <count> <command> [args ...]"
        return 1
    fi

    for ((i = 1; i <= count; i++)); do
        if [ "$#" -eq 1 ]; then
            sh -c "$1"
        else
            "$@"
        fi
    done
}

epoch2date(){
    local epoch="${1:-$(pbpaste)}"

    echo "$epoch"
    node -p "new Date(('$epoch'.replace('.', '') + '00000').slice(0, 13) * 1).toISOString().replace('T', ' ').replace(/\..+/, '')"
}

alias yolo-message='curl -sS https://whatthecommit.com/index.txt'

alias reload="exec ${SHELL} -l"

alias composer-here-latest='curl -sS https://getcomposer.org/installer | php'
alias composer-here-1='wget https://github.com/composer/composer/releases/download/1.10.26/composer.phar'
