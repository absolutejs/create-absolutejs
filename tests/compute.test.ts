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

for (const metrics of [false, true])
	for (const enabled of [false, true]) {
		test('Compute ' + enabled + ' and metrics ' + metrics, async () => {
			const root = mkdtempSync(
				join(tmpdir(), 'absolute-compute-starter-')
			);
			const backendDirectory = join(root, 'src', 'backend');
			mkdirSync(backendDirectory, { recursive: true });
			try {
				const plugins = [
					...(enabled ? ['@absolutejs/compute'] : []),
					...(metrics ? ['@absolutejs/metrics'] : [])
				];
				const options = {
					authOption: 'none',
					databaseEngine: 'none',
					databaseHost: 'none',
					orm: 'none',
					plugins,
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
				).toBe(enabled ? '0.11.0' : undefined);
				expect(
					JSON.parse(source('package.json')).dependencies[
						'@absolutejs/metrics'
					]
				).toBe(metrics ? '0.6.2' : undefined);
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
					expect(
						existsSync(join(backendDirectory, 'compute.ts'))
					).toBe(enabled);
					expect(source('api.ts').includes('.use(computeApi)')).toBe(
						enabled
					);
					expect(
						existsSync(join(backendDirectory, 'metrics.ts'))
					).toBe(metrics);
					expect(source('server.ts').includes('metricsApi')).toBe(
						metrics
					);
					if (metrics) {
						expect(source('metrics.ts')).toContain('!!token &&');
						expect(
							source('metrics.ts').includes(
								'computeDashboard: !!token'
							)
						).toBe(enabled);
					}
					if (enabled) {
						expect(
							source('compute.ts').includes('metrics: true')
						).toBe(metrics);
						expect(
							source('compute.ts').includes(
								'computeCollector(pool.metrics'
							)
						).toBe(metrics);
						expect(source('total.ts')).toContain(
							'export default defineTask(import.meta.url'
						);
						expect(source('compute.ts')).toContain(
							"reserveForeground: 'auto'"
						);
						expect(source('compute.ts')).toContain(
							"'/compute/total'"
						);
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
