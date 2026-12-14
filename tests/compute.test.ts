import { expect, test } from 'bun:test';
import {
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPackageJson } from '../src/generators/configurations/generatePackageJson';
import { generateServerFile } from '../src/generators/project/generateServer';

for (const enabled of [false, true]) {
	test('Compute starter selection ' + enabled, async () => {
		const root = mkdtempSync(join(tmpdir(), 'absolute-compute-starter-'));
		const backendDirectory = join(root, 'src', 'backend');
		mkdirSync(backendDirectory, { recursive: true });
		try {
			const options = {
				authOption: 'none',
				databaseEngine: 'none',
				databaseHost: 'none',
				orm: 'none',
				plugins: enabled ? ['@absolutejs/compute'] : ([] as string[]),
				frontendDirectories: { vue: 'vue', react: 'react' }
			} as const;
			await createPackageJson({
				...options,
				agentic: false,
				codeQualityTool: 'eslint+prettier',
				latest: false,
				projectName: root,
				repositoryUrl: undefined,
				useTailwind: false
			});
			const source = (name: string) =>
				readFileSync(
					join(
						name === 'package.json' ? root : backendDirectory,
						name
					),
					'utf8'
				);
			expect(
				JSON.parse(source('package.json')).dependencies[
					'@absolutejs/compute'
				]
			).toBe(enabled ? '0.2.0' : undefined);
			for (const databaseEngine of ['none', 'sqlite'] as const) {
				generateServerFile({
					...options,
					databaseEngine,
					orm: databaseEngine === 'none' ? 'none' : 'drizzle',
					assetsDirectory: 'assets',
					backendDirectory,
					buildDirectory: 'build',
					publicDirectory: 'public',
					tailwind: undefined
				});
				expect(existsSync(join(backendDirectory, 'total.ts'))).toBe(
					enabled
				);
				expect(existsSync(join(backendDirectory, 'compute.ts'))).toBe(
					enabled
				);
				expect(source('api.ts').includes('.use(computeApi)')).toBe(
					enabled
				);
				if (enabled) {
					expect(source('total.ts')).toContain(
						'export default defineTask(import.meta.url'
					);
					expect(source('compute.ts')).toContain(
						"reserveForeground: 'auto'"
					);
					expect(source('compute.ts')).toContain("'/compute/total'");
					expect(source('compute.ts')).toContain(
						'.onStop(() => pool.close())'
					);
				}
			}
		} finally {
			rmSync(root, { recursive: true, force: true });
		}
	});
}
