import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import forestSky from '../../assets/forest-sky.webp';
import studySky from '../../assets/study-sky.webp';
import valleySky from '../../assets/valley-sky.webp';
import villageAutumnArt from '../../assets/art/village-autumn.webp';
import villageSpringArt from '../../assets/art/village-spring.webp';
import villageWinterArt from '../../assets/art/village-winter.webp';
import villageSummerArt from '../../assets/art/zkfbdv8.webp';
import { useWeather } from '../../services/weather';
import { Sky, useSlowComputer } from '../LivingBoard/LivingBoard';
import { usePartOfDay, type PartOfDay } from '../Village/hour';
import VillageScene from '../Village/VillageScene';
import { SEASON } from '../Village/season';
import { WeatherAir, WeatherSky } from './Weather';
import './Backdrop.css';

// Painted by art/seasons.py from the summer one.
export const VILLAGES = { spring: villageSpringArt, summer: villageSummerArt, autumn: villageAutumnArt, winter: villageWinterArt };

// Painted by art/skies.py, four times each. Only the one for this part of the day is fetched.
const pictures = import.meta.glob('../../assets/art/{forest,valley,study}-{dawn,day,dusk,night}.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

// The size of each picture, and its sky, which clouds are drawn through. The study shows it only in the window.
const PLACES = {
  forest: { ratio: 1836 / 1048, sky: forestSky, area: { inset: '0 0 45%' } },
  valley: { ratio: 1920 / 1087, sky: valleySky, area: { inset: '0 0 68%' } },
  study: { ratio: 1344 / 756, sky: studySky, area: { left: '60%', top: '25%', width: '8%', height: '27.5%' } },
};

// Each scene can also have a shade over its picture, in Backdrop.css. The village lights itself, in VillageScene.
const SCENES = { login: 'forest', village: 'village', valley: 'valley', study: 'study', board: 'forest', scores: 'valley' } as const;

export type Scene = keyof typeof SCENES;

const pictureOf = (scene: Scene, part: PartOfDay) =>
  (SCENES[scene] === 'village' ? VILLAGES[SEASON] : pictures[`../../assets/art/${SCENES[scene]}-${part}.webp`]);

interface Layer { id: number; scene: Scene; part: PartOfDay; ready: boolean }

const ShowScene = createContext<(scene: Scene) => void>(() => {});

// The place behind the page. It stays until another page asks for a different one.
export const useScene = (scene: Scene) => {
  const showScene = useContext(ShowScene);
  useLayoutEffect(() => showScene(scene), [scene, showScene]);
};

// Draws the scenery behind every page, outside the pages themselves, so that it can fade from one place to the next.
const Backdrop: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // The newest layer is last and on top. The older ones stay until it has faded in over them.
  const [layers, setLayers] = useState<Layer[]>([]);
  const preloaded = useRef(false);
  const part = usePartOfDay();
  const partNow = useRef(part);
  const weather = useWeather();
  const isSlow = useSlowComputer();

  const showScene = useCallback((scene: Scene) => setLayers(current => {
    const top = current[current.length - 1];
    return top?.scene === scene ? current : [...current, { id: (top?.id ?? 0) + 1, scene, part: partNow.current, ready: false }];
  }), []);

  // When dusk falls, the same place fades in again in its new light.
  useEffect(() => {
    partNow.current = part;
    setLayers(current => {
      const top = current[current.length - 1];
      if (!top || top.part === part) return current;
      const isSamePicture = pictureOf(top.scene, part) === pictureOf(top.scene, top.part);
      return isSamePicture
        ? current.map(layer => (layer === top ? { ...layer, part } : layer))
        : [...current, { id: top.id + 1, scene: top.scene, part, ready: false }];
    });
  }, [part]);

  const handleLoad = async (id: number, image: HTMLImageElement) => {
    // Drawing a picture that isn't decoded yet would make the fade stutter.
    await image.decode().catch(() => {});
    setLayers(current => current.map(layer => (layer.id === id ? { ...layer, ready: true } : layer)));
    if (preloaded.current) return;
    preloaded.current = true;
    // The other places are fetched ahead, so that going there doesn't wait for a picture.
    new Set((Object.keys(SCENES) as Scene[]).map(scene => pictureOf(scene, partNow.current))).forEach(url => {
      const next = new Image();
      next.setAttribute('fetchpriority', 'low');
      next.src = url;
    });
  };

  const dropLayersUnder = (id: number) => setLayers(current => current.filter(layer => layer.id >= id));

  return (
    <ShowScene.Provider value={showScene}>
      <div className="backdrop" aria-hidden="true">
        {layers.map(({ id, scene, part: light, ready }) => {
          const name = SCENES[scene];
          const place = name === 'village' ? null : PLACES[name];
          return (
            <div
              key={id}
              className={`backdrop-layer backdrop-${scene} part-${light} ${ready ? 'ready' : ''} ${isSlow ? 'still' : ''}`}
              onAnimationEnd={event => { if (event.target === event.currentTarget) dropLayersUnder(id); }}
            >
              <img src={pictureOf(scene, light)} alt="" onLoad={event => handleLoad(id, event.currentTarget)} />
              {scene === 'village' && <VillageScene weather={weather} />}
              {place && weather && (
                <div className="place-stage" style={{ '--ratio': place.ratio } as React.CSSProperties}>
                  <div className="place-sky" style={{ '--sky': `url(${place.sky})` } as React.CSSProperties}>
                    <div style={place.area}><WeatherSky weather={weather} isWindow={name === 'study'} /></div>
                  </div>
                </div>
              )}
              {scene === 'board' && <Sky />}
              {weather && name !== 'study' && <WeatherAir weather={weather} />}
            </div>
          );
        })}
      </div>
      {children}
    </ShowScene.Provider>
  );
};

export default Backdrop;
