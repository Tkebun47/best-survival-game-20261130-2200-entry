// Pulau Senja — the weather: rain storms that roll in, lightning that
// splits the night, and the way rain changes the island (fires burn dimmer,
// wolves slow down). One job only: own the sky.
import {
  RAIN_CHANCE_PER_SECOND,
  RAIN_FIRELIGHT_FACTOR,
  RAIN_LIGHTNING_MAX_SECONDS,
  RAIN_LIGHTNING_MIN_SECONDS,
  RAIN_MAX_SECONDS,
  RAIN_MIN_DAY,
  RAIN_MIN_SECONDS,
  RAIN_WOLF_SPEED_FACTOR,
} from './config.js';

export const WEATHER_CLEAR = 'clear';
export const WEATHER_RAIN = 'rain';

/** A fresh sky: clear, with no storm brewing. */
export function createWeather() {
  return {
    kind: WEATHER_CLEAR,
    duration: 0,
    timeLeft: 0,
    lightningTimer: 0,
    flash: 0,
    drops: [],
  };
}

/** How bright a campfire burns right now: rain dims it. */
export function firelightFactor(weather) {
  return weather.kind === WEATHER_RAIN ? RAIN_FIRELIGHT_FACTOR : 1;
}

/** How fast wolves move right now: rain slows them a little. */
export function wolfSpeedFactor(weather) {
  return weather.kind === WEATHER_RAIN ? RAIN_WOLF_SPEED_FACTOR : 1;
}

/** True while a storm is overhead. */
export function isRaining(weather) {
  return weather.kind === WEATHER_RAIN;
}

/** Start a storm at once (used by the screenshot scenes). */
export function forceRain(weather, seconds) {
  weather.kind = WEATHER_RAIN;
  weather.duration = seconds;
  weather.timeLeft = seconds;
  weather.lightningTimer = 2;
  weather.flash = 0;
  weather.drops.length = 0;
}

/** One tick: storms arrive, lightning strikes, rain falls, storms pass. */
export function stepWeather(weather, world, dt, sounds) {
  if (weather.kind === WEATHER_CLEAR) {
    if (world.day >= RAIN_MIN_DAY && Math.random() < RAIN_CHANCE_PER_SECOND * dt) {
      weather.kind = WEATHER_RAIN;
      weather.duration = RAIN_MIN_SECONDS + Math.random() * (RAIN_MAX_SECONDS - RAIN_MIN_SECONDS);
      weather.timeLeft = weather.duration;
      weather.lightningTimer = RAIN_LIGHTNING_MIN_SECONDS + Math.random() * 3;
      weather.flash = 0;
      if (sounds) sounds.thunder();
    }
    return;
  }
  weather.timeLeft -= dt;
  weather.flash = Math.max(0, weather.flash - dt * 2.2);
  weather.lightningTimer -= dt;
  if (weather.lightningTimer <= 0) {
    weather.lightningTimer = RAIN_LIGHTNING_MIN_SECONDS + Math.random() * (RAIN_LIGHTNING_MAX_SECONDS - RAIN_LIGHTNING_MIN_SECONDS);
    weather.flash = 1;
    if (sounds) sounds.thunder();
  }
  // Rain streaks: spawned at the top of the screen, slanting with the wind.
  for (let i = 0; i < 6; i += 1) {
    weather.drops.push({
      x: Math.random() * 1400,
      y: -20 - Math.random() * 40,
      speed: 520 + Math.random() * 260,
      length: 14 + Math.random() * 12,
    });
  }
  for (const drop of weather.drops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.18 * dt;
  }
  weather.drops = weather.drops.filter((drop) => drop.y < 860);
  // Cap the streaks so a long storm never grows the list without bound.
  if (weather.drops.length > 700) weather.drops.splice(0, weather.drops.length - 700);
  if (weather.timeLeft <= 0) {
    weather.kind = WEATHER_CLEAR;
    weather.drops.length = 0;
    weather.flash = 0;
  }
}
