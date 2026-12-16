import { test, expect } from '@playwright/test';
import {
    mount,
    drag,
    gesture,
    press,
    moveTo,
    release,
    handleCenter,
    centerOf,
    rectOf,
    shift,
    dims,
    events,
    vertices,
    snapshot
} from './scene';

const SCENE = `
<svg id="svg" width="700" height="500" viewBox="0 0 700 500">
    <rect id="r" x="100" y="80" width="120" height="60" fill="#ffd700" />
    <ellipse id="e" cx="400" cy="120" rx="50" ry="30" fill="#9cf" />
    <line id="l" x1="100" y1="300" x2="250" y2="350" stroke="#333" stroke-width="4" />
    <path id="p" d="M 400 300 L 500 300 L 500 360 Z" fill="#c9f" />
    <rect id="r2" x="300" y="200" width="80" height="50" fill="#fc9" />
    <rect id="stroked" x="560" y="40" width="80" height="40" fill="none" stroke="#000" stroke-width="10" />
    <rect id="tiny" x="600" y="200" width="16" height="16" fill="#f99" />
    <g id="g" transform="rotate(30 560 420)">
        <rect id="nested" x="530" y="400" width="60" height="40" fill="#9f9" />
    </g>
</svg>`;

const CSS = 'svg { display: block; background: #f4f4f4; }';

const roundText = value => (
    typeof value === 'string'
        ? value.replace(/-?\d+\.\d+(e-?\d+)?/g, number => String(Math.round(Number(number) * 100) / 100))
        : value
);

const attrs = async (page, selector, names) => {
    const values = await page.evaluate(({ selector, names }) => {
        const el = document.querySelector(selector);
        return Object.fromEntries(names.map(name => [name, el.getAttribute(name)]));
    }, { selector, names });
    return Object.fromEntries(Object.entries(values).map(([name, value]) => [name, roundText(value)]));
};

test.beforeEach(async ({ page }) => {
    await mount(page, SCENE, CSS);
});

test.describe('drag', () => {
    test('moves a rect by the pointer delta through its transform', async ({ page }) => {
        await drag(page, '#r');
        const before = await dims(page);
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, 60, 40));
        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(60, 1);
        expect(after.y - before.y).toBeCloseTo(40, 1);
        expect(snapshot(await attrs(page, '#r', ['x', 'y', 'transform']))).toMatchSnapshot('drag-rect-attrs.json');
        const fired = await events(page);
        expect(fired[0]).toBe('dr:dragStart');
        expect(fired[fired.length - 1]).toBe('dr:dragEnd');
    });

    test('applyTranslate writes the position attributes', async ({ page }) => {
        await drag(page, '#r', { applyTranslate: true });
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, 60, 40));
        const result = await attrs(page, '#r', ['x', 'y', 'transform']);
        expect(Number(result.x)).toBeCloseTo(160, 1);
        expect(Number(result.y)).toBeCloseTo(120, 1);
    });

    test('applyTranslate moves a path by rewriting d', async ({ page }) => {
        await drag(page, '#p', { applyTranslate: true });
        const from = await centerOf(page, '#p');
        await gesture(page, from, shift(from, 30, 20));
        expect(snapshot(await attrs(page, '#p', ['d', 'transform']))).toMatchSnapshot('drag-path-d.json');
    });

    test('axis y keeps the horizontal position', async ({ page }) => {
        await drag(page, '#r', { axis: 'y' });
        const before = await dims(page);
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, 50, 30));
        const after = await dims(page);
        expect(after.x).toBeCloseTo(before.x, 1);
        expect(after.y - before.y).toBeCloseTo(30, 1);
    });

    test('restrict stops exactly at the svg edge', async ({ page }) => {
        await drag(page, '#r', { restrict: '#svg' });
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, -300, -300), 12);
        const after = await dims(page);
        expect(after.x).toBeCloseTo(0, 1);
        expect(after.y).toBeCloseTo(0, 1);
    });

    test('an element inside a rotated group follows the pointer on screen', async ({ page }) => {
        await drag(page, '#nested');
        const before = await rectOf(page, '#nested');
        const from = await centerOf(page, '#nested');
        await gesture(page, from, shift(from, -40, -30));
        const after = await rectOf(page, '#nested');
        expect(after.x - before.x).toBeCloseTo(-40, 0);
        expect(after.y - before.y).toBeCloseTo(-30, 0);
    });

    test('guides snap the dragged edge to another element', async ({ page }) => {
        await drag(page, '#r', { guides: { targets: '#r2', bounds: false, threshold: 6 } });
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, 77, 0));
        expect((await dims(page)).x).toBeCloseTo(180, 1);
    });
});

test.describe('resize', () => {
    test('bottom-right handle writes width and height', async ({ page }) => {
        await drag(page, '#r');
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 40, 20));
        const result = await attrs(page, '#r', ['x', 'y', 'width', 'height', 'transform']);
        expect(Number(result.width)).toBeCloseTo(160, 1);
        expect(Number(result.height)).toBeCloseTo(80, 1);
        expect(snapshot(result)).toMatchSnapshot('resize-rect-br.json');
        const fired = await events(page);
        expect(fired[0]).toBe('dr:resizeStart');
        expect(fired[fired.length - 1]).toBe('dr:resizeEnd');
    });

    test('top-left handle moves the origin', async ({ page }) => {
        await drag(page, '#r');
        const before = await dims(page);
        const from = await handleCenter(page, 'tl');
        await gesture(page, from, shift(from, -20, -10));
        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(-20, 1);
        expect(after.y - before.y).toBeCloseTo(-10, 1);
        expect(after.width - before.width).toBeCloseTo(20, 1);
        expect(after.height - before.height).toBeCloseTo(10, 1);
    });

    test('dragging past the opposite edge mirrors the box', async ({ page }) => {
        await drag(page, '#r');
        const from = await handleCenter(page, 'mr');
        await gesture(page, from, shift(from, -180, 0), 10);
        expect(snapshot({ dims: await dims(page), attrs: await attrs(page, '#r', ['x', 'width', 'transform']) })).toMatchSnapshot('resize-flip.json');
    });

    test('flip false stops at the minimum size', async ({ page }) => {
        await drag(page, '#r', { flip: false });
        const from = await handleCenter(page, 'mr');
        await gesture(page, from, shift(from, -180, 0), 10);
        const after = await dims(page);
        expect(after.width).toBeGreaterThan(0);
        expect(after.width).toBeLessThan(5);
        expect(after.x).toBeCloseTo(100, 1);
    });

    test('proportions keep the aspect ratio', async ({ page }) => {
        await drag(page, '#r', { proportions: true });
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 60, 0));
        const after = await dims(page);
        expect(after.width / after.height).toBeCloseTo(2, 2);
    });

    test('scalable resizes through the transform', async ({ page }) => {
        await drag(page, '#r', { scalable: true });
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 60, 30));
        const result = await attrs(page, '#r', ['width', 'height', 'transform']);
        expect(result.width).toBe('120');
        expect(result.height).toBe('60');
        const after = await dims(page);
        expect(after.width).toBeCloseTo(180, 1);
        expect(after.height).toBeCloseTo(90, 1);
    });

    test('an ellipse gets new radii', async ({ page }) => {
        await drag(page, '#e');
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 20, 10));
        expect(snapshot(await attrs(page, '#e', ['cx', 'cy', 'rx', 'ry', 'transform']))).toMatchSnapshot('resize-ellipse.json');
    });

    test('a path gets a rescaled d', async ({ page }) => {
        await drag(page, '#p');
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 100, 60));
        expect(snapshot(await attrs(page, '#p', ['d', 'transform']))).toMatchSnapshot('resize-path.json');
    });
});

test.describe('line', () => {
    test('an endpoint handle rewrites x2/y2 and reports a resize', async ({ page }) => {
        await drag(page, '#l');
        const from = await handleCenter(page, 'p2');
        await gesture(page, from, shift(from, 50, -20));
        const result = await attrs(page, '#l', ['x1', 'y1', 'x2', 'y2']);
        expect(Number(result.x1)).toBeCloseTo(100, 1);
        expect(Number(result.x2)).toBeCloseTo(300, 1);
        expect(Number(result.y2)).toBeCloseTo(330, 1);
        expect(await events(page)).toContain('dr:resizeEnd');
    });

    test('proportions keep the endpoint on the line direction', async ({ page }) => {
        await drag(page, '#l', { proportions: true });
        const from = await handleCenter(page, 'p2');
        await gesture(page, from, shift(from, 60, 0));
        const { x1, y1, x2, y2 } = await attrs(page, '#l', ['x1', 'y1', 'x2', 'y2']);
        expect((Number(y2) - Number(y1)) / (Number(x2) - Number(x1))).toBeCloseTo(50 / 150, 3);
    });
});

test.describe('rotate', () => {
    test('the rotator turns the rect around its center', async ({ page }) => {
        await drag(page, '#r');
        const center = await centerOf(page, '#r');
        const rotator = await handleCenter(page, 'rotator');
        const radius = Math.hypot(rotator.x - center.x, rotator.y - center.y);
        await press(page, rotator);
        await moveTo(page, { x: center.x + radius * Math.cos(Math.PI / 4), y: center.y + radius * Math.sin(Math.PI / 4) });
        await moveTo(page, { x: center.x, y: center.y + radius });
        await release(page);
        expect((await dims(page)).rotation).toBeCloseTo(90, 0);
        const next = await centerOf(page, '#r');
        expect(next.x).toBeCloseTo(center.x, 0);
        expect(next.y).toBeCloseTo(center.y, 0);
    });

    test('a moved transform origin changes the pivot', async ({ page }) => {
        await drag(page, '#r', { transformOrigin: true });
        const handle = await handleCenter(page, 'center');
        await gesture(page, handle, shift(handle, 60, 30));
        expect(await events(page)).toContain('dr:setPointEnd');
        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 2 }));
        expect(snapshot({ transform: (await attrs(page, '#r', ['transform'])).transform, vertices: await vertices(page) })).toMatchSnapshot('origin-rotate.json');
    });
});

test.describe('group', () => {
    test('drag, resize and rotate a group', async ({ page }) => {
        await drag(page, '#r, #e');
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, 20, 30));
        const br = await handleCenter(page, 'br');
        await gesture(page, br, shift(br, 40, 20));
        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 6 }));
        expect(snapshot({
            r: await attrs(page, '#r', ['x', 'y', 'width', 'height', 'transform']),
            e: await attrs(page, '#e', ['cx', 'cy', 'rx', 'ry', 'transform']),
            dims: await dims(page)
        })).toMatchSnapshot('group.json');
    });
});

test.describe('mimic', () => {
    test('each.resize from a top-left handle keeps the bottom-right corner of the others', async ({ page }) => {
        await drag(page, '#r', { each: { resize: true } }, 'dr', 'shared');
        await drag(page, '#r2', { each: { resize: true } }, 'two', 'shared');
        const from = await handleCenter(page, 'tl');
        await gesture(page, from, shift(from, -20, -10));
        const other = await dims(page, 'two');
        expect(other.x + other.width).toBeCloseTo(380, 1);
        expect(other.y + other.height).toBeCloseTo(250, 1);
        expect(other.width).toBeCloseTo(100, 1);
        expect(other.height).toBeCloseTo(60, 1);
    });
});

test.describe('frame', () => {
    test('boundsPadding grows the frame', async ({ page }) => {
        await drag(page, '#r', { boundsPadding: 10 });
        const { tl, br } = await vertices(page);
        expect(tl).toEqual({ x: 90, y: 70 });
        expect(br).toEqual({ x: 230, y: 150 });
    });

    test('boundsPadding stroke wraps the painted stroke', async ({ page }) => {
        await drag(page, '#stroked', { boundsPadding: 'stroke' });
        const { tl, br } = await vertices(page);
        expect(tl.x).toBeCloseTo(555, 0);
        expect(tl.y).toBeCloseTo(35, 0);
        expect(br.x).toBeCloseTo(645, 0);
        expect(br.y).toBeCloseTo(85, 0);
    });

    test('hitRadius lets a press next to a corner resize', async ({ page }) => {
        await drag(page, '#r', { hitRadius: 12 });
        const corner = await handleCenter(page, 'br');
        const from = shift(corner, 8, 8);
        await gesture(page, from, shift(from, 30, 30));
        expect(await events(page)).toContain('dr:resizeEnd');
    });

    test('without hitRadius the same press misses', async ({ page }) => {
        await drag(page, '#r');
        const corner = await handleCenter(page, 'br');
        const from = shift(corner, 8, 8);
        await gesture(page, from, shift(from, 30, 30));
        expect(await events(page)).toEqual([]);
    });

    test('adaptiveHandles hides the corners of a tiny element', async ({ page }) => {
        await drag(page, '#tiny');
        expect(await page.evaluate(() => window.dr.handles.tl.classList.contains('sjx-hidden'))).toBe(true);
    });
});

test.describe('zoomed viewBox', () => {
    test.beforeEach(async ({ page }) => {
        await mount(page, `
<svg id="z" width="400" height="300" viewBox="0 0 200 150">
    <rect id="zr" x="20" y="20" width="50" height="30" fill="#ffd700" />
</svg>`, CSS);
    });

    test('screen deltas are converted to user units', async ({ page }) => {
        await drag(page, '#zr');
        const before = await dims(page);
        const from = await centerOf(page, '#zr');
        await gesture(page, from, shift(from, 60, 40));
        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(30, 1);
        expect(after.y - before.y).toBeCloseTo(20, 1);
    });

    test('resize in user units', async ({ page }) => {
        await drag(page, '#zr');
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 40, 20));
        const result = await attrs(page, '#zr', ['width', 'height']);
        expect(Number(result.width)).toBeCloseTo(70, 1);
        expect(Number(result.height)).toBeCloseTo(40, 1);
    });
});

test.describe('api', () => {
    test('exeDrag, exeResize and exeRotate', async ({ page }) => {
        await drag(page, '#r');
        await page.evaluate(() => window.dr.exeDrag({ dx: 10, dy: 5 }));
        await page.evaluate(() => window.dr.exeResize({ dx: 20, dy: 10 }));
        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 2 }));
        expect(snapshot({ attrs: await attrs(page, '#r', ['x', 'y', 'width', 'height', 'transform']), dims: await dims(page) })).toMatchSnapshot('api-exe.json');
    });

    test('exeResize respects the sides it is given', async ({ page }) => {
        await drag(page, '#r');
        await page.evaluate(() => window.dr.exeResize({ dx: 20, dy: 0, revX: true, doW: true }));
        const after = await dims(page);
        expect(after.x).toBeCloseTo(80, 1);
        expect(after.width).toBeCloseTo(140, 1);
        expect(after.height).toBeCloseTo(60, 1);
    });

    test('restrict stops at the far svg edge', async ({ page }) => {
        await drag(page, '#r', { restrict: '#svg' });
        const from = await centerOf(page, '#r');
        await gesture(page, from, shift(from, 900, 900), 12);
        const after = await dims(page);
        expect(after.x + after.width).toBeCloseTo(700, 1);
        expect(after.y + after.height).toBeCloseTo(500, 1);
    });

    test('applyAlignment to a target element', async ({ page }) => {
        await drag(page, '#r');
        await page.evaluate(() => window.dr.applyAlignment('br', document.querySelector('#r2')));
        const after = await dims(page);
        expect(after.x + after.width).toBeCloseTo(380, 1);
        expect(after.y + after.height).toBeCloseTo(250, 1);
    });

    test.fail('applyAlignment to an outer svg uses its visible area, like restrict', async ({ page }) => {
        await drag(page, '#r', { restrict: '#svg' });
        await page.evaluate(() => window.dr.applyAlignment('br'));
        const after = await dims(page);
        expect(after.x + after.width).toBeCloseTo(700, 1);
        expect(after.y + after.height).toBeCloseTo(500, 1);
    });

    test('update redraws the controls for structural options', async ({ page }) => {
        await drag(page, '#r');
        expect(await handleCenter(page, 'rotator')).not.toBeNull();
        await page.evaluate(() => window.dr.update({ rotatable: false }));
        expect(await handleCenter(page, 'rotator')).toBeNull();
        expect(await handleCenter(page, 'br')).not.toBeNull();
    });

    test('disable removes the controls', async ({ page }) => {
        await drag(page, '#r');
        await page.evaluate(() => window.dr.disable());
        expect(await page.locator('.sjx-svg-wrapper').count()).toBe(0);
    });
});

test.describe('clone', () => {
    test('dropping a clone inside the stack fires onDrop and leaves the source in place', async ({ page }) => {
        await mount(page, `
<div id="stack" style="position:relative;width:600px;height:400px;background:#eee">
    <div id="src" style="position:absolute;left:20px;top:20px;width:60px;height:40px;background:#9cf"></div>
</div>`);
        await page.evaluate(() => {
            window.drops = 0;
            subjx('#src').clone({ stack: '#stack', onDrop() { window.drops += 1; } });
        });
        const before = await rectOf(page, '#src');
        const from = await centerOf(page, '#src');
        await gesture(page, from, shift(from, 200, 150));
        expect(await page.evaluate(() => window.drops)).toBe(1);
        expect(await rectOf(page, '#src')).toEqual(before);
    });
});
