import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { describe, expect, test } from 'bun:test';
import {
	availablePlugins,
	defaultDependencies,
	defaultPlugins
} from '../src/data';
import { createPackageJson } from '../src/generators/configurations/generatePackageJson';
import { generateImportsBlock } from '../src/generators/project/generateImportsBlock';
import type { CreateConfiguration, PackageJson } from '../src/types';
import { versions } from '../src/versions';

describe('generated runtime versions', () => {
	test('scaffolds the coordinated pre-1.0 AbsoluteJS release', () => {
		expect(versions['@absolutejs/absolute']).toBe('0.20.0-beta.476');
		expect(versions['@absolutejs/manifest']).toBe('0.10.0');
		expect(versions['@absolutejs/mcp']).toBe('0.31.3');
		expect(versions['@absolutejs/scoped-state']).toBe('0.3.1');
	});

	test('pins the drizzle-orm and drizzle-kit release candidate it ships migrations for', () => {
		expect(versions['drizzle-orm']).toBe('1.0.0-rc.6');
		expect(versions['drizzle-kit']).toBe('1.0.0-rc.6');
	});

	test('pins the @absolutejs/auth release built on drizzle-orm 1.0.0-rc.6', () => {
		expect(versions['@absolutejs/auth']).toBe('0.111.0');
	});

	test('uses only Elysia 2 package names and tested release-candidate versions', () => {
		expect(versions.elysia).toBe('2.0.0-rc.1');
		expect(versions['@elysia/cors']).toBe('2.0.0-rc.0');
		expect(versions['@absolutejs/observability']).toBe('0.8.0');
		expect(versions['@elysia/eden']).toBe('2.0.0-rc.1');
		expect(versions['@elysia/openapi']).toBe('2.0.0-rc.0');
		expect(versions['@elysia/static']).toBe('2.0.0-rc.0');

		const generatedPackages = [
			...availablePlugins,
			...defaultDependencies,
			...defaultPlugins
		].map(({ value }) => value);
		expect(
			generatedPackages.some((name) => name.startsWith('@elysiajs/'))
		).toBe(false);
	});

	test('offers the managed observability and Support Mode relay', () => {
		const observability = availablePlugins.find(
			(plugin) => plugin.value === '@absolutejs/observability'
		);
		expect(observability?.latestVersion).toBe('0.8.0');
		expect(observability?.imports).toEqual([
			{
				config: null,
				importFrom: '@absolutejs/observability/elysia',
				isPlugin: true,
				packageName: 'createManagedObservabilityRelayFromEnv'
			}
		]);
		const imports = generateImportsBlock({
			authOption: 'none',
			databaseEngine: 'none',
			databaseHost: 'none',
			deps: observability === undefined ? [] : [observability],
			flags: {
				requiresAngular: false,
				requiresHtml: false,
				requiresHtmx: false,
				requiresReact: false,
				requiresSvelte: false,
				requiresVue: false
			},
			frontendDirectories: {},
			orm: 'none'
		});
		expect(imports).toContain("from '@absolutejs/observability/elysia'");
	});
});

/* Left to auto-install @absolutejs/auth's drizzle-orm peer, bun picks a
   preview build such as 1.0.0-rc.5-ab785fc, which semver ranks above
   1.0.0-rc.6. Every project that installs auth pins drizzle-orm itself. */
describe('projects that install @absolutejs/auth', () => {
	const dependenciesFor = async (
		options: Pick<CreateConfiguration, 'agentic' | 'authOption' | 'orm'> &
			Partial<Pick<CreateConfiguration, 'databaseEngine'>>
	) => {
		const project = mkdtempSync(join(tmpdir(), 'absolute-auth-peer-'));
		try {
			await createPackageJson({
				codeQualityTool: 'eslint+prettier',
				databaseEngine: 'none',
				databaseHost: 'none',
				frontendDirectories: { react: '' },
				latest: false,
				plugins: [],
				projectName: project,
				repositoryUrl: undefined,
				useTailwind: false,
				...options
			});
			const { dependencies }: PackageJson = JSON.parse(
				readFileSync(join(project, 'package.json'), 'utf8')
			);

			return dependencies;
		} finally {
			rmSync(project, { force: true, recursive: true });
		}
	};

	for (const [name, options] of [
		['agentic', { agentic: true, authOption: 'none', orm: 'none' }],
		[
			'Prisma with auth',
			{
				agentic: false,
				authOption: 'abs',
				databaseEngine: 'postgresql',
				orm: 'prisma'
			}
		],
		[
			'auth without a database',
			{ agentic: false, authOption: 'abs', orm: 'none' }
		]
	] as const) {
		test(`${name} pins drizzle-orm ${versions['drizzle-orm']}`, async () => {
			const dependencies = await dependenciesFor(options);
			expect(dependencies?.['@absolutejs/auth']).toBe(
				versions['@absolutejs/auth']
			);
			expect(dependencies?.['drizzle-orm']).toBe(versions['drizzle-orm']);
		});
	}

	test('a project without auth or Drizzle does not install drizzle-orm', async () => {
		const dependencies = await dependenciesFor({
			agentic: false,
			authOption: 'none',
			orm: 'none'
		});
		expect(dependencies?.['@absolutejs/auth']).toBeUndefined();
		expect(dependencies?.['drizzle-orm']).toBeUndefined();
	});
});
