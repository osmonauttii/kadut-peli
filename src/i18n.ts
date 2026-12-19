import type { RouteSize } from './daily';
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
  // Daily challenge
  mode2Title: string;
  mode2Desc: string;
  routeSizeLabel: Record<RouteSize, string>;
  routePlayBtn: string;
  routeContinueBtn: string;
  routeViewBtn: string;
  pointsLabel: (score: number) => string;
  dailyTotalLabel: (score: number, max: number) => string;
  streakLabel: (current: number, best: number) => string;
  playerLabel: (name: string) => string;
  anonymousPlayer: string;
  historyBtn: string;
  historyTitle: string;
  historyEmpty: string;
  historyStats: (days: number, average: number, best: number) => string;
  nicknameLabel: string;
  nicknamePlaceholder: string;
  saveBtn: string;
  savedMsg: string;
  playerIdLabel: string;
  routeStartLabel: string;
  routeGoalLabel: string;
  dailyHud: (route: number, total: number, streets: number, maxStreets: number) => string;
  dailyStartPrompt: (start: string, goal: string) => string;
  dailyStepPrompt: (current: string, goal: string) => string;
  dailyUnknownMsg: (raw: string) => string;
  dailyNotAdjacentMsg: (name: string, current: string) => string;
  dailyAlreadyMsg: (name: string) => string;
  dailyReachedMsg: (streets: number, optimal: number, score: number) => string;
  dailyStoppedMsg: (remaining: number, score: number) => string;
  dailyOutOfStepsMsg: string;
  dailyOptimalNote: string;
  dailyInputPlaceholder: string;
  dailyEndBtn: string;
  dailyEndConfirm: string;
  nextRouteBtn: string;
  backToDailyBtn: string;
  dailyHelpHint: string;
  legendStart: string;
  legendGoal: string;
  legendRoute: string;
  legendOptimal: string;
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
    mode2Title: '2. Päivän haaste',
    mode2Desc: 'Kulje kadulta toiselle kirjoittamalla risteävien katujen nimiä. Mitä lyhyempi reitti, sitä enemmän pisteitä. Jokaisen reitin saa pelata kerran, ja reitit vaihtuvat keskiyöllä.',
    routeSizeLabel: { short: 'LYHYT', medium: 'KESKIPITKÄ', long: 'PITKÄ' },
    routePlayBtn: 'PELAA',
    routeContinueBtn: 'JATKA',
    routeViewBtn: 'KATSO',
    pointsLabel: (score) => `${score} p`,
    dailyTotalLabel: (score, max) => `Tänään: ${score} / ${max} p`,
    streakLabel: (current, best) => `Putki: ${current} pv • Paras: ${best} pv`,
    playerLabel: (name) => `Pelaaja: ${name}`,
    anonymousPlayer: 'Nimetön (nimimerkki asetuksissa)',
    historyBtn: 'HISTORIA',
    historyTitle: 'HISTORIA',
    historyEmpty: 'Ei vielä pelattuja päiviä.',
    historyStats: (days, average, best) => `Pelattuja päiviä: ${days} • Keskiarvo: ${average} p • Paras päivä: ${best} p`,
    nicknameLabel: 'Nimimerkki',
    nicknamePlaceholder: 'Kirjoita nimimerkki',
    saveBtn: 'TALLENNA',
    savedMsg: 'Tallennettu!',
    playerIdLabel: 'Pelaaja-ID',
    routeStartLabel: 'LÄHTÖ',
    routeGoalLabel: 'MAALI',
    dailyHud: (route, total, streets, maxStreets) => `REITTI ${route}/${total} • KATUJA ${streets}/${maxStreets}`,
    dailyStartPrompt: (start, goal) => `Lähde kadulta ${start} kohti katua ${goal}. Kirjoita katu, joka risteää kadun ${start} kanssa.`,
    dailyStepPrompt: (current, goal) => `Olet kadulla ${current}. Kirjoita seuraava risteävä katu (maali: ${goal}).`,
    dailyUnknownMsg: (raw) => `Katua "${raw}" ei löydy kartalta.`,
    dailyNotAdjacentMsg: (name, current) => `${name} ei risteä kadun ${current} kanssa.`,
    dailyAlreadyMsg: (name) => `Olet jo kulkenut kadun ${name}.`,
    dailyReachedMsg: (streets, optimal, score) => `PERILLÄ! Reittisi: ${streets} katua, lyhin mahdollinen: ${optimal} katua → ${score} p.`,
    dailyStoppedMsg: (remaining, score) => `Reitti päättyi ${remaining === 1 ? '1 kadun' : `${remaining} kadun`} päähän maalista → ${score} p.`,
    dailyOutOfStepsMsg: 'Katuja ei ole enää jäljellä.',
    dailyOptimalNote: 'Sininen = yksi lyhimmistä reiteistä.',
    dailyInputPlaceholder: 'Seuraava katu...',
    dailyEndBtn: 'LOPETA REITTI',
    dailyEndConfirm: 'VARMASTI?',
    nextRouteBtn: 'SEURAAVA REITTI',
    backToDailyBtn: 'PÄIVÄN HAASTE',
    dailyHelpHint: 'Rulla: zoom • Raahaa: liikuta • Kirjoita risteävän kadun nimi',
    legendStart: 'Lähtö',
    legendGoal: 'Maali',
    legendRoute: 'Reittisi',
    legendOptimal: 'Lyhin reitti',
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
    mode2Title: '2. Dagens utmaning',
    mode2Desc: 'Ta dig från en gata till en annan genom att skriva namnen på korsande gator. Ju kortare rutt, desto fler poäng. Varje rutt får spelas en gång, och rutterna byts vid midnatt.',
    routeSizeLabel: { short: 'KORT', medium: 'MELLAN', long: 'LÅNG' },
    routePlayBtn: 'SPELA',
    routeContinueBtn: 'FORTSÄTT',
    routeViewBtn: 'VISA',
    pointsLabel: (score) => `${score} p`,
    dailyTotalLabel: (score, max) => `Idag: ${score} / ${max} p`,
    streakLabel: (current, best) => `Svit: ${current} d • Bästa: ${best} d`,
    playerLabel: (name) => `Spelare: ${name}`,
    anonymousPlayer: 'Anonym (smeknamn i inställningar)',
    historyBtn: 'HISTORIK',
    historyTitle: 'HISTORIK',
    historyEmpty: 'Inga spelade dagar ännu.',
    historyStats: (days, average, best) => `Spelade dagar: ${days} • Medel: ${average} p • Bästa dag: ${best} p`,
    nicknameLabel: 'Smeknamn',
    nicknamePlaceholder: 'Skriv ett smeknamn',
    saveBtn: 'SPARA',
    savedMsg: 'Sparat!',
    playerIdLabel: 'Spelar-ID',
    routeStartLabel: 'START',
    routeGoalLabel: 'MÅL',
    dailyHud: (route, total, streets, maxStreets) => `RUTT ${route}/${total} • GATOR ${streets}/${maxStreets}`,
    dailyStartPrompt: (start, goal) => `Börja på ${start} och ta dig till ${goal}. Skriv en gata som korsar ${start}.`,
    dailyStepPrompt: (current, goal) => `Du är på ${current}. Skriv nästa korsande gata (mål: ${goal}).`,
    dailyUnknownMsg: (raw) => `Gatan "${raw}" finns inte på kartan.`,
    dailyNotAdjacentMsg: (name, current) => `${name} korsar inte ${current}.`,
    dailyAlreadyMsg: (name) => `Du har redan gått längs ${name}.`,
    dailyReachedMsg: (streets, optimal, score) => `FRAMME! Din rutt: ${streets} gator, kortast möjliga: ${optimal} gator → ${score} p.`,
    dailyStoppedMsg: (remaining, score) => `Rutten slutade ${remaining === 1 ? '1 gata' : `${remaining} gator`} från målet → ${score} p.`,
    dailyOutOfStepsMsg: 'Inga gator kvar.',
    dailyOptimalNote: 'Blått = en av de kortaste rutterna.',
    dailyInputPlaceholder: 'Nästa gata...',
    dailyEndBtn: 'AVSLUTA RUTT',
    dailyEndConfirm: 'SÄKER?',
    nextRouteBtn: 'NÄSTA RUTT',
    backToDailyBtn: 'DAGENS UTMANING',
    dailyHelpHint: 'Hjul: zoom • Dra: flytta • Skriv namnet på en korsande gata',
    legendStart: 'Start',
    legendGoal: 'Mål',
    legendRoute: 'Din rutt',
    legendOptimal: 'Kortaste rutt',
  },
};
