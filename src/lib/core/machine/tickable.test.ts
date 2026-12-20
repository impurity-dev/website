import { describe, expect, it, vi } from 'vitest';
import { SystemList } from './tickable';

describe('UpdateList', () => {
    it('runs systems by priority, equal ones in the order added', () => {
        const ran: string[] = [];
        const list = new SystemList();
        list.add('c', () => ran.push('c'), 2);
        list.add('a', () => ran.push('a'), 0);
        list.add('b1', () => ran.push('b1'), 1);
        list.add('b2', () => ran.push('b2'), 1);
        list.update(0.1);
        expect(ran).toEqual(['a', 'b1', 'b2', 'c']);
        expect(list.names()).toEqual(['a', 'b1', 'b2', 'c']);
    });

    it('hands every system the step, and takes a Tickable', () => {
        const seen: number[] = [];
        const list = new SystemList();
        list.add('fn', (dt) => seen.push(dt));
        list.add('obj', { update: (dt) => seen.push(dt * 2) });
        list.update(0.5);
        expect(seen).toEqual([0.5, 1]);
    });

    it('takes a system out with its disposer', () => {
        const run = vi.fn();
        const list = new SystemList();
        const remove = list.add('x', run);
        remove();
        list.update(1);
        expect(run).not.toHaveBeenCalled();
        expect(list.names()).toEqual([]);
    });

    it('switches a system off and on, and skips one whose when says no', () => {
        const ran: string[] = [];
        let open = false;
        const list = new SystemList();
        list.add('a', () => ran.push('a'));
        list.add(
            'gated',
            () => ran.push('gated'),
            0,
            () => open
        );
        list.enable('a', false);
        list.update(1);
        expect(ran).toEqual([]);
        list.enable('a', true);
        open = true;
        list.update(1);
        expect(ran).toEqual(['a', 'gated']);
        expect(() => list.enable('nope', true)).toThrow();
    });

    it('does not let one failing system stop the rest', () => {
        const ran: string[] = [];
        const list = new SystemList();
        list.add('boom', () => {
            throw new Error('x');
        });
        list.add('after', () => ran.push('after'), 1);
        list.update(1);
        expect(ran).toEqual(['after']);
    });

    it('refuses two systems of one name', () => {
        const list = new SystemList();
        list.add('a', () => {});
        expect(() => list.add('a', () => {})).toThrow();
    });

    it('times each system under its name', () => {
        const timed: string[] = [];
        const list = new SystemList({
            time: (name, work) => {
                timed.push(name);
                return work();
            }
        });
        list.add('one', () => {});
        list.add('two', () => {});
        list.update(1);
        expect(timed).toEqual(['one', 'two']);
    });

    it('survives a system that adds another mid-frame', () => {
        const ran: string[] = [];
        const list = new SystemList();
        list.add('first', () => {
            list.add('late', () => ran.push('late'), 5);
        });
        list.update(1);
        expect(ran).toEqual([]);
        list.update(1);
        expect(ran).toEqual(['late']);
    });
});
