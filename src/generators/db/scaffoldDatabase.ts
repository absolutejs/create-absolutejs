import { cpSync, mkdirSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { isDrizzleDialect } from '../../typeGuards';
import type { CreateConfiguration } from '../../types';
import { checkSqliteInstalled } from '../../utils/checkSqliteInstalled';
import {
	createDrizzleConfig,
	generateSqliteMigrateScript
} from '../configurations/generateDrizzleConfig';
import { scaffoldPrismaDatabase } from '../prisma/scaffoldPrismaDatabase';
import {
	getDrizzleKitDialect,
	getMigrationTemplateName
} from './drizzleTargets';
import { generateDatabaseTypes } from './generateDatabaseTypes';
import { generateDrizzleSchema } from './generateDrizzleSchema';
import { generateDBHandlers } from './generateHandlers';
import {
	generateRelationalSchema,
	supportsRelationalSchema
} from './generateRelationalSchema';
import { generateSqliteSchema } from './generateSqliteSchema';
import { scaffoldDocker } from './scaffoldDocker';

type ScaffoldDatabaseProps = Pick<
	CreateConfiguration,
	| 'projectName'
	| 'databaseHost'
	| 'orm'
	| 'databaseDirectory'
	| 'authOption'
	| 'databaseEngine'
> & {
	databaseDirectory: string;
	verifyLocalDatabase?: boolean;
	backendDirectory: string;
	typesDirectory: string;
};

export const scaffoldDatabase = async ({
	projectName,
	databaseEngine,
	databaseHost,
	databaseDirectory,
	backendDirectory,
	authOption,
	orm,
	typesDirectory,
	verifyLocalDatabase = true
}: ScaffoldDatabaseProps): Promise<{ dockerFreshInstall: boolean }> => {
	const projectDatabaseDirectory = join(projectName, databaseDirectory);
	const handlerDirectory = join(backendDirectory, 'handlers');
	mkdirSync(projectDatabaseDirectory, { recursive: true });
	mkdirSync(handlerDirectory, { recursive: true });

	if (orm === 'prisma') {
		const dockerFreshInstall = await scaffoldPrismaDatabase({
			authOption,
			backendDirectory,
			databaseDirectory,
			databaseEngine,
			databaseHost,
			projectName,
			typesDirectory,
			verifyLocalDatabase
		});

		return { dockerFreshInstall };
	}

	const usesAuth = authOption !== undefined && authOption !== 'none';
	const handlerFileName = usesAuth
		? 'userHandlers.ts'
		: 'countHistoryHandlers.ts';
	const dbHandlers = generateDBHandlers({
		databaseEngine,
		databaseHost,
		orm,
		usesAuth
	});
	writeFileSync(join(handlerDirectory, handlerFileName), dbHandlers, 'utf-8');

	// Raw-SQL (no-ORM) handlers import `DatabaseType` (and `NewUser` on the auth
	// path) from types/databaseTypes (so do the auth config and the example
	// page), but the drizzle-backed type module below is only written on the
	// drizzle path. Generate a self-contained, driver-typed version here so the
	// non-drizzle scaffold actually type-checks and builds.
	if (orm !== 'drizzle') {
		mkdirSync(typesDirectory, { recursive: true });
		const sqlTypes = generateDatabaseTypes({
			authOption,
			databaseEngine,
			databaseHost,
			orm
		});
		writeFileSync(join(typesDirectory, 'databaseTypes.ts'), sqlTypes);
	}

	// Hosted relational engines on the raw-SQL path get no migration tooling
	// (no drizzle-kit, no local sqlite3). Emit a plain DDL file so the tables
	// the handlers query can be created against the hosted database.
	const isRemoteHost = databaseHost !== undefined && databaseHost !== 'none';
	if (
		isRemoteHost &&
		orm !== 'drizzle' &&
		supportsRelationalSchema(databaseEngine)
	) {
		writeFileSync(
			join(projectDatabaseDirectory, 'schema.sql'),
			generateRelationalSchema(databaseEngine, authOption)
		);
	}

	/* Drizzle projects get their tables from the committed initial migration
	   (`db:migrate`), never from hand-written DDL, so the migration history and
	   the database always agree. */
	if (databaseEngine === 'sqlite' && orm !== 'drizzle') {
		// The sqlite3 CLI is a developer convenience (a db shell), never a
		// scaffold requirement — seeding goes through bun:sqlite below, which
		// ships with the runtime. The check only nudges interactive users;
		// headless runs (the Studio container, CI) skip it entirely.
		void (
			(orm === undefined || orm === 'none') &&
			(await checkSqliteInstalled())
		);
		const sqliteSchema = generateSqliteSchema(authOption);
		writeFileSync(
			join(projectDatabaseDirectory, 'schema.sql'),
			sqliteSchema
		);
		const { Database } = await import('bun:sqlite');
		const seeded = new Database(
			join(projectName, databaseDirectory, 'database.sqlite')
		);
		seeded.run(sqliteSchema);
		seeded.close();
	}

	let dockerFreshInstall = false;
	if (
		(databaseHost === 'none' || databaseHost === undefined) &&
		databaseEngine !== 'sqlite' &&
		databaseEngine !== undefined &&
		databaseEngine !== 'none'
	) {
		const result = await scaffoldDocker({
			authOption,
			databaseEngine,
			initializeSchema: orm !== 'drizzle',
			projectDatabaseDirectory,
			projectName,
			verifyLocalDatabase
		});

		({ dockerFreshInstall } = result);
	}

	if (orm === 'drizzle') {
		if (!isDrizzleDialect(databaseEngine)) {
			throw new Error('Internal type error: Expected a Drizzle dialect');
		}

		const drizzleSchema = generateDrizzleSchema({
			authOption,
			databaseEngine
		});
		writeFileSync(
			join(projectDatabaseDirectory, 'schema.ts'),
			drizzleSchema
		);
		createDrizzleConfig({
			databaseDirectory,
			databaseEngine,
			databaseHost,
			projectName
		});
		const templatesDirectory = join(
			dirname(fileURLToPath(import.meta.url)),
			'..',
			'..',
			'templates'
		);
		cpSync(
			join(
				templatesDirectory,
				'db',
				'migrations',
				getMigrationTemplateName(
					getDrizzleKitDialect(databaseEngine, databaseHost),
					usesAuth
				)
			),
			join(projectDatabaseDirectory, 'migrations'),
			{ recursive: true }
		);
		if (getDrizzleKitDialect(databaseEngine, databaseHost) === 'sqlite')
			writeFileSync(
				join(projectDatabaseDirectory, 'migrate.ts'),
				generateSqliteMigrateScript(databaseDirectory)
			);

		const drizzleTypes = generateDatabaseTypes({
			authOption,
			databaseEngine,
			databaseHost,
			orm
		});
		writeFileSync(join(typesDirectory, 'databaseTypes.ts'), drizzleTypes);

		return { dockerFreshInstall };
	}

	return { dockerFreshInstall };
};
