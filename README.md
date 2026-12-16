# create-absolutejs

A CLI tool to scaffold new AbsoluteJS projects quickly and effortlessly.

## Usage

Scaffold a new project called `<project-name>`:

```bash
bun create absolutejs my-app
```

Alternatively, using npm, Yarn, or pnpm:

```bash
npm create absolutejs my-app
yarn create absolutejs my-app
pnpm create absolutejs my-app
```

By default, the CLI will interactively prompt you for any missing configuration values. You can also supply flags to skip those prompts:

- To skip **all** optional prompts and use `none` for every optional configuration:
    ```bash
    bun create absolutejs my-app --skip
    ```
- To skip **one** optional prompt without providing a real value, pass `none` to that flag:
    ```bash
    bun create absolutejs my-app --auth none --engine none
    ```

## Check a new project

From the project directory, run `bun run absolute doctor`.
Preview changes with `bun run absolute doctor --fix --dry-run`. Apply local
repairs with `bun run absolute doctor --fix`. Doctor creates missing
framework directories and adds blank keys to `.env.example`. Existing
values stay intact. A blank example does not configure the environment.

Starting with beta.516, dependency alignment requires
`bun run absolute doctor --fix --install`. Add `--dry-run` first to see the
workspace root, proposed overrides and affected package paths. From beta.517
Doctor runs `bun install --force --ignore-scripts`. It can download packages
but skips lifecycle hooks in the project, workspaces and trusted dependencies.
If a package needs a setup script, review it and run it separately. Doctor
still evaluates trusted configuration and diagnostic providers.

Starting with beta.518, Doctor installs in a temporary project first. If Bun
fails, your live manifest, lockfiles and dependency directories stay in place.
Doctor checks the staged dependency graph and checks for concurrent edits
before swapping the outputs. A successful repair replaces dependency trees,
so keep custom files outside `node_modules`. If a swap fails, Doctor attempts
to restore the previous paths and reports the backup location if recovery
is incomplete.

From beta.519 Doctor chooses a private staging directory beside the project
or in your home directory on the same filesystem. It estimates space from
the current installation and copied inputs plus 16 MiB. Actual usage can
vary. Close other installers. Linked dependency directories, negated
workspace globs and local packages outside the install root are unsupported.

If a repair stops unexpectedly, run `absolute doctor` from the project or a
workspace. Preview recovery with `absolute doctor --fix --dry-run` and apply
it with `absolute doctor --fix`. Recovery runs alone, without downloads or
providers. Run Doctor again for diagnostics. If the local CLI is unavailable,
use a separate installation of the same AbsoluteJS version from the affected
project directory.

Keep the hidden `.absolute-doctor-*` directory until recovery finishes.
Doctor checks the journal and file metadata before restoring backups.
If paths conflict, preserve both copies and inspect the reported location.
The swap spans multiple paths. Storage failure, lost writes or concurrent
changes can still require manual recovery.

## Options

```text
Usage: create-absolute [project-name] [options]
```

### Arguments

- `project-name`  
  Name of the application to create. If omitted, you'll be prompted to enter one.

### Options

- `--help`, `-h`  
  Show this help message and exit.

- `--debug`, `-d`  
  Display a summary of the project configuration after creation.

- `--angular`  
  Include an Angular frontend.

- `--agentic`
  Add the provider-neutral agent stack: Agency action enforcement and kill
  switch, agent auth, MCP Tasks, credential operations, bounded wallet spend,
  manifest contract 2, and the adversarial conformance harness. The scaffold
  creates `src/backend/agent.ts` with a deny-by-default policy plus an
  `AGENTS.md` execution contract.

- `--angular-dir <directory>`  
  Specify the directory for and use the Angular frontend.

- `--assets <directory>`  
  Directory name for your static assets.

- `--auth <plugin|none>`  
  Pre-configured auth plugin (currently only `absolute-auth`) or `none`.

- `--biome`  
  Use Biome for code quality and formatting.

- `--build <direrctory>`  
  Output directory for build artifacts.

- `--db <engine|none>`  
  Database engine (`postgresql` | `mysql` | `mariadb` | `sqlite` | `mongodb` | `gel` | `singlestore` | `cockroachdb` | `mssql`) or `none`.

- `--db-dir <directory>`  
  Directory name for your database files.

- `--db-host <provider|none>`  
  Database host provider (`neon` | `planetscale` | `turso`) or `none`.

- `--directory <default|custom>`  
  Directory-naming strategy: `default` or `custom`.

- `--eslint+prettier`  
  Use ESLint + Prettier for code quality and formatting.

- `--git`  
  Initialize a Git repository.

- `--html`  
  Include a plain HTML frontend.

- `--html-dir <directory>`  
  Specify the directory for and use the HTML frontend.

- `--html-scripts`  
  Enable HTML scripting with TypeScript.

- `--htmx`  
  Include an HTMX frontend.

- `--htmx-dir <directory>`  
  Specify the directory for and use the HTMX frontend.

- `--install`  
  Use the same package manager to install dependencies.

- `--lts`  
  Use LTS versions of required packages.

- `--orm <drizzle|prisma|none>`
  ORM to configure: `drizzle` | `prisma` | `none`. Drizzle 1 no longer includes the Gel dialect; choose no ORM for Gel.
  Prisma supports PostgreSQL (local, Neon, PlanetScale), CockroachDB, MySQL (local, PlanetScale), MariaDB, SQLite (local, Turso), SQL Server and MongoDB; Gel and SingleStore are rejected before files are written. A Prisma project ships `prisma.config.ts`, `db/schema.prisma` and a committed initial migration; `postinstall` / `db:generate` run `prisma generate` into `src/generated/prisma` (git-ignored), and `db:migrate` applies the migrations (`prisma migrate deploy`; Turso through `db/migrate.ts`, since Prisma Migrate cannot reach libSQL URLs; MongoDB through `prisma db push`). `db:migrate:dev` authors new migrations.

- `--plugin <plugin>`  
  Elysia plugin(s) to include (repeatable); `none` skips plugin setup. Select
  `@absolutejs/observability` to mount the credential-safe error, Replay,
  vitals, and Support Mode relay from environment configuration.

```bash
bun create absolutejs my-app \
  --plugin @absolutejs/observability
```

- `--react`  
  Include a React frontend.

- `--react-dir <directory>`  
  Specify the directory for and use the React frontend.

- `--skip`  
  Skip non-required prompts; uses `none` for all optional configs.

- `--svelte`  
  Include a Svelte frontend.

- `--svelte-dir <directory>`  
  Specify the directory for and use the Svelte frontend.

- `--tailwind`  
  Include Tailwind CSS setup.

- `--tailwind-input <file>`  
  Path to your Tailwind CSS entry file.

- `--tailwind-output <file>`  
  Path for the generated Tailwind CSS bundle.

- `--vue`  
  Include a Vue frontend.

- `--vue-dir <directory>`  
  Specify the directory for and use the Vue frontend.

## Directory Configuration

Choose between the **default** layout (pre-configured folder names) or **custom**, which prompts you to specify each directory name yourself:

```bash
bun create absolutejs my-app --directory custom
```

## Debug & LTS Flags

- `--debug`, `-d`  
  After scaffolding, prints a detailed summary of your configuration (language, frontends, directories, etc.).
- `--lts`  
  Instructs the CLI to fetch and pin the latest published versions of your dependencies instead of its default pinned versions.

## Getting Started

Once the scaffold completes, you’re ready to go:

```bash
cd my-app
# (If you skipped automated install)
bun install
# Then start the dev server
bun run dev
```

If you downloaded this repository to test or make changes you can use `bun run test` to start the created dev server without having to change directories back and forth.

## Contributing

Contributions are welcome! Feel free to open issues or submit pull requests to improve the CLI.

## License

**Business Source License 1.1 (BSL-1.1)** – see [`LICENSE`](./LICENSE) for details.

## Scaffold compatibility and verification

The CLI pins published registry versions; it does not install local package links.
The compatibility policy in `src/utils/registryChannel.ts` also applies when
resolving versions at creation time, so npm's older `latest` tag cannot silently
switch a generated server back to Elysia 1.

- AbsoluteJS uses its current 0.20 beta channel.
- Elysia remains at 2.0.0-beta.6 and OpenAPI at 2.0.0-beta.2: the published
  authentication/plugin contracts still rely on `ElysiaStatus.code`, which later
  Elysia betas changed. Upgrading these requires a coordinated SDK migration.
- TypeScript 5.9.3 and Angular's current 21 LTS patches match the framework's
  compiler peer dependencies. Newer incompatible compiler majors are not selected.
- Drizzle ORM and Kit use the coordinated 1.0 release-candidate channel.
- Prisma uses 7.10 (the `prisma-client` generator with driver adapters) for every
  SQL database. MongoDB projects pin Prisma 6.19.3, because Prisma 7 does not
  support MongoDB yet (Prisma's documentation directs MongoDB users to v6.19).
  They need a replica set, which the generated Docker database provides. The npm
  `latest` tag for `prisma` currently points at an 8.0 release candidate, so
  Prisma is always pinned, including under `--lts`.
- All other pins are checked against their latest published release channel.

Automatic authentication setup currently supplies a complete Google configuration
and requires a persistent database. Configure other login providers explicitly
using `@absolutejs/auth` after creation; the CLI rejects unsupported automatic
provider configurations instead of silently omitting them. Auth sessions are
in-memory by default; configure a shared session store for multi-instance hosting.

`bun run check-versions` checks every scaffold pin against that policy.
`bun run check:package` runs typechecking, unit tests, compilation and release
metadata validation. `bun run test:starters` scaffolds representative frontend,
plugin, database and agentic combinations into a temporary directory, installs
real registry dependencies, and checks TypeScript and ESLint. SQLite cases also
exercise generated HTTP validation and persistence using an isolated database.
The matrix creates Docker configuration files but does not start containers or
connect to paid providers. Use `SCAFFOLD_CHECK_CASES=sqlite-auth,all-frontends` to
select cases. Hosted database credentials and real OAuth acceptance are separate
integration checks, not implied by this matrix.

### Checked array and dictionary access

New projects enable `noUncheckedIndexedAccess` alongside `strict`. A dictionary
key or array element may be absent, so handle `undefined` before using its value.
This includes Vue Router parameters while navigating away from a page.

This default does not rewrite existing projects. To adopt it, add
`"noUncheckedIndexedAccess": true` under `compilerOptions` in your tsconfig.json
and resolve the resulting diagnostics with checks or explicit fallbacks.

## Typed CPU tasks

Run `bun create absolutejs my-app --skip --plugin @absolutejs/compute` with
Bun 1.4.2 or newer. The opt-in starter adds a typed `POST /compute/total`
route to the existing API for every frontend. Send `[10, 20, 12]` as JSON
to get `{"total":42}`. Replace the sum in `src/backend/total.ts` with
your CPU-intensive work. A small sum is just an example.

`src/backend/compute.ts` binds the task once. If you install Queue, use
`sum.handler(saveResult)` in the same process to share that pool. The
handler marks the work as background. With two slots, the pool reserves
one for foreground calls. With only one slot both kinds of work share it.
Drain the Queue worker before shutting down the server.

### Add an isolated Rust task

With the Compute plugin installed and rustc on your path, run these commands
from your generated project. The default TypeScript route requires no Rust.

```sh
bun run absolute-compute init src/backend/nativeSum
```

In `src/backend/compute.ts`, add `isolation: 'process'` to the existing pool.
Import `nativeSum` from `./nativeSum`, then call
`pool.run(nativeSum, new Int32Array([40, 2]))` to get `42`. The generated
handler refuses to load its library in the server or a thread pool. With
backend HMR enabled, `absolute dev` builds the library on first use. Edit
`nativeSum.rs` and save to reload it. Active calls finish and failed builds
keep the previous library available. Outside dev, run
`bun run absolute-compute build src/backend/nativeSum`. With rustc installed, `absolute prepare`
and `absolute compile` rebuild the imported Rust task for the build host.
See [native tasks](https://github.com/absolutejs/compute#isolate-a-native-task)
for the deployment checks and failure behavior.

Edit the `compute_task!` block in Rust to change the task signature.
New scaffolds support strings, typed arrays, nullable values, lists and named
structs defined inside that block. Binary requests and replies each have a
16 MiB default limit. Keep 64-bit integers as `bigint` until the JSON boundary.
Run `bun run absolute-compute bind src/backend/nativeSum` before typechecking.
Commit the generated TypeScript file unchanged and exclude it from formatting.
Use `bun run absolute-compute bind src/backend/nativeSum --check` in CI.
A used task regenerates after a successful signature change in dev. Prepare
and compile reject a stale binding without changing your source files.

For tasks taking and returning a single `Uint8Array`, use a fresh Compute
0.10 scaffold. Set `binaryMiB` on a process call to allow up to 64 MiB per
direction. Use `pool.stream(task, source)` for independent chunks, with
backpressure and cancellation. See the [byte transfer guide](https://github.com/absolutejs/compute#large-buffers-and-streaming).

Share `compute_types!` declarations using sibling `*.types.rs` files.
Enums, tuples and `Result<T, E>` keep their types through the generated
task and Eden. For large whole-buffer calls on Linux, set `sharedMemory: true`
on the process pool to try anonymous tmpfs transfers. Budget extra shared
pages per busy worker. See [shared Rust types](https://github.com/absolutejs/compute#share-rust-types-and-return-typed-errors).

With Compute 0.11 and AbsoluteJS beta.512, use
`bun run absolute-compute init src/backend/tasks/images --workspace`
and repeat for `src/backend/tasks/analytics`. Each `#[task]` function gets
a typed binding and its own library. Commit the shared Cargo.toml, Cargo.lock
and shared.rs alongside the tasks. Install JS dependencies before running
Cargo because Compute includes the Rust macro crate. Use
`bun run absolute-compute upgrade src/backend/tasks/total --check` to
inspect an older generated task and omit `--check` to migrate it. Single
files join the workspace and standalone Cargo projects keep their manifests.
Rerun upgrade when the locked macro version changes.
With Compute 0.12, run `bun run absolute doctor --compute` to inspect
native tasks for this host. TypeScript-only tasks need no Rust toolchain.
Add `--build` in a trusted project to compile offline in temporary storage
and check generated bindings against Rust signatures. Cargo build scripts
can run project code. Even `--all` skips compilation. See the
[Compute guide](https://github.com/absolutejs/compute#diagnose-native-tasks)
for manual signature checks.

With Compute 0.11.1, add `--preserve` to adopt custom Rust or a manual
binding. Edited generated bindings become manually maintained. Verify the
FFI declarations yourself. Use `--fetch` to download missing locked Cargo
dependencies during migration. Keep `--check` offline.

For crates and multiple Rust files, scaffold a Cargo task with
`bun run absolute-compute init src/backend/distinctSum --cargo`. Install
dependencies with `cargo add --manifest-path src/backend/distinctSum.rust/Cargo.toml itertools`.
Commit the entire project including `Cargo.lock` alongside `distinctSum.ts`.
The same process pool can call either task. Development watches nested
Rust files and production builds use the locked dependencies.

### Monitor a shared pool

```sh
bun create absolutejs my-app --skip --plugin @absolutejs/compute --plugin @absolutejs/metrics
```

Set a private, random `METRICS_TOKEN` on the server. Point Prometheus at
`GET /metrics` with the matching bearer credential over a trusted connection.
Missing configuration and incorrect credentials both return 401.
The Metrics plugin alone creates a registry in `src/backend/metrics.ts`.
Selecting Compute as well registers the pool automatically. Add
`isolation: 'process'` to that pool for worker CPU, resident memory,
sample age and unexpected exit and restart counts in the dashboard.
Linux, macOS and Windows support sampling during synchronous native work.
On Linux you can also set [processLimits](https://github.com/absolutejs/compute#enforce-process-limits-on-linux)
with a delegated cgroup v2 parent to cap worker memory, CPU bandwidth
and OS task count. Limits are opt-in. Compute alone keeps timing collection
off and adds no metrics route.

[Example queries](https://github.com/absolutejs/metrics#compute-pools)
cover slot utilization, queue latency and reservation pressure.

With both plugins selected and a nonempty server-side `METRICS_TOKEN`,
open `/metrics/compute` and enter the token to see live worker capacity,
latency percentiles and reservation guidance. Connect over HTTPS or
loopback. Without a token the starter leaves the dashboard unmounted.
The public sign-in page contains no pool data. The dashboard keeps
up to five minutes of samples in this tab. Use Prometheus for history
across restarts or multiple replicas.
