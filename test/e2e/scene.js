import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const build = (name) => readFileSync(fileURLToPath(new URL(`../../.e2e/${name}`, import.meta.url)), 'utf8');

const script = build('subjx.js');
const style = build('subjx.css');

export const EVENTS = [
    'dragStart', 'drag', 'dragEnd',
    'resizeStart', 'resize', 'resizeEnd',
    'rotateStart', 'rotate', 'rotateEnd',
    'setPointEnd'
];

export const mount = async (page, body, css = '') => {
    await page.setContent(`<!DOCTYPE html>
<html>
<head>
<style>${style}</style>
<style>html, body { margin: 0; padding: 0; } ${css}</style>
</head>
<body>${body}</body>
</html>`);
    await page.addScriptTag({ content: script });
};

export const drag = (page, selector, options = {}, name = 'dr', shared = null) => page.evaluate(
    ({ selector, options, name, shared, events }) => {
        window.events = window.events || [];
        window.observables = window.observables || {};

        const observable = shared
            ? (window.observables[shared] = window.observables[shared] || subjx.createObservable())
            : undefined;

        const instance = subjx(selector).drag(options, observable);

        events.forEach(event => instance.on(event, () => window.events.push(`${name}:${event}`)));
        window[name] = instance;
    },
    { selector, options, name, shared, events: EVENTS }
);

export const frame = page => page.evaluate(() => new Promise(resolve => (
    requestAnimationFrame(() => requestAnimationFrame(resolve))
)));

export const handleCenter = (page, key, name = 'dr') => page.evaluate(({ key, name }) => {
    const handle = window[name].handles[key];
    if (!handle) return null;
    const { x, y, width, height } = handle.getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
}, { key, name });

export const centerOf = (page, selector) => page.evaluate((selector) => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
}, selector);

export const rectOf = (page, selector) => page.evaluate((selector) => {
    const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
    return { x, y, width, height };
}, selector);

export const press = async (page, from) => {
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await frame(page);
};

export const moveTo = async (page, to, steps = 6) => {
    await page.mouse.move(to.x, to.y, { steps });
    await frame(page);
};

export const release = async (page) => {
    await page.mouse.up();
    await frame(page);
};

export const gesture = async (page, from, to, steps = 6) => {
    await press(page, from);
    await moveTo(page, to, steps);
    await release(page);
};

export const shift = (point, dx, dy) => ({ x: point.x + dx, y: point.y + dy });

export const dims = (page, name = 'dr') => page.evaluate(name => window[name].getDimensions(), name);

export const events = page => page.evaluate(() => window.events);

const round = value => (typeof value === 'number' ? Math.round(value * 100) / 100 : value);

export const roundDeep = (value) => {
    if (Array.isArray(value)) return value.map(roundDeep);
    if (value && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, roundDeep(item)]));
    }
    return round(value);
};

export const vertices = async (page, name = 'dr') => roundDeep(await page.evaluate((name) => {
    const all = window[name].getVertices();
    return Object.fromEntries(Object.entries(all).map(([key, point]) => [
        key,
        Array.isArray(point) ? [point[0], point[1]] : { x: point.x, y: point.y }
    ]));
}, name));

export const snapshot = value => JSON.stringify(roundDeep(value), null, 2);
