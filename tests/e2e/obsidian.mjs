// Runs the official Obsidian desktop build headless on a disposable vault and
// drives it over the Chrome DevTools Protocol (CDP).
//
// Everything lives under build/e2e/ (gitignored): the verified downloads, the
// vaults and an isolated Obsidian profile per run (--user-data-dir), so the
// harness never sees or touches a real vault or the user's Obsidian settings.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const WORK = join(REPO, 'build/e2e');

// Pinned downloads with their SHA-256 digests, as GitHub reports them for the
// release assets. A download that does not match is refused. To move to a
// newer release, update the version, URL and digest together, run the suites,
// and update the Obsidian version named in docs/CONTRIBUTING.md.
export const OBSIDIAN = {
	version: '1.15.1',
	url: 'https://github.com/obsidianmd/obsidian-releases/releases/download/v1.15.1/obsidian-1.15.1.tar.gz',
	sha256: '09074f0635ecf366307d808d0fec06c01a87a0bcc66da6d34126ceece0eb8519',
	dir: 'obsidian-1.15.1',
};

export const THEMES = {
	Minimal: {
		version: '9.1.4',
		files: {
			'manifest.json': {
				url: 'https://github.com/kepano/obsidian-minimal/releases/download/9.1.4/manifest.json',
				sha256: '67a4ff8e848607644a3092bb5b016c934dba0672a3411143e314348ac6d4f7e7',
			},
			'theme.css': {
				url: 'https://github.com/kepano/obsidian-minimal/releases/download/9.1.4/theme.css',
				sha256: 'b63ef8a162529a06a945b51a4dacf73333b1d273660be26c86def455584996a8',
			},
		},
	},
};

export const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function download(url, sha256, target) {
	if (existsSync(target) && digest(readFileSync(target)) === sha256) return;
	console.log(`downloading ${url}`);
	const response = await fetch(url);
	if (!response.ok) throw new Error(`download failed: ${response.status} ${url}`);
	const data = Buffer.from(await response.arrayBuffer());
	const actual = digest(data);
	if (actual !== sha256) throw new Error(`digest mismatch for ${url}: expected ${sha256}, got ${actual}`);
	mkdirSync(dirname(target), { recursive: true });
	writeFileSync(target, data);
}

const digest = (data) => createHash('sha256').update(data).digest('hex');

/** Downloads (once) and unpacks the pinned Obsidian build; returns its executable. */
export async function ensureObsidian() {
	if (process.platform !== 'linux' || process.arch !== 'x64') {
		throw new Error('the e2e harness runs the Linux x64 build of Obsidian only');
	}
	const downloads = join(WORK, 'downloads');
	const archive = join(downloads, `${OBSIDIAN.dir}.tar.gz`);
	await download(OBSIDIAN.url, OBSIDIAN.sha256, archive);
	const binary = join(downloads, OBSIDIAN.dir, 'obsidian');
	if (!existsSync(binary)) await run('tar', ['-xzf', archive, '-C', downloads]);
	return binary;
}

/** Downloads (once) a pinned theme; returns the folder holding its files. */
export async function ensureTheme(name) {
	const theme = THEMES[name];
	if (theme === undefined) throw new Error(`unknown theme ${name}; known: ${Object.keys(THEMES).join(', ')}`);
	const dir = join(WORK, 'downloads', 'themes', name, theme.version);
	for (const [file, { url, sha256 }] of Object.entries(theme.files)) {
		await download(url, sha256, join(dir, file));
	}
	return dir;
}

function run(command, args) {
	return new Promise((done, fail) => {
		const child = spawn(command, args, { stdio: 'inherit' });
		child.on('exit', (code) => (code === 0 ? done() : fail(new Error(`${command} exited with ${code}`))));
	});
}

/**
 * Creates a fresh vault with the given files (path -> string or Buffer), the
 * built plugin installed, and an Obsidian profile that opens it.
 */
export function makeVault(name, files, { theme = null, data = null, app = null } = {}) {
	const root = join(WORK, 'vaults', name);
	rmSync(root, { recursive: true, force: true });
	const vault = join(root, 'vault');
	const profile = join(root, 'profile');
	mkdirSync(join(vault, '.obsidian'), { recursive: true });
	mkdirSync(profile, { recursive: true });
	for (const [path, content] of Object.entries(files)) {
		mkdirSync(dirname(join(vault, path)), { recursive: true });
		writeFileSync(join(vault, path), content);
	}
	const pluginDir = join(vault, '.obsidian/plugins/interface-toolkit');
	mkdirSync(pluginDir, { recursive: true });
	for (const file of ['main.js', 'manifest.json', 'styles.css']) {
		if (!existsSync(join(REPO, file))) throw new Error(`${file} is missing - run pnpm run build first`);
		cpSync(join(REPO, file), join(pluginDir, file));
	}
	if (data !== null) writeFileSync(join(pluginDir, 'data.json'), JSON.stringify(data));
	if (app !== null) writeFileSync(join(vault, '.obsidian/app.json'), JSON.stringify(app));
	if (theme !== null) {
		cpSync(theme.dir, join(vault, '.obsidian/themes', theme.name), { recursive: true });
		writeFileSync(join(vault, '.obsidian/appearance.json'), JSON.stringify({ cssTheme: theme.name }));
	}
	const id = createHash('sha256').update(vault).digest('hex').slice(0, 16);
	writeFileSync(
		join(profile, 'obsidian.json'),
		JSON.stringify({ vaults: { [id]: { path: vault, ts: Date.now(), open: true } }, updateDisabled: true }),
	);
	return { root, vault, profile };
}

/**
 * Starts Obsidian on `profile` and connects to its window. Returns
 * `evaluate(body)`, which runs `body` as the body of an async function in the
 * app window and returns its JSON-serializable result, plus raw `send`,
 * captured console `logs` and `close`.
 */
export async function launch(binary, profile, { mobile = false } = {}) {
	const env = { ...process.env };
	// Lets a system without libnss3 point at locally unpacked libraries.
	if (process.env.OBSIDIAN_LD_LIBRARY_PATH) {
		env.LD_LIBRARY_PATH = [process.env.OBSIDIAN_LD_LIBRARY_PATH, env.LD_LIBRARY_PATH].filter(Boolean).join(':');
	}
	// A restart reuses the profile; drop the previous run's port record.
	rmSync(join(profile, 'DevToolsActivePort'), { force: true });
	const child = spawn(
		binary,
		[
			'--no-sandbox',
			'--ozone-platform=headless',
			'--disable-gpu',
			`--user-data-dir=${profile}`,
			// Port 0 lets Chromium pick a free port and record it in the
			// profile, so a leftover instance can never answer for this one.
			'--remote-debugging-port=0',
		],
		{ env, stdio: ['ignore', 'ignore', 'pipe'] },
	);
	let stderr = '';
	child.stderr.on('data', (chunk) => (stderr += chunk));

	let wsUrl;
	for (let i = 0; i < 80 && wsUrl === undefined; i++) {
		await sleep(250);
		if (child.exitCode !== null) {
			throw new Error(`Obsidian exited with ${child.exitCode}:\n${stderr.trim()}\n${hint(stderr)}`);
		}
		try {
			const port = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0];
			const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
			wsUrl = targets.find((t) => t.type === 'page' && t.url.startsWith('app://'))?.webSocketDebuggerUrl;
		} catch {
			// Not listening yet.
		}
	}
	if (wsUrl === undefined) {
		child.kill('SIGKILL');
		throw new Error(`Obsidian did not open a window within 20 s:\n${stderr.trim()}`);
	}

	const socket = new WebSocket(wsUrl);
	await new Promise((done, fail) => {
		socket.onopen = done;
		socket.onerror = fail;
	});
	let nextId = 0;
	const pending = new Map();
	const logs = [];
	socket.onmessage = (message) => {
		const msg = JSON.parse(message.data);
		if (msg.id !== undefined && pending.has(msg.id)) {
			pending.get(msg.id)(msg);
			pending.delete(msg.id);
		} else if (msg.method === 'Runtime.consoleAPICalled') {
			logs.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
		} else if (msg.method === 'Runtime.exceptionThrown') {
			const details = msg.params.exceptionDetails;
			logs.push(`exception: ${details.exception?.description ?? details.text}`);
		}
	};
	const send = (method, params = {}) =>
		new Promise((done) => {
			const id = ++nextId;
			pending.set(id, done);
			socket.send(JSON.stringify({ id, method, params }));
		});
	const evaluate = async (body) => {
		const response = await send('Runtime.evaluate', {
			expression: `(async () => { ${body} })()`,
			awaitPromise: true,
			returnByValue: true,
		});
		const details = response.result?.exceptionDetails;
		if (details) throw new Error(details.exception?.description ?? JSON.stringify(details));
		return response.result?.result?.value;
	};

	await send('Runtime.enable');
	for (let i = 0; i < 80; i++) {
		if (await evaluate('return !!window.app?.workspace?.layoutReady').catch(() => false)) break;
		await sleep(250);
	}
	// Obsidian opens modals in `activeDocument`, the window that last received
	// focus. Headless, no window gets real focus events, and Obsidian's hidden
	// settings window can take that slot, so modals land in a document nobody
	// sees. Give the main window the focus event a person's first click would;
	// suites that open modals later repeat it, as a person's click would.
	await evaluate(`window.dispatchEvent(new FocusEvent('focus')); return true;`);
	// A vault opened for the first time with plugins asks whether to trust
	// its author; until that is answered, themes are not applied.
	await evaluate(
		`[...document.querySelectorAll('.modal-container button')].find((b) => b.textContent.includes('Trust author'))?.click(); return true;`,
	);
	await sleep(500);
	if (mobile) {
		await evaluate('app.emulateMobile(true); return true;');
		await sleep(2000);
	}

	const close = async () => {
		socket.close();
		child.kill('SIGTERM');
		await sleep(800);
		if (child.exitCode === null) child.kill('SIGKILL');
	};
	return { evaluate, send, logs, close };
}

function hint(stderr) {
	if (!/libnss3|libnspr4|libnssutil3|libsmime3/.test(stderr)) return '';
	return [
		'Obsidian needs the NSS libraries. Install them with `sudo apt-get install libnss3`, or without root:',
		'  apt-get download libnspr4 libnss3 && for d in *.deb; do dpkg-deb -x "$d" nss; done',
		'  export OBSIDIAN_LD_LIBRARY_PATH="$PWD/nss/usr/lib/x86_64-linux-gnu"',
	].join('\n');
}

/** Enables community plugins and this plugin, as a user would in settings. */
export async function enablePlugin(evaluate) {
	await evaluate(`
		app.plugins.setEnable(true);
		await app.plugins.loadManifests();
		await app.plugins.enablePluginAndSave('interface-toolkit');
		return true;
	`);
	await sleep(500);
}

/** Applies a theme installed in the vault and waits until its CSS is in place. */
export async function applyTheme(evaluate, name) {
	await evaluate(`app.customCss.setTheme(${JSON.stringify(name)}); return true;`);
	for (let i = 0; i < 40; i++) {
		if ((await evaluate(`return (app.customCss.styleEl?.textContent ?? '').length`)) > 0) return;
		await sleep(250);
	}
	throw new Error(`theme ${name} did not load`);
}

/** Collects named pass/fail checks. */
export function makeChecker(suite) {
	const results = [];
	const check = (name, ok, detail = '') => {
		results.push({ suite, name, ok: Boolean(ok), detail });
		console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `\n      ${detail}` : ''}`);
	};
	return { check, results };
}
