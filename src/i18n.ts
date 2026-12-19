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
  dailyAddedJoinedMsg: (name: string, remaining: number) => string;
  dailyAddedLooseMsg: (name: string) => string;
  dailyUnknownMsg: (raw: string) => string;
  dailyAlreadyMsg: (name: string) => string;
  dailyReachedMsg: (streets: number, optimal: number) => string;
  dailyStoppedMsg: (remaining: number) => string;
  dailyPenaltyMsg: (useless: number, penalty: number) => string;
  dailyScoreMsg: (score: number) => string;
  dailyCardTitle: string;
  dailyTeaser: string;
  dailyCardNew: string;
  dailyCardContinue: (done: number, total: number) => string;
  dailyCardDone: (score: number, max: number) => string;
  playDailyBtn: string;
  continueDailyBtn: string;
  viewResultsBtn: string;
  summaryBtn: string;
  summaryTitle: string;
  summaryReached: (streets: number, optimal: number) => string;
  summaryNotReached: (remaining: number) => string;
  summaryUseless: (useless: number) => string;
  summaryTotal: (score: number, max: number) => string;
  summaryNotPlayed: string;
  legendLoose: string;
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
    mode2Desc: 'Kolme reittiä kadulta toiselle. Kirjoita katuja, jotka muodostavat ketjun lähdöstä maaliin – mitä lyhyempi reitti ja vähemmän turhia katuja, sitä enemmän pisteitä. Uusi haaste joka päivä.',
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
    dailyStartPrompt: (start, goal) => `Kulje kadulta ${start} kadulle ${goal}. Kirjoita katuja, jotka muodostavat ketjun – jokainen turha katu −5 p.`,
    dailyAddedJoinedMsg: (name, remaining) => `${name} liittyy reittiisi. Maaliin vähintään ${remaining === 1 ? '1 katu' : `${remaining} katua`}.`,
    dailyAddedLooseMsg: (name) => `${name} ei (vielä) liity reittiisi.`,
    dailyUnknownMsg: (raw) => `Katua "${raw}" ei löydy kartalta.`,
    dailyAlreadyMsg: (name) => `${name} on jo reitilläsi.`,
    dailyReachedMsg: (streets, optimal) => `PERILLÄ! Reittisi: ${streets} katua, lyhin mahdollinen: ${optimal} katua.`,
    dailyStoppedMsg: (remaining) => `Reitti jäi ${remaining === 1 ? '1 kadun' : `${remaining} kadun`} päähän maalista.`,
    dailyPenaltyMsg: (useless, penalty) => `Turhia katuja ${useless} (−${penalty} p).`,
    dailyScoreMsg: (score) => `→ ${score} p.`,
    dailyCardTitle: '★ PÄIVÄN HAASTE ★',
    dailyTeaser: 'Joka päivä uusi haaste pelattavana!',
    dailyCardNew: 'PELAA ▶',
    dailyCardContinue: (done, total) => `JATKA (${done}/${total}) ▶`,
    dailyCardDone: (score, max) => `PELATTU ✓ ${score} / ${max} p`,
    playDailyBtn: 'PELAA PÄIVÄN HAASTE',
    continueDailyBtn: 'JATKA PÄIVÄN HAASTETTA',
    viewResultsBtn: 'KATSO TULOKSET',
    summaryBtn: 'YHTEENVETO',
    summaryTitle: 'PÄIVÄN HAASTE',
    summaryReached: (streets, optimal) => `Perillä: ${streets} katua (lyhin ${optimal})`,
    summaryNotReached: (remaining) => `Ei perillä: ${remaining === 1 ? '1 katu' : `${remaining} katua`} jäi puuttumaan`,
    summaryUseless: (useless) => `turhia ${useless}`,
    summaryTotal: (score, max) => `YHTEENSÄ ${score} / ${max} p`,
    summaryNotPlayed: 'Ei pelattu',
    legendLoose: 'Irrallinen / turha',
    dailyOutOfStepsMsg: 'Katuja ei ole enää jäljellä.',
    dailyOptimalNote: 'Sininen = yksi lyhimmistä reiteistä.',
    dailyInputPlaceholder: 'Seuraava katu...',
    dailyEndBtn: 'LOPETA REITTI',
    dailyEndConfirm: 'VARMASTI?',
    nextRouteBtn: 'SEURAAVA REITTI',
    backToDailyBtn: 'PÄIVÄN HAASTE',
    dailyHelpHint: 'Rulla: zoom • Raahaa: liikuta • Turha katu −5 p',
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
    mode2Desc: 'Tre rutter från en gata till en annan. Skriv gator som bildar en kedja från start till mål – ju kortare rutt och färre onödiga gator, desto fler poäng. Ny utmaning varje dag.',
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
    dailyStartPrompt: (start, goal) => `Ta dig från ${start} till ${goal}. Skriv gator som bildar en kedja – varje onödig gata −5 p.`,
    dailyAddedJoinedMsg: (name, remaining) => `${name} ansluter till din rutt. Minst ${remaining === 1 ? '1 gata' : `${remaining} gator`} kvar till målet.`,
    dailyAddedLooseMsg: (name) => `${name} ansluter inte (ännu) till din rutt.`,
    dailyUnknownMsg: (raw) => `Gatan "${raw}" finns inte på kartan.`,
    dailyAlreadyMsg: (name) => `${name} finns redan på din rutt.`,
    dailyReachedMsg: (streets, optimal) => `FRAMME! Din rutt: ${streets} gator, kortast möjliga: ${optimal} gator.`,
    dailyStoppedMsg: (remaining) => `Rutten slutade ${remaining === 1 ? '1 gata' : `${remaining} gator`} från målet.`,
    dailyPenaltyMsg: (useless, penalty) => `Onödiga gator ${useless} (−${penalty} p).`,
    dailyScoreMsg: (score) => `→ ${score} p.`,
    dailyCardTitle: '★ DAGENS UTMANING ★',
    dailyTeaser: 'Varje dag en ny utmaning att spela!',
    dailyCardNew: 'SPELA ▶',
    dailyCardContinue: (done, total) => `FORTSÄTT (${done}/${total}) ▶`,
    dailyCardDone: (score, max) => `SPELAD ✓ ${score} / ${max} p`,
    playDailyBtn: 'SPELA DAGENS UTMANING',
    continueDailyBtn: 'FORTSÄTT DAGENS UTMANING',
    viewResultsBtn: 'VISA RESULTAT',
    summaryBtn: 'SAMMANFATTNING',
    summaryTitle: 'DAGENS UTMANING',
    summaryReached: (streets, optimal) => `Framme: ${streets} gator (kortast ${optimal})`,
    summaryNotReached: (remaining) => `Inte framme: ${remaining === 1 ? '1 gata' : `${remaining} gator`} saknades`,
    summaryUseless: (useless) => `onödiga ${useless}`,
    summaryTotal: (score, max) => `TOTALT ${score} / ${max} p`,
    summaryNotPlayed: 'Inte spelad',
    legendLoose: 'Lös / onödig',
    dailyOutOfStepsMsg: 'Inga gator kvar.',
    dailyOptimalNote: 'Blått = en av de kortaste rutterna.',
    dailyInputPlaceholder: 'Nästa gata...',
    dailyEndBtn: 'AVSLUTA RUTT',
    dailyEndConfirm: 'SÄKER?',
    nextRouteBtn: 'NÄSTA RUTT',
    backToDailyBtn: 'DAGENS UTMANING',
    dailyHelpHint: 'Hjul: zoom • Dra: flytta • Onödig gata −5 p',
    legendStart: 'Start',
    legendGoal: 'Mål',
    legendRoute: 'Din rutt',
    legendOptimal: 'Kortaste rutt',
  },
};
