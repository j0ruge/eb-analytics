import { axisMax } from '../../src/utils/chart';

describe('axisMax', () => {
  it('returns a maximum that splits into whole-number ticks', () => {
    expect(axisMax([18, 9], 4)).toBe(20);
    expect(axisMax([20], 4)).toBe(20);
    expect(axisMax([3], 5)).toBe(5);
  });

  it('keeps an axis when there is nothing above zero', () => {
    expect(axisMax([], 4)).toBe(4);
    expect(axisMax([-3, 0], 5)).toBe(5);
  });
});
