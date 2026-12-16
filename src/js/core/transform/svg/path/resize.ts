import { warn } from '../../../util/util';
import { floatToFixed } from '../../common';

import { pointTo, cloneMatrix } from '../util';
import { parsePath } from './parse';

export const resizePath = (params: { path: string; localCTM: DOMMatrix }) => {
    const {
        path,
        localCTM
    } = params;

    try {
        const serialized = parsePath(path);

        let str = '';
        let space = ' ';

        const res = [];

        let firstCommand = true;

        for (let i = 0, len = serialized.length; i < len; i++) {
            const item = serialized[i];

            const {
                values,
                key: cmd,
                relative = false
            } = item;

            switch (cmd) {

                case 'A': {
                    // A rx ry x-axis-rotation large-arc-flag sweep-flag x y
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 7) {
                        const [rx, ry, xAxisRot, largeArcFlag, sweepFlag, x, y] =
                            values.slice(k, k + 7);

                        const {
                            x: resX,
                            y: resY
                        } = pointTo(
                            mtrx,
                            x,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resX),
                            floatToFixed(resY)
                        );

                        mtrx.e = mtrx.f = 0;

                        const {
                            x: newRx,
                            y: newRy
                        } = pointTo(
                            mtrx,
                            rx,
                            ry
                        );

                        coordinates.unshift(
                            floatToFixed(newRx),
                            floatToFixed(newRy),
                            xAxisRot,
                            largeArcFlag,
                            sweepFlag
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                case 'C': {
                    // C x1 y1, x2 y2, x y (or c dx1 dy1, dx2 dy2, dx dy)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 6) {
                        const [x1, y1, x2, y2, x, y] = values.slice(k, k + 6);

                        const {
                            x: resX1,
                            y: resY1
                        } = pointTo(
                            mtrx,
                            x1,
                            y1
                        );

                        const {
                            x: resX2,
                            y: resY2
                        } = pointTo(
                            mtrx,
                            x2,
                            y2
                        );

                        const {
                            x: resX,
                            y: resY
                        } = pointTo(
                            mtrx,
                            x,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resX1),
                            floatToFixed(resY1),
                            floatToFixed(resX2),
                            floatToFixed(resY2),
                            floatToFixed(resX),
                            floatToFixed(resY)
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                // this command makes impossible free transform within group
                // it will be converted to L
                case 'H': {
                    // H x (or h dx)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 1) {
                        const [x] = values.slice(k, k + 1);

                        const {
                            x: resX
                        } = pointTo(
                            mtrx,
                            x,
                            0
                        );

                        coordinates.push(
                            floatToFixed(resX)
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                // this command makes impossible free transform within group
                // it will be converted to L
                case 'V': {
                    // V y (or v dy)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 1) {
                        const [y] = values.slice(k, k + 1);

                        const {
                            y: resY
                        } = pointTo(
                            mtrx,
                            0,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resY)
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                case 'T':
                case 'L': {
                    // T x y (or t dx dy)
                    // L x y (or l dx dy)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 2) {
                        const [x, y] = values.slice(k, k + 2);

                        const {
                            x: resX,
                            y: resY
                        } = pointTo(
                            mtrx,
                            x,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resX),
                            floatToFixed(resY)
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                case 'M': {
                    // M x y (or dx dy)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative && !firstCommand) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 2) {
                        const [x, y] = values.slice(k, k + 2);

                        const {
                            x: resX,
                            y: resY
                        } = pointTo(
                            mtrx,
                            x,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resX),
                            floatToFixed(resY)
                        );

                        firstCommand = false;
                    }

                    res.push(coordinates);
                    break;
                }
                case 'Q': {
                    // Q x1 y1, x y (or q dx1 dy1, dx dy)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 4) {
                        const [x1, y1, x, y] = values.slice(k, k + 4);

                        const {
                            x: resX1,
                            y: resY1
                        } = pointTo(
                            mtrx,
                            x1,
                            y1
                        );

                        const {
                            x: resX,
                            y: resY
                        } = pointTo(
                            mtrx,
                            x,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resX1),
                            floatToFixed(resY1),
                            floatToFixed(resX),
                            floatToFixed(resY)
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                case 'S': {
                    // S x2 y2, x y (or s dx2 dy2, dx dy)
                    const coordinates = [];

                    const mtrx = cloneMatrix(localCTM);

                    if (relative) {
                        mtrx.e = mtrx.f = 0;
                    }

                    for (let k = 0, len = values.length; k < len; k += 4) {
                        const [x2, y2, x, y] = values.slice(k, k + 4);

                        const {
                            x: resX2,
                            y: resY2
                        } = pointTo(
                            mtrx,
                            x2,
                            y2
                        );

                        const {
                            x: resX,
                            y: resY
                        } = pointTo(
                            mtrx,
                            x,
                            y
                        );

                        coordinates.push(
                            floatToFixed(resX2),
                            floatToFixed(resY2),
                            floatToFixed(resX),
                            floatToFixed(resY)
                        );
                    }

                    res.push(coordinates);
                    break;
                }
                case 'Z': {
                    res.push(['']);
                    space = '';
                    break;
                }

            }

            str += item.key + res[i].join(',') + space;
        }

        return str.trim();
    } catch (err) {
        warn('Path parsing error: ' + err);
    }
};
