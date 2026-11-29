---
name: llm-gateway
description: Show or switch the LLM gateway that implementer-gw uses (on, off, status).
argument-hint: "[on|off|status]"
disable-model-invocation: true
allowed-tools: Bash(~/.claude/bin/claude-gw *)
---

!`~/.claude/bin/claude-gw ctl $ARGUMENTS`

Reply with the line above verbatim and nothing else.
