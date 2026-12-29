import type { ResourceCard } from '../contexts/GameStateContext';
import { reagentBundle, type Reagent } from './reagents';

// The 56 gathering cards of the printed game (rulebook page 5), read from photos of the cards in
// https://github.com/keithschaub/lizard-wizard-dashboard (engine/cards/reagent_cards.json).
// Each one lists the reagents to gather, then the reagents that go up in value.
const LETTERS: Record<string, Reagent> = {
  M: 'mandrake', S: 'sulphur', T: 'toadstool', H: 'horn', N: 'nightshade', F: 'foxglove', E: 'eyeOfNewt',
};

const CARDS = [
  'HNF>FSH', 'NNMF>TMES', 'NSEH>FFHN', 'EETM>ETS', 'TMN>EFH', 'NFE>SEH', 'NEF>STE',
  'FMTN>HHTM', 'EHSF>NNH', 'SNF>HNT', 'FST>HEM', 'FFFTN>SEHN', 'EHEEN>MNHF', 'MTEN>HNHE',
  'EMS>SFT', 'ESEN>HHS', 'MST>MNE', 'TFE>SMN', 'FESN>EHEN', 'SEM>FFH', 'HST>MMN',
  'TTMN>EFM', 'HHHMS>EFHM', 'THN>TTF', 'NFMH>TEHN', 'FHN>MMS', 'MMSH>NSMT', 'SSSFE>HMSN',
  'HHEN>TFSE', 'SHSE>EEN', 'TFTH>HNTM', 'FTHM>HTHM', 'FFMH>NNF', 'MFE>SSM', 'MMMNF>TFSE',
  'NMS>FMT', 'MHN>THS', 'NTH>SSF', 'SFMH>SSF', 'TSEN>HSF', 'NNTNS>NFMS', 'TTMTE>MEMH',
  'SNTM>TETF', 'NTHE>TSMN', 'MMTF>EET', 'MSEH>FFE', 'STH>NMS', 'HSHF>NNE', 'HEM>FET',
  'NENT>TTS', 'FEM>FTN', 'TFHS>NHNE', 'ETH>NEF', 'SNST>MSTH', 'MFET>FTN', 'FFES>MTFE',
];

const countReagents = (letters: string) =>
  reagentBundle(reagent => [...letters].filter(letter => LETTERS[letter] === reagent).length);

export const resourceDeck: ResourceCard[] = CARDS.map((card, index) => {
  const [gather, increase] = card.split('>');
  return { id: `gather${index + 1}`, gather: countReagents(gather), increase: countReagents(increase) };
});
