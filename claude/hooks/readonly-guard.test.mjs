import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./readonly-guard.mjs", import.meta.url));
const EXIT_ALLOW = 0;
const EXIT_BLOCK = 2;
const PROJECT_DIR_ENV = "CLAUDE_PROJECT_DIR";

// The host session may export CLAUDE_PROJECT_DIR; drop it so only tests that opt in see a project allowlist.
function run(input, projectDir) {
  const env = { ...process.env };
  delete env[PROJECT_DIR_ENV];
  if (projectDir) env[PROJECT_DIR_ENV] = projectDir;
  return spawnSync(process.execPath, [SCRIPT], { input, encoding: "utf8", env });
}

const runCommand = (command, projectDir) => run(JSON.stringify({ tool_input: { command } }), projectDir);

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
  "sed -n '1,20p' f",
  "sed -n 5p f g",
  "sed -n '$p' f",
  "sed -n '1,3p;10,$p' f",
  "cat f | sed -n '2,4p'",
  "rg -n '^#' f | awk -F: '$1<260' | tail -4",
  "awk '{print $1}' f",
  "awk -F, -v n=2 '$1>5 || NR==1 {print $n}' f g",
  "awk -F : 'NR>1{s+=$2} END{print s}' f",
  "awk 'BEGIN{while ((getline line < \"f\") > 0) n++; print n}'",
  "rg --files -g '!dist' --hidden | xargs wc -l",
  "fd -e ts -0 | xargs -0 wc -l",
  "xargs -r -n 1 head -5",
  "xargs -n1 -P4 cat",
  "xargs -I {} ls {}",
  "xargs",
  "xargs git log --oneline",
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
  "sed -n -I '' 's/a/b/' f",
  "sed '1,20p' f",
  "sed -n 's/a/b/p' f",
  "sed -n '1w out' f",
  "sed -n '1p;w out' f",
  "sed -n '1e rm x' f",
  "sed -n -e '1p' f",
  "sed -n '1p' f -i",
  "sed -n '1p' -- f",
  "sed -n '1p' *.txt",
  "sed -n",
  "awk '{print > \"out\"}' f",
  "awk '{print $1 >> \"out\"}' f",
  "awk '{printf \"%s\", $1 > \"out\"}' f",
  "awk '{print | \"sh\"}' f",
  "awk 'BEGIN{\"date\" | getline d}'",
  "awk 'BEGIN{system(\"rm x\")}'",
  "awk '@include \"x\"'",
  "awk -f prog.awk f",
  "awk -i inplace '{print}' f",
  "awk -e '{print}' f",
  "awk '{print}' f -i",
  "awk '{print}' *.txt",
  "awk",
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
  "xargs rm",
  "rg --files | xargs rm -f",
  "xargs -I {} mv {} out",
  "xargs sh -c 'rm x'",
  "xargs sed -n 1p",
  "xargs awk '{print}'",
  "xargs sort -o out",
  "xargs -p wc -l",
  "xargs --max-args=1 wc -l",
  "xargs xargs rm",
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
    assert.match(result.stderr, /^readonly-guard: blocked ".*": .+\. For reads, use Read\/Grep\/Glob or an allowlisted command; for file changes, delegate to the implementer agent\.\n$/);
  });
}

const REASONS = [
  ["rg -n \"a|^\\| *`?auth\" f", /: command or process substitution /],
  ["echo $(id)", /: command or process substitution /],
  ["cat <(ls)", /: command or process substitution /],
  ["echo hi > out.txt", /: output redirection to a file /],
  ["npm test", /: not in this agent's read-only allowlist\./],
];

for (const [command, reason] of REASONS) {
  test(`names the block reason: ${JSON.stringify(command)}`, () => {
    const result = runCommand(command);
    assert.equal(result.status, EXIT_BLOCK);
    assert.match(result.stderr, reason);
  });
}

test("allows a literal backtick inside single quotes", () => {
  assert.equal(runCommand("rg -n 'a|^\\| *`?auth' f").status, EXIT_ALLOW);
});

const WRITE_COMMAND = "echo x > /tmp/t";
const runAs = (agentType) => run(JSON.stringify({ agent_type: agentType, tool_input: { command: WRITE_COMMAND } }));

for (const agentType of ["architect", "explorer", "reviewer", "goldfish"]) {
  test(`blocks writes from read-only agent ${agentType}`, () => {
    assert.equal(runAs(agentType).status, EXIT_BLOCK);
  });
}

for (const agentType of ["implementer", "general-purpose"]) {
  test(`allows writes from non read-only agent ${agentType}`, () => {
    assert.equal(runAs(agentType).status, EXIT_ALLOW);
  });
}

function projectWith(config) {
  const dir = mkdtempSync(join(tmpdir(), "readonly-guard-"));
  mkdirSync(join(dir, ".claude"));
  writeFileSync(join(dir, ".claude", "readonly-guard.json"), config);
  return dir;
}

const OTP_PROJECT = projectWith(JSON.stringify({ allow: ["./otp", "make check"] }));

const PROJECT_ALLOWED = ["./otp lint", "./otp db:fresh", "./otp", "VAR=1 ./otp test src", "make check -j2", "./otp ps | head -5", "xargs ./otp test"];
const PROJECT_BLOCKED = ["otp lint", "make install", "make", "./otp lint > out.txt", "./otp $(rm x)", "./otp lint && rm x"];

for (const command of PROJECT_ALLOWED) {
  test(`project allowlist allows: ${JSON.stringify(command)}`, () => {
    assert.equal(runCommand(command, OTP_PROJECT).status, EXIT_ALLOW);
  });
}

for (const command of PROJECT_BLOCKED) {
  test(`project allowlist still blocks: ${JSON.stringify(command)}`, () => {
    assert.equal(runCommand(command, OTP_PROJECT).status, EXIT_BLOCK);
  });
}

test("project allowlist is ignored without the project dir", () => {
  assert.equal(runCommand("./otp lint").status, EXIT_BLOCK);
});

for (const config of ["not json", JSON.stringify({ allow: "./otp" }), JSON.stringify({ allow: [42, ""] })]) {
  test(`malformed project allowlist allows nothing extra: ${config}`, () => {
    assert.equal(runCommand("./otp lint", projectWith(config)).status, EXIT_BLOCK);
  });
}

test("malformed JSON exits 0", () => {
  assert.equal(run("not json").status, EXIT_ALLOW);
});

test("missing command exits 0", () => {
  assert.equal(run(JSON.stringify({ tool_input: {} })).status, EXIT_ALLOW);
  assert.equal(run("").status, EXIT_ALLOW);
});
