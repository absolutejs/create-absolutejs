import { writeFileSync } from 'fs';
import { join } from 'path';
import type { CreateConfiguration } from '../../types';
import { collectDependencies } from './collectDependencies';
import { computeFlags } from './computeFlags';
import { generateBuildBlock } from './generateBuildBlock';
import { generateCompute } from './generateCompute';
import { generateDBBlock } from './generateDBBlock';
import { generateImportsBlock } from './generateImportsBlock';
import { generateRoutesBlock } from './generateRoutesBlock';

type CreateServerFileProps = Pick<
	CreateConfiguration,
	| 'tailwind'
	| 'authOption'
	| 'databaseEngine'
	| 'plugins'
	| 'buildDirectory'
	| 'databaseHost'
	| 'orm'
	| 'assetsDirectory'
	| 'frontendDirectories'
> & {
	backendDirectory: string;
	publicDirectory: string;
};

export const generateServerFile = ({
	tailwind,
	authOption,
	plugins,
	buildDirectory,
	databaseEngine,
	databaseHost,
	orm,
	assetsDirectory,
	frontendDirectories,
	backendDirectory,
	publicDirectory
}: CreateServerFileProps) => {
	const serverFilePath = join(backendDirectory, 'server.ts');

	const flags = computeFlags(frontendDirectories);
	const deps = collectDependencies({ authOption, flags, plugins });

	const importsBlock = generateImportsBlock({
		authOption,
		databaseEngine,
		databaseHost,
		deps,
		flags,
		frontendDirectories,
		orm
	});

	const manifestBlock = generateBuildBlock({
		assetsDirectory,
		backendDirectory,
		buildDirectory,
		frontendDirectories,
		publicDirectory,
		tailwind
	});

	let dbBlock = '';
	if (databaseEngine && databaseEngine !== 'none') {
		dbBlock = generateDBBlock({ databaseEngine, databaseHost, orm });
	}

	const pluginExpressions = deps
		.flatMap((dependency) => dependency.imports ?? [])
		.filter(
			(pluginImport) =>
				pluginImport.isPlugin &&
				pluginImport.packageName !== 'networking' &&
				pluginImport.packageName !== 'openapi'
		)
		.map((pluginImport) => {
			if (pluginImport.packageName === 'auth') {
				return 'authPlugin';
			}

			if (pluginImport.packageName === 'rateLimit') {
				return 'rateLimiter';
			}

			if (pluginImport.packageName === 'scopedState') {
				return 'visitorState';
			}

			if (pluginImport.config === undefined) {
				return pluginImport.packageName;
			}

			if (pluginImport.config === null) {
				return `${pluginImport.packageName}()`;
			}

			return `${pluginImport.packageName}(${JSON.stringify(
				pluginImport.config
			)})`;
		});
	const useBlock = pluginExpressions.join(', ');

	/* 100 requests a minute per visitor, bursts of 20. Behind the
	 * AbsoluteJS edge the visitor's address arrives as X-Real-IP from a
	 * private address; it is read only from there, so off the platform (or
	 * reaching the app directly) each connection is keyed by its own
	 * address and a client can't choose its key. */
	const rateLimitBlock = pluginExpressions.includes('rateLimiter')
		? `const rateLimiter = rateLimit({
	algorithm: gcra({ burst: 20, periodMs: 60_000, requestsPerPeriod: 100 }),
	clientIpHeader: 'x-real-ip',
	key: 'ip',
	trustedProxies: 1,
	trustedProxyCidrs: ['10.0.0.0/8']
})
`
		: '';

	/* Its own top-level const, not an inline call in the .use([...]) array.
	 * Backend HMR re-runs that statement on every server.ts edit; an unchanged
	 * top-level const keeps its plugin, so visitors keep their state. (The
	 * framework also matches inline literal calls since beta.171, but the
	 * hoisted form is the one its docs recommend and survives edited args.) */
	const scopedStateBlock = pluginExpressions.includes('visitorState')
		? `const visitorState = scopedState({ count: { value: 0 } })
`
		: '';

	const guardBlock = `.guard({
			cookie: t.Cookie({
				auth_client: authClientOption,
				auth_intent: authIntentOption,
				user_session_id: userSessionIdTypebox
			})
		})`;

	const routesBlock = generateRoutesBlock({
		authOption,
		databaseEngine,
		frontendDirectories,
		includeDatabaseRoutes: false
	});

	const hasDatabase =
		databaseEngine !== undefined && databaseEngine !== 'none';

	/* Resolve async auth before composing the shallow plugin array. */
	const authBlock =
		authOption === 'abs'
			? `const authPlugin = await auth(absoluteAuthConfig(${hasDatabase ? 'db' : ''}))\n`
			: '';

	/* No app-level onError: while the app has none of its own, wherever it is
	 * registered, AbsoluteJS logs every route that throws, renders error.html
	 * for page requests, and keeps 404s quiet. */
	const metrics = plugins.includes('@absolutejs/metrics');
	const compute = plugins.includes('@absolutejs/compute');
	if (metrics)
		writeFileSync(
			join(backendDirectory, 'metrics.ts'),
			`import { createMetricsRegistry, metricsPlugin } from '@absolutejs/metrics'

// Register other collectors here. Keep the token out of client code.
export const registry = createMetricsRegistry()
const token = process.env.METRICS_TOKEN?.trim()
export const metricsApi = await metricsPlugin({
 registry,${compute ? '\n computeDashboard: !!token,' : ''}
 authorize: request => !!token && request.headers.get('authorization') === 'Bearer ' + token
})
`
		);
	const content = `${importsBlock}${metrics ? "\nimport { metricsApi } from './metrics'" : ''}
import { ${hasDatabase && authOption !== 'abs' ? 'createApi' : 'api'} } from './api'

${manifestBlock}
${dbBlock ? `${dbBlock}\n` : ''}${hasDatabase && authOption !== 'abs' ? 'const api = createApi(db)\n' : ''}${authBlock}${rateLimitBlock}${scopedStateBlock}
export const server = new Elysia()
.use([absolutejs, api${metrics ? ', metricsApi' : ''}${useBlock ? `, ${useBlock}` : ''}])
${authOption === 'abs' ? `\n${guardBlock}` : ''}
  ${routesBlock}
  ${plugins.includes('@elysia/openapi') ? '.use(openapi())' : ''}
  .use(networking)

`;
	if (compute) generateCompute(backendDirectory, metrics);
	const computeImport = compute
		? "import { computeApi } from './compute'\n"
		: '';
	const computeRoute = compute ? '\n.use(computeApi)' : '';
	const useDatabase = hasDatabase && authOption !== 'abs';
	const app = useDatabase
		? `import { Elysia, t } from 'elysia'
import type { DatabaseType } from '../types/databaseTypes'
import { getCountHistory, createCountHistory } from './handlers/countHistoryHandlers'
${computeImport}export const createApi = (db: DatabaseType) => new Elysia({name:'application-api'})${computeRoute}
${generateRoutesBlock({ authOption: 'none', databaseEngine, frontendDirectories: {} })}
export type Api = ReturnType<typeof createApi>
`
		: `import { Elysia } from 'elysia'
${computeImport}
// Add typed JSON subapps here; keep page rendering and lifecycle in server.ts.
export const api = new Elysia({ name: 'application-api' })${computeRoute}
export type Api = typeof api
`;
	writeFileSync(join(backendDirectory, 'api.ts'), app);
	writeFileSync(serverFilePath, content);
};
