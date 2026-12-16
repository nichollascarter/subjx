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
<div id="c">
    <div id="a" class="box"></div>
    <div id="b" class="box"></div>
    <div id="tiny" class="box"></div>
</div>`;

const CSS = `
#c { position: relative; width: 800px; height: 600px; background: #eee; }
.box { position: absolute; box-sizing: border-box; background: #ffd70080; }
#a { left: 100px; top: 100px; width: 150px; height: 70px; }
#b { left: 400px; top: 300px; width: 100px; height: 100px; }
#tiny { left: 600px; top: 100px; width: 20px; height: 20px; }
`;

test.beforeEach(async ({ page }) => {
    await mount(page, SCENE, CSS);
});

test.describe('drag', () => {
    test('moves the element by the pointer delta and fires the drag events', async ({ page }) => {
        await drag(page, '#a');
        const before = await dims(page);
        const before$ = await rectOf(page, '#a');

        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 60, 40));

        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(60, 1);
        expect(after.y - before.y).toBeCloseTo(40, 1);
        expect(after.width).toBeCloseTo(before.width, 1);

        const after$ = await rectOf(page, '#a');
        expect(after$.x - before$.x).toBeCloseTo(60, 0);
        expect(after$.y - before$.y).toBeCloseTo(40, 0);

        const fired = await events(page);
        expect(fired[0]).toBe('dr:dragStart');
        expect(fired).toContain('dr:drag');
        expect(fired[fired.length - 1]).toBe('dr:dragEnd');
    });

    test('axis x keeps the vertical position', async ({ page }) => {
        await drag(page, '#a', { axis: 'x' });
        const before = await dims(page);
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 50, 70));
        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(50, 1);
        expect(after.y).toBeCloseTo(before.y, 1);
    });

    test('snap moves in grid steps', async ({ page }) => {
        await drag(page, '#a', { snap: { x: 20, y: 20 } });
        const before = await dims(page);
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 33, 47));
        const after = await dims(page);
        expect((after.x - before.x) % 20).toBeCloseTo(0, 1);
        expect((after.y - before.y) % 20).toBeCloseTo(0, 1);
        expect(after.x - before.x).toBeCloseTo(40, 1);
        expect(after.y - before.y).toBeCloseTo(40, 1);
    });

    test('restrict keeps the element inside the container', async ({ page }) => {
        await drag(page, '#a', { restrict: '#c' });
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, -300, -300), 12);
        const box = await rectOf(page, '#a');
        const area = await rectOf(page, '#c');
        expect(box.x).toBeGreaterThanOrEqual(area.x - 0.5);
        expect(box.y).toBeGreaterThanOrEqual(area.y - 0.5);
    });

    test('restrict holds the last position inside when the pointer crosses the edge', async ({ page }) => {
        await drag(page, '#a', { restrict: '#c' });
        const from = await centerOf(page, '#a');
        await press(page, from);
        await moveTo(page, shift(from, 520, 0), 1);
        await moveTo(page, shift(from, 600, 0), 1);
        await release(page);
        const after = await dims(page);
        expect(after.x).toBeCloseTo(620, 1);
        expect(after.x + after.width).toBeLessThanOrEqual(800);
    });

    test.fail('restrict keeps a resized element inside the container', async ({ page }) => {
        await drag(page, '#a', { restrict: '#c' });
        const from = await handleCenter(page, 'mr');
        await gesture(page, from, shift(from, 600, 0), 12);
        const after = await dims(page);
        expect(after.x + after.width).toBeLessThanOrEqual(800.5);
    });

    test('draggable false ignores the press', async ({ page }) => {
        await drag(page, '#a', { draggable: false });
        const before = await dims(page);
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 60, 40));
        expect(await dims(page)).toEqual(before);
    });
});

test.describe('resize', () => {
    test('bottom-right handle grows the box', async ({ page }) => {
        await drag(page, '#a');
        const before = await dims(page);
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 40, 20));
        const after = await dims(page);
        expect(after.width - before.width).toBeCloseTo(40, 1);
        expect(after.height - before.height).toBeCloseTo(20, 1);
        expect(after.x).toBeCloseTo(before.x, 1);
        expect(after.y).toBeCloseTo(before.y, 1);
        const fired = await events(page);
        expect(fired[0]).toBe('dr:resizeStart');
        expect(fired[fired.length - 1]).toBe('dr:resizeEnd');
    });

    test('top-left handle grows the box and moves its origin', async ({ page }) => {
        await drag(page, '#a');
        const before = await dims(page);
        const from = await handleCenter(page, 'tl');
        await gesture(page, from, shift(from, -30, -10));
        const after = await dims(page);
        expect(after.width - before.width).toBeCloseTo(30, 1);
        expect(after.height - before.height).toBeCloseTo(10, 1);
        expect(after.x - before.x).toBeCloseTo(-30, 1);
        expect(after.y - before.y).toBeCloseTo(-10, 1);
    });

    test('middle-right handle changes only the width', async ({ page }) => {
        await drag(page, '#a');
        const before = await dims(page);
        const from = await handleCenter(page, 'mr');
        await gesture(page, from, shift(from, 50, 30));
        const after = await dims(page);
        expect(after.width - before.width).toBeCloseTo(50, 1);
        expect(after.height).toBeCloseTo(before.height, 1);
    });

    test('proportions keep the aspect ratio', async ({ page }) => {
        await drag(page, '#a', { proportions: true });
        const before = await dims(page);
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 60, 0));
        const after = await dims(page);
        expect(after.width / after.height).toBeCloseTo(before.width / before.height, 2);
        expect(after.width).toBeGreaterThan(before.width);
    });

    test('resizable false hides the handles', async ({ page }) => {
        await drag(page, '#a', { resizable: false });
        expect(await handleCenter(page, 'br')).toBeNull();
    });

    test('scalable applies a scale transform instead of the size', async ({ page }) => {
        await drag(page, '#a', { scalable: true });
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 75, 35));
        const style = await page.evaluate(() => {
            const el = document.querySelector('#a');
            return { width: el.style.width, transform: el.style.transform };
        });
        expect(style.width).toBe('');
        expect(style.transform).toContain('matrix');
        const after = await dims(page);
        expect(after.width).toBeCloseTo(225, 0);
        expect(after.height).toBeCloseTo(105, 0);
    });
});

test.describe('rotate', () => {
    test('the rotator turns the element around its center', async ({ page }) => {
        await drag(page, '#a');
        const center = await centerOf(page, '#a');
        const rotator = await handleCenter(page, 'rotator');
        const radius = Math.hypot(rotator.x - center.x, rotator.y - center.y);

        await press(page, rotator);
        await moveTo(page, { x: center.x + radius * Math.cos(Math.PI / 4), y: center.y + radius * Math.sin(Math.PI / 4) });
        await moveTo(page, { x: center.x, y: center.y + radius });
        await release(page);

        const after = await dims(page);
        expect(after.rotation).toBeCloseTo(90, 0);
        const nextCenter = await centerOf(page, '#a');
        expect(nextCenter.x).toBeCloseTo(center.x, 0);
        expect(nextCenter.y).toBeCloseTo(center.y, 0);
        const fired = await events(page);
        expect(fired[0]).toBe('dr:rotateStart');
        expect(fired[fired.length - 1]).toBe('dr:rotateEnd');
    });

    test('snap angle rounds the rotation', async ({ page }) => {
        await drag(page, '#a', { snap: { angle: 30 } });
        const center = await centerOf(page, '#a');
        const rotator = await handleCenter(page, 'rotator');
        const radius = Math.hypot(rotator.x - center.x, rotator.y - center.y);
        const angle = 50 * Math.PI / 180;
        await gesture(page, rotator, { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) });
        expect((await dims(page)).rotation).toBeCloseTo(60, 0);
    });

    test('resize after a rotation keeps the opposite corner in place', async ({ page }) => {
        await drag(page, '#a');
        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 6 }));
        await page.evaluate(() => window.dr.fitControlsToSize());
        const anchor = (await vertices(page)).tl;
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 30, 30));
        const next = await vertices(page);
        expect(next.tl[0]).toBeCloseTo(anchor[0], 0);
        expect(next.tl[1]).toBeCloseTo(anchor[1], 0);
        expect(snapshot(next)).toMatchSnapshot('rotated-resize-vertices.json');
    });
});

test.describe('transform origin', () => {
    test('moving the center handle fires setPointEnd and rotation follows the new origin', async ({ page }) => {
        await drag(page, '#a', { transformOrigin: true });
        const handle = await handleCenter(page, 'center');
        await gesture(page, handle, shift(handle, 40, 0));
        expect(await events(page)).toContain('dr:setPointEnd');

        const moved = await handleCenter(page, 'center');
        expect(moved.x - handle.x).toBeCloseTo(40, 0);

        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 2 }));
        expect(snapshot(await rectOf(page, '#a'))).toMatchSnapshot('origin-rotate-rect.json');
    });
});

test.describe('group', () => {
    test('dragging a group moves every element', async ({ page }) => {
        await drag(page, '#a, #b');
        const a = await rectOf(page, '#a');
        const b = await rectOf(page, '#b');
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 30, -20));
        const a2 = await rectOf(page, '#a');
        const b2 = await rectOf(page, '#b');
        expect(a2.x - a.x).toBeCloseTo(30, 0);
        expect(b2.x - b.x).toBeCloseTo(30, 0);
        expect(a2.y - a.y).toBeCloseTo(-20, 0);
        expect(b2.y - b.y).toBeCloseTo(-20, 0);
    });

    test('resizing a group scales the union box', async ({ page }) => {
        await drag(page, '#a, #b');
        const before = await dims(page);
        const from = await handleCenter(page, 'br');
        await gesture(page, from, shift(from, 40, 30));
        const after = await dims(page);
        expect(after.width - before.width).toBeCloseTo(40, 0);
        expect(after.height - before.height).toBeCloseTo(30, 0);
        expect(snapshot([await rectOf(page, '#a'), await rectOf(page, '#b')])).toMatchSnapshot('group-resize-rects.json');
    });

    test('rotating a group', async ({ page }) => {
        await drag(page, '#a, #b');
        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 4 }));
        expect(snapshot([await rectOf(page, '#a'), await rectOf(page, '#b')])).toMatchSnapshot('group-rotate-rects.json');
    });
});

test.describe('mimic', () => {
    test('each.move drags the other instances on the same observable', async ({ page }) => {
        await drag(page, '#a', { each: { move: true } }, 'one', 'shared');
        await drag(page, '#b', { each: { move: true } }, 'two', 'shared');
        const b = await rectOf(page, '#b');
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 25, 15));
        const b2 = await rectOf(page, '#b');
        expect(b2.x - b.x).toBeCloseTo(25, 0);
        expect(b2.y - b.y).toBeCloseTo(15, 0);
        expect(await events(page)).toContain('two:dragEnd');
    });

    test('each.resize from a top-left handle keeps the bottom-right corner of the others', async ({ page }) => {
        await drag(page, '#a', { each: { resize: true } }, 'one', 'shared');
        await drag(page, '#b', { each: { resize: true } }, 'two', 'shared');
        const from = await handleCenter(page, 'tl', 'one');
        await gesture(page, from, shift(from, -20, -10));
        const b = await dims(page, 'two');
        expect(b.x + b.width).toBeCloseTo(500, 1);
        expect(b.y + b.height).toBeCloseTo(400, 1);
        expect(b.width).toBeCloseTo(120, 1);
        expect(b.height).toBeCloseTo(110, 1);
    });
});

test.describe('api', () => {
    test('exeDrag, exeResize and exeRotate', async ({ page }) => {
        await drag(page, '#a');
        const before = await dims(page);

        await page.evaluate(() => window.dr.exeDrag({ dx: 10, dy: 5 }));
        let after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(10, 1);
        expect(after.y - before.y).toBeCloseTo(5, 1);

        await page.evaluate(() => window.dr.exeResize({ dx: 20, dy: 10 }));
        after = await dims(page);
        expect(after.width - before.width).toBeCloseTo(20, 1);
        expect(after.height - before.height).toBeCloseTo(10, 1);

        await page.evaluate(() => window.dr.exeRotate({ delta: Math.PI / 2 }));
        expect((await dims(page)).rotation).toBeCloseTo(90, 0);
    });

    test('exeResize respects the sides it is given', async ({ page }) => {
        await drag(page, '#a');
        await page.evaluate(() => window.dr.exeResize({ dx: 20, dy: 0, revX: true, doW: true }));
        const after = await dims(page);
        expect(after.x).toBeCloseTo(80, 1);
        expect(after.width).toBeCloseTo(170, 1);
        expect(after.height).toBeCloseTo(70, 1);
    });

    test('applyAlignment moves the box to the container corner', async ({ page }) => {
        await drag(page, '#a', { restrict: '#c' });
        await page.evaluate(() => window.dr.applyAlignment('tr'));
        const box = await rectOf(page, '#a');
        const area = await rectOf(page, '#c');
        expect(box.y).toBeCloseTo(area.y, 0);
        expect(box.x + box.width).toBeCloseTo(area.x + area.width, 0);
    });

    test('update during a drag defers structural options until the drag ends', async ({ page }) => {
        await drag(page, '#a');
        const from = await centerOf(page, '#a');

        await press(page, from);
        await moveTo(page, shift(from, 20, 20));
        await page.evaluate(() => window.dr.update({ resizable: false }));
        await moveTo(page, shift(from, 50, 60));
        expect(await handleCenter(page, 'br')).not.toBeNull();
        await release(page);

        expect(await handleCenter(page, 'br')).toBeNull();
    });

    test('update axis applies to the next drag', async ({ page }) => {
        await drag(page, '#a');
        await page.evaluate(() => window.dr.update({ axis: 'x' }));
        const before = await dims(page);
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 50, 60));
        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(50, 0);
        expect(after.y).toBeCloseTo(before.y, 0);
    });

    test('update axis applies at once during a drag, as the README says', async ({ page }) => {
        test.fail(true, 'known bug: dox/doy are fixed when the drag starts');
        await drag(page, '#a');
        const before = await dims(page);
        const from = await centerOf(page, '#a');

        await press(page, from);
        await moveTo(page, shift(from, 20, 20));
        await page.evaluate(() => window.dr.update({ axis: 'x' }));
        await moveTo(page, shift(from, 50, 60));
        await release(page);

        const after = await dims(page);
        expect(after.x - before.x).toBeCloseTo(50, 0);
        expect(after.y - before.y).toBeCloseTo(20, 0);
    });

    test('disable removes the controls', async ({ page }) => {
        await drag(page, '#a');
        await page.evaluate(() => window.dr.disable());
        expect(await page.locator('.sjx-wrapper').count()).toBe(0);
        const before = await rectOf(page, '#a');
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 40, 40));
        expect(await rectOf(page, '#a')).toEqual(before);
    });
});

test.describe('adaptive handles', () => {
    test('hide the corners on a small box', async ({ page }) => {
        await drag(page, '#tiny');
        expect(await page.evaluate(() => window.dr.handles.tl.classList.contains('sjx-hidden'))).toBe(true);
    });

    test('keep the corners when turned off', async ({ page }) => {
        await drag(page, '#tiny', { adaptiveHandles: false });
        expect(await page.evaluate(() => window.dr.handles.tl.classList.contains('sjx-hidden'))).toBe(false);
    });
});

test.describe('container offset from the page', () => {
    const OFFSET_CSS = CSS.replace('#c {', '#c { margin: 40px 0 0 40px;');

    test.beforeEach(async ({ page }) => {
        await mount(page, SCENE, OFFSET_CSS);
    });

    test('dragging still follows the pointer', async ({ page }) => {
        await drag(page, '#a');
        const before = await rectOf(page, '#a');
        const from = await centerOf(page, '#a');
        await gesture(page, from, shift(from, 60, 40));
        const after = await rectOf(page, '#a');
        expect(after.x - before.x).toBeCloseTo(60, 0);
        expect(after.y - before.y).toBeCloseTo(40, 0);
    });

    test('handles sit on the element corners', async ({ page }) => {
        test.fail(true, 'known bug: HTML controls are shifted by the container offset');
        await drag(page, '#a');
        const box = await rectOf(page, '#a');
        const tl = await handleCenter(page, 'tl');
        expect(tl.x).toBeCloseTo(box.x, 0);
        expect(tl.y).toBeCloseTo(box.y, 0);
    });

    test('the rotator turns the element by the pointer angle', async ({ page }) => {
        test.fail(true, 'known bug: the rotation center is in page coordinates, the pointer in container ones');
        await drag(page, '#a');
        const center = await centerOf(page, '#a');
        await page.evaluate(() => window.dr.exeRotate({ delta: 0 }));
        const rotator = await handleCenter(page, 'rotator');
        const radius = Math.hypot(rotator.x - center.x, rotator.y - center.y);
        await gesture(page, rotator, { x: center.x, y: center.y + radius });
        expect((await dims(page)).rotation).toBeCloseTo(90, 0);
    });
});
