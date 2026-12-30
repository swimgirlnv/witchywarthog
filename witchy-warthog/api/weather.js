/* eslint-env node */
// Tells the page what the weather is like where the player is, so that it can be the same in the game.
// Vercel knows roughly which city a visitor's address belongs to. That stays here: only the rounded position goes to
// Open-Meteo, without anything about the player, only the weather goes back to the page, and nothing is stored.
const WAIT_MS = 5000;
// Long enough to spare the free service, short enough to notice that the rain has stopped.
const FRESH_SECONDS = 15 * 60;

const LIGHT = [51, 53, 56, 61, 66, 71, 77, 80, 85];

// From the weather codes of the WMO, listed at https://open-meteo.com/en/docs.
export const weatherOf = code => {
  const heavy = !LIGHT.includes(code);
  if (code === 0 || code === 1) return { sky: 'clear', heavy: false };
  if (code === 2) return { sky: 'clouds', heavy: false };
  if (code === 3) return { sky: 'clouds', heavy: true };
  if (code === 45 || code === 48) return { sky: 'fog', heavy: false };
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return { sky: 'rain', heavy };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { sky: 'snow', heavy };
  if (code >= 95 && code <= 99) return { sky: 'storm', heavy: true };
  return null;
};

// About 10 kilometers.
const rounded = degrees => (degrees === undefined || degrees === '' || !Number.isFinite(Number(degrees)) ? null : Number(degrees).toFixed(1));

export const findWeather = async (headers, get = fetch) => {
  const latitude = rounded(headers['x-vercel-ip-latitude']);
  const longitude = rounded(headers['x-vercel-ip-longitude']);
  if (latitude === null || longitude === null) return null;
  const answer = await get(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=weather_code`,
    { signal: AbortSignal.timeout(WAIT_MS) },
  );
  if (!answer.ok) throw new Error(`Open-Meteo answered ${answer.status}`);
  return weatherOf((await answer.json()).current?.weather_code);
};

export default async function handler(request, response) {
  try {
    const weather = await findWeather(request.headers);
    // Private, because the next visitor is somewhere else.
    response.setHeader('Cache-Control', weather ? `private, max-age=${FRESH_SECONDS}` : 'no-store');
    response.status(200).json(weather);
  } catch (error) {
    console.error('The weather could not be found:', error.message);
    response.setHeader('Cache-Control', 'no-store');
    response.status(503).json(null);
  }
}
