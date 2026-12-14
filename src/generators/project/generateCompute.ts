import { writeFileSync } from 'fs';
import { join } from 'path';

export const generateCompute = (backendDirectory: string, metrics: boolean) => {
	writeFileSync(
		join(backendDirectory, 'total.ts'),
		`import { defineTask } from '@absolutejs/compute'

export default defineTask(import.meta.url, (values: number[]) => ({
	total: values.reduce((sum, value) => sum + value, 0)
}))
`
	);
	writeFileSync(
		join(backendDirectory, 'compute.ts'),
		`import { bindTask, createPool } from '@absolutejs/compute'
${metrics ? "import { computeCollector } from '@absolutejs/metrics/compute'\nimport { registry } from './metrics'\n" : ''}import { Elysia, t } from 'elysia'
import total from './total'

const pool = createPool({
	maxPending: 8,
	maxWorkers: 2,${metrics ? '\n\tmetrics: true,' : ''}
	reserveForeground: 'auto'
})

${metrics ? "registry.register('compute', computeCollector(pool.metrics, { labels: { pool: 'api' } }))\n\n" : ''}// A Queue registry can reuse sum.handler(saveResult) in this process.
// Drain any Queue worker before closing the shared pool.
export const sum = bindTask(pool, total, { timeoutMs: 5000 })

export const computeApi = new Elysia({ name: 'compute-api' })
	.post('/compute/total', {
		body: t.Array(t.Number(), { maxItems: 10000 })
	}, ({ body, request }) => sum.run(body, { signal: request.signal }))
	.onStop(() => pool.close())
`
	);
};
