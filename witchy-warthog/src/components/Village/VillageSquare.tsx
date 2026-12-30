import React, { useEffect, useRef, useState } from 'react';
import { SECRETS } from '../../profile/secrets';
import { saveSecret, subscribeToProfile, type Profile } from '../../services/profiles';
import Merchant, { useMerchantDay } from '../Merchant/Merchant';
import Relic from '../WizardRoom/Relic';
import Cat from './Cat';
import CrystalBall from './CrystalBall';
import Fireflies from './Fireflies';
import SeasonFind from './SeasonFind';
import './Village.css';

const PETS_FOR_TROPHY = 3;
const SHOWN_MS = 6500;

// Saves what was found, and returns the trophy to show for as long as it is news.
const useSecrets = (uid: string | null) => {
  const [profile, setProfile] = useState<Profile | null>(null);
  // Found on this visit, in case the profile hasn't loaded yet.
  const [waiting, setWaiting] = useState<string[]>([]);
  const [shown, setShown] = useState<string | null>(null);
  const saving = useRef(new Set<string>());

  useEffect(() => {
    setProfile(null);
    if (!uid) return;
    return subscribeToProfile(uid, setProfile, () => {});
  }, [uid]);

  useEffect(() => {
    if (!uid || !profile) return;
    waiting.forEach(id => {
      if (saving.current.has(id) || profile.secrets?.includes(id)) return;
      saving.current.add(id);
      saveSecret(uid, id).then(
        () => setShown(id),
        // Finding it again tries again.
        () => { saving.current.delete(id); setWaiting(current => current.filter(entry => entry !== id)); },
      );
    });
  }, [uid, profile, waiting]);

  useEffect(() => {
    if (!shown) return;
    const timer = setTimeout(() => setShown(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  const find = (id: string) => setWaiting(current => (current.includes(id) ? current : [...current, id]));
  return { find, found: SECRETS.find(secret => secret.id === shown) };
};

// The open space above the panels on the join page, with everything in it that can be touched.
const VillageSquare: React.FC<{ uid: string | null; isStill: boolean }> = ({ uid, isStill }) => {
  const { find, found } = useSecrets(uid);
  const isMerchantHere = useMerchantDay();
  const pets = useRef(0);

  const handlePet = () => {
    pets.current += 1;
    if (pets.current >= PETS_FOR_TROPHY) find('secret-cat');
  };

  return (
    <>
      <div className={`village-square ${isStill ? 'still' : ''}`}>
        <Fireflies onCatch={() => find('secret-firefly')} />
        <div className="village-ledge">
          <Cat onPet={handlePet} />
          {uid && isMerchantHere && <Merchant uid={uid} />}
          <SeasonFind onFinish={find} />
        </div>
        <CrystalBall />
      </div>
      <div className="trophy-news" role="status">
        {found && (
          <div key={found.id} className="trophy-found">
            <Relic badgeId={found.id} isEarned />
            <p><strong>{found.name}</strong>{found.description}</p>
          </div>
        )}
      </div>
    </>
  );
};

export default VillageSquare;
