import React, { createContext, useCallback, useContext, useLayoutEffect, useRef, useState } from 'react';
import forestArt from '../../assets/art/6kHA8Dd.webp';
import studyArt from '../../assets/art/sEbyX4w.webp';
import valleyArt from '../../assets/art/Db4bw2e.webp';
import villageAutumnArt from '../../assets/art/village-autumn.webp';
import villageSpringArt from '../../assets/art/village-spring.webp';
import villageWinterArt from '../../assets/art/village-winter.webp';
import villageSummerArt from '../../assets/art/zkfbdv8.webp';
import { Sky } from '../LivingBoard/LivingBoard';
import VillageScene from '../Village/VillageScene';
import { SEASON } from '../Village/season';
import './Backdrop.css';

// Painted by art/seasons.py from the summer one.
const VILLAGES = { spring: villageSpringArt, summer: villageSummerArt, autumn: villageAutumnArt, winter: villageWinterArt };

// Each scene can also have a shade over its picture, in Backdrop.css.
const SCENES = {
  login: forestArt,
  village: VILLAGES[SEASON],
  valley: valleyArt,
  study: studyArt,
  board: forestArt,
  scores: valleyArt,
};

export type Scene = keyof typeof SCENES;

interface Layer { id: number; scene: Scene; ready: boolean }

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

  const showScene = useCallback((scene: Scene) => setLayers(current => {
    const top = current[current.length - 1];
    return top?.scene === scene ? current : [...current, { id: (top?.id ?? 0) + 1, scene, ready: false }];
  }), []);

  const handleLoad = async (id: number, image: HTMLImageElement) => {
    // Drawing a picture that isn't decoded yet would make the fade stutter.
    await image.decode().catch(() => {});
    setLayers(current => current.map(layer => (layer.id === id ? { ...layer, ready: true } : layer)));
    if (preloaded.current) return;
    preloaded.current = true;
    // The other places are fetched ahead, so that going there doesn't wait for a picture.
    new Set(Object.values(SCENES)).forEach(url => {
      const next = new Image();
      next.setAttribute('fetchpriority', 'low');
      next.src = url;
    });
  };

  const dropLayersUnder = (id: number) => setLayers(current => current.filter(layer => layer.id >= id));

  return (
    <ShowScene.Provider value={showScene}>
      <div className="backdrop" aria-hidden="true">
        {layers.map(({ id, scene, ready }) => (
          <div key={id} className={`backdrop-layer backdrop-${scene} ${ready ? 'ready' : ''}`} onAnimationEnd={() => dropLayersUnder(id)}>
            <img src={SCENES[scene]} alt="" onLoad={event => handleLoad(id, event.currentTarget)} />
            {scene === 'board' && <Sky />}
            {scene === 'village' && <VillageScene />}
          </div>
        ))}
      </div>
      {children}
    </ShowScene.Provider>
  );
};

export default Backdrop;
