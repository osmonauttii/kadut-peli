import type { Lang } from './types';

export interface Strings {
  title: string;
  subtitle: string;
  scoreLabel: string;
  langFi: string;
  langSv: string;
  soundOn: string;
  soundOff: string;
  giveUp: string;
  newGame: string;
  zoomIn: string;
  zoomOut: string;
  resetView: string;
  promptEmpty: string;
  promptSelected: string;
  inputPlaceholder: string;
  submit: string;
  correctMsg: (name: string) => string;
  wrongMsg: string;
  alreadySolvedMsg: (name: string) => string;
  winMsg: (total: number) => string;
  giveUpMsg: (solved: number, total: number) => string;
  districtTag: (code: string) => string;
  unsolvedLabel: string;
  missedLabel: string;
  legendSolved: string;
  legendAssisted: string;
  legendSelected: string;
  legendUnsolved: string;
  legendMissed: string;
  hintMaskLabel: string;
  helpHint: string;
}

export const I18N: Record<Lang, Strings> = {
  fi: {
    title: 'TURKU // KADUT',
    subtitle: 'Kaupunginosat I–IV & VI–VIII',
    scoreLabel: 'PISTEET',
    langFi: 'SUOMI',
    langSv: 'SVENSKA',
    soundOn: 'ÄÄNI: ON',
    soundOff: 'ÄÄNI: OFF',
    giveUp: 'LUOVUTA',
    newGame: 'UUSI PELI',
    zoomIn: '+',
    zoomOut: '−',
    resetView: 'KESKITÄ',
    promptEmpty: 'Klikkaa katua kartalta ja kirjoita sen nimi.',
    promptSelected: 'Katu valittu — kirjoita nimi ja paina Enter:',
    inputPlaceholder: 'Kirjoita kadun nimi...',
    submit: 'OK',
    correctMsg: (name) => `OIKEIN! ${name}`,
    wrongMsg: 'Väärä nimi — yritä uudelleen!',
    alreadySolvedMsg: (name) => `Jo ratkaistu: ${name}`,
    winMsg: (total) => `LÄPI! Kaikki ${total}/${total} katua oikein!`,
    giveUpMsg: (solved, total) => `Peli päättyi: ${solved}/${total} pistettä. Klikkaa punaisia katuja nähdäksesi nimet.`,
    districtTag: (code) => `Osa ${code}`,
    unsolvedLabel: 'Nimeämätön katu',
    missedLabel: 'Puuttunut katu',
    legendSolved: 'Ratkaistu',
    legendAssisted: 'Virheen jälkeen',
    legendSelected: 'Valittu',
    legendUnsolved: 'Ratkaisematta',
    legendMissed: 'Paljastettu',
    hintMaskLabel: 'Vihje:',
    helpHint: 'Rulla: zoom • Raahaa: liikuta • Klikkaa katua: arvaa',
  },
  sv: {
    title: 'ÅBO // GATOR',
    subtitle: 'Stadsdelarna I–IV & VI–VIII',
    scoreLabel: 'POÄNG',
    langFi: 'SUOMI',
    langSv: 'SVENSKA',
    soundOn: 'LJUD: PÅ',
    soundOff: 'LJUD: AV',
    giveUp: 'GE UPP',
    newGame: 'NYTT SPEL',
    zoomIn: '+',
    zoomOut: '−',
    resetView: 'CENTRERA',
    promptEmpty: 'Klicka på en gata på kartan och skriv dess namn.',
    promptSelected: 'Gata vald — skriv namnet och tryck Enter:',
    inputPlaceholder: 'Skriv gatunamnet...',
    submit: 'OK',
    correctMsg: (name) => `RÄTT! ${name}`,
    wrongMsg: 'Fel namn — försök igen!',
    alreadySolvedMsg: (name) => `Redan löst: ${name}`,
    winMsg: (total) => `KLARAT! Alla ${total}/${total} gator rätt!`,
    giveUpMsg: (solved, total) => `Spelet slut: ${solved}/${total} poäng. Klicka på röda gator för att se namnen.`,
    districtTag: (code) => `Del ${code}`,
    unsolvedLabel: 'Onämnd gata',
    missedLabel: 'Missad gata',
    legendSolved: 'Löst',
    legendAssisted: 'Efter fel',
    legendSelected: 'Vald',
    legendUnsolved: 'Olöst',
    legendMissed: 'Avslöjad',
    hintMaskLabel: 'Ledtråd:',
    helpHint: 'Hjul: zoom • Dra: flytta • Klicka gata: gissa',
  },
};
