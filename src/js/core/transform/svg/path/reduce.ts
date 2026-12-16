import { arcToCubicCurves } from './arc-to-cubic';
import type { PathSegment } from './types';

export const reducePathData = (pathData: PathSegment[]): PathSegment[] => {
    let lastType: string | null = null;

    let lastControlX = null as unknown as number;
    let lastControlY = null as unknown as number;

    let currentX = null as unknown as number;
    let currentY = null as unknown as number;

    let subpathX = null as unknown as number;
    let subpathY = null as unknown as number;

    return pathData.reduce<PathSegment[]>((reducedPathData, seg) => {
        const { key, values } = seg;

        let nextSeg: PathSegment[] | undefined;

        switch (key) {

            case 'M': {
                const [x, y] = values;

                nextSeg = [{ key: 'M', values: [x, y] }];

                subpathX = x;
                subpathY = y;

                currentX = x;
                currentY = y;
                break;
            }

            case 'C': {
                const [x1, y1, x2, y2, x, y] = values;

                nextSeg = [{ key: 'C', values: [x1, y1, x2, y2, x, y] }];

                lastControlX = x2;
                lastControlY = y2;

                currentX = x;
                currentY = y;
                break;
            }

            case 'L': {
                const [x, y] = values;

                nextSeg = [{ key: 'L', values: [x, y] }];

                currentX = x;
                currentY = y;
                break;
            }

            case 'H': {
                const [x] = values;

                nextSeg = [{ key: 'L', values: [x, currentY] }];

                currentX = x;
                break;
            }

            case 'V': {
                const [y] = values;

                nextSeg = [{ key: 'L', values: [currentX, y] }];

                currentY = y;
                break;
            }

            case 'S': {
                const [x2, y2, x, y] = values;

                let cx1, cy1;

                if (lastType === 'C' || lastType === 'S') {
                    cx1 = currentX + (currentX - lastControlX);
                    cy1 = currentY + (currentY - lastControlY);
                } else {
                    cx1 = currentX;
                    cy1 = currentY;
                }

                nextSeg = [{ key: 'C', values: [cx1, cy1, x2, y2, x, y] }];

                lastControlX = x2;
                lastControlY = y2;

                currentX = x;
                currentY = y;
                break;
            }

            case 'T': {
                const [x, y] = values;

                let x1, y1;

                if (lastType === 'Q' || lastType === 'T') {
                    x1 = currentX + (currentX - lastControlX);
                    y1 = currentY + (currentY - lastControlY);
                } else {
                    x1 = currentX;
                    y1 = currentY;
                }

                const cx1 = currentX + 2 * (x1 - currentX) / 3;
                const cy1 = currentY + 2 * (y1 - currentY) / 3;
                const cx2 = x + 2 * (x1 - x) / 3;
                const cy2 = y + 2 * (y1 - y) / 3;

                nextSeg = [{ key: 'C', values: [cx1, cy1, cx2, cy2, x, y] }];

                lastControlX = x1;
                lastControlY = y1;

                currentX = x;
                currentY = y;
                break;
            }

            case 'Q': {
                const [x1, y1, x, y] = values;

                const cx1 = currentX + 2 * (x1 - currentX) / 3;
                const cy1 = currentY + 2 * (y1 - currentY) / 3;
                const cx2 = x + 2 * (x1 - x) / 3;
                const cy2 = y + 2 * (y1 - y) / 3;

                nextSeg = [{ key: 'C', values: [cx1, cy1, cx2, cy2, x, y] }];

                lastControlX = x1;
                lastControlY = y1;

                currentX = x;
                currentY = y;
                break;
            }

            case 'A': {
                const [r1, r2, angle, largeArcFlag, sweepFlag, x, y] = values;

                if (r1 === 0 || r2 === 0) {
                    nextSeg = [{ key: 'C', values: [currentX, currentY, x, y, x, y] }];

                    currentX = x;
                    currentY = y;
                } else {
                    if (currentX !== x || currentY !== y) {
                        const curves = arcToCubicCurves(currentX, currentY, x, y, r1, r2, angle, largeArcFlag, sweepFlag);

                        nextSeg = curves.map(curve => ({ key: 'C', values: curve }));

                        currentX = x;
                        currentY = y;
                    }
                }
                break;
            }

            case 'Z': {
                nextSeg = [seg];

                currentX = subpathX;
                currentY = subpathY;
                break;
            }

        }

        lastType = key;

        return [...reducedPathData, ...nextSeg as PathSegment[]];
    }, []);
};
