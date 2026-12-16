//  - a2c() by Dmitry Baranovskiy (MIT License)
//  https://github.com/DmitryBaranovskiy/raphael/blob/v2.1.1/raphael.js#L2216
export const arcToCubicCurves = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    rx: number,
    ry: number,
    xAxisRot: number,
    largeArcFlag: number,
    sweepFlag: number,
    recursive?: number[]
): number[][] => {
    const degToRad = (deg: number) => (Math.PI * deg) / 180;

    const rotate = (x: number, y: number, rad: number) => ({
        x: x * Math.cos(rad) - y * Math.sin(rad),
        y: x * Math.sin(rad) + y * Math.cos(rad)
    });

    const angleRad = degToRad(xAxisRot);
    let params: any[] = [];
    let f1: number, f2: number, cx: number, cy: number;

    if (recursive) {
        f1 = recursive[0];
        f2 = recursive[1];
        cx = recursive[2];
        cy = recursive[3];
    } else {
        const p1 = rotate(x1, y1, -angleRad);
        x1 = p1.x;
        y1 = p1.y;

        const p2 = rotate(x2, y2, -angleRad);
        x2 = p2.x;
        y2 = p2.y;

        const x = (x1 - x2) / 2;
        const y = (y1 - y2) / 2;
        let h = (x * x) / (rx * rx) + (y * y) / (ry * ry);

        if (h > 1) {
            h = Math.sqrt(h);
            rx = h * rx;
            ry = h * ry;
        }

        let sign = largeArcFlag === sweepFlag ? -1 : 1;

        const r1Pow = rx * rx;
        const r2Pow = ry * ry;

        const left = r1Pow * r2Pow - r1Pow * y * y - r2Pow * x * x;
        const right = r1Pow * y * y + r2Pow * x * x;

        let k = sign * Math.sqrt(Math.abs(left / right));

        cx = k * rx * y / ry + (x1 + x2) / 2;
        cy = k * -ry * x / rx + (y1 + y2) / 2;

        f1 = Math.asin(parseFloat(((y1 - cy) / ry).toFixed(9)));
        f2 = Math.asin(parseFloat(((y2 - cy) / ry).toFixed(9)));

        if (x1 < cx) {
            f1 = Math.PI - f1;
        }

        if (x2 < cx) {
            f2 = Math.PI - f2;
        }

        if (f1 < 0) {
            f1 = Math.PI * 2 + f1;
        }

        if (f2 < 0) {
            f2 = Math.PI * 2 + f2;
        }

        if (sweepFlag && f1 > f2) {
            f1 = f1 - Math.PI * 2;
        }

        if (!sweepFlag && f2 > f1) {
            f2 = f2 - Math.PI * 2;
        }
    }

    let df = f2 - f1;

    if (Math.abs(df) > (Math.PI * 120 / 180)) {
        let f2old = f2;
        let x2old = x2;
        let y2old = y2;

        const ratio = sweepFlag && f2 > f1 ? 1 : -1;

        f2 = f1 + (Math.PI * 120 / 180) * ratio;

        x2 = cx + rx * Math.cos(f2);
        y2 = cy + ry * Math.sin(f2);
        params = arcToCubicCurves(x2, y2, x2old, y2old, rx, ry, xAxisRot, 0, sweepFlag, [f2, f2old, cx, cy]);
    }

    df = f2 - f1;

    let c1 = Math.cos(f1);
    let s1 = Math.sin(f1);
    let c2 = Math.cos(f2);
    let s2 = Math.sin(f2);
    let t = Math.tan(df / 4);
    let hx = 4 / 3 * rx * t;
    let hy = 4 / 3 * ry * t;

    let m1 = [x1, y1];
    let m2 = [x1 + hx * s1, y1 - hy * c1];
    let m3 = [x2 + hx * s2, y2 - hy * c2];
    let m4 = [x2, y2];

    m2[0] = 2 * m1[0] - m2[0];
    m2[1] = 2 * m1[1] - m2[1];

    if (recursive) {
        return [m2, m3, m4, ...params];
    } else {
        params = [m2, m3, m4, ...params].join().split(',');

        const curves: number[][] = [];
        let curveParams: number[] = [];

        params.forEach((_, i) => {
            if (i % 2) {
                curveParams.push(rotate(params[i - 1], params[i], angleRad).y);
            } else {
                curveParams.push(rotate(params[i], params[i + 1], angleRad).x);
            }

            if (curveParams.length === 6) {
                curves.push(curveParams);
                curveParams = [];
            }
        });

        return curves;
    }
};
