import { writeFileSync } from 'fs';
import { join } from 'path';
import { spinner } from '@clack/prompts';
import { green } from 'picocolors';
import {
	absoluteAuthPlugin,
	availablePlugins,
	defaultDependencies,
	defaultPlugins,
	eslintAndPrettierDependencies,
	eslintReactDependencies
} from '../../data';
import { isPrismaDialect } from '../../typeGuards';
import type { CreateConfiguration, PackageJson } from '../../types';
import { getPackageVersions } from '../../utils/getPackageVersion';
import { versions } from '../../versions';
import { getPrismaPackageJson } from '../prisma/prismaPackageJson';
import { getPrismaTarget } from '../prisma/prismaTargets';
import { computeFlags } from '../project/computeFlags';

type CreatePackageJsonProps = Pick<
	CreateConfiguration,
	| 'authOption'
	| 'agentic'
	| 'useTailwind'
	| 'databaseEngine'
	| 'databaseHost'
	| 'plugins'
	| 'orm'
	| 'frontendDirectories'
	| 'codeQualityTool'
> & {
	projectName: string;
	/* Where the database files live (--db-dir); scripts reference it. */
	databaseDirectory?: string;
	latest: boolean;
	repositoryUrl: string | undefined;
};

const dbClientCommands = {
	cockroachdb: 'cockroach sql --insecure --database=database',
	gel: 'gel -H localhost -P 5656 -u admin --tls-security insecure -b main',
	mariadb: 'MYSQL_PWD=userpassword mariadb -h127.0.0.1 -u user database',
	mongodb:
		'mongosh -u user -p password --authenticationDatabase admin database',
	mssql: '/opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P SApassword1',
	mysql: 'MYSQL_PWD=userpassword mysql -h127.0.0.1 -u user database',
	postgresql: 'psql -h localhost -U user -d database',
	singlestore: 'singlestore -u root -ppassword -D database'
} as const;

export const createPackageJson = async ({
	agentic,
	projectName,
	authOption,
	plugins,
	databaseEngine,
	orm,
	databaseHost,
	useTailwind,
	latest,
	frontendDirectories,
	codeQualityTool,
	databaseDirectory = 'db',
	repositoryUrl
}: CreatePackageJsonProps) => {
	const flags = computeFlags(frontendDirectories);
	const isLocal = !databaseHost || databaseHost === 'none';

	/* ── Collect all package names that need versions ─────────── */
	const packageNames = new Set<string>();
	packageNames.add('typescript');

	for (const p of defaultPlugins) packageNames.add(p.value);
	for (const dep of defaultDependencies) packageNames.add(dep.value);

	if (authOption === 'abs') packageNames.add(absoluteAuthPlugin.value);
	if (agentic) {
		packageNames.add('@absolutejs/a2a');
		packageNames.add('@absolutejs/agency');
		packageNames.add('@absolutejs/agent-conformance');
		packageNames.add('@absolutejs/agent-discovery');
		packageNames.add('@absolutejs/agent-inbox');
		packageNames.add('@absolutejs/agent-memory');
		packageNames.add('@absolutejs/agent-runtime');
		packageNames.add('@absolutejs/agent-sandbox');
		packageNames.add('@absolutejs/agent-trust');
		packageNames.add('@absolutejs/agent-control');
		packageNames.add('@absolutejs/auth');
		packageNames.add('@absolutejs/egress');
		packageNames.add('@absolutejs/execution');
		packageNames.add('@absolutejs/manifest');
		packageNames.add('@absolutejs/mcp');
		packageNames.add('@absolutejs/policy');
		packageNames.add('@absolutejs/secrets');
		packageNames.add('@absolutejs/sync-bus-pg');
		packageNames.add('@absolutejs/wallet');
	}

	for (const pluginValue of plugins) {
		const meta = availablePlugins.find((p) => p.value === pluginValue);
		if (meta) packageNames.add(meta.value);
	}

	if (codeQualityTool === 'eslint+prettier') {
		for (const dep of eslintAndPrettierDependencies)
			packageNames.add(dep.value);
	}

	if (useTailwind) {
		packageNames.add('autoprefixer');
		packageNames.add('postcss');
		packageNames.add('tailwindcss');
		packageNames.add('@tailwindcss/cli');
	}

	if (flags.requiresReact) {
		packageNames.add('react');
		packageNames.add('react-dom');
		packageNames.add('react-refresh');
		packageNames.add('@types/react');
	}

	if (flags.requiresReact && codeQualityTool === 'eslint+prettier') {
		for (const dep of eslintReactDependencies) packageNames.add(dep.value);
	}

	if (flags.requiresAngular) {
		packageNames.add('@angular/common');
		packageNames.add('@angular/compiler');
		packageNames.add('@angular/compiler-cli');
		packageNames.add('@angular/core');
		packageNames.add('@angular/platform-browser');
		packageNames.add('@angular/platform-server');
		packageNames.add('@angular/router');
		packageNames.add('@angular/ssr');
	}

	if (flags.requiresSvelte) {
		packageNames.add('@typescript/native-preview');
		packageNames.add('svelte');
		packageNames.add('svelte-check');
		packageNames.add('svelte2tsx');
	}
	if (flags.requiresVue) {
		packageNames.add('vue');
		packageNames.add('vue-router');
		packageNames.add('vue-tsc');
	}
	if (flags.requiresHtmx) packageNames.add('@absolutejs/scoped-state');
	/* @absolutejs/auth (and the agent packages beside it) peer on drizzle-orm.
	   Left to auto-install that peer, bun picks the highest version in range,
	   and drizzle's preview builds (`1.0.0-rc.5-ab785fc`) sort above
	   `1.0.0-rc.6` in semver because an alphanumeric prerelease identifier
	   outranks a numeric one. Pin the release every project with auth runs on,
	   whatever its ORM. */
	const needsDrizzleOrm =
		orm === 'drizzle' || authOption === 'abs' || agentic;
	if (needsDrizzleOrm) packageNames.add('drizzle-orm');

	switch (databaseHost) {
		case 'neon':
			packageNames.add('@neondatabase/serverless');
			break;
		case 'planetscale':
			packageNames.add('@planetscale/database');
			break;
		case 'turso':
			packageNames.add('@libsql/client');
			break;
	}

	if (
		isLocal &&
		(databaseEngine === 'mysql' || databaseEngine === 'mariadb') &&
		orm === 'drizzle'
	)
		packageNames.add('mysql2');

	if (isLocal && databaseEngine === 'singlestore') packageNames.add('mysql2');

	if (databaseEngine === 'postgresql' && databaseHost === 'planetscale') {
		packageNames.add('pg');
		packageNames.add('@types/pg');
	}

	if (isLocal && databaseEngine === 'mssql') {
		packageNames.add('mssql');
		packageNames.add('@types/mssql');
	}

	/* drizzle-orm/cockroach (and drizzle-kit's cockroach dialect) drive
	   CockroachDB through node-postgres. */
	const usesCockroachDrizzle =
		isLocal && databaseEngine === 'cockroachdb' && orm === 'drizzle';
	if (usesCockroachDrizzle) {
		packageNames.add('pg');
		packageNames.add('@types/pg');
	}

	/* drizzle-kit migrates through the first Postgres driver it can import,
	   trying pg before Neon's serverless driver (which @absolutejs/auth brings
	   in transitively and which cannot reach a local database). */
	const needsKitPostgresDriver =
		isLocal && databaseEngine === 'postgresql' && orm === 'drizzle';
	if (needsKitPostgresDriver) packageNames.add('pg');

	if (isLocal && databaseEngine === 'gel') packageNames.add('gel');
	if (databaseEngine === 'mongodb') packageNames.add('mongodb');

	/* ── Fetch all versions in parallel ──────────────────────── */
	const s = spinner();
	let latestVersions = new Map<string, string>();

	if (latest) {
		s.start('Resolving package versions…');
		latestVersions = await getPackageVersions([...packageNames]);
	}

	const resolveVersion = (name: string, listed: string) =>
		latest ? (latestVersions.get(name) ?? listed) : listed;

	/* ── Build dependency maps ───────────────────────────────── */
	const dependencies: PackageJson['dependencies'] = {};
	const devDependencies: PackageJson['devDependencies'] = {};
	devDependencies['typescript'] = resolveVersion(
		'typescript',
		versions['typescript']
	);
	/* Every scaffolded project runs on Bun, and the local database drivers type
	   against its built-in modules (`bun:sqlite`, `SQL` from `bun`). */
	devDependencies['@types/bun'] = resolveVersion(
		'@types/bun',
		versions['@types/bun']
	);

	for (const p of defaultPlugins) {
		dependencies[p.value] = resolveVersion(p.value, p.latestVersion);
	}

	for (const dep of defaultDependencies) {
		dependencies[dep.value] = resolveVersion(dep.value, dep.latestVersion);
	}

	if (authOption === 'abs') {
		dependencies[absoluteAuthPlugin.value] = resolveVersion(
			absoluteAuthPlugin.value,
			absoluteAuthPlugin.latestVersion
		);
	}

	if (agentic) {
		(
			[
				'@absolutejs/a2a',
				'@absolutejs/agency',
				'@absolutejs/agent-discovery',
				'@absolutejs/agent-inbox',
				'@absolutejs/agent-memory',
				'@absolutejs/agent-runtime',
				'@absolutejs/agent-sandbox',
				'@absolutejs/agent-trust',
				'@absolutejs/agent-control',
				'@absolutejs/auth',
				'@absolutejs/egress',
				'@absolutejs/execution',
				'@absolutejs/manifest',
				'@absolutejs/mcp',
				'@absolutejs/policy',
				'@absolutejs/secrets',
				'@absolutejs/sync-bus-pg',
				'@absolutejs/wallet'
			] as const
		).forEach((name) => {
			dependencies[name] = resolveVersion(name, versions[name]);
		});
		devDependencies['@absolutejs/agent-conformance'] = resolveVersion(
			'@absolutejs/agent-conformance',
			versions['@absolutejs/agent-conformance']
		);
	}

	for (const pluginValue of plugins) {
		const meta = availablePlugins.find((p) => p.value === pluginValue);
		if (!meta) continue;
		dependencies[meta.value] = resolveVersion(
			meta.value,
			meta.latestVersion
		);
	}

	if (codeQualityTool === 'eslint+prettier') {
		eslintAndPrettierDependencies.forEach((dep) => {
			devDependencies[dep.value] = resolveVersion(
				dep.value,
				dep.latestVersion
			);
		});
	}

	if (useTailwind) {
		devDependencies['autoprefixer'] = resolveVersion(
			'autoprefixer',
			versions['autoprefixer']
		);
		devDependencies['postcss'] = resolveVersion(
			'postcss',
			versions['postcss']
		);
		devDependencies['tailwindcss'] = resolveVersion(
			'tailwindcss',
			versions['tailwindcss']
		);
		devDependencies['@tailwindcss/cli'] = resolveVersion(
			'@tailwindcss/cli',
			versions['@tailwindcss/cli']
		);
	}

	if (flags.requiresReact) {
		dependencies['react'] = resolveVersion('react', versions['react']);
		dependencies['react-dom'] = resolveVersion(
			'react-dom',
			versions['react-dom']
		);
		devDependencies['@types/react'] = resolveVersion(
			'@types/react',
			versions['@types/react']
		);
		devDependencies['react-refresh'] = resolveVersion(
			'react-refresh',
			versions['react-refresh']
		);
	}

	if (flags.requiresReact && codeQualityTool === 'eslint+prettier') {
		eslintReactDependencies.forEach((dep) => {
			devDependencies[dep.value] = resolveVersion(
				dep.value,
				dep.latestVersion
			);
		});
	}

	if (flags.requiresAngular) {
		const angularPackages = [
			'@angular/common',
			'@angular/compiler',
			'@angular/compiler-cli',
			'@angular/core',
			'@angular/platform-browser',
			'@angular/platform-server',
			/* The auto router (a page that exports `routes`) needs it. */
			'@angular/router',
			'@angular/ssr'
		] as const;

		angularPackages.forEach((pkg) => {
			dependencies[pkg] = resolveVersion(pkg, versions[pkg]);
		});
	}

	if (flags.requiresSvelte) {
		dependencies['svelte'] = resolveVersion('svelte', versions['svelte']);
		/* `absolute typecheck` and `absolute dev` generate a declaration per
		   Svelte component with svelte2tsx, so server files type-check
		   `handleSveltePageRequest<typeof Page>({ props })` against the
		   component's `$props()`. */
		devDependencies['svelte2tsx'] = resolveVersion(
			'svelte2tsx',
			versions['svelte2tsx']
		);
		/* svelte-check type-checks with TypeScript 7's native checker when
		   this package is installed, several times faster. Only a Svelte
		   project gets it. */
		devDependencies['@typescript/native-preview'] = resolveVersion(
			'@typescript/native-preview',
			versions['@typescript/native-preview']
		);
		/* `absolute typecheck` checks .svelte files with svelte-check. */
		devDependencies['svelte-check'] = resolveVersion(
			'svelte-check',
			versions['svelte-check']
		);
	}

	if (flags.requiresVue) {
		dependencies['vue'] = resolveVersion('vue', versions['vue']);
		/* The auto router (a page that exports `routes`) needs it. */
		dependencies['vue-router'] = resolveVersion(
			'vue-router',
			versions['vue-router']
		);
		/* `absolute typecheck` checks .vue files with vue-check, bundled with
		   @absolutejs/absolute, on Bun 1.4.4+. vue-tsc is its fallback on older
		   Bun (the framework supports 1.4.2+) or with
		   ABSOLUTE_TYPECHECK_CHECKER=tsc, so it stays until projects require
		   Bun 1.4.4. */
		devDependencies['vue-tsc'] = resolveVersion(
			'vue-tsc',
			versions['vue-tsc']
		);
	}

	if (flags.requiresHtmx) {
		dependencies['@absolutejs/scoped-state'] = resolveVersion(
			'@absolutejs/scoped-state',
			versions['@absolutejs/scoped-state']
		);
	}

	if (needsDrizzleOrm) {
		dependencies['drizzle-orm'] = resolveVersion(
			'drizzle-orm',
			versions['drizzle-orm']
		);
	}

	switch (databaseHost) {
		case 'neon':
			dependencies['@neondatabase/serverless'] = resolveVersion(
				'@neondatabase/serverless',
				versions['@neondatabase/serverless']
			);
			break;
		case 'planetscale':
			dependencies['@planetscale/database'] = resolveVersion(
				'@planetscale/database',
				versions['@planetscale/database']
			);
			break;
		case 'turso':
			dependencies['@libsql/client'] = resolveVersion(
				'@libsql/client',
				versions['@libsql/client']
			);
			break;
	}

	if (latest) s.stop(green('Package versions resolved'));

	const scripts: PackageJson['scripts'] = {
		build: 'absolute build',
		'check:migrations': 'absolute migrate --target elysia-2 --check',
		dev: 'absolute dev',
		format: 'absolute fmt',
		'format:check': 'absolute fmt --check',
		lint: 'absolute eslint',
		start: 'absolute start',
		test: 'echo "Error: no test specified" && exit 1',
		typecheck: 'absolute typecheck'
	};

	const isLocalDb = isLocal;

	if (
		isLocalDb &&
		databaseEngine !== undefined &&
		databaseEngine !== 'none' &&
		databaseEngine !== 'sqlite'
	) {
		const clientCmd = dbClientCommands[databaseEngine];
		const dockerPrefix = `docker compose -p ${databaseEngine} -f db/docker-compose.db.yml`;

		scripts['db:up'] = `${dockerPrefix} up -d --wait db`;
		scripts['db:down'] = `${dockerPrefix} down`;
		scripts['db:reset'] = `${dockerPrefix} down -v`;
		scripts[`db:${databaseEngine}`] =
			`${dockerPrefix} exec -it db bash -lc '${clientCmd}'`;

		scripts[`predb:${databaseEngine}`] = 'bun db:up';
		scripts[`postdb:${databaseEngine}`] = 'bun db:down';
	}

	if (
		isLocalDb &&
		(databaseEngine === 'mysql' || databaseEngine === 'mariadb') &&
		orm === 'drizzle'
	) {
		dependencies['mysql2'] = resolveVersion('mysql2', versions['mysql2']);
	}

	if (isLocalDb && databaseEngine === 'singlestore') {
		dependencies['mysql2'] = resolveVersion('mysql2', versions['mysql2']);
	}

	if (databaseEngine === 'postgresql' && databaseHost === 'planetscale') {
		dependencies['pg'] = resolveVersion('pg', versions['pg']);
		devDependencies['@types/pg'] = resolveVersion(
			'@types/pg',
			versions['@types/pg']
		);
	}

	if (isLocalDb && databaseEngine === 'mssql') {
		dependencies['mssql'] = resolveVersion('mssql', versions['mssql']);
		devDependencies['@types/mssql'] = resolveVersion(
			'@types/mssql',
			versions['@types/mssql']
		);
	}

	if (needsKitPostgresDriver) {
		devDependencies['pg'] = resolveVersion('pg', versions['pg']);
	}

	if (usesCockroachDrizzle) {
		dependencies['pg'] = resolveVersion('pg', versions['pg']);
		devDependencies['@types/pg'] = resolveVersion(
			'@types/pg',
			versions['@types/pg']
		);
	}

	if (isLocalDb && databaseEngine === 'gel') {
		dependencies['gel'] = resolveVersion('gel', versions['gel']);
	}

	if (databaseEngine === 'mongodb') {
		dependencies['mongodb'] = resolveVersion(
			'mongodb',
			versions['mongodb']
		);
	}

	if (isLocalDb && databaseEngine === 'sqlite') {
		scripts['db:sqlite'] = 'sqlite3 db/database.sqlite';
	}

	if (isLocalDb && databaseEngine === 'sqlite' && orm !== 'drizzle') {
		scripts['db:init'] = 'sqlite3 db/database.sqlite < db/schema.sql';
	}

	if (orm === 'drizzle') {
		/* Migrations are the schema's source of truth: `db:generate` diffs
		   db/schema.ts into a new committed migration and `db:migrate` applies
		   pending ones. drizzle-kit runs on Bun so it can use Bun's own SQL and
		   SQLite drivers, exactly as the server does. */
		scripts['db:generate'] = 'bun --bun drizzle-kit generate';
		scripts['db:migrate'] = 'bun --bun drizzle-kit migrate';
		/* drizzle-kit cannot open Bun's SQLite client, so local SQLite applies
		   migrations through drizzle-orm's migrator (see
		   generateSqliteMigrateScript). */
		if (isLocalDb && databaseEngine === 'sqlite')
			scripts['db:migrate'] = `bun ${databaseDirectory}/migrate.ts`;
		scripts['db:studio'] = 'bun --bun drizzle-kit studio';
		/* `drizzle.config.ts` imports it and the scripts above shell out to it. */
		devDependencies['drizzle-kit'] = resolveVersion(
			'drizzle-kit',
			versions['drizzle-kit']
		);
	}

	if (orm === 'prisma' && isPrismaDialect(databaseEngine)) {
		const prisma = getPrismaPackageJson(
			getPrismaTarget(databaseEngine, databaseHost),
			databaseDirectory
		);
		Object.assign(dependencies, prisma.dependencies);
		Object.assign(devDependencies, prisma.devDependencies);
		Object.assign(scripts, prisma.scripts);
	}

	const packageJson: PackageJson = {
		dependencies,
		devDependencies,
		name: projectName,
		scripts,
		type: 'module',
		version: '0.0.0',
		// When the project is linked to a GitHub repo, ship the standard npm
		// support metadata up front so the package never reads as incomplete.
		...(repositoryUrl
			? {
					bugs: { url: `${repositoryUrl}/issues` },
					homepage: repositoryUrl,
					repository: { type: 'git', url: `${repositoryUrl}.git` }
				}
			: {})
	};

	writeFileSync(
		join(projectName, 'package.json'),
		JSON.stringify(packageJson, null, 2)
	);
};
