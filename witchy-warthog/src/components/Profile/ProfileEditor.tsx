import React, { useState } from 'react';
import { useRequest } from '../../profile/hooks';
import { wornOutfit } from '../../profile/outfit';
import { ALL_TITLES, howToUnlock, rankOf, shownAvatar, unlockedTitles } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import { MAX_BIO_LENGTH, MAX_NAME_LENGTH, saveProfile, type Profile, type ProfileEdits } from '../../services/profiles';
import FlairPicker from '../Flair/FlairPicker';
import AvatarPicker from './AvatarPicker';
import FamiliarPicker from '../WizardRoom/FamiliarPicker';
import { KINGDOMS } from '../JoinGame/kingdoms';

interface Props {
  uid: string;
  profile: Profile;
  stats: PlayerStats;
  // Moves to the familiars right away.
  startAtFamiliar: boolean;
  onClose: () => void;
}

const ProfileEditor: React.FC<Props> = ({ uid, profile, stats, startAtFamiliar, onClose }) => {
  const { displayName, avatar, title, bio, favoriteKingdom, cardBack = '', circle = '', familiar = '' } = profile;
  const [draft, setDraft] = useState<ProfileEdits>({ displayName, avatar, title, bio, favoriteKingdom, cardBack, circle, familiar });
  const { busy, error, run } = useRequest();

  const titles = unlockedTitles(stats);
  const change = (edits: Partial<ProfileEdits>) => setDraft({ ...draft, ...edits });

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    // An unchanged familiar is left out, so that the rest still saves while the live database rules don't know familiars yet.
    const { familiar: newFamiliar, ...rest } = draft;
    const edits = newFamiliar === familiar ? rest : draft;
    if (await run(() => saveProfile(uid, edits), 'Could not save your profile. Please try again.')) onClose();
  };

  return (
    <form className="profile-form" onSubmit={handleSave}>
      <label>
        Name other players see
        <input
          value={draft.displayName}
          onChange={event => change({ displayName: event.target.value })}
          maxLength={MAX_NAME_LENGTH}
          pattern=".*\S.*"
          title="Enter a name"
          required
        />
      </label>

      <AvatarPicker selectedId={shownAvatar(draft.avatar, stats).id} stats={stats} onSelect={id => change({ avatar: id })} />

      <label>
        Title
        <select value={draft.title} onChange={event => change({ title: event.target.value })}>
          <option value="">My current rank ({rankOf(stats).name})</option>
          {titles.map(title => <option key={title} value={title}>{title}</option>)}
          <optgroup label="Still to earn">
            {ALL_TITLES.filter(title => !titles.includes(title)).map(title => (
              <option key={title} value={title} disabled>{title}: {howToUnlock(title)}</option>
            ))}
          </optgroup>
        </select>
      </label>

      <FamiliarPicker selectedId={draft.familiar ?? ''} stats={stats} outfit={wornOutfit(profile, stats)} autoFocus={startAtFamiliar} onSelect={id => change({ familiar: id })} />

      <FlairPicker cardBack={draft.cardBack ?? ''} circle={draft.circle ?? ''} stats={stats} onChange={change} />

      <label>
        Favorite kingdom
        <select value={draft.favoriteKingdom ?? ''} onChange={event => change({ favoriteKingdom: event.target.value || null })}>
          <option value="">None</option>
          {KINGDOMS.map(kingdom => <option key={kingdom.id} value={kingdom.id}>{kingdom.name}</option>)}
        </select>
      </label>

      <label>
        About you
        <textarea
          value={draft.bio}
          onChange={event => change({ bio: event.target.value })}
          maxLength={MAX_BIO_LENGTH}
          rows={3}
        />
      </label>

      {error && <p className="join-error" role="alert">{error}</p>}
      <div className="profile-actions">
        <button type="submit" className="profile-btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        <button type="button" className="profile-btn plain" onClick={onClose} disabled={busy}>Cancel</button>
      </div>
    </form>
  );
};

export default ProfileEditor;
