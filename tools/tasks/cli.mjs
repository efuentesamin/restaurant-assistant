import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
const git = (...args) =>
    execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const root = git('rev-parse', '--show-toplevel');
const common = git('rev-parse', '--path-format=absolute', '--git-common-dir');
const dir = path.join(common, 'restaurant-tasks');
fs.mkdirSync(dir, { recursive: true });
const stateFile = path.join(dir, 'state.json'),
    lock = path.join(dir, 'lock');
const [cmd = 'status', arg, extra, ...rest] = process.argv.slice(2);
const fail = (m) => {
    throw Error(m);
};
const read = () => JSON.parse(fs.readFileSync(stateFile, 'utf8'));
const save = (s) => {
    const tmp = stateFile + '.' + randomUUID();
    fs.writeFileSync(tmp, JSON.stringify(s, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, stateFile);
};
const ancestor = (a, b) => {
    try {
        git('merge-base', '--is-ancestor', a, b);
        return true;
    } catch {
        return false;
    }
};
const validPath = (p) =>
    typeof p === 'string' &&
    p.length > 0 &&
    !p.includes('\\') &&
    !Array.from(p).some((c) => c.charCodeAt(0) < 32) &&
    !p.startsWith('/') &&
    !/^[A-Za-z]:/.test(p) &&
    p.split('/').every((x) => x && x !== '.' && x !== '..' && x !== '.git');
const covers = (file, scope) => file === scope || file.startsWith(scope + '/');
const overlap = (a, b) => a === b || a.startsWith(b + '/') || b.startsWith(a + '/');
function run() {
    if (cmd === 'init') {
        if (fs.existsSync(stateFile)) fail('Already initialized');
        if (!arg || !arg.startsWith('refs/heads/')) fail('Specify refs/heads/<target>');
        git('show-ref', '--verify', arg);
        save({ target: arg, records: {} });
        return console.log('Initialized ' + arg);
    }
    const s = read(),
        head = git('rev-parse', s.target),
        registry = 'docs/implementation/tasks.json';
    const tasks = JSON.parse(git('show', `${head}:${registry}`)).tasks;
    const by = new Map(tasks.map((t) => [t.id, t]));
    if (by.size !== tasks.length) fail('Duplicate IDs');
    const seen = new Set(),
        visiting = new Set();
    function visit(id) {
        if (visiting.has(id)) fail('Dependency cycle');
        if (seen.has(id)) return;
        const t = by.get(id);
        if (!t) fail('Unknown dependency ' + id);
        visiting.add(id);
        for (const d of t.dependencies) visit(d);
        visiting.delete(id);
        seen.add(id);
    }
    for (const t of tasks) {
        visit(t.id);
        if (
            !Array.isArray(t.scope) ||
            !t.scope.length ||
            t.scope.some((x) => !x || x.startsWith('/') || x.split('/').includes('..'))
        )
            fail('Invalid scope ' + t.id);
        if (t.spec) {
            if (!/^tasks\/[A-Z0-9-]+\/[A-Z0-9-]+\.md$/.test(t.spec)) fail('Invalid spec');
            git('cat-file', '-e', `${head}:docs/implementation/${t.spec}`);
        }
    }
    for (const id of Object.keys(s.records))
        if (!by.has(id)) fail('Registry removed recorded task ' + id);
    const done = (id) =>
        s.records[id]?.status === 'COMPLETED' && ancestor(s.records[id].commit, head);
    const active = Object.entries(s.records).filter(([, v]) => v.status !== 'COMPLETED');
    const effective = (id) => [
        ...by.get(id).scope,
        ...(s.records[id]?.scopeExtensions ?? []).flatMap((e) => e.paths),
    ];
    const ready = (t) =>
        !!t.spec &&
        !s.records[t.id] &&
        t.dependencies.every(done) &&
        !active.some(
            ([id, v]) =>
                v.worktree === root ||
                t.scope.some((a) => effective(id).some((b) => overlap(a, b))),
        );
    const ordered = tasks.toSorted((a, b) => a.priority - b.priority || a.id.localeCompare(b.id));
    if (cmd === 'status' || cmd === 'validate') {
        console.log(
            JSON.stringify(
                {
                    target: s.target,
                    head,
                    tasks: ordered.map((t) => ({
                        id: t.id,
                        title: t.title,
                        status:
                            s.records[t.id]?.status === 'COMPLETED' && !done(t.id)
                                ? 'BLOCKED_TARGET_CHANGED'
                                : (s.records[t.id]?.status ?? (ready(t) ? 'READY' : 'PENDING')),
                        refined: !!t.spec,
                        effectiveScope: effective(t.id),
                        record: s.records[t.id],
                    })),
                },
                null,
                2,
            ),
        );
        return;
    }
    if (cmd === 'next' || cmd === 'reserve') {
        const t = cmd === 'reserve' && arg ? by.get(arg) : ordered.find(ready);
        if (!t || !ready(t)) fail('No eligible task; inspect status');
        if (cmd === 'next') return console.log(JSON.stringify(t, null, 2));
        if (!ancestor(head, git('rev-parse', 'HEAD')))
            fail('Worktree lacks current target baseline');
        if (git('show', `HEAD:${registry}`) !== git('show', `${head}:${registry}`))
            fail('Worktree registry differs from target');
        if (git('status', '--porcelain')) fail('Reserve from clean worktree');
        s.records[t.id] = {
            status: 'IN_PROGRESS',
            worktree: root,
            baseline: head,
            owner: extra || root,
            at: new Date().toISOString(),
        };
        save(s);
        return console.log(JSON.stringify({ task: t, assignment: s.records[t.id] }, null, 2));
    }
    const v = s.records[arg];
    if (!v) fail('No assignment');
    const targetOnly = () => {
        if (
            git('symbolic-ref', '-q', 'HEAD') !== s.target ||
            git('rev-parse', 'HEAD') !== head ||
            git('status', '--porcelain')
        )
            fail('Requires clean target worktree');
    };
    if (cmd === 'extend-scope') {
        targetOnly();
        if (!['IN_PROGRESS', 'BLOCKED'].includes(v.status))
            fail('Requires active or blocked assignment');
        const args = [extra, ...rest],
            paths = [];
        let reason;
        for (let i = 0; i < args.length; i++) {
            const flag = args[i],
                value = args[++i];
            if (flag === '--path' && validPath(value)) paths.push(value);
            else if (flag === '--reason' && value?.trim() && !reason) reason = value;
            else fail('Usage: extend-scope ID --path PATH [--path PATH] --reason REASON');
        }
        if (!paths.length || !reason) fail('Paths and explicit approval reason required');
        const added = [...new Set(paths)].filter((p) => !effective(arg).some((q) => covers(p, q)));
        if (!added.length) fail('Paths already covered');
        const conflicts = active
            .filter(
                ([id]) => id !== arg && added.some((a) => effective(id).some((b) => overlap(a, b))),
            )
            .map(([id]) => id);
        if (conflicts.length) fail('Scope conflicts with active tasks: ' + conflicts.join(', '));
        (v.scopeExtensions ??= []).push({
            paths: added,
            reason,
            at: new Date().toISOString(),
            targetCommit: head,
        });
    } else if (cmd === 'complete') {
        targetOnly();
        if (v.status !== 'IN_REVIEW' || !extra || !rest.length)
            fail('Requires review, exact target commit and validation evidence');
        if (extra !== head || !ancestor(v.candidate, head) || !by.get(arg).dependencies.every(done))
            fail('Candidate or dependencies not integrated (squash unsupported)');
        Object.assign(v, { status: 'COMPLETED', commit: head, evidence: rest.join(' ') });
    } else if (cmd === 'release') {
        targetOnly();
        if (v.status === 'COMPLETED' || !extra)
            fail('Explicit reason required; cannot release completed');
        const history = path.join(dir, 'released.jsonl');
        fs.appendFileSync(
            history,
            JSON.stringify({ id: arg, record: v, reason: [extra, ...rest].join(' ') }) + '\n',
        );
        delete s.records[arg];
    } else if (cmd === 'review') {
        targetOnly();
        if (v.status !== 'IMPLEMENTED' || !extra)
            fail('Requires implemented task and review evidence');
        v.status = 'IN_REVIEW';
        v.review = [extra, ...rest].join(' ');
    } else {
        if (v.worktree !== root) fail('Assignment belongs to another worktree');
        if (cmd === 'implemented') {
            if (
                v.status !== 'IN_PROGRESS' ||
                !extra ||
                !rest.length ||
                git('status', '--porcelain')
            )
                fail('Requires clean committed candidate and evidence');
            const candidate = git('rev-parse', 'HEAD');
            if (extra !== candidate || !ancestor(v.baseline, candidate) || candidate === v.baseline)
                fail('Invalid candidate');
            const changed = execFileSync(
                'git',
                ['diff', '--no-renames', '--name-only', '-z', v.baseline, candidate],
                { encoding: 'utf8' },
            )
                .split('\0')
                .filter(Boolean);
            const outside = changed.filter((x) => !effective(arg).some((y) => covers(x, y)));
            if (outside.length)
                fail(
                    'Candidate exceeds effective scope for ' +
                        arg +
                        ':\n' +
                        outside.map((x) => '  - ' + JSON.stringify(x)).join('\n'),
                );
            Object.assign(v, { status: 'IMPLEMENTED', candidate, evidence: rest.join(' ') });
        } else if (cmd === 'block') {
            if (v.status === 'COMPLETED' || !extra) fail('Reason required');
            v.status = 'BLOCKED';
            v.reason = [extra, ...rest].join(' ');
        } else if (cmd === 'resume') {
            if (
                !['BLOCKED', 'IN_REVIEW'].includes(v.status) ||
                !by.get(arg).dependencies.every(done) ||
                !extra
            )
                fail('Cannot resume without dependencies and reason');
            v.status = 'IN_PROGRESS';
            v.resume = [extra, ...rest].join(' ');
        } else fail('Unknown command');
    }
    save(s);
    console.log(cmd + ' ' + arg);
}
let held = false;
try {
    fs.mkdirSync(lock);
    held = true;
    run();
} catch (e) {
    console.error(e.message);
    process.exitCode = 1;
} finally {
    if (held) fs.rmdirSync(lock);
}
