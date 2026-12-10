#!/usr/bin/env node
// Guardrail against accidental writes by read-only agents, not a security sandbox.

import { readFileSync } from "node:fs";
import { join } from "node:path";

const EXIT_ALLOW = 0;
const EXIT_BLOCK = 2;

// Frontmatter hooks of the `--agent` main session also fire for its subagents, so writers must be let through by name.
const READ_ONLY_AGENTS = new Set(["architect", "explorer", "reviewer", "goldfish"]);

const GIT = "git";
const GIT_BRANCH = "git branch";
const GIT_REMOTE = "git remote";
const GIT_REMOTE_NO_ARG_FLAGS = new Set(["-v", "--verbose"]);
const GIT_REMOTE_SUBCOMMANDS = new Set(["show", "get-url"]);
const GIT_NO_PAGER = "--no-pager";
const GIT_DIR_OPTION = "-C";
const GIT_REFLOG = "git reflog";
const GIT_REFLOG_SHOW = "show";
const GIT_OUTPUT_FLAGS = ["--output"];
const GIT_BRANCH_LIST_FLAGS = ["--list", "-l", "--contains", "--no-contains", "--merged", "--no-merged", "--points-at"];
const OPTION_PREFIX = "-";
const UNIQ = "uniq";
const STDIN_ARG = "-";
const END_OF_OPTIONS = "--";
const LONG_OPTION_PREFIX = "--";
const OPTION_VALUE_SEPARATOR = "=";
const MIN_LONG_PREFIX_LENGTH = 4;
const UNIQ_SHORT_VALUE_OPTIONS = new Set(["f", "s", "w"]);
const UNIQ_LONG_VALUE_OPTIONS = ["--skip-fields", "--skip-chars", "--check-chars"];
const NO_SHORT_VALUE_OPTIONS = new Set();
const GIT_BRANCH_VALUE_OPTIONS = ["--sort", "--format", "--contains", "--no-contains", "--merged", "--no-merged", "--points-at"];
const SED = "sed";
const SED_QUIET = "-n";
// Line-range prints only (`10,20p`, `$p`, `1p;5,9p`): any other sed script can write files (`w`) or run commands (`e`).
const SED_LINE_ADDRESS = "(?:\\d+|\\$)";
const SED_PRINT_RANGE = `${SED_LINE_ADDRESS}(?:,${SED_LINE_ADDRESS})?p`;
const SED_PRINT_SCRIPT = new RegExp(`^${SED_PRINT_RANGE}(?:;${SED_PRINT_RANGE})*$`);
const AWK = "awk";
const AWK_VALUE_OPTIONS = ["-F", "-v"];
// awk writes via `print > file` / `print | cmd`, runs commands via `system()` and `cmd | getline`, loads code via `@include`/`@load`.
// `>` is only rejected after print/printf, so comparisons such as `$1>5` in patterns stay allowed.
const AWK_PRINT_REDIRECT = /\bprintf?\b[^;{}]*>/;
const AWK_PIPE = /\|/;
const AWK_LOGICAL_OR = "||";
const AWK_FORBIDDEN = [/\bsystem\s*\(/, /@/];
// An unquoted glob could expand to a flag such as `-i`; the tokenizer cannot tell quoted from unquoted, so reject both.
const GLOB_CHARS = /[*?[]/;
const XARGS = "xargs";
const XARGS_FLAG_OPTIONS = new Set(["0", "r", "t"]);
const XARGS_VALUE_OPTIONS = new Set(["n", "P", "L", "I", "d", "s"]);
// sed and awk are only safe because their file operands are checked; xargs appends unchecked operands from stdin.
const XARGS_OPERAND_CHECKED_COMMANDS = new Set([SED, AWK]);

// Per-project extra prefixes, e.g. `{"allow": ["./otp"]}` lets `./otp <anything>` through. Unreadable or malformed means none.
const PROJECT_DIR_ENV = "CLAUDE_PROJECT_DIR";
const PROJECT_ALLOWLIST_PATH = [".claude", "readonly-guard.json"];

const GIT_SUBCOMMANDS = new Set([
  "status", "diff", "log", "show", "rev-parse", "ls-files", "blame", "merge-base", "reflog", "remote", "branch",
]);

const ALLOWED_COMMANDS = new Set([
  "rg", "fd", "ls", "wc", "head", "tail", "cat", "sort", "uniq", "cut", "tr", "jq", "yq", "diff", "stat", "pwd", "cd",
  "echo", "printf", "test", "true", "date", "which", "basename", "dirname", "realpath", "file", "od", "hexdump",
  "ps", "grep",
]);

// Short flags are matched inside option clusters (`-ni`), long flags exactly or as `--flag=value`.
const DENIED_FLAGS = {
  yq: ["-i", "--inplace"],
  sort: ["-o", "--output"],
  fd: ["-x", "-X", "--exec", "--exec-batch"],
  rg: ["--pre"],
  [GIT_BRANCH]: ["-d", "-D", "-m", "-M", "-c", "-C", "--delete", "--move", "--copy", "--set-upstream-to", "-u",
    "-f", "--force", "-t", "--track", "--no-track", "--unset-upstream", "--edit-description"],
};

const SEGMENT_SEPARATORS = new Set([";", "\n", "|"]);
const SINGLE_QUOTE = "'";
const DOUBLE_QUOTE = '"';
const BACKSLASH = "\\";
const BACKTICK = "`";
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/;
const WHITESPACE = /\s/;
const COMMAND_SUBSTITUTION = /\$\(/y;
const PROCESS_SUBSTITUTION = /[<>]\(/y;
const END_OF_WORD = "(?=$|[\\s;&|)])";
const ALLOWED_REDIRECTS = [
  new RegExp(`>&\\d+${END_OF_WORD}`, "y"),
  new RegExp(`>\\s*/dev/null${END_OF_WORD}`, "y"),
  new RegExp(`&>\\s*/dev/null${END_OF_WORD}`, "y"),
];

// Block reasons, so the agent can fix the command instead of assuming the whole tool is banned.
const REASON_SUBSTITUTION =
  "command or process substitution (a backtick, `$(`, `<(` or `>(` outside single quotes) runs a command; put literal backticks and `$` inside single quotes";
const REASON_REDIRECT = "output redirection to a file (only >/dev/null and >&N are allowed)";
const REASON_NOT_ALLOWED = "not in this agent's read-only allowlist";

function matchAt(regex, text, index) {
  regex.lastIndex = index;
  const match = regex.exec(text);
  return match ? match[0] : null;
}

function matchAnyAt(regexes, text, index) {
  for (const regex of regexes) {
    const hit = matchAt(regex, text, index);
    if (hit) return hit;
  }
  return null;
}

// Splits into command segments; a segment carries a block reason when it holds a forbidden construct outside single quotes.
function splitSegments(command) {
  const segments = [];
  let current = "";
  let reason = null;
  let quote = null;

  const flag = (why) => {
    reason ??= why;
  };
  const flush = () => {
    if (current.trim() !== "") segments.push({ text: current.trim(), reason });
    current = "";
    reason = null;
  };

  for (let i = 0; i < command.length; i++) {
    const ch = command[i];

    if (quote === SINGLE_QUOTE) {
      if (ch === SINGLE_QUOTE) quote = null;
      current += ch;
      continue;
    }

    if (ch === BACKSLASH) {
      current += ch + (command[i + 1] ?? "");
      i++;
      continue;
    }

    if (ch === BACKTICK || matchAt(COMMAND_SUBSTITUTION, command, i)) flag(REASON_SUBSTITUTION);

    if (quote === DOUBLE_QUOTE) {
      if (ch === DOUBLE_QUOTE) quote = null;
      current += ch;
      continue;
    }

    if (ch === SINGLE_QUOTE || ch === DOUBLE_QUOTE) {
      quote = ch;
      current += ch;
      continue;
    }

    if (matchAt(PROCESS_SUBSTITUTION, command, i)) flag(REASON_SUBSTITUTION);

    if (ch === ">" || ch === "&") {
      const redirect = matchAnyAt(ALLOWED_REDIRECTS, command, i);
      if (redirect) {
        current += redirect;
        i += redirect.length - 1;
        continue;
      }
      if (ch === ">" || command[i + 1] === ">") {
        flag(REASON_REDIRECT);
        current += ch;
        continue;
      }
      flush();
      if (command[i + 1] === "&") i++;
      continue;
    }

    if (SEGMENT_SEPARATORS.has(ch)) {
      flush();
      if (ch === "|" && command[i + 1] === "|") i++;
      continue;
    }

    current += ch;
  }
  flush();
  return segments;
}

function tokenize(text) {
  const words = [];
  let word = "";
  let started = false;
  let quote = null;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (ch === BACKSLASH && quote === DOUBLE_QUOTE) word += text[++i] ?? "";
      else word += ch;
    } else if (ch === SINGLE_QUOTE || ch === DOUBLE_QUOTE) {
      quote = ch;
      started = true;
    } else if (ch === BACKSLASH) {
      word += text[++i] ?? "";
      started = true;
    } else if (WHITESPACE.test(ch)) {
      if (started) words.push(word);
      word = "";
      started = false;
    } else {
      word += ch;
      started = true;
    }
  }
  if (started) words.push(word);
  return words;
}

function clusterHas(arg, letter) {
  return arg.startsWith("-") && !arg.startsWith("--") && arg.includes(letter);
}

// Mirrors getopt_long: the part before `=` may be any prefix (>= 4 chars) of the long flag.
function matchesLongFlag(arg, flag) {
  if (!arg.startsWith(LONG_OPTION_PREFIX) || arg === END_OF_OPTIONS) return false;
  const name = arg.split(OPTION_VALUE_SEPARATOR, 1)[0];
  return name.length >= MIN_LONG_PREFIX_LENGTH && flag.startsWith(name);
}

function hasDeniedFlag(args, flags) {
  return args.some((arg) =>
    flags.some((flag) =>
      flag.startsWith(LONG_OPTION_PREFIX) ? matchesLongFlag(arg, flag) : clusterHas(arg, flag.slice(1)),
    ),
  );
}

// Removes values of options that take a separate next argument; arguments after `--` are kept untouched.
function dropOptionValues(args, shortValueOptions, longValueOptions) {
  const kept = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === END_OF_OPTIONS) {
      kept.push(...args.slice(i));
      break;
    }
    kept.push(arg);
    if (arg.startsWith(LONG_OPTION_PREFIX)) {
      if (!arg.includes(OPTION_VALUE_SEPARATOR) && longValueOptions.some((flag) => matchesLongFlag(arg, flag))) i++;
    } else if (arg.startsWith(OPTION_PREFIX) && arg !== STDIN_ARG) {
      const letters = [...arg.slice(1)];
      const valueAt = letters.findIndex((letter) => shortValueOptions.has(letter));
      if (valueAt === letters.length - 1) i++;
    }
  }
  return kept;
}

function positionals(args) {
  return args.filter((arg) => !arg.startsWith(OPTION_PREFIX));
}

function gitBranchAllowed(args) {
  const rest = dropOptionValues(args, NO_SHORT_VALUE_OPTIONS, GIT_BRANCH_VALUE_OPTIONS);
  if (hasDeniedFlag(rest, DENIED_FLAGS[GIT_BRANCH])) return false;
  return positionals(rest).length === 0 || hasDeniedFlag(rest, GIT_BRANCH_LIST_FLAGS);
}

// Only stdin usage: any positional (including a bare `-`) names an input or output file.
function uniqAllowed(args) {
  const rest = dropOptionValues(args, UNIQ_SHORT_VALUE_OPTIONS, UNIQ_LONG_VALUE_OPTIONS);
  const endAt = rest.indexOf(END_OF_OPTIONS);
  const beforeEnd = endAt === -1 ? rest : rest.slice(0, endAt);
  const afterEnd = endAt === -1 ? [] : rest.slice(endAt + 1);
  const positionalCount = beforeEnd.filter((arg) => arg === STDIN_ARG || !arg.startsWith(OPTION_PREFIX)).length;
  return positionalCount + afterEnd.length === 0;
}

// Exactly `sed -n <print script> [files]`; GNU sed permutes options, so a later `-i` would still apply.
function sedAllowed(args) {
  const [quiet, script, ...files] = args;
  if (quiet !== SED_QUIET || script === undefined || !SED_PRINT_SCRIPT.test(script)) return false;
  return files.every((file) => !file.startsWith(OPTION_PREFIX) && !GLOB_CHARS.test(file));
}

function awkProgramAllowed(program) {
  if (AWK_PIPE.test(program.replaceAll(AWK_LOGICAL_OR, ""))) return false;
  return !AWK_PRINT_REDIRECT.test(program) && !AWK_FORBIDDEN.some((pattern) => pattern.test(program));
}

// Only `-F` and `-v` options, then an inline program; `-f`, `-e` and gawk's `-i inplace` are rejected.
function awkAllowed(args) {
  let i = 0;
  while (i < args.length && args[i].startsWith(OPTION_PREFIX)) {
    const arg = args[i];
    if (AWK_VALUE_OPTIONS.includes(arg)) i += 2;
    else if (AWK_VALUE_OPTIONS.some((option) => arg.startsWith(option))) i += 1;
    else return false;
  }
  const [program, ...files] = args.slice(i);
  if (program === undefined || !awkProgramAllowed(program)) return false;
  return files.every((file) => !file.startsWith(OPTION_PREFIX) && !GLOB_CHARS.test(file));
}

function gitReflogAllowed(args) {
  return args.length === 0 || args[0] === GIT_REFLOG_SHOW || positionals(args).length === 0;
}

// Skips global options that cannot run commands; `-c` is deliberately not skipped.
function skipGitGlobalOptions(words) {
  const rest = [...words];
  while (rest.length > 0) {
    if (rest[0] === GIT_NO_PAGER) rest.shift();
    else if (rest[0] === GIT_DIR_OPTION && rest.length > 1) rest.splice(0, 2);
    else break;
  }
  return rest;
}

function gitRemoteAllowed(args) {
  if (args.length === 0) return true;
  if (GIT_REMOTE_NO_ARG_FLAGS.has(args[0])) return args.length === 1;
  return GIT_REMOTE_SUBCOMMANDS.has(args[0]);
}

function loadProjectPrefixes() {
  const projectDir = process.env[PROJECT_DIR_ENV];
  if (!projectDir) return [];
  try {
    const allow = JSON.parse(readFileSync(join(projectDir, ...PROJECT_ALLOWLIST_PATH), "utf8"))?.allow;
    if (!Array.isArray(allow)) return [];
    return allow
      .filter((entry) => typeof entry === "string")
      .map(tokenize)
      .filter((prefix) => prefix.length > 0);
  } catch {
    return [];
  }
}

function startsWithPrefix(words, prefix) {
  return prefix.length <= words.length && prefix.every((word, i) => word === words[i]);
}

// `xargs [-0rt] [-n|-P|-L|-I|-d|-s value] <cmd>` is allowed when `<cmd>` alone would be; bare `xargs` runs echo.
function xargsAllowed(args, projectPrefixes) {
  let i = 0;
  while (i < args.length && args[i].startsWith(OPTION_PREFIX)) {
    const letter = args[i][1];
    if (args[i].length === 2 && XARGS_FLAG_OPTIONS.has(letter)) i += 1;
    else if (XARGS_VALUE_OPTIONS.has(letter)) i += args[i].length === 2 ? 2 : 1;
    else return false;
  }
  const command = args.slice(i);
  if (command.length === 0) return true;
  if (XARGS_OPERAND_CHECKED_COMMANDS.has(command[0])) return false;
  return wordsAllowed(command, projectPrefixes);
}

function segmentAllowed(text, projectPrefixes) {
  return wordsAllowed(tokenize(text), projectPrefixes);
}

function wordsAllowed(words, projectPrefixes) {
  while (words.length > 0 && ASSIGNMENT.test(words[0])) words.shift();
  if (words.length === 0) return true;
  if (projectPrefixes.some((prefix) => startsWithPrefix(words, prefix))) return true;

  const [first, ...rest] = words;
  if (first === XARGS) return xargsAllowed(rest, projectPrefixes);
  if (first === SED) return sedAllowed(rest);
  if (first === AWK) return awkAllowed(rest);
  if (first !== GIT && !ALLOWED_COMMANDS.has(first)) return false;

  if (first === GIT) {
    const [sub, ...args] = skipGitGlobalOptions(rest);
    if (!GIT_SUBCOMMANDS.has(sub)) return false;
    if (hasDeniedFlag(args, GIT_OUTPUT_FLAGS)) return false;
    const key = `${GIT} ${sub}`;
    if (key === GIT_BRANCH) return gitBranchAllowed(args);
    if (key === GIT_REFLOG) return gitReflogAllowed(args);
    if (key === GIT_REMOTE) return gitRemoteAllowed(args);
    return true;
  }

  if (first === UNIQ && !uniqAllowed(rest)) return false;
  const denied = DENIED_FLAGS[first];
  return denied ? !hasDeniedFlag(rest, denied) : true;
}

function readStdin() {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (data += chunk));
    process.stdin.on("end", () => resolve(data));
    process.stdin.on("error", () => resolve(""));
  });
}

async function main() {
  let input;
  try {
    input = JSON.parse(await readStdin());
  } catch {
    return EXIT_ALLOW;
  }
  const agentType = input?.agent_type;
  if (typeof agentType === "string" && !READ_ONLY_AGENTS.has(agentType)) return EXIT_ALLOW;
  const command = input?.tool_input?.command;
  if (typeof command !== "string" || command.trim() === "") return EXIT_ALLOW;

  const projectPrefixes = loadProjectPrefixes();
  for (const { text, reason } of splitSegments(command)) {
    const blockedBy = reason ?? (segmentAllowed(text, projectPrefixes) ? null : REASON_NOT_ALLOWED);
    if (blockedBy) {
      console.error(
        `readonly-guard: blocked "${text}": ${blockedBy}. For reads, use Read/Grep/Glob or an allowlisted command; for file changes, delegate to the implementer agent.`,
      );
      return EXIT_BLOCK;
    }
  }
  return EXIT_ALLOW;
}

process.exitCode = await main();
