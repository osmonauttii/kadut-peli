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
  wrongMsg: (guessesLeft: number) => string;
  revealBtn: string;
  revealedStreetMsg: (name: string) => string;
  roundOverMsg: (solved: number, total: number) => string;
  guessesLabel: string;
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
  menuBtn: string;
  mainMenuBtn: string;
  subAreaLabel: string;
  backBtn: string;
  menuPlay: string;
  menuLang: string;
  menuSettings: string;
  menuSources: string;
  chooseModeTitle: string;
  mode1Title: string;
  mode1Desc: string;
  lockedTitle: string;
  comingSoon: string;
  areaLabel: string;
  areaAll: string;
  areaTaaPual: string;
  areaToisPual: string;
  areaSingle: string;
  startGameBtn: string;
  langScreenTitle: string;
  settingsScreenTitle: string;
  soundSettingLabel: string;
  sourcesScreenTitle: string;
  sourcesBody: string;
  streetsCountLabel: (n: number) => string;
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
    wrongMsg: (left) => `Väärä nimi — ${left === 1 ? '1 arvaus' : `${left} arvausta`} jäljellä!`,
    revealBtn: 'PALJASTA',
    revealedStreetMsg: (name) => `Paljastettu: ${name}`,
    roundOverMsg: (solved, total) => `Kaikki kadut käyty läpi: ${solved}/${total} pistettä.`,
    guessesLabel: 'Arvaukset:',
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
    menuBtn: '☰ VALIKKO',
    mainMenuBtn: 'PÄÄVALIKKO',
    subAreaLabel: 'Alamuodot',
    backBtn: '← TAKAISIN',
    menuPlay: 'PELAA',
    menuLang: 'KIELEN VALINTA',
    menuSettings: 'ASETUKSET',
    menuSources: 'LÄHTEET',
    chooseModeTitle: 'VALITSE PELIMUOTO',
    mode1Title: '1. Nimeä kadut kartalta',
    mode1Desc: 'Klikkaa katua ja kirjoita sen nimi.',
    lockedTitle: 'Lukittu pelimuoto',
    comingSoon: 'Tulossa myöhemmin',
    areaLabel: 'PÄÄMUODOT',
    areaAll: 'Kaikki kaupunginosat (I–IV & VI–VIII)',
    areaTaaPual: 'TÄÄ PUAL (I–IV)',
    areaToisPual: 'TOIS PUAL (VI–VIII)',
    areaSingle: 'Yksittäinen kaupunginosa',
    startGameBtn: 'ALOITA PELI',
    langScreenTitle: 'KIELEN VALINTA',
    settingsScreenTitle: 'ASETUKSET',
    soundSettingLabel: 'Retro-ääniefektit',
    sourcesScreenTitle: 'LÄHTEET',
    sourcesBody: 'Kartta- ja katuaineisto perustuu Turun kaupungin avoimeen paikkatietoon (Trimble OGC API Features: kaupunginosat, keskilinjat, nimistö, rakennukset, vesialueet, viheralueet ja korkeuspisteet), lisenssi CC BY 4.0.',
    streetsCountLabel: (n) => `${n} katua`,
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
    wrongMsg: (left) => `Fel namn — ${left === 1 ? '1 gissning' : `${left} gissningar`} kvar!`,
    revealBtn: 'AVSLÖJA',
    revealedStreetMsg: (name) => `Avslöjad: ${name}`,
    roundOverMsg: (solved, total) => `Alla gator genomgångna: ${solved}/${total} poäng.`,
    guessesLabel: 'Gissningar:',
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
    menuBtn: '☰ MENY',
    mainMenuBtn: 'HUVUDMENY',
    subAreaLabel: 'Underlägen',
    backBtn: '← TILLBAKA',
    menuPlay: 'SPELA',
    menuLang: 'SPRÅKVAL',
    menuSettings: 'INSTÄLLNINGAR',
    menuSources: 'KÄLLOR',
    chooseModeTitle: 'VÄLJ SPELLÄGE',
    mode1Title: '1. Namnge gator på kartan',
    mode1Desc: 'Klicka på en gata och skriv dess namn.',
    lockedTitle: 'Låst spelläge',
    comingSoon: 'Kommer senare',
    areaLabel: 'HUVUDLÄGEN',
    areaAll: 'Alla stadsdelar (I–IV & VI–VIII)',
    areaTaaPual: 'TÄÄ PUAL (I–IV)',
    areaToisPual: 'TOIS PUAL (VI–VIII)',
    areaSingle: 'Enskild stadsdel',
    startGameBtn: 'STARTA SPEL',
    langScreenTitle: 'SPRÅKVAL',
    settingsScreenTitle: 'INSTÄLLNINGAR',
    soundSettingLabel: 'Retro-ljudeffekter',
    sourcesScreenTitle: 'KÄLLOR',
    sourcesBody: 'Kart- och gatudata baseras på Åbo stads öppna geodata (Trimble OGC API Features: stadsdelar, mittlinjer, namnbestånd, byggnader, vattenområden, grönområden och höjdpunkter), licens CC BY 4.0.',
    streetsCountLabel: (n) => `${n} gator`,
  },
};
