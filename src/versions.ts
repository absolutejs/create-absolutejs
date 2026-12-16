/* The framework packages `absolute add <framework>` installs. They and their
   versions below are mirrored in absolutejs src/cli/add/dependencies.ts
   (SCAFFOLD_VERSIONS, and FRAMEWORK_PACKAGES for the per-framework lists in
   generatePackageJson.ts) and must change together. tests/absolute-add-
   mirror.test.ts compares the two when an absolutejs checkout sits nearby. */
export const frameworkPackages = [
	'@absolutejs/scoped-state',
	'@angular/common',
	'@angular/compiler',
	'@angular/compiler-cli',
	'@angular/core',
	'@angular/platform-browser',
	'@angular/platform-server',
	'@angular/router',
	'@angular/ssr',
	'@types/react',
	'@typescript/native-preview',
	'react',
	'react-dom',
	'react-refresh',
	'svelte',
	'svelte-check',
	'svelte2tsx',
	'vue',
	'vue-router',
	'vue-tsc'
] as const satisfies readonly (keyof typeof versions)[];
/* Prisma 7 does not support MongoDB (https://pris.ly/d/mongodb: "use Prisma
   ORM v6.19"), so MongoDB projects pin the latest Prisma 6 line for both the
   CLI and the client. */
export const prismaMongoDBVersion = '6.19.3';
/**
 * Single source of truth for all scaffolded dependency versions.
 * Every package version used in project generation lives here.
 * Run `bun run check-versions` to compare against latest npm versions.
 * The framework entries (listed in `frameworkPackages` above) are mirrored in
 * absolutejs src/cli/add/dependencies.ts and must change together.
 */
export const versions = {
	'@absolutejs/rate-limit': '0.8.0',
	'@absolutejs/a2a': '0.3.6',
	/* ── Core ─────────────────────────────────────────────── */
	'@absolutejs/absolute': '0.20.0-beta.515',
	'@absolutejs/compute': '0.12.0',
	'@absolutejs/metrics': '0.6.2',
	'@absolutejs/agency': '0.7.4',
	'@absolutejs/agent-conformance': '0.15.1',
	'@absolutejs/agent-control': '0.5.8',
	'@absolutejs/agent-discovery': '0.2.4',
	'@absolutejs/agent-inbox': '0.3.5',
	'@absolutejs/agent-memory': '0.1.7',
	'@absolutejs/agent-runtime': '0.2.7',
	'@absolutejs/agent-sandbox': '0.2.2',
	'@absolutejs/agent-trust': '0.2.2',
	'@absolutejs/auth': '0.112.0',
	'@absolutejs/egress': '0.3.3',
	'@absolutejs/execution': '0.14.12',
	'@absolutejs/manifest': '0.10.0',
	'@absolutejs/mcp': '0.31.3',
	'@absolutejs/observability': '0.8.0',
	'@absolutejs/policy': '0.4.1',
	'@absolutejs/scoped-state': '0.3.1',
	'@absolutejs/secrets': '0.9.7',
	'@absolutejs/sync-bus-pg': '0.2.4',
	'@absolutejs/wallet': '0.10.0',
	/* ── Angular ─────────────────────────────────────────── */
	'@angular/common': '21.2.24',
	'@angular/compiler': '21.2.24',
	'@angular/compiler-cli': '21.2.24',
	'@angular/core': '21.2.24',
	'@angular/platform-browser': '21.2.24',
	'@angular/platform-server': '21.2.24',
	'@angular/router': '21.2.24',
	'@angular/ssr': '21.2.24',
	'@elysia/cors': '2.0.0-rc.0',
	/* ── Plugins ──────────────────────────────────────────── */
	'@elysia/eden': '2.0.0-rc.1',
	'@elysia/openapi': '2.0.0-rc.0',
	'@elysia/static': '2.0.0-rc.0',
	/* ── ESLint + Prettier ────────────────────────────────── */
	'@eslint/compat': '2.1.1',
	'@eslint/js': '10.0.1',
	/* ── Database Hosts ───────────────────────────────────── */
	'@libsql/client': '0.18.0',
	'@neondatabase/serverless': '1.1.0',
	'@planetscale/database': '1.20.2',
	/* ── Prisma (7.x: query compiler + driver adapters) ──── */
	'@prisma/adapter-libsql': '7.10.0',
	'@prisma/adapter-mariadb': '7.10.0',
	'@prisma/adapter-mssql': '7.10.0',
	'@prisma/adapter-neon': '7.10.0',
	'@prisma/adapter-pg': '7.10.0',
	'@prisma/adapter-planetscale': '7.10.0',
	'@prisma/client': '7.10.0',
	'@stylistic/eslint-plugin': '5.10.0',
	/* ── Tailwind CSS ─────────────────────────────────────── */
	'@tailwindcss/cli': '4.3.3',
	/* ── Bun ──────────────────────────────────────────────── */
	'@types/bun': '1.4.2',
	/* ── Database Drivers ─────────────────────────────────── */
	'@types/mssql': '12.3.0',
	'@types/pg': '8.23.1',
	/* ── React ────────────────────────────────────────────── */
	'@types/react': '19.3.0',
	'@typescript-eslint/parser': '8.70.1',
	/* The native TypeScript 7 svelte-check looks for: with it,
	   `absolute typecheck` checks Svelte with the native checker. Its only
	   command is `tsgo`; typescript@7 under an alias would bring a `tsc`
	   that replaces the project's own. */
	'@typescript/native-preview': '7.0.0-dev.20260707.2',
	autoprefixer: '10.6.1',
	/* ── ORM ──────────────────────────────────────────────── */
	'drizzle-kit': '1.0.0-rc.6',
	'drizzle-orm': '1.0.0-rc.6',
	elysia: '2.0.0-rc.1',
	eslint: '10.11.0',
	'eslint-plugin-absolute': '0.14.4',
	'eslint-plugin-import': '2.32.0',
	/* ── ESLint React ─────────────────────────────────────── */
	'eslint-plugin-jsx-a11y': '6.10.2',
	'eslint-plugin-promise': '7.3.0',
	'eslint-plugin-react': '7.37.5',
	'eslint-plugin-react-hooks': '7.1.1',
	'eslint-plugin-security': '4.0.1',
	gel: '2.2.1',
	globals: '17.12.0',
	'htmx.org': '2.0.11',
	mongodb: '7.6.0',
	mssql: '12.7.2',
	mysql2: '3.24.4',
	pg: '8.23.0',
	postcss: '8.5.28',
	/* ── Svelte ───────────────────────────────────────────── */
	prisma: '7.10.0',
	react: '19.3.0',
	'react-dom': '19.3.0',
	'react-refresh': '0.19.0',
	svelte: '5.57.1',
	'svelte-check': '4.7.8',
	svelte2tsx: '0.7.63',
	tailwindcss: '4.3.3',
	/* ── Build / TypeScript ───────────────────────────────── */
	typescript: '5.9.3',
	'typescript-eslint': '8.70.1',
	/* ── Vue ──────────────────────────────────────────────── */
	vue: '3.5.43',
	/* vue-router 5 is outside @absolutejs/absolute's ^4.5.1 peer range. */
	'vue-router': '4.6.4',
	'vue-tsc': '3.3.14',
	'zod-validation-error': '5.0.0'
} as const;
