import { writeFileSync } from 'fs';
import { join, posix } from 'path';
import type { AvailableDrizzleDialect, DatabaseHost } from '../../types';
import { getDrizzleKitDialect } from '../db/drizzleTargets';

type CreateDrizzleConfigProps = {
	projectName: string;
	databaseEngine: AvailableDrizzleDialect;
	databaseHost: DatabaseHost;
	databaseDirectory: string;
};

const requireDatabaseUrl = `if (!env.DATABASE_URL) {
	throw new Error('DATABASE_URL must be set in the environment variables');
}
`;

export const createDrizzleConfig = ({
	projectName,
	...options
}: CreateDrizzleConfigProps) => {
	writeFileSync(
		join(projectName, 'drizzle.config.ts'),
		generateDrizzleConfig(options)
	);
};

export const generateDrizzleConfig = ({
	databaseDirectory,
	databaseEngine,
	databaseHost
}: Omit<CreateDrizzleConfigProps, 'projectName'>) => {
	const dialect = getDrizzleKitDialect(databaseEngine, databaseHost);
	const paths = `out: '${databaseDirectory}/migrations',
	schema: '${databaseDirectory}/schema.ts'`;

	/* Local SQLite lives in a file beside the schema — the same path the server
	   opens — so migrations need no environment at all. */
	if (dialect === 'sqlite') {
		return `import { defineConfig } from 'drizzle-kit';

export default defineConfig({
	dbCredentials: {
		url: '${databaseDirectory}/database.sqlite'
	},
	dialect: 'sqlite',
	${paths}
});
`;
	}

	/* Turso speaks libSQL: a \`libsql://\` URL plus an auth token in the cloud,
	   or a \`file:\` URL with no token for a local libSQL database. */
	const credentials =
		dialect === 'turso'
			? `authToken: env.DATABASE_AUTH_TOKEN,
		url: env.DATABASE_URL`
			: 'url: env.DATABASE_URL';

	return `import { env } from 'process';
import { defineConfig } from 'drizzle-kit';

${requireDatabaseUrl}
export default defineConfig({
	dbCredentials: {
		${credentials}
	},
	dialect: '${dialect}',
	${paths}
});
`;
};

/* drizzle-kit 1.0.0-rc.6 opens local SQLite through Bun's \`SQL\` client without
   \`safeIntegers\`, which drizzle-orm rc.6 refuses, so \`drizzle-kit migrate\`
   cannot run against a local SQLite file. A local SQLite project applies its
   committed migrations with drizzle-orm's own migrator instead, over the same
   bun:sqlite client the server uses. It reads the database file and the
   migrations folder from drizzle.config.ts, so it and drizzle-kit always
   agree on both. */
export const generateSqliteMigrateScript = (databaseDirectory: string) => {
	const relativePath = posix.relative(
		posix.normalize(databaseDirectory),
		'drizzle.config'
	);
	const configPath = relativePath.startsWith('.')
		? relativePath
		: `./${relativePath}`;

	return `import { Database } from 'bun:sqlite';
import { drizzle } from 'drizzle-orm/bun-sqlite';
import { migrate } from 'drizzle-orm/bun-sqlite/migrator';
import config from '${configPath}';

if (!('dbCredentials' in config))
	throw new Error('drizzle.config.ts must set dbCredentials.url');
const { url } = config.dbCredentials;
const migrationsFolder = config.out;
if (!migrationsFolder) throw new Error('drizzle.config.ts must set out');

const client = new Database(url);
try {
	migrate(drizzle({ client }), { migrationsFolder });
	console.log(\`Migrations in \${migrationsFolder} applied to \${url}\`);
} catch (error) {
	console.error(error);
	process.exitCode = 1;
} finally {
	client.close();
}
`;
};
