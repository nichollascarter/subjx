import type { PathSegment } from './types';

export const absolutizePathData = (pathData: PathSegment[]): PathSegment[] => {
    let currentX = null as unknown as number,
        currentY = null as unknown as number,
        subpathX = null as unknown as number,
        subpathY = null as unknown as number;

    return pathData.reduce<PathSegment[]>((absolutizedPathData, seg) => {
        const { cmd, values } = seg;

        let nextSeg: PathSegment | undefined;

        switch (cmd) {

            case 'M': {
                const [x, y] = values;

                nextSeg = { key: 'M', values: [x, y] };

                subpathX = x;
                subpathY = y;

                currentX = x;
                currentY = y;
                break;
            }

            case 'm': {
                const [x, y] = values;

                const nextX = currentX + x;
                const nextY = currentY + y;

                nextSeg = { key: 'M', values: [nextX, nextY] };

                subpathX = nextX;
                subpathY = nextY;

                currentX = nextX;
                currentY = nextY;
                break;
            }

            case 'L': {
                const [x, y] = values;

                nextSeg = { key: 'L', values: [x, y] };

                currentX = x;
                currentY = y;
                break;
            }

            case 'l': {
                const [x, y] = values;
                const nextX = currentX + x;
                const nextY = currentY + y;

                nextSeg = { key: 'L', values: [nextX, nextY] };

                currentX = nextX;
                currentY = nextY;
                break;
            }

            case 'C': {
                const [x1, y1, x2, y2, x, y] = values;

                nextSeg = { key: 'C', values: [x1, y1, x2, y2, x, y] };

                currentX = x;
                currentY = y;
                break;
            }

            case 'c': {
                const [x1, y1, x2, y2, x, y] = values;

                const nextValues = [
                    currentX + x1,
                    currentY + y1,
                    currentX + x2,
                    currentY + y2,
                    currentX + x,
                    currentY + y
                ];

                nextSeg = { key: 'C', values: [...nextValues] };

                currentX = nextValues[4];
                currentY = nextValues[5];
                break;
            }

            case 'Q': {
                const [x1, y1, x, y] = values;

                nextSeg = { key: 'Q', values: [x1, y1, x, y] };

                currentX = x;
                currentY = y;
                break;
            }

            case 'q': {
                const [x1, y1, x, y] = values;

                const nextValues = [
                    currentX + x1,
                    currentY + y1,
                    currentX + x,
                    currentY + y
                ];

                absolutizedPathData.push({ key: 'Q', values: [...nextValues] });

                currentX = nextValues[2];
                currentY = nextValues[3];
                break;
            }

            case 'A': {
                const [r1, r2, angle, largeArcFlag, sweepFlag, x, y] = values;

                nextSeg = {
                    key: 'A',
                    values: [r1, r2, angle, largeArcFlag, sweepFlag, x, y]
                };

                currentX = x;
                currentY = y;
                break;
            }

            case 'a': {
                const [r1, r2, angle, largeArcFlag, sweepFlag, x, y] = values;
                const nextX = currentX + x;
                const nextY = currentY + y;

                nextSeg = {
                    key: 'A',
                    values: [r1, r2, angle, largeArcFlag, sweepFlag, nextX, nextY]
                };

                currentX = nextX;
                currentY = nextY;
                break;
            }

            case 'H': {
                const [x] = values;
                nextSeg = { key: 'H', values: [x] };
                currentX = x;
                break;
            }

            case 'h': {
                const [x] = values;
                const nextX = currentX + x;

                nextSeg = { key: 'H', values: [nextX] };
                currentX = nextX;
                break;
            }

            case 'V': {
                const [y] = values;
                nextSeg = { key: 'V', values: [y] };
                currentY = y;
                break;
            }

            case 'v': {
                const [y] = values;
                const nextY = currentY + y;
                nextSeg = { key: 'V', values: [nextY] };
                currentY = nextY;
                break;
            }
            case 'S': {
                const [x2, y2, x, y] = values;

                nextSeg = { key: 'S', values: [x2, y2, x, y] };

                currentX = x;
                currentY = y;
                break;
            }

            case 's': {
                const [x2, y2, x, y] = values;

                const nextValues = [
                    currentX + x2,
                    currentY + y2,
                    currentX + x,
                    currentY + y
                ];

                nextSeg = { key: 'S', values: [...nextValues] };

                currentX = nextValues[2];
                currentY = nextValues[3];
                break;
            }

            case 'T': {
                const [x, y] = values;

                nextSeg = { key: 'T', values: [x, y] };

                currentX = x;
                currentY = y;
                break;
            }

            case 't': {
                const [x, y] = values;
                const nextX = currentX + x;
                const nextY = currentY + y;

                nextSeg = { key: 'T', values: [nextX, nextY] };

                currentX = nextX;
                currentY = nextY;
                break;
            }

            case 'Z':
            case 'z': {
                nextSeg = { key: 'Z', values: [] };

                currentX = subpathX;
                currentY = subpathY;
                break;
            }

        }

        return [...absolutizedPathData, nextSeg as PathSegment];
    }, []);
};
