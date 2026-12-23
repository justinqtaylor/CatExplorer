// Publishes one commit of the game to thefullpanel.com/cat.
//
//   node scripts/publish-site.mjs [commit]     (default: HEAD)
//
// .githooks/pre-push runs this on every push to main. It builds that exact commit, not whatever is
// in the folder, then commits public/cat to the latest main of the site repo and pushes it.
// It works in its own small copy of the site repo inside .git/, so F:\APP\thefullpanel is never touched.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_REPO = process.env.CAT_SITE_REPO || 'https://github.com/justinqtaylor/TheFullPanel.git';
const SITE_BRANCH = 'main';
const SITE_DIR = 'public/cat';

const say = (m) => console.log(`[site] ${m}`);
const stop = (m) => {
  console.error(`\n[site] STOPPED: ${m}`);
  console.error('[site] The site was not updated. To push the game without publishing: git push --no-verify\n');
  process.exit(1);
};

// Git sets GIT_DIR and friends while a hook runs. Left in place, they'd point every command below at this repo.
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^GIT_(DIR|WORK_TREE|INDEX_FILE|PREFIX|COMMON_DIR|OBJECT_DIRECTORY)$/i.test(k)) delete env[k];

const git = (cwd, args, { ok = false } = {}) => {
  const r = spawnSync('git', args, { cwd, env, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
  if (r.status !== 0 && !ok) stop(`git ${args.join(' ')}\n${(r.stderr || r.error?.message || '').trim()}`);
  return { ok: r.status === 0, out: (r.stdout || '').trim(), err: (r.stderr || '').trim() };
};

const root = fileURLToPath(new URL('..', import.meta.url));
const sha = git(root, ['rev-parse', '--verify', `${process.argv[2] || 'HEAD'}^{commit}`]).out;
const short = sha.slice(0, 7);
const subject = git(root, ['log', '-1', '--format=%s', sha]).out;
const work = join(resolve(root, git(root, ['rev-parse', '--git-common-dir']).out), 'publish-site');
const src = join(work, 'game');
const site = join(work, 'site');
mkdirSync(work, { recursive: true });

// 1. Build the commit. Its folder sits below this one, so it finds the installed node_modules.
say(`building ${short} "${subject}"`);
rmSync(src, { recursive: true, force: true });
mkdirSync(src);
git(root, ['archive', '--format=tar', '-o', join(work, 'game.tar'), sha]);
const untar = spawnSync('tar', ['-xf', '../game.tar'], { cwd: src, env, encoding: 'utf8' });
if (untar.status !== 0) stop(`could not unpack the commit\n${untar.stderr || untar.error?.message}`);
const build = spawnSync('npm run build:site', { cwd: src, env, encoding: 'utf8', shell: true });
const built = join(src, 'dist-site');
if (build.status !== 0 || !existsSync(join(built, 'index.html'))) stop(`the build failed\n${build.stdout}\n${build.stderr}`);

// 2. Put it on top of the latest site main. If someone else pushes to the site meanwhile, start again from theirs.
if (!existsSync(join(site, '.git'))) {
  rmSync(site, { recursive: true, force: true });
  say('first run: making a small private copy of the site repo');
  git(work, ['init', '-q', '-b', SITE_BRANCH, 'site']);
  git(site, ['config', 'core.autocrlf', 'false']);
  git(site, ['sparse-checkout', 'set', '--no-cone', `/${SITE_DIR}/`]);
  git(site, ['remote', 'add', 'origin', SITE_REPO]);
}
git(site, ['remote', 'set-url', 'origin', SITE_REPO]);
const who = ['name', 'email'].flatMap((k) => ['-c', `user.${k}=${git(root, ['config', `user.${k}`]).out}`]);

for (let attempt = 1; ; attempt++) {
  git(site, ['fetch', '-q', '--depth=1', '--filter=blob:none', 'origin', SITE_BRANCH]);
  git(site, ['checkout', '-q', '-f', '-B', SITE_BRANCH, 'FETCH_HEAD']);
  const dest = join(site, SITE_DIR);
  if (!existsSync(join(dest, 'index.html'))) stop(`${SITE_DIR} isn't on the site's ${SITE_BRANCH} yet. Push F:\\APP\\thefullpanel once first.`);
  rmSync(dest, { recursive: true, force: true });
  cpSync(built, dest, { recursive: true });
  git(site, ['add', '-A', '--', SITE_DIR]);
  if (git(site, ['diff', '--cached', '--quiet'], { ok: true }).ok) {
    say('the built game is the same as what the site already has; nothing to publish');
    break;
  }
  git(site, [...who, 'commit', '-q', '-m', `CatExplorer: ${subject}`, '-m', `Built from CatExplorer ${sha}`]);
  const stray = git(site, ['diff', '--name-only', '--no-renames', 'FETCH_HEAD', 'HEAD']).out.split('\n').filter((f) => !f.startsWith(`${SITE_DIR}/`));
  if (stray.length) stop(`refusing to push changes outside ${SITE_DIR}: ${stray.join(', ')}`);
  const push = git(site, ['push', '-q', 'origin', `HEAD:refs/heads/${SITE_BRANCH}`], { ok: true });
  if (push.ok) {
    say(`pushed ${git(site, ['rev-parse', '--short', 'HEAD']).out} to the site repo; Vercel will deploy it to thefullpanel.com/cat`);
    break;
  }
  if (attempt === 3 || !/rejected|fetch first|non-fast-forward|cannot lock ref/i.test(push.err)) stop(`could not push to the site repo\n${push.err}`);
  say('the site changed while publishing; trying again on top of it');
}
