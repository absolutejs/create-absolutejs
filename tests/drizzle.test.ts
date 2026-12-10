import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync
} from 'fs';
import { join } from 'path';
import { argv } from 'process';
import { spawnSync } from 'bun';
import { Database } from 'bun:sqlite';
import { afterEach, describe, expect, test } from 'bun:test';
import { availableDrizzleDialects, availableORMs } from '../src/data';
import { generateDrizzleConfig } from '../src/generators/configurations/generateDrizzleConfig';
import { createPackageJson } from '../src/generators/configurations/generatePackageJson';
import {
	getDrizzleKitDialect,
	getMigrationTemplateName
} from '../src/generators/db/drizzleTargets';
import { generateDrizzleSchema } from '../src/generators/db/generateDrizzleSchema';
import { scaffoldDatabase } from '../src/generators/db/scaffoldDatabase';
import { generateDBBlock } from '../src/generators/project/generateDBBlock';
import { isDrizzleDialect, isORM } from '../src/typeGuards';
import type { DatabaseHost, PackageJson } from '../src/types';
import { parseCommandLineOptions } from '../src/utils/parseCommandLineOptions';
import { validateDatabaseSelection } from '../src/utils/validateDatabaseSelection';

const originalArguments = [...argv];

afterEach(() => {
	argv.splice(0, argv.length, ...originalArguments);
});

const parse = (...options: string[]) => {
	argv.splice(0, argv.length, 'bun', 'create-absolutejs', 'app', ...options);

	return parseCommandLineOptions().argumentConfiguration;
};

describe('isORM', () => {
	test('accepts every ORM the help text offers, including none', () => {
		for (const orm of availableORMs) expect(isORM(orm)).toBe(true);
		expect(isORM(undefined)).toBe(true);
	});

	test('rejects unknown ORMs', () => {
		expect(isORM('sequelize')).toBe(false);
		expect(isORM('')).toBe(false);
	});
});

describe('database selection rules', () => {
	test('every Drizzle dialect is accepted locally', () => {
		for (const databaseEngine of availableDrizzleDialects) {
			expect(
				validateDatabaseSelection({
					databaseEngine,
					databaseHost: 'none',
					orm: 'drizzle'
				}).errors
			).toEqual([]);
		}
	});

	test('CockroachDB is a Drizzle dialect', () => {
		expect(isDrizzleDialect('cockroachdb')).toBe(true);
	});

	test('Gel and MongoDB are refused for Drizzle with a clear message', () => {
		const gel = validateDatabaseSelection({
			databaseEngine: 'gel',
			databaseHost: 'none',
			orm: 'drizzle'
		});
		expect(gel.errors).toEqual([
			'Drizzle ORM 1.0 does not support Gel. Use "--orm none" with "--db gel".'
		]);
		expect(
			validateDatabaseSelection({
				databaseEngine: 'mongodb',
				databaseHost: 'none',
				orm: 'drizzle'
			}).errors[0]
		).toContain('Invalid database engine for Drizzle ORM: "mongodb"');
	});

	test('hosts only accept the engines they serve', () => {
		const accepted = [
			['postgresql', 'neon'],
			['postgresql', 'planetscale'],
			['mysql', 'planetscale'],
			['sqlite', 'turso']
		] as const;
		for (const [databaseEngine, databaseHost] of accepted) {
			expect(
				validateDatabaseSelection({
					databaseEngine,
					databaseHost,
					orm: 'drizzle'
				}).errors
			).toEqual([]);
		}

		const refused = [
			['mssql', 'neon', 'Neon'],
			['cockroachdb', 'planetscale', 'PlanetScale'],
			['singlestore', 'planetscale', 'PlanetScale'],
			['mariadb', 'planetscale', 'PlanetScale'],
			['postgresql', 'turso', 'Turso']
		] as const;
		for (const [databaseEngine, databaseHost, label] of refused) {
			expect(
				validateDatabaseSelection({
					databaseEngine,
					databaseHost,
					orm: 'drizzle'
				}).errors
			).toEqual([
				expect.stringContaining(
					`Invalid database engine for ${label}: "${databaseEngine}"`
				)
			]);
		}
	});

	test('Turso without an engine selects SQLite', () => {
		expect(
			validateDatabaseSelection({
				databaseEngine: undefined,
				databaseHost: 'turso',
				orm: 'drizzle'
			})
		).toEqual({ databaseEngine: 'sqlite', errors: [] });
	});
});

describe('command line parsing', () => {
	test('--orm none is accepted', () => {
		expect(parse('--db', 'sqlite', '--orm', 'none').orm).toBe('none');
	});

	test('--orm drizzle with CockroachDB is accepted', () => {
		const parsed = parse('--db', 'cockroachdb', '--orm', 'drizzle');
		expect(parsed.databaseEngine).toBe('cockroachdb');
		expect(parsed.orm).toBe('drizzle');
	});

	test('--db-host turso resolves the engine to sqlite', () => {
		const parsed = parse('--db-host', 'turso', '--orm', 'drizzle');
		expect(parsed.databaseEngine).toBe('sqlite');
		expect(parsed.databaseHost).toBe('turso');
	});
});

describe('drizzle-kit configuration', () => {
	test('each engine maps to its drizzle-kit dialect', () => {
		const expected = {
			cockroachdb: 'cockroach',
			mariadb: 'mysql',
			mssql: 'mssql',
			mysql: 'mysql',
			postgresql: 'postgresql',
			singlestore: 'singlestore',
			sqlite: 'sqlite'
		} as const;
		for (const databaseEngine of availableDrizzleDialects) {
			const config = generateDrizzleConfig({
				databaseDirectory: 'db',
				databaseEngine,
				databaseHost: 'none'
			});
			expect(config).toContain(`dialect: '${expected[databaseEngine]}'`);
			expect(config).toContain("out: 'db/migrations'");
		}
	});

	test('local SQLite needs no environment', () => {
		const config = generateDrizzleConfig({
			databaseDirectory: 'db',
			databaseEngine: 'sqlite',
			databaseHost: 'none'
		});
		expect(config).not.toContain('DATABASE_URL');
		expect(config).toContain("url: 'db/database.sqlite'");
	});

	test('Turso uses the turso dialect with an auth token', () => {
		const config = generateDrizzleConfig({
			databaseDirectory: 'db',
			databaseEngine: 'sqlite',
			databaseHost: 'turso'
		});
		expect(config).toContain("dialect: 'turso'");
		expect(config).toContain('authToken: env.DATABASE_AUTH_TOKEN');
	});

	test('the Turso runtime client passes the auth token', () => {
		expect(
			generateDBBlock({
				databaseEngine: 'sqlite',
				databaseHost: 'turso',
				orm: 'drizzle'
			})
		).toContain('authToken: env.DATABASE_AUTH_TOKEN');
	});

	test('CockroachDB runs on drizzle-orm/cockroach tables', () => {
		const schema = generateDrizzleSchema({
			authOption: 'none',
			databaseEngine: 'cockroachdb'
		});
		expect(schema).toContain("from 'drizzle-orm/cockroach-core'");
		expect(schema).toContain("cockroachTable('count_history'");
		expect(
			generateDBBlock({
				databaseEngine: 'cockroachdb',
				databaseHost: 'none',
				orm: 'drizzle'
			})
		).toContain('new Pool({ connectionString: getEnv("DATABASE_URL") })');
	});
});

/* Fourteen drizzle-kit runs, each loading the schema through esbuild. */
const kitGenerateTimeout = 120_000;

describe('committed initial migrations', () => {
	const migrations = join(import.meta.dir, '../src/templates/db/migrations');
	const targets = [
		...availableDrizzleDialects.map(
			(databaseEngine) => [databaseEngine, 'none'] as const
		),
		['sqlite', 'turso'] as const
	];

	const templateNames = targets.flatMap(([databaseEngine, databaseHost]) =>
		[false, true].map((usesAuth) =>
			getMigrationTemplateName(
				getDrizzleKitDialect(databaseEngine, databaseHost),
				usesAuth
			)
		)
	);

	test('exist for every dialect and example table', () => {
		for (const name of templateNames) {
			const directory = join(migrations, name);
			const [initial] = readdirSync(directory);
			expect(initial).toMatch(/^\d{14}_init$/);
			expect(
				existsSync(join(directory, `${initial}/migration.sql`))
			).toBe(true);
			expect(
				existsSync(join(directory, `${initial}/snapshot.json`))
			).toBe(true);
		}
	});

	/* A new project runs `db:generate` against the committed migration with
	   the drizzle-kit it pins. Kit refuses snapshots older than its current
	   format ("run drizzle-kit up") and reports drift if the migration does
	   not match the generated schema, so each template must pass both. */
	test(
		'are current for the pinned drizzle-kit and match the schema',
		() => {
			const scratch = join(import.meta.dir, '../.absolutejs');
			mkdirSync(scratch, { recursive: true });
			const root = mkdtempSync(join(scratch, 'kit-generate-'));
			const generate = (
				[databaseEngine, databaseHost]: (typeof targets)[number],
				usesAuth: boolean
			) => {
				const name = getMigrationTemplateName(
					getDrizzleKitDialect(databaseEngine, databaseHost),
					usesAuth
				);
				const project = join(root, name);
				mkdirSync(join(project, 'db'), { recursive: true });
				writeFileSync(
					join(project, 'db/schema.ts'),
					generateDrizzleSchema({
						authOption: usesAuth ? 'abs' : 'none',
						databaseEngine
					})
				);
				writeFileSync(
					join(project, 'drizzle.config.ts'),
					generateDrizzleConfig({
						databaseDirectory: 'db',
						databaseEngine,
						databaseHost
					})
				);
				cpSync(join(migrations, name), join(project, 'db/migrations'), {
					recursive: true
				});
				const result = spawnSync(
					['bun', '--bun', 'drizzle-kit', 'generate'],
					{
						cwd: project,
						env: { ...process.env, DATABASE_URL: 'file:unused.db' }
					}
				);

				return {
					name,
					output: `${result.stdout.toString()}${result.stderr.toString()}`,
					status: result.exitCode
				};
			};
			const results = targets.flatMap((target) =>
				[false, true].map((usesAuth) => generate(target, usesAuth))
			);
			rmSync(root, { force: true, recursive: true });
			for (const { name, output, status } of results) {
				expect({ name, status }).toEqual({ name, status: 0 });
				expect(output).toContain('No schema changes');
			}
		},
		kitGenerateTimeout
	);
});

/* drizzle-kit 1.0.0-rc.6 cannot open Bun's SQLite client, so a local SQLite
   project's db:migrate runs its generated db/migrate.ts (drizzle-orm's
   migrator over bun:sqlite) instead. Scaffold the database files and the
   package.json the way a new project gets them, then run the script. */
describe('local SQLite db:migrate', () => {
	const scaffoldDrizzleProject = async (
		databaseEngine: 'postgresql' | 'sqlite',
		databaseHost: DatabaseHost,
		usesAuth: boolean
	) => {
		const scratch = join(import.meta.dir, '../.absolutejs');
		mkdirSync(scratch, { recursive: true });
		const project = mkdtempSync(join(scratch, 'sqlite-migrate-'));
		const typesDirectory = join(project, 'src/types');
		mkdirSync(typesDirectory, { recursive: true });
		await scaffoldDatabase({
			authOption: usesAuth ? 'abs' : 'none',
			backendDirectory: join(project, 'src/backend'),
			databaseDirectory: 'db',
			databaseEngine,
			databaseHost,
			orm: 'drizzle',
			projectName: project,
			typesDirectory,
			verifyLocalDatabase: false
		});
		await createPackageJson({
			agentic: false,
			authOption: usesAuth ? 'abs' : 'none',
			codeQualityTool: 'eslint+prettier',
			databaseEngine,
			databaseHost,
			frontendDirectories: { react: '' },
			latest: false,
			orm: 'drizzle',
			plugins: [],
			projectName: project,
			repositoryUrl: undefined,
			useTailwind: false
		});
		const { scripts }: PackageJson = JSON.parse(
			readFileSync(join(project, 'package.json'), 'utf8')
		);
		if (scripts === undefined)
			throw new Error('the generated package.json has no scripts');

		return { project, scripts };
	};
	const runMigrate = (project: string) => {
		const result = spawnSync(['bun', 'run', 'db:migrate'], {
			cwd: project
		});

		return {
			output: `${result.stdout.toString()}${result.stderr.toString()}`,
			status: result.exitCode
		};
	};
	const tablesIn = (file: string) => {
		const database = new Database(file, { readonly: true });
		const tables = database
			.query<{ name: string }, []>(
				"SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
			)
			.all()
			.map(({ name }) => name);
		database.close();

		return tables;
	};

	for (const [usesAuth, table] of [
		[false, 'count_history'],
		[true, 'users']
	] as const) {
		test(
			`applies the ${table} migration to a fresh database, once`,
			async () => {
				const { project, scripts } = await scaffoldDrizzleProject(
					'sqlite',
					'none',
					usesAuth
				);
				try {
					expect(scripts['db:migrate']).toBe('bun db/migrate.ts');
					const database = join(project, 'db/database.sqlite');
					expect(existsSync(database)).toBe(false);
					const first = runMigrate(project);
					expect({
						output: first.output,
						status: first.status
					}).toEqual({
						output: expect.stringContaining('db/migrations'),
						status: 0
					});
					const second = runMigrate(project);
					expect(second.status).toBe(0);
					expect(tablesIn(database)).toContain(table);
					const applied = new Database(database, { readonly: true });
					const migrations = applied
						.query<{ name: string }, []>(
							'SELECT name FROM __drizzle_migrations'
						)
						.all();
					applied.close();
					expect(migrations.map(({ name }) => name)).toEqual(
						readdirSync(join(project, 'db/migrations'))
					);
				} finally {
					rmSync(project, { force: true, recursive: true });
				}
			},
			kitGenerateTimeout
		);
	}

	test(
		'exits non-zero with the error when a migration fails',
		async () => {
			const { project } = await scaffoldDrizzleProject(
				'sqlite',
				'none',
				false
			);
			try {
				const migrations = join(project, 'db/migrations');
				const [initial] = readdirSync(migrations);
				if (initial === undefined)
					throw new Error('missing initial migration');
				writeFileSync(
					join(migrations, initial, 'migration.sql'),
					'CREATE TABLE broken ('
				);
				const result = runMigrate(project);
				expect(result.status).not.toBe(0);
				expect(result.output).toContain('incomplete input');
			} finally {
				rmSync(project, { force: true, recursive: true });
			}
		},
		kitGenerateTimeout
	);

	for (const [databaseEngine, databaseHost] of [
		['sqlite', 'turso'],
		['postgresql', 'none']
	] as const) {
		test(`${databaseEngine} on ${databaseHost} keeps drizzle-kit migrate`, async () => {
			const { project, scripts } = await scaffoldDrizzleProject(
				databaseEngine,
				databaseHost,
				false
			);
			const migrateScript = existsSync(join(project, 'db/migrate.ts'));
			rmSync(project, { force: true, recursive: true });
			expect(scripts['db:migrate']).toBe('bun --bun drizzle-kit migrate');
			expect(migrateScript).toBe(false);
		});
	}
});
