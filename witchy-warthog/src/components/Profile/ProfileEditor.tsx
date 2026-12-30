import React, { useState } from 'react';
import { useRequest } from '../../profile/hooks';
import { wornOutfit } from '../../profile/outfit';
import { ALL_TITLES, howToUnlock, rankOf, shownAvatar, unlockedTitles } from '../../profile/rewards';
import type { PlayerStats } from '../../profile/stats';
import { MAX_BIO_LENGTH, MAX_NAME_LENGTH, saveProfile, type Profile, type ProfileEdits } from '../../services/profiles';
import FlairPicker from '../Flair/FlairPicker';
import AvatarPicker from './AvatarPicker';
import FamiliarPicker from '../WizardRoom/FamiliarPicker';
import Dialog from '../ui/Dialog';
import { KINGDOMS } from '../JoinGame/kingdoms';

const TABS = [
  { id: 'about', name: 'About you' },
  { id: 'avatar', name: 'Avatar' },
  { id: 'familiar', name: 'Familiar' },
  { id: 'magic', name: 'Card back and circle' },
] as const;

export type EditorTab = (typeof TABS)[number]['id'];

interface Props {
  uid: string;
  profile: Profile;
  stats: PlayerStats;
  startAt: EditorTab;
  onClose: () => void;
}

const ProfileEditor: React.FC<Props> = ({ uid, profile, stats, startAt, onClose }) => {
  const { displayName, avatar, title, bio, favoriteKingdom, cardBack = '', circle = '', familiar = '' } = profile;
  const saved: ProfileEdits = { displayName, avatar, title, bio, favoriteKingdom, cardBack, circle, familiar };
  const [draft, setDraft] = useState(saved);
  const [tab, setTab] = useState<EditorTab>(startAt);
  const { busy, error, setError, run } = useRequest();

  const titles = unlockedTitles(stats);
  const change = (edits: Partial<ProfileEdits>) => setDraft({ ...draft, ...edits });

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    // On another tab, the browser can't point at the empty name.
    if (!draft.displayName.trim()) {
      setTab('about');
      setError('Enter a name.');
      return;
    }
    // An unchanged familiar is left out, so that the rest still saves while the live database rules don't know familiars yet.
    const { familiar: newFamiliar, ...rest } = draft;
    const edits = newFamiliar === familiar ? rest : draft;
    if (await run(() => saveProfile(uid, edits), 'Could not save your profile. Please try again.')) onClose();
  };

  return (
    <Dialog
      title="Edit profile"
      tone="library"
      behind="room"
      isUnsaved={(Object.keys(draft) as (keyof ProfileEdits)[]).some(key => draft[key] !== saved[key])}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="ww-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" form="profile-form" className="ww-confirm" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
        </>
      )}
    >
      <form id="profile-form" className="hall profile-form" onSubmit={handleSave}>
        <div className="window-tabs" role="group" aria-label="What to change">
          {TABS.map(({ id, name }) => <button key={id} type="button" className="familiar-trick" aria-pressed={id === tab} onClick={() => setTab(id)}>{name}</button>)}
        </div>
        {error && <p className="join-error" role="alert">{error}</p>}
        {tab === 'about' && (
          <div className="window-parchment profile-words">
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
          </div>
        )}
        {tab === 'avatar' && <div className="window-parchment"><AvatarPicker selectedId={shownAvatar(draft.avatar, stats).id} stats={stats} onSelect={id => change({ avatar: id })} /></div>}
        {tab === 'familiar' && <FamiliarPicker selectedId={draft.familiar ?? ''} savedId={profile.familiar} stats={stats} outfit={wornOutfit(profile, stats)} onSelect={id => change({ familiar: id })} />}
        {tab === 'magic' && <FlairPicker cardBack={draft.cardBack ?? ''} circle={draft.circle ?? ''} stats={stats} onChange={change} />}
      </form>
    </Dialog>
  );
};

export default ProfileEditor;
