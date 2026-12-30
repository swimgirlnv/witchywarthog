import React from 'react';
import type { Weather } from '../../services/weather';
import { painted } from '../ui/painted';
import Falling from './Falling';
import './Weather.css';

// How far down, how wide and how slow each cloud is, and where it is when the page opens. The first few are for a day with some clouds.
const CLOUDS = [
  { top: 2, width: 30, seconds: 210, start: 0.32, shape: 'wide' },
  { top: 34, width: 19, seconds: 160, start: 0.68, shape: 'small' },
  { top: 14, width: 24, seconds: 185, start: 0.9, shape: 'small' },
  { top: 46, width: 26, seconds: 240, start: 0.12, shape: 'wide' },
  { top: -12, width: 42, seconds: 260, start: 0.55, shape: 'wide' },
  { top: 22, width: 34, seconds: 200, start: 0.44, shape: 'wide' },
  { top: 4, width: 36, seconds: 230, start: 0.78, shape: 'small' },
  { top: 38, width: 32, seconds: 175, start: 0.24, shape: 'wide' },
  { top: -8, width: 38, seconds: 215, start: 0.08, shape: 'wide' },
];
const FEW_CLOUDS = 4;

// Where drops hit the ground, in percent of the page.
const PUDDLES = [
  [6, 78], [14, 91], [21, 70], [27, 84], [34, 95], [39, 74], [45, 88], [51, 69], [56, 81], [62, 93], [68, 75], [74, 87], [81, 71], [88, 82], [95, 92],
];

const isGray = ({ sky, heavy }: Weather) => sky !== 'clear' && (sky !== 'clouds' || heavy);
const isWet = ({ sky }: Weather) => sky === 'rain' || sky === 'storm';

// Clouds, lightning and the color of the sky. It fills whatever shape of sky it is put in.
export const WeatherSky: React.FC<{ weather: Weather; isWindow?: boolean }> = ({ weather, isWindow }) => (
  <div key={weather.sky} className={`weather-sky ${isWindow ? 'in-window' : ''}`}>
    {isGray(weather) && <div className="weather-gray" />}
    {weather.sky !== 'clear' && weather.sky !== 'fog' && CLOUDS.slice(0, isGray(weather) ? undefined : FEW_CLOUDS).map(({ top, width, seconds, start, shape }) => (
      <span key={`${top}-${start}`} className="weather-cloud" style={{ top: `${top}%`, animationDuration: `${seconds}s`, animationDelay: `${-start * seconds}s` }}>
        <img src={painted(`cloud-${shape}`)} alt="" style={{ width: `${width}%` }} />
      </span>
    ))}
    {weather.sky === 'storm' && (
      <svg className="weather-bolt" viewBox="0 0 60 120" preserveAspectRatio="xMidYMin meet"><path d="M34 0 20 44l13-3L16 84l12-4-12 40 32-54-13 4 13-36-13 3L46 0z" /></svg>
    )}
    {/* Outside the window of the study. Everywhere else it falls in front of the whole picture. */}
    {isWindow && isWet(weather) && <div className="weather-rain far"><i /></div>}
    {isWindow && weather.sky === 'snow' && <Falling kinds={['snow']} count={14} />}
  </div>
);

// What is between the player and the picture.
export const WeatherAir: React.FC<{ weather: Weather }> = ({ weather }) => (
  <div key={weather.sky} className={`weather-air ${weather.heavy ? 'heavy' : ''}`}>
    {isGray(weather) && <div className="weather-dim" />}
    {weather.sky === 'fog' && <><div className="weather-fog" /><div className="weather-fog back" /></>}
    {isWet(weather) && (
      <>
        {PUDDLES.map(([x, y], index) => <i key={x} className="weather-drop" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${index * -0.37}s` }} />)}
        <div className="weather-rain far"><i /></div>
        {weather.heavy && <div className="weather-rain"><i /></div>}
      </>
    )}
    {weather.sky === 'snow' && <Falling key={String(weather.heavy)} kinds={['snow']} count={weather.heavy ? 90 : 40} />}
    {weather.sky === 'storm' && <div className="weather-flash" />}
  </div>
);
