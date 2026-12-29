import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatNumber } from '@shared/format/number';
import { EvolutionPoint } from '../../domain/driver-profile';

const WIDTH = 600;
const HEIGHT = 260;
const LEFT = 48;
const RIGHT = WIDTH - 16;
const TOP = 16;
const BASE = HEIGHT - 36;
const DIVISIONS = 4;

/** A round step (1, 2 or 5 times a power of ten) that gives about four divisions up to `max`. */
function niceStep(max: number): number {
  if (max <= 0) {
    return 1;
  }
  const raw = max / DIVISIONS;
  const power = 10 ** Math.floor(Math.log10(raw));
  const fraction = raw / power;
  return (fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10) * power;
}

/** The points of a driver added up round by round, drawn as a line with no library. */
@Component({
  selector: 'app-points-chart',
  imports: [TranslocoPipe],
  templateUrl: './points-chart.html',
})
export class PointsChart {
  readonly points = input.required<readonly EvolutionPoint[]>();
  /** Language used to write numbers, e.g. `en`. */
  readonly locale = input.required<string>();

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  protected readonly left = LEFT;
  protected readonly right = RIGHT;
  protected readonly base = BASE;

  /** The axis goes from zero to a multiple of the step that is above the largest total. */
  private readonly scale = computed(() => {
    const max = Math.max(0, ...this.points().map(({ total }) => total));
    const step = niceStep(max);
    return { step, top: Math.max(step * Math.ceil(max / step), step) };
  });

  private y(value: number): number {
    return BASE - (value / this.scale().top) * (BASE - TOP);
  }

  protected readonly yTicks = computed(() => {
    const { step, top } = this.scale();
    return Array.from({ length: Math.round(top / step) + 1 }, (_, index) => ({
      y: this.y(index * step),
      label: formatNumber(index * step, this.locale()),
    }));
  });

  /** Rounds are spread by their number, so a round that was missed leaves a gap. */
  protected readonly dots = computed(() => {
    const rounds = this.points().map(({ round }) => round);
    const first = Math.min(...rounds);
    const span = Math.max(...rounds) - first;
    return this.points().map((point) => ({
      round: point.round,
      race: point.raceName,
      total: formatNumber(point.total, this.locale()),
      x: span === 0 ? (LEFT + RIGHT) / 2 : LEFT + ((point.round - first) / span) * (RIGHT - LEFT),
      y: this.y(point.total),
    }));
  });

  protected readonly line = computed(() =>
    this.dots()
      .map(({ x, y }, index) => `${index === 0 ? 'M' : 'L'}${x} ${y}`)
      .join(' '),
  );

  protected readonly area = computed(() => {
    const dots = this.dots();
    return dots.length === 0
      ? ''
      : `${this.line()} L${dots.at(-1)!.x} ${BASE} L${dots[0].x} ${BASE} Z`;
  });

  protected readonly rows = computed(() =>
    this.points().map((point) => ({
      ...point,
      points: formatNumber(point.points, this.locale()),
      total: formatNumber(point.total, this.locale()),
    })),
  );
}
