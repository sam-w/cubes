/** Fast start, gentle stop. */
export const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;

/**
 * A number that eases towards a target over time. Retargeting mid-flight starts
 * from wherever it currently is, so chained moves never jump.
 */
export class Tween {
  #from: number;
  #to: number;
  #start = 0;
  #duration = 0;

  constructor(value: number) {
    this.#from = value;
    this.#to = value;
  }

  get target(): number {
    return this.#to;
  }

  /** Starts easing from the value at `now` to `target`. */
  to(target: number, now: number, durationMs: number): void {
    this.#from = this.sample(now);
    this.#to = target;
    this.#start = now;
    this.#duration = durationMs;
  }

  /** Moves straight to `value` with no animation. */
  jump(value: number): void {
    this.#from = value;
    this.#to = value;
    this.#duration = 0;
  }

  sample(now: number): number {
    const t = this.#progress(now);
    return this.#from + (this.#to - this.#from) * easeOutCubic(t);
  }

  isActive(now: number): boolean {
    return this.#progress(now) < 1;
  }

  #progress(now: number): number {
    if (this.#duration <= 0) return 1;
    return Math.min(1, Math.max(0, (now - this.#start) / this.#duration));
  }
}
