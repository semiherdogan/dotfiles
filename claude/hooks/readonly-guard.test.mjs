import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./readonly-guard.mjs", import.meta.url));
const EXIT_ALLOW = 0;
const EXIT_BLOCK = 2;

function run(input) {
  return spawnSync(process.execPath, [SCRIPT], { input, encoding: "utf8" });
}

const runCommand = (command) => run(JSON.stringify({ tool_input: { command } }));

const ALLOWED = [
  "rg foo src",
  "ls -la",
  "git status",
  "git log --oneline -5",
  "git branch -a",
  "git remote -v",
  "cat a.txt | sort | uniq -c | head -5",
  "rg foo 2>&1",
  "rg foo 2>/dev/null",
  "rg foo >/dev/null 2>&1",
  "rg foo &>/dev/null",
  "echo hi >&2",
  "rg 'a>b' src",
  'rg "a > b; c | d"',
  "cd x && git diff",
  "VAR=1 rg x",
  "yq '.a' file.yaml",
  "echo ok; pwd\nls",
  "git --no-pager diff",
  "git -C /tmp/x log",
  "git remote --verbose",
  "git log | grep x",
  "grep -rn foo src",
  "git branch --list 'f*'",
  "git branch --contains abc123",
  "git branch -a --merged main",
  "git reflog",
  "git reflog show HEAD",
  "git reflog --oneline",
  "sort x | uniq -c",
  "uniq -f 1",
  "git branch --sort -committerdate",
  "git branch --format '%(refname)'",
  "git log --oneline",
  "sort -n f",
  "od -c f",
  "hexdump -C f",
];

const BLOCKED = [
  "echo hi > out.txt",
  "echo hi >> out.txt",
  "cat a | tee out.txt",
  "node -e 'process.exit(0)'",
  "npm test",
  "echo $(rm -rf x)",
  "echo `rm x`",
  'echo "$(rm x)"',
  "cat <(rm x)",
  "git commit -m x",
  "git branch -D x",
  "git remote add x y",
  "git -c core.pager=x log",
  "git -C x",
  "git branch newbranch",
  "git branch -f x y",
  "git branch --force x y",
  "git branch -t x y",
  "git branch --track x y",
  "git branch --no-track x",
  "git branch --unset-upstream",
  "git branch --edit-description",
  "git reflog expire --all",
  "git reflog delete HEAD@{0}",
  "git reflog drop",
  "git diff --output=out.txt",
  "git log --output out.txt",
  "sed -n '1,20p' f",
  "sed -n -I '' 's/a/b/' f",
  "sed -i s/a/b/ file",
  "xxd -r -p - out",
  "xxd file",
  "uniq in out",
  "uniq - out",
  "uniq in",
  "uniq -f 1 in",
  "uniq --skip-fields 1 in",
  "uniq -- in",
  "git branch newname",
  "git branch --sort -committerdate newname",
  "sort --out=x in",
  "sort --outp x",
  "sort --output x in",
  "fd --exec-b rm",
  "fd --exe rm",
  "rg --pre=x foo",
  "yq --inpl '.a=1' f.yaml",
  "git branch --dele x",
  "git diff --outp=x",
  "fd -x rm",
  "fd --exec rm",
  "rg --pre ./x foo",
  "sort -o out in",
  "yq -i '.a=1' f.yaml",
  "ls && rm x",
  "ls & rm x",
  "VAR=1 rm x",
];

for (const command of ALLOWED) {
  test(`allows: ${JSON.stringify(command)}`, () => {
    const result = runCommand(command);
    assert.equal(result.status, EXIT_ALLOW, result.stderr);
    assert.equal(result.stdout, "");
  });
}

for (const command of BLOCKED) {
  test(`blocks: ${JSON.stringify(command)}`, () => {
    const result = runCommand(command);
    assert.equal(result.status, EXIT_BLOCK);
    assert.match(result.stderr, /^readonly-guard: blocked ".*": not in this agent's read-only allowlist\. For reads, use Read\/Grep\/Glob or an allowlisted command; for file changes, delegate to the implementer agent\.\n$/);
  });
}

const WRITE_COMMAND = "echo x > /tmp/t";
const runAs = (agentType) => run(JSON.stringify({ agent_type: agentType, tool_input: { command: WRITE_COMMAND } }));

for (const agentType of ["architect", "explorer", "reviewer"]) {
  test(`blocks writes from read-only agent ${agentType}`, () => {
    assert.equal(runAs(agentType).status, EXIT_BLOCK);
  });
}

for (const agentType of ["implementer", "general-purpose"]) {
  test(`allows writes from non read-only agent ${agentType}`, () => {
    assert.equal(runAs(agentType).status, EXIT_ALLOW);
  });
}

test("malformed JSON exits 0", () => {
  assert.equal(run("not json").status, EXIT_ALLOW);
});

test("missing command exits 0", () => {
  assert.equal(run(JSON.stringify({ tool_input: {} })).status, EXIT_ALLOW);
  assert.equal(run("").status, EXIT_ALLOW);
});
