# dotfiles

Shell bootstrap, aliases, git config, and a few helper scripts.

## Setup

Clone the repo anywhere, then source `bootstrap.sh` from your shell startup file:

```sh
source /absolute/path/to/dotfiles/bootstrap.sh
```

Set up Git with the helper script:

```sh
/absolute/path/to/dotfiles/bin/setup-git
```

That writes:

```ini
[include]
    path = /absolute/path/to/dotfiles/gitconfig
```

If you already maintain `~/.gitconfig`, keep your extra sections there and only include the shared file from this repo. See [gitconfig.home.example](gitconfig.home.example) for the shape.

Set up Pi (instructions, agents, extensions, skills, settings):

```sh
/absolute/path/to/dotfiles/bin/setup-pi --profile claude-bridge
```

That writes into `~/.pi/agent/`. See [pi/README.md](pi/README.md) for the layout, profiles, and local overrides.

Set up Claude Code (instructions, agents, hooks, skills, settings):

```sh
/absolute/path/to/dotfiles/bin/setup-claude
```

That writes into `~/.claude/`. The `claude` alias starts the `architect` agent; `command claude` runs plain Claude Code.

`bin/setup-claude` overwrites `~/.claude/settings.json` from `claude/settings.json` plus `claude/settings.local.json`, keeping a `.bak` of the previous file. Gateway config and secrets go in `claude/settings.local.json` (gitignored); see `claude/settings.local.example.json`.

Each agent also gets an `<agent>-gw` relay (generated from `claude/gw-relay.md.tmpl`) that runs it headless on the shared LLM gateway through `claude/bin/claude-gw` instead of the claude.ai subscription. Routes and gateway models default from `claude/gw-defaults.json`; your changes live in `~/.claude/gw-state.json`. It needs `CLAUDE_GW_BASE_URL` (gateway root, without `/v1`) and `LLM_GATEWAY_API_KEY` in `local.sh`; see `local.example.sh`. Inside Claude Code use `/llm-gateway [status | on [agent] | off [agent] | model <agent> <model>]`, or `claude-gw` with the same arguments in a shell; the status line lists the agents on the gateway.

Set up OpenCode (instructions, agents, commands, skills, config):

```sh
/absolute/path/to/dotfiles/bin/setup-opencode --profile 9router
```

That writes into `~/.config/opencode/`. See [opencode/README.md](opencode/README.md) for the layout, profiles, and providers.

Set up agent-cli (agent definitions, skills, global instructions, config):

```sh
/absolute/path/to/dotfiles/bin/setup-agents
```

`agents/` holds what agent-cli reads from `~/.agents` (`AGENTS.md`, `agents/*.md`, `skills/*/`); `agent-cli/` holds its shared `config.yaml`, `config.local.example.yaml` and your untracked `config.local.yaml`. The script links `~/.agents` to `agents/`, `~/.config/agent-cli/config.yaml` to `agent-cli/config.yaml` and, when it exists, `~/.config/agent-cli/config.local.yaml` to `agent-cli/config.local.yaml`, so an edit under `~/.agents` is an edit in the repository. It is idempotent: a correct link is left alone, anything else at the destination is moved to `<name>.backup-<timestamp>` first and nothing is deleted. `--dry-run` prints the plan without changing anything.

Machine-specific providers (a company gateway and its key variable), aliases and profiles go in `agent-cli/config.local.yaml` in the repository, which agent-cli merges over the shared file through the link in `~/.config/agent-cli/`. It is ignored by git and the script never creates it. On a new machine, copy `agent-cli/config.local.example.yaml` to `agent-cli/config.local.yaml`, edit it, and run `bin/setup-agents` again.

Agent files name a role (`primary`, `worker`, `strong`, `cheap`) instead of a model, and the active profile maps each role to a model: `claude` in the shared config, any others in the local file. Switch with `agent-cli profile NAME`, or `/profile NAME` in the chat. The active profile is stored per machine in `~/.local/state/agent-cli/profile` (outside the repository); without it the config's `profile` applies. This needs an `agent-cli` build that has profiles.

Terminal emulator and prompt setup lives in [terminal/README.md](terminal/README.md).

Install common macOS packages with Homebrew:

```sh
brew bundle --file /absolute/path/to/dotfiles/Brewfile
```

## Commit message generation

Pipe a prompt containing the staged diff to `scripts/ai-commit-msg`:

```sh
git diff --cached | /absolute/path/to/dotfiles/scripts/ai-commit-msg
```

The command calls the LLM gateway's chat completions API directly with `curl` and `jq` and uses the `glm-5.3-flash` model. It does not need PiBoard or the Pi extension. It requires `LLM_GATEWAY_BASE_URL` (including `/v1`) and `LLM_GATEWAY_API_KEY` (see `local.example.sh`). It prints a message without creating a commit.

## Layout

- `bootstrap.sh`: entrypoint, resolves the repo path dynamically.
- `Brewfile`: common Homebrew CLI tools, fonts, and terminal apps.
- `aliases/`: tracked shell aliases and functions.
- `alfred/`: Alfred workflow scripts and setup notes.
- `pi/`: Pi instructions, agents, extensions, skills, profiles, and settings overlays. See [pi/README.md](pi/README.md).
- `claude/`: Claude Code instructions, agents, and settings overlays. Shell commands are guarded by [agent-guard](https://github.com/semiherdogan/agent-guard), which must be on `PATH`; without it the `PreToolUse` hook in `claude/settings.json` blocks every shell command.
- `opencode/`: OpenCode instructions, agents, commands, profiles, and config overlays. See [opencode/README.md](opencode/README.md).
- `scripts/`: small project helpers.
- `terminal/`: terminal emulator and prompt configs. See [terminal/README.md](terminal/README.md).
- `work.sh`: optional untracked work-specific commands.
- `local.sh`: optional untracked machine-specific commands.
- `bin/setup-git`: configures Git include and global ignore paths for the current repo location.
- `bin/setup-pi`: installs `pi/` into `~/.pi/agent`.
- `bin/setup-claude`: installs `claude/` into `~/.claude`.
- `bin/setup-opencode`: installs `opencode/` into `~/.config/opencode`.

Use the example files as a starting point:

```sh
cp /absolute/path/to/dotfiles/work.example.sh /absolute/path/to/dotfiles/work.sh
cp /absolute/path/to/dotfiles/local.example.sh /absolute/path/to/dotfiles/local.sh
```

## Validation

Run:

```sh
/absolute/path/to/dotfiles/bin/check
```
