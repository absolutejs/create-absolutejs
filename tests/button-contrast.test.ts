import { expect, test } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { generateCounterComponentCss } from '../src/generators/angular/generateAngularPage';
import { generateMarkupCSS } from '../src/generators/project/generateMarkupCSS';

const template = (path: string) =>
	readFileSync(join(import.meta.dir, '../src/templates', path), 'utf8');

const styles = {
	angular: generateCounterComponentCss(),
	markup: generateMarkupCSS('react', '#61dafb'),
	reset: template('styles/reset.css'),
	svelte: template('svelte/components/Counter.svelte'),
	vue: template('vue/components/CountButton.vue')
};

// The browser picks a button's text by color scheme, so a background set
// alone was black on near-black in light mode.
for (const [name, css] of Object.entries(styles))
	test(`${name}: a button background always comes with its text color`, () => {
		const rules = [...css.matchAll(/^\s*button \{([^}]*)\}/gm)]
			.map(([, body]) => body ?? '')
			.filter((body) => body.includes('background-color:'));
		expect(rules.length).toBeGreaterThan(0);
		for (const body of rules) {
			const dark = body.includes('background-color: #1a1a1a;');
			expect(body).toMatch(
				dark ? /[^-]color: #f5f5f5;/ : /[^-]color: #1a1a1a;/
			);
		}
	});
