import * as assert from 'assert';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

import { GitHistory } from '../GitHistory';

suite('GitHistory', () => {
	let repo: string;

	const git = (...args: string[]) => execFileSync('git', args, { cwd: repo });

	const commitFile = (name: string, contents: string) => {
		fs.writeFileSync(path.join(repo, name), contents);
		git('add', '--', name);
		git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'Test');
	};

	setup(() => {
		// Resolve symlinks, as git reports the real path of the repository
		repo = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'yellow-snow-')));
		git('init', '-q');
	});

	teardown(() => {
		fs.rmSync(repo, { recursive: true, force: true });
	});

	// These names are all valid on Windows too
	const names = [
		'a file with spaces in it.txt',
		'$(touch pwned).txt',
		'a`touch pwned`.txt',
		'a&b;c.txt',
		'%PATH%.txt',
		'--help',
	];

	for (const name of names) {
		test(`Reads the current and older revisions of ${name}`, () => {
			commitFile(name, 'one\n');
			commitFile(name, 'one\ntwo\n');

			const latest = new GitHistory(path.join(repo, name));
			assert.deepStrictEqual(latest.lines.map((line) => line.source), ['one', 'two']);

			const firstSha = latest.lines[0].commit;
			const first = new GitHistory(latest.filename, latest, firstSha);
			assert.deepStrictEqual(first.lines.map((line) => line.source), ['one']);

			assert.deepStrictEqual(fs.readdirSync(repo).sort(), ['.git', name].sort());
		});
	}
});
