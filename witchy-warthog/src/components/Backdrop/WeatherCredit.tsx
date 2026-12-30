import React from 'react';
import { useWeather } from '../../services/weather';

// Open-Meteo gives its weather away for being named, with a link.
const WeatherCredit: React.FC = () => (useWeather() ? (
  <p className="weather-credit">
    Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>)
  </p>
) : null);

export default WeatherCredit;
