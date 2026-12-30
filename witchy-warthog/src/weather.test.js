import { describe, expect, it, vi } from 'vitest';
import handler, { findWeather, weatherOf } from '../api/weather';

const HERE = { 'x-vercel-ip-latitude': '47.37689', 'x-vercel-ip-longitude': '-8.54169', 'x-forwarded-for': '203.0.113.9', 'x-vercel-ip-city': 'Somewhere' };
const answer = code => vi.fn(async () => ({ ok: true, json: async () => ({ current: { weather_code: code } }) }));

describe('weatherOf', () => {
  it('knows every code that Open-Meteo lists', () => {
    const skies = codes => codes.map(code => weatherOf(code).sky);
    expect(skies([0, 1, 2, 3, 45, 48])).toEqual(['clear', 'clear', 'clouds', 'clouds', 'fog', 'fog']);
    expect(new Set(skies([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]))).toEqual(new Set(['rain']));
    expect(new Set(skies([71, 73, 75, 77, 85, 86]))).toEqual(new Set(['snow']));
    expect(new Set(skies([95, 96, 99]))).toEqual(new Set(['storm']));
  });

  it('tells a drizzle from a downpour, and gives up on what it does not know', () => {
    expect([weatherOf(51).heavy, weatherOf(65).heavy, weatherOf(71).heavy, weatherOf(75).heavy]).toEqual([false, true, false, true]);
    expect([weatherOf(42), weatherOf(undefined)]).toEqual([null, null]);
  });
});

describe('findWeather', () => {
  it('sends only a rounded position', async () => {
    const get = answer(63);
    expect(await findWeather(HERE, get)).toEqual({ sky: 'rain', heavy: true });
    expect(get.mock.calls[0][0]).toBe('https://api.open-meteo.com/v1/forecast?latitude=47.4&longitude=-8.5&current=weather_code');
    expect(Object.keys(get.mock.calls[0][1])).toEqual(['signal']);
  });

  it('works on the equator, and asks nobody when the place is unknown', async () => {
    const get = answer(0);
    expect(await findWeather({ 'x-vercel-ip-latitude': '0', 'x-vercel-ip-longitude': '0' }, get)).toEqual({ sky: 'clear', heavy: false });
    get.mockClear();
    expect(await findWeather({}, get)).toBeNull();
    expect(await findWeather({ ...HERE, 'x-vercel-ip-latitude': 'x&y' }, get)).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });

  it('answers calmly when the weather service is down', async () => {
    vi.stubGlobal('fetch', async () => ({ ok: false, status: 429 }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = { setHeader: vi.fn(), status: vi.fn(() => response), json: vi.fn() };
    await handler({ headers: HERE }, response);
    expect(response.status).toHaveBeenCalledWith(503);
    expect(response.json).toHaveBeenCalledWith(null);
    vi.unstubAllGlobals();
  });
});
