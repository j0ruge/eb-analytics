/** Smallest axis maximum that covers the values and splits into whole-number ticks. */
export function axisMax(values: number[], sections: number): number {
  return Math.ceil(Math.max(1, ...values) / sections) * sections;
}
