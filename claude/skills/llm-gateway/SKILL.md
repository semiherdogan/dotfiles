---
name: llm-gateway
description: Show or switch which agents run on the LLM gateway and with which gateway model.
argument-hint: "[status | on [agent] | off [agent] | model <agent> <model>]"
disable-model-invocation: true
allowed-tools: Bash(~/.claude/bin/claude-gw *)
---

```!
~/.claude/bin/claude-gw ctl $ARGUMENTS
```

Reply with the output above verbatim, as a code block, and nothing else.
