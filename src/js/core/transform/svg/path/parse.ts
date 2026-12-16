import {
    normalizeString,
    sepRE,
    arrayToChunks
} from '../util';

import { absolutizePathData } from './absolutize';
import { reducePathData } from './reduce';
import type { PathSegment } from './types';

// https://developer.mozilla.org/en-US/docs/Web/SVG/Attribute/d
const dRE = /\s*([achlmqstvz])([^achlmqstvz]*)\s*/gi;

const getCommandValuesLength = (cmd: string) => ([
    {
        size: 2,
        condition: ['M', 'm', 'L', 'l', 'T', 't'].includes(cmd)
    },
    {
        size: 1,
        condition: ['H', 'h', 'V', 'v'].includes(cmd)
    },
    {
        size: 6,
        condition: ['C', 'c'].includes(cmd)
    },
    {
        size: 4,
        condition: ['S', 's', 'Q', 'q'].includes(cmd)
    },
    {
        size: 7,
        condition: ['A', 'a'].includes(cmd)
    },
    {
        size: 1,
        condition: true
    }
].find(({ condition }) => !!condition)!);

export const parsePath = (path: string): PathSegment[] => {
    let match: RegExpExecArray | null;
    dRE.lastIndex = 0;

    const serialized: PathSegment[] = [];

    while ((match = dRE.exec(path))) {
        const [, cmd, params] = match;
        const upCmd = cmd.toUpperCase();

        const isRelative = cmd !== upCmd;

        const data = normalizeString(params);

        const values = data.trim().split(sepRE).map(val => {
            if (!isNaN(val as unknown as number)) {
                return Number(val);
            }
        }) as number[];

        let firstCommand = false;
        const isMoveTo = upCmd === 'M';

        const { size: commandLength } = getCommandValuesLength(cmd);

        // split big command into multiple commands
        arrayToChunks(values, commandLength)
            .map(chunkedValues => {
                const shouldReplace = firstCommand && isMoveTo;

                firstCommand = firstCommand ? firstCommand : isMoveTo;

                return serialized.push({
                    relative: isRelative,
                    key: shouldReplace ? 'L' : upCmd,
                    cmd: shouldReplace
                        ? isRelative ? 'l' : 'L'
                        : cmd,
                    values: chunkedValues
                });
            });
    }

    return reducePathData(absolutizePathData(serialized));
};
