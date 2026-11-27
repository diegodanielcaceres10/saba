import { formatCoordinate, formatNumber } from './number';

describe('formatNumber', () => {
  it('writes whole numbers as they are', () => {
    expect(formatNumber(437, 'en')).toBe('437');
    expect(formatNumber(0, 'es')).toBe('0');
  });

  it('uses the decimal separator of the language', () => {
    expect(formatNumber(4.5, 'en')).toBe('4.5');
    expect(formatNumber(4.5, 'es')).toBe('4,5');
  });

  it('keeps at most two decimals', () => {
    expect(formatNumber(1 / 3, 'en')).toBe('0.33');
  });
});

describe('formatCoordinate', () => {
  it('always writes four decimals', () => {
    expect(formatCoordinate(45.6156, 'en')).toBe('45.6156');
    expect(formatCoordinate(9.28, 'en')).toBe('9.2800');
    expect(formatCoordinate(10, 'en')).toBe('10.0000');
  });

  it('rounds to four decimals', () => {
    expect(formatCoordinate(9.281116, 'en')).toBe('9.2811');
  });

  it('keeps the sign of the southern and western hemispheres', () => {
    expect(formatCoordinate(-37.8497, 'en')).toBe('-37.8497');
  });

  it('uses the decimal separator of the language', () => {
    expect(formatCoordinate(45.6156, 'es')).toBe('45,6156');
  });
});
