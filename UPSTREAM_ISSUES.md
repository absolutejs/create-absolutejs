# Upstream Issues

Bugs in **create-absolutejs's dependencies** that we work around instead of
fixing, each with its symptom, cause, workaround and the upstream issue to
watch. Remove an entry only once a fixed release ships, we've bumped past it,
and the reproduction below **passes**: an issue being closed is not proof a fix
shipped.

| #   | Problem                                                                      | Upstream                                                                                                          | Fixed?                                |
| --- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| 1   | drizzle-kit `migrate` on SQLite under Bun fails without `safeIntegers: true` | [drizzle-team/drizzle-orm#6813](https://github.com/drizzle-team/drizzle-orm/issues/6813) (ours, filed 2026-12-10) | No (1.0.0-rc.6; rc7 branch unchanged) |

## 1. drizzle-kit `migrate` on SQLite under Bun fails without `safeIntegers: true`

**Symptom.** `bun --bun drizzle-kit migrate` against a local SQLite database
fails on drizzle-kit 1.0.0-rc.6 before applying anything:

```
Using 'bun' driver for database querying
Error  `bun`'s `SQL` client for SQLite must be created with `safeIntegers: true` (or `bigint: true`): without it, integers past the safe integer range are returned as numbers, which have already lost precision
```

**Why it matters here.** Every generated local-SQLite Drizzle project (the
`sqlite-drizzle`, `sqlite-auth` and `all-frontends` starter checks) runs
`db:migrate` to create its tables from the committed initial migration. With
`drizzle-kit migrate` that step fails, so a new project has no tables and its
example routes fail.

**Cause.** drizzle-kit's SQLite `'bun'` connection
(`drizzle-kit/src/cli/connections.ts`, the `checkPackage('bun')` branch)
builds `new SQL({ adapter: 'sqlite', filename })` without `safeIntegers`, and
drizzle-orm rc.6's `bun-sql/sqlite` driver now throws for a client created that
way. It is a regression from 1.0.0-rc.4, verified on stock Bun 1.4.4 and
1.3.14.

**Workaround.** A local SQLite Drizzle project gets a generated
`<databaseDirectory>/migrate.ts` (written by `generateSqliteMigrateScript` in
`src/generators/configurations/generateDrizzleConfig.ts`), and its
`db:migrate` script is `bun db/migrate.ts`. The script imports the project's
`drizzle.config.ts`, opens `dbCredentials.url` with `bun:sqlite` (the same
client the server uses), and applies the `out` migrations folder with
drizzle-orm's own migrator (`drizzle-orm/bun-sqlite/migrator`); on failure it
prints the error and exits non-zero. Every other dialect, Turso included, still
uses `bun --bun drizzle-kit migrate`.

**Reproduction** (Bun 1.4.x; passes once fixed): the three-file project in
[drizzle-team/drizzle-orm#6813](https://github.com/drizzle-team/drizzle-orm/issues/6813)
(`package.json`, `drizzle.config.ts`, `src/schema.ts`) with the drizzle-orm and
drizzle-kit versions under test:

```sh
bun install && bun run generate && bun run migrate
# broken: Error `bun`'s `SQL` client for SQLite must be created with `safeIntegers: true`
# fixed:  migrate exits 0 and local.db has a users table
```

**Removing the workaround.** Once a drizzle-kit release passes that
reproduction and we pin it in `src/versions.ts`, point SQLite projects'
`db:migrate` (`src/generators/configurations/generatePackageJson.ts`) back at
`bun --bun drizzle-kit migrate`, delete `generateSqliteMigrateScript` and the
code in `src/generators/db/scaffoldDatabase.ts` that writes `migrate.ts`,
update the `local SQLite db:migrate` tests in `tests/drizzle.test.ts`, run the
`sqlite-drizzle` and `sqlite-auth` starter checks, and delete this entry.
