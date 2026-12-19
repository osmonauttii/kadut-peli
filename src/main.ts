import './style.css';
import rawMapData from './data/turku_center.json';
import { retroAudio } from './audio';
import {
  MAX_ROUTE_SCORE,
  ROUTES_PER_DAY,
  StreetGraph,
  USELESS_PENALTY,
  evaluateRoute,
  generateDailyRoutes,
  maxTypedFor,
  scoreRoute,
  todayKey,
  type DailyRoute,
  type RouteEvaluation,
} from './daily';
import { I18N } from './i18n';
import { NICKNAME_MAX, store, type RouteRecord } from './storage';
import type { Lang, StreetFeature, TurkuMapData } from './types';

const mapData = rawMapData as TurkuMapData;
const SVG_NS = 'http://www.w3.org/2000/svg';

type AreaMode = 'all' | 'taa_pual' | 'tois_pual' | 'single';
type MenuPage = 'home' | 'modes' | 'lang' | 'settings' | 'sources' | 'history' | 'summary';
type GameMode = 'quiz' | 'daily';
type Tone = '' | 'ok' | 'err';

const DAILY_CLASSES = ['route-start', 'route-goal', 'route-step', 'route-loose', 'route-current', 'route-optimal'];

function formatDayKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return `${d}.${m}.${y}`;
}

const TAA_PUAL = new Set(['I', 'II', 'III', 'IV']);
const TOIS_PUAL = new Set(['VI', 'VII', 'VIII']);
const ALL_DISTRICTS = ['I', 'II', 'III', 'IV', 'VI', 'VII', 'VIII'];
/** Wrong guesses allowed per street before its name is revealed. */
const MAX_GUESSES = 3;

interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

class KadutGame {
  private lang: Lang = store.data.settings.lang;
  private gameMode: GameMode = 'quiz';
  private areaMode: AreaMode = 'taa_pual';
  private singleDistrict = 'VI';
  private menuPage: MenuPage = 'home';
  private menuOpen = true;
  private dropdownOpen = false;

  private activeStreetIds = new Set<number>();
  private solvedIds = new Set<number>();
  private wrongAttemptIds = new Set<number>();
  /** Streets whose name was revealed (guesses used up or revealed on purpose): no point. */
  private missedIds = new Set<number>();
  private guessesLeft = new Map<number, number>();
  private revealedLetters = new Map<number, boolean[]>();
  private selectedId: number | null = null;
  private hoveredId: number | null = null;
  private revealed = false;

  private streetById = new Map<number, StreetFeature>();
  private groupById = new Map<number, SVGGElement>();

  // Daily challenge
  private graph = new StreetGraph();
  /** Normalised Finnish and Swedish names → street id. */
  private nameIndex = new Map<string, number>();
  private dailyKey = '';
  private dailyRoutes: DailyRoute[] = [];
  /** Day and route being played; the day stays fixed even if midnight passes. */
  private activeDayKey = '';
  private activeRouteIdx = 0;
  private dailyPrompt: { text: (t: (typeof I18N)[Lang]) => string; tone: Tone } | null = null;
  private endRouteArmed = false;
  private endRouteTimer: number | undefined;

  private viewBox: ViewBox;
  private initialViewBox: ViewBox;

  // Pointer pan/zoom state
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStart: { x: number; y: number; vbX: number; vbY: number } | null = null;
  private didDrag = false;
  private lastPinchDist: number | null = null;

  // DOM elements
  private svg!: SVGSVGElement;
  private stage!: HTMLDivElement;
  private scoreEl!: HTMLSpanElement;
  private tooltipEl!: HTMLDivElement;
  private promptEl!: HTMLDivElement;
  private inputEl!: HTMLInputElement;
  private submitBtn!: HTMLButtonElement;
  private revealBtn!: HTMLButtonElement;
  private soundBtn!: HTMLButtonElement;
  private giveUpBtn!: HTMLButtonElement;
  private newGameBtn!: HTMLButtonElement;
  private mainMenuBtn!: HTMLButtonElement;
  private dropdownBtn!: HTMLButtonElement;
  private dropdownPanel!: HTMLDivElement;
  private titleEl!: HTMLHeadingElement;
  private subtitleEl!: HTMLSpanElement;
  private resetBtn!: HTMLButtonElement;
  private legendEls: Record<string, HTMLSpanElement> = {};
  private hintEl!: HTMLSpanElement;
  private letterHintEl!: HTMLSpanElement;
  private menuScreenEl!: HTMLDivElement;
  private menuCardEl!: HTMLDivElement;
  private clipPathEl!: SVGClipPathElement;
  private playAreaBgEl!: SVGGElement;
  private distLayerEl!: SVGGElement;
  private routeMarkersEl!: SVGGElement;
  private routePillEl!: HTMLDivElement;
  private nextBtn!: HTMLButtonElement;
  private legendQuizEl!: HTMLSpanElement;
  private legendDailyEl!: HTMLSpanElement;

  constructor(root: HTMLElement) {
    for (const s of mapData.streets) {
      this.streetById.set(s.id, s);
      this.nameIndex.set(this.normalizeName(s.fi), s.id);
      this.nameIndex.set(this.normalizeName(s.sv), s.id);
    }
    retroAudio.enabled = store.data.settings.sound;
    this.initialViewBox = {
      x: 0,
      y: 0,
      w: mapData.bounds.width,
      h: mapData.bounds.height,
    };
    this.viewBox = { ...this.initialViewBox };

    this.buildDOM(root);
    this.renderMapLayers();
    this.bindEvents();
    this.applyAreaFilter();
    this.updateTexts();
    this.updateScore();
    this.renderMenu();
    retroAudio.startMusic('title');
  }

  private buildDOM(root: HTMLElement): void {
    root.innerHTML = `
      <header class="topbar">
        <div class="brand">
          <h1 id="title"></h1>
          <span class="subtitle" id="subtitle"></span>
        </div>
        <div class="hud-controls">
          <span class="score-box" id="score"></span>
          <div class="menu-dropdown" id="menu-dropdown">
            <button type="button" class="btn" id="ingame-menu-btn" aria-expanded="false"></button>
            <div class="dropdown-panel" id="dropdown-panel" hidden>
              <button type="button" class="btn" id="sound-btn"></button>
              <button type="button" class="btn danger" id="giveup-btn"></button>
              <button type="button" class="btn" id="newgame-btn"></button>
              <button type="button" class="btn" id="mainmenu-btn"></button>
            </div>
          </div>
        </div>
      </header>
      <div class="menu-screen" id="menu-screen">
        <div class="menu-card" id="menu-card"></div>
      </div>
      <main class="stage" id="stage">
        <svg id="map" viewBox="0 0 ${mapData.bounds.width} ${mapData.bounds.height}" preserveAspectRatio="xMidYMid meet"></svg>
        <div class="map-hud-tl">
          <div class="route-pill" id="route-pill" hidden></div>
          <div class="tooltip-pill" id="tooltip" hidden></div>
        </div>
        <div class="map-zoom">
          <button type="button" class="btn" id="zoom-in">+</button>
          <button type="button" class="btn" id="zoom-out">−</button>
          <button type="button" class="btn" id="zoom-reset"></button>
        </div>
        <div class="legend">
          <span class="legend-set" id="legend-quiz">
            <span class="legend-item"><span class="swatch unsolved"></span><span id="leg-unsolved"></span></span>
            <span class="legend-item"><span class="swatch selected"></span><span id="leg-selected"></span></span>
            <span class="legend-item"><span class="swatch solved"></span><span id="leg-solved"></span></span>
            <span class="legend-item"><span class="swatch assisted"></span><span id="leg-assisted"></span></span>
            <span class="legend-item"><span class="swatch missed"></span><span id="leg-missed"></span></span>
          </span>
          <span class="legend-set" id="legend-daily" hidden>
            <span class="legend-item"><span class="swatch route-start"></span><span id="leg-start"></span></span>
            <span class="legend-item"><span class="swatch route-goal"></span><span id="leg-goal"></span></span>
            <span class="legend-item"><span class="swatch route-step"></span><span id="leg-route"></span></span>
            <span class="legend-item"><span class="swatch route-loose"></span><span id="leg-loose"></span></span>
            <span class="legend-item"><span class="swatch route-optimal"></span><span id="leg-optimal"></span></span>
          </span>
        </div>
      </main>
      <footer class="guessbar">
        <div class="prompt-text" id="prompt"></div>
        <span class="letter-hint" id="letter-hint" hidden></span>
        <form class="guess-form" id="guess-form">
          <input class="guess-input" id="guess-input" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" disabled />
          <button class="btn" id="submit-btn" type="submit" data-nosound disabled></button>
          <button class="btn danger" id="reveal-btn" type="button" data-nosound disabled></button>
          <button class="btn active" id="next-btn" type="button" hidden></button>
        </form>
        <span class="hint-right" id="hint-right"></span>
      </footer>
    `;

    this.svg = root.querySelector('#map')!;
    this.stage = root.querySelector('#stage')!;
    this.scoreEl = root.querySelector('#score')!;
    this.tooltipEl = root.querySelector('#tooltip')!;
    this.promptEl = root.querySelector('#prompt')!;
    this.inputEl = root.querySelector('#guess-input')!;
    this.submitBtn = root.querySelector('#submit-btn')!;
    this.revealBtn = root.querySelector('#reveal-btn')!;
    this.soundBtn = root.querySelector('#sound-btn')!;
    this.giveUpBtn = root.querySelector('#giveup-btn')!;
    this.newGameBtn = root.querySelector('#newgame-btn')!;
    this.mainMenuBtn = root.querySelector('#mainmenu-btn')!;
    this.dropdownBtn = root.querySelector('#ingame-menu-btn')!;
    this.dropdownPanel = root.querySelector('#dropdown-panel')!;
    this.titleEl = root.querySelector('#title')!;
    this.subtitleEl = root.querySelector('#subtitle')!;
    this.resetBtn = root.querySelector('#zoom-reset')!;
    this.hintEl = root.querySelector('#hint-right')!;
    this.letterHintEl = root.querySelector('#letter-hint')!;
    this.menuScreenEl = root.querySelector('#menu-screen')!;
    this.menuCardEl = root.querySelector('#menu-card')!;
    this.routePillEl = root.querySelector('#route-pill')!;
    this.nextBtn = root.querySelector('#next-btn')!;
    this.legendQuizEl = root.querySelector('#legend-quiz')!;
    this.legendDailyEl = root.querySelector('#legend-daily')!;
    this.legendEls = {
      unsolved: root.querySelector('#leg-unsolved')!,
      selected: root.querySelector('#leg-selected')!,
      solved: root.querySelector('#leg-solved')!,
      assisted: root.querySelector('#leg-assisted')!,
      missed: root.querySelector('#leg-missed')!,
      start: root.querySelector('#leg-start')!,
      goal: root.querySelector('#leg-goal')!,
      route: root.querySelector('#leg-route')!,
      optimal: root.querySelector('#leg-optimal')!,
      loose: root.querySelector('#leg-loose')!,
    };
  }

  private renderMapLayers(): void {
    const createPath = (d: string, cls: string): SVGPathElement => {
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', cls);
      return p;
    };

    const defs = document.createElementNS(SVG_NS, 'defs');
    this.clipPathEl = document.createElementNS(SVG_NS, 'clipPath');
    this.clipPathEl.setAttribute('id', 'play-area-clip');
    this.playAreaBgEl = document.createElementNS(SVG_NS, 'g');
    defs.appendChild(this.clipPathEl);

    const clippedLayer = document.createElementNS(SVG_NS, 'g');
    clippedLayer.setAttribute('clip-path', 'url(#play-area-clip)');

    const parksG = document.createElementNS(SVG_NS, 'g');
    for (const pk of mapData.parks) {
      parksG.appendChild(createPath(pk.d, `park-poly park-lvl-${pk.lvl}`));
    }

    const waterG = document.createElementNS(SVG_NS, 'g');
    for (const d of mapData.water) {
      waterG.appendChild(createPath(d, 'water-poly'));
    }

    const bldgG = document.createElementNS(SVG_NS, 'g');
    for (const d of mapData.buildings) {
      bldgG.appendChild(createPath(d, 'building-poly'));
    }

    clippedLayer.append(parksG, waterG, bldgG);

    this.distLayerEl = document.createElementNS(SVG_NS, 'g');

    const streetsG = document.createElementNS(SVG_NS, 'g');
    for (const s of mapData.streets) {
      const g = document.createElementNS(SVG_NS, 'g');
      g.dataset.id = String(s.id);

      if (s.kind === 'bridge') {
        g.setAttribute('class', 'street-group bridge');
        // The halo is only shown when a daily route uses the bridge.
        for (const cls of ['street-halo', 'street-line']) {
          for (const d of s.paths) g.appendChild(createPath(d, cls));
        }
        this.groupById.set(s.id, g);
        streetsG.appendChild(g);
        continue;
      }

      g.setAttribute('class', 'street-group');
      // Layer by layer, so that no halo of one piece covers the line of another.
      for (const cls of ['street-halo', 'street-line', 'street-hit']) {
        for (const d of s.paths) g.appendChild(createPath(d, cls));
      }

      g.addEventListener('pointerenter', () => {
        this.hoveredId = s.id;
        this.updateTooltip();
      });
      g.addEventListener('pointerleave', () => {
        if (this.hoveredId === s.id) {
          this.hoveredId = null;
          this.updateTooltip();
        }
      });
      g.addEventListener('click', (e) => {
        if (this.didDrag) return;
        e.stopPropagation();
        this.selectStreet(s.id);
      });

      this.groupById.set(s.id, g);
      streetsG.appendChild(g);
    }

    this.routeMarkersEl = document.createElementNS(SVG_NS, 'g');
    this.routeMarkersEl.setAttribute('class', 'route-markers');
    this.svg.append(defs, this.playAreaBgEl, clippedLayer, this.distLayerEl, this.routeMarkersEl);
    clippedLayer.appendChild(streetsG);
  }

  private bindEvents(): void {
    const unlockAudio = () => retroAudio.unlock();
    window.addEventListener('pointerdown', unlockAudio, { passive: true });
    window.addEventListener('keydown', unlockAudio, { passive: true });

    // One click sound for every button; buttons with their own sound opt out with data-nosound
    document.addEventListener(
      'click',
      (e) => {
        const btn = (e.target as HTMLElement).closest('button');
        if (btn && !btn.disabled && !btn.hasAttribute('data-nosound')) retroAudio.playClick();
      },
      true
    );

    this.revealBtn.addEventListener('click', () => {
      if (this.gameMode === 'daily') {
        this.onEndRouteClick();
        return;
      }
      if (this.selectedId !== null) this.revealStreet(this.selectedId);
    });
    this.nextBtn.addEventListener('click', () => this.onNextRouteClick());
    this.dropdownBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setDropdownOpen(!this.dropdownOpen);
    });

    window.addEventListener('click', (e) => {
      if (this.dropdownOpen && !(e.target as HTMLElement).closest('#menu-dropdown')) {
        this.setDropdownOpen(false);
      }
    });

    this.soundBtn.addEventListener('click', () => {
      retroAudio.enabled = !retroAudio.enabled;
      store.setSound(retroAudio.enabled);
      if (retroAudio.enabled) retroAudio.playClick();
      retroAudio.syncMusic();
      this.updateTexts();
    });

    this.giveUpBtn.addEventListener('click', () => {
      this.setDropdownOpen(false);
      this.giveUp();
    });
    this.newGameBtn.addEventListener('click', () => {
      this.setDropdownOpen(false);
      this.resetGame();
    });
    this.mainMenuBtn.addEventListener('click', () => {
      this.setDropdownOpen(false);
      this.openMenu('home');
    });

    this.stage.querySelector('#zoom-in')!.addEventListener('click', () => this.zoomAtCenter(0.75));
    this.stage.querySelector('#zoom-out')!.addEventListener('click', () => this.zoomAtCenter(1.33));
    this.resetBtn.addEventListener('click', () => {
      this.viewBox = { ...this.initialViewBox };
      this.applyViewBox();
    });

    document.getElementById('guess-form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.gameMode === 'daily') this.submitDailyStep();
      else this.submitGuess();
    });

    // Wheel zoom toward cursor
    this.stage.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 0.85 : 1.18;
        this.zoomAtClientPoint(e.clientX, e.clientY, factor);
      },
      { passive: false }
    );

    // Pointer pan & pinch-zoom
    this.stage.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 1) {
        this.dragStart = {
          x: e.clientX,
          y: e.clientY,
          vbX: this.viewBox.x,
          vbY: this.viewBox.y,
        };
        this.didDrag = false;
      } else if (this.activePointers.size === 2) {
        this.dragStart = null;
        this.lastPinchDist = this.getPinchDistance();
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size === 2 && this.lastPinchDist !== null) {
        const newDist = this.getPinchDistance();
        if (newDist > 0) {
          const factor = this.lastPinchDist / newDist;
          const pts = Array.from(this.activePointers.values());
          const cx = (pts[0].x + pts[1].x) / 2;
          const cy = (pts[0].y + pts[1].y) / 2;
          this.zoomAtClientPoint(cx, cy, factor);
          this.lastPinchDist = newDist;
          this.didDrag = true;
        }
        return;
      }

      if (this.dragStart && this.activePointers.size === 1) {
        const dxPx = e.clientX - this.dragStart.x;
        const dyPx = e.clientY - this.dragStart.y;
        if (Math.hypot(dxPx, dyPx) > 4) {
          this.didDrag = true;
          this.stage.classList.add('dragging');
        }
        if (this.didDrag) {
          const rect = this.svg.getBoundingClientRect();
          const scale = Math.max(this.viewBox.w / rect.width, this.viewBox.h / rect.height);
          this.viewBox.x = this.dragStart.vbX - dxPx * scale;
          this.viewBox.y = this.dragStart.vbY - dyPx * scale;
          this.applyViewBox();
        }
      }
    });

    const endPointer = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) {
        this.lastPinchDist = null;
      }
      if (this.activePointers.size === 0) {
        this.dragStart = null;
        this.stage.classList.remove('dragging');
        setTimeout(() => {
          this.didDrag = false;
        }, 0);
      }
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);
  }

  private getPinchDistance(): number {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  private applyViewBox(): void {
    const { x, y, w, h } = this.viewBox;
    this.svg.setAttribute('viewBox', `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)}`);
  }

  private zoomAtCenter(factor: number): void {
    const rect = this.svg.getBoundingClientRect();
    this.zoomAtClientPoint(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
  }

  private zoomAtClientPoint(clientX: number, clientY: number, factor: number): void {
    const rect = this.svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const minW = this.initialViewBox.w * 0.08;
    const maxW = this.initialViewBox.w * 1.4;
    const newW = Math.min(maxW, Math.max(minW, this.viewBox.w * factor));
    const actualFactor = newW / this.viewBox.w;
    const newH = this.viewBox.h * actualFactor;

    // Convert client point to SVG coords respecting xMidYMid meet
    const scale = Math.min(rect.width / this.viewBox.w, rect.height / this.viewBox.h);
    const renderedW = this.viewBox.w * scale;
    const renderedH = this.viewBox.h * scale;
    const offsetX = rect.left + (rect.width - renderedW) / 2;
    const offsetY = rect.top + (rect.height - renderedH) / 2;

    const relX = (clientX - offsetX) / renderedW;
    const relY = (clientY - offsetY) / renderedH;

    const svgX = this.viewBox.x + relX * this.viewBox.w;
    const svgY = this.viewBox.y + relY * this.viewBox.h;

    this.viewBox = {
      x: svgX - relX * newW,
      y: svgY - relY * newH,
      w: newW,
      h: newH,
    };
    this.applyViewBox();
  }

  private setDropdownOpen(open: boolean): void {
    this.dropdownOpen = open;
    this.dropdownPanel.hidden = !open;
    this.dropdownBtn.setAttribute('aria-expanded', String(open));
  }

  private setLanguage(lang: Lang): void {
    if (this.lang === lang) return;
    this.lang = lang;
    store.setLang(lang);
    this.updateTexts();
    this.updateScore();
    this.updateTooltip();
    if (this.menuOpen) this.renderMenu();
  }

  private getAllowedDistricts(): Set<string> {
    if (this.gameMode === 'daily') return new Set(ALL_DISTRICTS);
    if (this.areaMode === 'taa_pual') return TAA_PUAL;
    if (this.areaMode === 'tois_pual') return TOIS_PUAL;
    if (this.areaMode === 'single') return new Set([this.singleDistrict]);
    return new Set(ALL_DISTRICTS);
  }

  private countStreetsFor(mode: AreaMode, singleCode = this.singleDistrict): number {
    const allowed =
      mode === 'taa_pual'
        ? TAA_PUAL
        : mode === 'tois_pual'
          ? TOIS_PUAL
          : mode === 'single'
            ? new Set([singleCode])
            : new Set(ALL_DISTRICTS);
    return mapData.streets.filter((s) => s.kind !== 'bridge' && s.districts.some((d) => allowed.has(d))).length;
  }

  private applyAreaFilter(): void {
    const allowed = this.getAllowedDistricts();
    this.activeStreetIds.clear();

    for (const s of mapData.streets) {
      const g = this.groupById.get(s.id);
      if (s.districts.some((d) => allowed.has(d))) {
        if (s.kind !== 'bridge') this.activeStreetIds.add(s.id);
        g?.classList.remove('outside-area');
      } else {
        g?.classList.add('outside-area');
      }
    }

    // Rebuild clipPath, play-area background, and district borders strictly for selected districts
    this.clipPathEl.replaceChildren();
    this.playAreaBgEl.replaceChildren();
    this.distLayerEl.replaceChildren();

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const coordRe = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;

    for (const dist of mapData.districts) {
      if (!allowed.has(dist.code)) continue;
      for (const d of dist.paths) {
        const clipP = document.createElementNS(SVG_NS, 'path');
        clipP.setAttribute('d', d);
        this.clipPathEl.appendChild(clipP);

        const bgP = document.createElementNS(SVG_NS, 'path');
        bgP.setAttribute('d', d);
        bgP.setAttribute('class', 'play-area-bg');
        this.playAreaBgEl.appendChild(bgP);

        const borderP = document.createElementNS(SVG_NS, 'path');
        borderP.setAttribute('d', d);
        borderP.setAttribute('class', 'district-poly');
        this.distLayerEl.appendChild(borderP);

        let match: RegExpExecArray | null;
        while ((match = coordRe.exec(d)) !== null) {
          const x = parseFloat(match[1]);
          const y = parseFloat(match[2]);
          if (x < minX) minX = x;
          if (y < minY) minY = y;
          if (x > maxX) maxX = x;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (this.gameMode === 'daily' || this.areaMode === 'all' || !Number.isFinite(minX)) {
      this.initialViewBox = { x: 0, y: 0, w: mapData.bounds.width, h: mapData.bounds.height };
    } else {
      const pad = 42;
      const w = Math.max(220, maxX - minX + pad * 2);
      const h = Math.max(180, maxY - minY + pad * 2);
      this.initialViewBox = { x: minX - pad, y: minY - pad, w, h };
    }
    this.viewBox = { ...this.initialViewBox };
    this.applyViewBox();
  }

  private openMenu(page: MenuPage): void {
    this.menuPage = page;
    this.menuOpen = true;
    this.menuScreenEl.hidden = false;
    retroAudio.startMusic('title');
    this.renderMenu();
  }

  private startGameFromMenu(): void {
    this.menuOpen = false;
    this.menuScreenEl.hidden = true;
    retroAudio.startMusic('game');
    this.setGameMode('quiz');
    this.applyAreaFilter();
    this.resetGame();
  }

  private renderMenu(): void {
    const t = I18N[this.lang];
    const card = this.menuCardEl;

    if (this.menuPage === 'home') {
      card.innerHTML = `
        <div class="menu-header">
          <h2>${t.title}</h2>
          <span class="menu-sub">${t.subtitle}</span>
        </div>
        ${this.renderDailyCard()}
        <div class="menu-stack">
          <button type="button" class="btn menu-btn active" data-nav="modes">▶ ${t.menuPlay}</button>
          <button type="button" class="btn menu-btn" data-nav="lang">🌐 ${t.menuLang}</button>
          <button type="button" class="btn menu-btn" data-nav="settings">⚙ ${t.menuSettings}</button>
          <button type="button" class="btn menu-btn" data-nav="sources">ℹ ${t.menuSources}</button>
        </div>
      `;
      card.querySelectorAll<HTMLButtonElement>('[data-nav]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.menuPage = btn.dataset.nav as MenuPage;
          this.renderMenu();
        });
      });
      this.bindDailyLinks(card);
      return;
    }

    if (this.menuPage === 'modes') {
      const activeCount = this.countStreetsFor(this.areaMode, this.singleDistrict);
      const taaCount = this.countStreetsFor('taa_pual');
      const toisCount = this.countStreetsFor('tois_pual');
      const distBtns = ALL_DISTRICTS.map(
        (d) =>
          `<button type="button" class="btn ${this.areaMode === 'single' && this.singleDistrict === d ? 'active' : ''}" data-dist="${d}">${d}</button>`
      ).join('');
      card.innerHTML = `
        <div class="menu-header">
          <h2>${t.chooseModeTitle}</h2>
          <button type="button" class="btn" data-back>${t.backBtn}</button>
        </div>
        <div class="mode-grid">
          <div class="mode-box">
            <div class="mode-title">
              <span>${t.mode1Title}</span>
              <span>${t.streetsCountLabel(activeCount)}</span>
            </div>
            <div class="mode-desc">${t.mode1Desc}</div>
            <div class="mode-desc"><strong>${t.areaLabel}</strong></div>
            <div class="primary-area-grid">
              <button type="button" class="btn primary-area-btn ${this.areaMode === 'taa_pual' ? 'active' : ''}" data-area="taa_pual">
                <span>${t.areaTaaPual}</span>
                <span class="primary-area-sub">${t.streetsCountLabel(taaCount)}</span>
              </button>
              <button type="button" class="btn primary-area-btn ${this.areaMode === 'tois_pual' ? 'active' : ''}" data-area="tois_pual">
                <span>${t.areaToisPual}</span>
                <span class="primary-area-sub">${t.streetsCountLabel(toisCount)}</span>
              </button>
            </div>
            <div class="mode-desc"><strong>${t.subAreaLabel}</strong></div>
            <div class="area-pills">
              <button type="button" class="btn ${this.areaMode === 'all' ? 'active' : ''}" data-area="all">${t.areaAll}</button>
              <button type="button" class="btn ${this.areaMode === 'single' ? 'active' : ''}" data-area="single">${t.areaSingle}</button>
            </div>
            ${this.areaMode === 'single' ? `<div class="district-pills">${distBtns}</div>` : ''}
            <button type="button" class="btn active" id="start-mode1">${t.startGameBtn}</button>
          </div>
          ${this.renderDailyBox()}
          <div class="mode-box locked">
            <div class="mode-title"><span>🔒 ${t.lockedTitle}</span><span>${t.comingSoon}</span></div>
          </div>
          <div class="mode-box locked">
            <div class="mode-title"><span>🔒 ${t.lockedTitle}</span><span>${t.comingSoon}</span></div>
          </div>
        </div>
      `;
      card.querySelector('[data-back]')!.addEventListener('click', () => {
        this.menuPage = 'home';
        this.renderMenu();
      });
      card.querySelectorAll<HTMLButtonElement>('[data-area]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.areaMode = btn.dataset.area as AreaMode;
          this.renderMenu();
        });
      });
      card.querySelectorAll<HTMLButtonElement>('[data-dist]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.areaMode = 'single';
          this.singleDistrict = btn.dataset.dist!;
          this.renderMenu();
        });
      });
      card.querySelector('#start-mode1')!.addEventListener('click', () => {
        this.startGameFromMenu();
      });
      this.bindDailyLinks(card);
      return;
    }

    if (this.menuPage === 'summary') {
      this.renderSummaryPage();
      return;
    }

    if (this.menuPage === 'history') {
      this.renderHistoryPage();
      return;
    }

    if (this.menuPage === 'lang') {
      card.innerHTML = `
        <div class="menu-header">
          <h2>${t.langScreenTitle}</h2>
          <button type="button" class="btn" data-back>${t.backBtn}</button>
        </div>
        <div class="menu-stack">
          <button type="button" class="btn menu-btn ${this.lang === 'fi' ? 'active' : ''}" data-setlang="fi">${t.langFi}</button>
          <button type="button" class="btn menu-btn ${this.lang === 'sv' ? 'active' : ''}" data-setlang="sv">${t.langSv}</button>
        </div>
      `;
      card.querySelector('[data-back]')!.addEventListener('click', () => {
        this.menuPage = 'home';
        this.renderMenu();
      });
      card.querySelectorAll<HTMLButtonElement>('[data-setlang]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.setLanguage(btn.dataset.setlang as Lang);
        });
      });
      return;
    }

    if (this.menuPage === 'settings') {
      card.innerHTML = `
        <div class="menu-header">
          <h2>${t.settingsScreenTitle}</h2>
          <button type="button" class="btn" data-back>${t.backBtn}</button>
        </div>
        <div class="setting-row">
          <span>${t.soundSettingLabel}</span>
          <button type="button" class="btn ${retroAudio.enabled ? 'active' : ''}" id="toggle-sound-menu">${retroAudio.enabled ? t.soundOn : t.soundOff}</button>
        </div>
        <form class="setting-row nickname-row" id="nickname-form">
          <label for="nickname-input">${t.nicknameLabel}</label>
          <span class="nickname-controls">
            <input class="guess-input" id="nickname-input" type="text" maxlength="${NICKNAME_MAX}" autocomplete="off" spellcheck="false" placeholder="${t.nicknamePlaceholder}" />
            <button type="submit" class="btn">${t.saveBtn}</button>
          </span>
        </form>
        <div class="setting-row setting-note">
          <span>${t.playerIdLabel}</span>
          <span class="player-id">${store.data.player.id.slice(0, 8)}</span>
        </div>
      `;
      const nickInput = card.querySelector<HTMLInputElement>('#nickname-input')!;
      nickInput.value = store.data.player.nickname;
      card.querySelector('#nickname-form')!.addEventListener('submit', (e) => {
        e.preventDefault();
        store.setNickname(nickInput.value);
        nickInput.value = store.data.player.nickname;
        const btn = card.querySelector<HTMLButtonElement>('#nickname-form button')!;
        btn.textContent = t.savedMsg;
        setTimeout(() => (btn.textContent = t.saveBtn), 1200);
      });
      card.querySelector('[data-back]')!.addEventListener('click', () => {
        this.menuPage = 'home';
        this.renderMenu();
      });
      card.querySelector('#toggle-sound-menu')!.addEventListener('click', () => {
        retroAudio.enabled = !retroAudio.enabled;
        store.setSound(retroAudio.enabled);
        if (retroAudio.enabled) retroAudio.playClick();
        retroAudio.syncMusic();
        this.updateTexts();
        this.renderMenu();
      });
      return;
    }

    // sources
    card.innerHTML = `
      <div class="menu-header">
        <h2>${t.sourcesScreenTitle}</h2>
        <button type="button" class="btn" data-back>${t.backBtn}</button>
      </div>
      <p class="sources-text">${t.sourcesBody}</p>
    `;
    card.querySelector('[data-back]')!.addEventListener('click', () => {
      this.menuPage = 'home';
      this.renderMenu();
    });
  }

  private streetName(s: StreetFeature): string {
    return this.lang === 'fi' ? s.fi : s.sv;
  }

  private selectStreet(id: number): void {
    if (this.gameMode === 'daily') return;
    if (!this.activeStreetIds.has(id)) return;
    const s = this.streetById.get(id);
    if (!s) return;

    if (this.selectedId !== null) {
      this.groupById.get(this.selectedId)?.classList.remove('selected');
    }
    this.selectedId = id;
    this.groupById.get(id)?.classList.add('selected');
    retroAudio.playSelect();

    const t = I18N[this.lang];
    if (this.revealed || this.solvedIds.has(id) || this.missedIds.has(id)) {
      const name = this.streetName(s);
      if (this.solvedIds.has(id)) {
        this.setPrompt(t.alreadySolvedMsg(name), 'ok');
      } else {
        this.setPrompt(t.revealedStreetMsg(name), 'err');
      }
      this.inputEl.value = '';
      this.setGuessControls(false);
    } else {
      this.setPrompt(`${t.districtTag(s.district)} — ${t.promptSelected}`, '');
      this.setGuessControls(true);
      this.inputEl.value = '';
      this.inputEl.focus();
    }
    this.updateLetterHint();
    this.updateTooltip();
  }

  private normalizeName(raw: string): string {
    return raw.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fi-FI');
  }

  private submitGuess(): void {
    if (this.selectedId === null || this.revealed) return;
    const s = this.streetById.get(this.selectedId);
    if (!s || this.solvedIds.has(s.id) || this.missedIds.has(s.id)) return;

    const guess = this.normalizeName(this.inputEl.value);
    if (!guess) return;

    const target = this.normalizeName(this.streetName(s));
    const t = I18N[this.lang];

    if (guess === target) {
      this.solvedIds.add(s.id);
      const wasAssisted = this.wrongAttemptIds.has(s.id);
      const g = this.groupById.get(s.id);
      g?.classList.remove('selected');
      g?.classList.add(wasAssisted ? 'assisted' : 'solved', 'solved-flash');
      setTimeout(() => g?.classList.remove('solved-flash'), 650);

      this.selectedId = null;
      this.inputEl.value = '';
      this.setGuessControls(false);
      this.updateScore();
      this.updateLetterHint();
      this.updateTooltip();

      if (this.solvedIds.size === this.activeStreetIds.size) {
        retroAudio.playWin();
        this.setPrompt(t.winMsg(this.activeStreetIds.size), 'ok');
      } else if (this.isRoundOver()) {
        retroAudio.playCorrect();
        this.setPrompt(t.roundOverMsg(this.solvedIds.size, this.activeStreetIds.size), 'ok');
      } else {
        retroAudio.playCorrect();
        this.setPrompt(t.correctMsg(this.streetName(s)), 'ok');
      }
    } else {
      this.wrongAttemptIds.add(s.id);
      const left = (this.guessesLeft.get(s.id) ?? MAX_GUESSES) - 1;
      this.guessesLeft.set(s.id, left);
      if (left <= 0) {
        this.revealStreet(s.id);
        return;
      }
      const displayTarget = this.streetName(s);
      const mask = this.revealedLetters.get(s.id) ?? new Array(displayTarget.length).fill(false);
      const normDisplay = displayTarget.toLocaleLowerCase('fi-FI');
      for (let i = 0; i < normDisplay.length; i++) {
        if (normDisplay[i] === ' ' || normDisplay[i] === '-') {
          mask[i] = true;
        } else if (i < guess.length && guess[i] === normDisplay[i]) {
          mask[i] = true;
        }
      }
      this.revealedLetters.set(s.id, mask);
      this.updateLetterHint();

      retroAudio.playWrong();
      this.setPrompt(t.wrongMsg(left), 'err');
      this.inputEl.classList.remove('shake');
      void this.inputEl.offsetWidth;
      this.inputEl.classList.add('shake');
      this.inputEl.select();
    }
  }

  /** Show a street's name without a point: guesses used up, or the reveal button. */
  private revealStreet(id: number): void {
    const s = this.streetById.get(id);
    if (!s || this.revealed || this.solvedIds.has(id) || this.missedIds.has(id)) return;
    this.missedIds.add(id);
    const g = this.groupById.get(id);
    g?.classList.remove('selected');
    g?.classList.add('missed', 'solved-flash');
    setTimeout(() => g?.classList.remove('solved-flash'), 650);
    if (this.selectedId === id) this.selectedId = null;
    this.inputEl.value = '';
    this.setGuessControls(false);
    this.updateLetterHint();
    this.updateTooltip();
    retroAudio.playReveal();

    const t = I18N[this.lang];
    if (this.isRoundOver()) {
      this.setPrompt(t.roundOverMsg(this.solvedIds.size, this.activeStreetIds.size), 'err');
    } else {
      this.setPrompt(t.revealedStreetMsg(this.streetName(s)), 'err');
    }
  }

  /** Every street of the round has been solved or revealed. */
  private isRoundOver(): boolean {
    return this.solvedIds.size + this.missedIds.size >= this.activeStreetIds.size;
  }

  private setGuessControls(enabled: boolean): void {
    this.inputEl.disabled = !enabled;
    this.submitBtn.disabled = !enabled;
    this.revealBtn.disabled = !enabled;
  }

  private giveUp(): void {
    if (this.revealed) return;
    this.revealed = true;
    if (this.selectedId !== null) {
      this.groupById.get(this.selectedId)?.classList.remove('selected');
      this.selectedId = null;
    }
    for (const s of mapData.streets) {
      if (this.activeStreetIds.has(s.id) && !this.solvedIds.has(s.id)) {
        this.groupById.get(s.id)?.classList.add('missed');
      }
    }
    this.inputEl.value = '';
    this.setGuessControls(false);
    const t = I18N[this.lang];
    this.setPrompt(t.giveUpMsg(this.solvedIds.size, this.activeStreetIds.size), 'err');
    this.updateLetterHint();
    this.updateTooltip();
  }

  private resetGame(): void {
    this.solvedIds.clear();
    this.wrongAttemptIds.clear();
    this.missedIds.clear();
    this.guessesLeft.clear();
    this.revealedLetters.clear();
    this.selectedId = null;
    this.revealed = false;
    for (const g of this.groupById.values()) {
      g.classList.remove('selected', 'solved', 'assisted', 'solved-flash', 'missed', ...DAILY_CLASSES);
    }
    this.routeMarkersEl.replaceChildren();
    this.inputEl.value = '';
    this.setGuessControls(false);
    this.updateScore();
    this.setPrompt(I18N[this.lang].promptEmpty, '');
    this.updateLetterHint();
    this.updateTooltip();
  }

  /** Guesses left as dots (●●○) and, after a wrong guess, the letters guessed right so far. */
  private updateLetterHint(): void {
    const id = this.selectedId;
    const s = id === null ? undefined : this.streetById.get(id);
    if (id === null || !s || this.revealed || this.solvedIds.has(id) || this.missedIds.has(id)) {
      this.letterHintEl.hidden = true;
      return;
    }
    const t = I18N[this.lang];
    const left = this.guessesLeft.get(id) ?? MAX_GUESSES;
    let text = `${t.guessesLabel} ${'●'.repeat(left)}${'○'.repeat(MAX_GUESSES - left)}`;
    const mask = this.revealedLetters.get(id);
    if (mask) {
      const hintStr = Array.from(this.streetName(s))
        .map((ch, i) => (mask[i] ? ch : '_'))
        .join(' ');
      text += `  •  ${t.hintMaskLabel} ${hintStr}`;
    }
    this.letterHintEl.textContent = text;
    this.letterHintEl.hidden = false;
  }

  private setPrompt(text: string, tone: Tone): void {
    this.promptEl.textContent = text;
    this.promptEl.className = tone ? `prompt-text ${tone}` : 'prompt-text';
  }

  private updateScore(): void {
    if (this.gameMode === 'daily') {
      this.updateDailyHud();
      return;
    }
    const t = I18N[this.lang];
    this.scoreEl.textContent = `${t.scoreLabel}: ${this.solvedIds.size} / ${this.activeStreetIds.size}`;
  }

  private updateTooltip(): void {
    const id = this.hoveredId ?? this.selectedId;
    if (id === null) {
      this.tooltipEl.hidden = true;
      return;
    }
    const s = this.streetById.get(id);
    if (!s) {
      this.tooltipEl.hidden = true;
      return;
    }
    const t = I18N[this.lang];
    const dist = t.districtTag(s.district);
    if (this.gameMode === 'daily') {
      this.tooltipEl.textContent = this.isKnownInDaily(id) ? `${dist} • ${this.streetName(s)}` : `${dist} • ${t.unsolvedLabel}`;
      this.tooltipEl.hidden = false;
      return;
    }
    if (this.solvedIds.has(id) || this.missedIds.has(id) || this.revealed) {
      this.tooltipEl.textContent = `${dist} • ${this.streetName(s)}`;
    } else {
      this.tooltipEl.textContent = `${dist} • ${t.unsolvedLabel}`;
    }
    this.tooltipEl.hidden = false;
  }

  private updateTexts(): void {
    const t = I18N[this.lang];
    this.titleEl.textContent = t.title;
    this.subtitleEl.textContent = t.subtitle;
    this.dropdownBtn.textContent = t.menuBtn;
    this.soundBtn.textContent = retroAudio.enabled ? t.soundOn : t.soundOff;
    this.giveUpBtn.textContent = t.giveUp;
    this.newGameBtn.textContent = t.newGame;
    this.mainMenuBtn.textContent = t.mainMenuBtn;
    this.resetBtn.textContent = t.resetView;
    this.inputEl.placeholder = t.inputPlaceholder;
    this.submitBtn.textContent = t.submit;
    this.revealBtn.textContent = t.revealBtn;
    this.legendEls.unsolved.textContent = t.legendUnsolved;
    this.legendEls.selected.textContent = t.legendSelected;
    this.legendEls.solved.textContent = t.legendSolved;
    this.legendEls.assisted.textContent = t.legendAssisted;
    this.legendEls.missed.textContent = t.legendMissed;
    this.legendEls.start.textContent = t.legendStart;
    this.legendEls.goal.textContent = t.legendGoal;
    this.legendEls.route.textContent = t.legendRoute;
    this.legendEls.optimal.textContent = t.legendOptimal;
    this.legendEls.loose.textContent = t.legendLoose;
    this.hintEl.textContent = this.gameMode === 'daily' ? t.dailyHelpHint : t.helpHint;

    if (this.gameMode === 'daily') {
      this.inputEl.placeholder = t.dailyInputPlaceholder;
      this.revealBtn.textContent = this.endRouteArmed ? t.dailyEndConfirm : t.dailyEndBtn;
      this.renderDailyRoute();
      return;
    }
    this.updateLetterHint();

    if (this.revealed) {
      this.setPrompt(t.giveUpMsg(this.solvedIds.size, this.activeStreetIds.size), 'err');
    } else if (this.selectedId === null) {
      this.setPrompt(t.promptEmpty, '');
    } else {
      const s = this.streetById.get(this.selectedId);
      if (s && !this.solvedIds.has(s.id) && !this.missedIds.has(s.id)) {
        this.setPrompt(`${t.districtTag(s.district)} — ${t.promptSelected}`, '');
      }
    }
  }

  // ───────────────────────── Daily challenge ─────────────────────────

  private setGameMode(mode: GameMode): void {
    this.gameMode = mode;
    const daily = mode === 'daily';
    this.stage.classList.toggle('daily-mode', daily);
    this.legendQuizEl.hidden = daily;
    this.legendDailyEl.hidden = !daily;
    this.routePillEl.hidden = !daily;
    this.giveUpBtn.hidden = daily;
    this.newGameBtn.hidden = daily;
    this.letterHintEl.hidden = true;
    this.nextBtn.hidden = true;
    this.revealBtn.hidden = false;
    this.disarmEndRoute();
    if (!daily) this.dailyPrompt = null;
  }

  /** Today's routes; drawn again when the date has changed. */
  private ensureDailyRoutes(): void {
    const key = todayKey();
    if (key === this.dailyKey) return;
    this.dailyKey = key;
    this.dailyRoutes = generateDailyRoutes(key, mapData.streets, this.graph);
  }

  private escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  private dailyMax(): number {
    return MAX_ROUTE_SCORE * this.dailyRoutes.length;
  }

  private finishedRouteCount(dayKey: string): number {
    return (store.data.daily[dayKey]?.routes ?? []).filter((r) => r?.status === 'done').length;
  }

  /** The big, slowly pulsing card at the top of the main menu. */
  private renderDailyCard(): string {
    this.ensureDailyRoutes();
    const t = I18N[this.lang];
    const key = this.dailyKey;
    const done = this.finishedRouteCount(key);
    const total = this.dailyRoutes.length;
    const started = (store.data.daily[key]?.routes ?? []).some((r) => r);
    const status =
      done >= total
        ? t.dailyCardDone(store.dayTotal(key), this.dailyMax())
        : started
          ? t.dailyCardContinue(done, total)
          : t.dailyCardNew;
    return `
      <button type="button" class="daily-card ${done >= total ? 'played' : ''}" data-daily>
        <span class="daily-card-top">
          <span class="daily-card-title">${t.dailyCardTitle}</span>
          <span class="daily-card-date">${formatDayKey(key)}</span>
        </span>
        <span class="daily-card-teaser">${t.dailyTeaser}</span>
        <span class="daily-card-bottom">
          <span class="daily-card-streak">🔥 ${t.streakLabel(store.currentStreak(key), store.bestStreak())}</span>
          <span class="daily-card-status">${status}</span>
        </span>
      </button>`;
  }

  /** The daily challenge box in the game mode list: one button, no routes shown. */
  private renderDailyBox(): string {
    this.ensureDailyRoutes();
    const t = I18N[this.lang];
    const key = this.dailyKey;
    const done = this.finishedRouteCount(key);
    const started = (store.data.daily[key]?.routes ?? []).some((r) => r);
    const label =
      done >= this.dailyRoutes.length ? t.viewResultsBtn : started ? t.continueDailyBtn : t.playDailyBtn;
    const nick = store.data.player.nickname;
    const player = nick ? this.escapeHtml(nick) : t.anonymousPlayer;
    return `
      <div class="mode-box daily-box">
        <div class="mode-title">
          <span>${t.mode2Title}</span>
          <span>${formatDayKey(key)}</span>
        </div>
        <div class="mode-desc">${t.mode2Desc}</div>
        <button type="button" class="btn active daily-play-btn" data-daily>${label}</button>
        <div class="daily-footer">
          <span>${t.dailyTotalLabel(store.dayTotal(key), this.dailyMax())}</span>
          <span>${t.streakLabel(store.currentStreak(key), store.bestStreak())}</span>
        </div>
        <div class="daily-footer">
          <span>${t.playerLabel(player)}</span>
          <button type="button" class="btn" data-nav="history">${t.historyBtn}</button>
        </div>
      </div>`;
  }

  /** Links shared by every menu page that shows the daily challenge. */
  private bindDailyLinks(card: HTMLElement): void {
    card.querySelectorAll<HTMLElement>('[data-daily]').forEach((el) => {
      el.addEventListener('click', () => this.startDaily());
    });
    card.querySelectorAll<HTMLElement>('[data-nav="history"]').forEach((el) => {
      el.addEventListener('click', () => {
        this.menuPage = 'history';
        this.renderMenu();
      });
    });
    card.querySelectorAll<HTMLButtonElement>('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => this.startDailyRoute(Number(btn.dataset.route)));
    });
  }

  /** One button for the whole day: the next unfinished route, or the summary. */
  private startDaily(): void {
    this.ensureDailyRoutes();
    this.activeDayKey = this.dailyKey;
    const next = this.nextOpenRouteIdx();
    if (next !== null) this.startDailyRoute(next);
    else this.openMenu('summary');
  }

  private renderSummaryPage(): void {
    this.ensureDailyRoutes();
    const t = I18N[this.lang];
    const card = this.menuCardEl;
    const key = this.dailyKey;
    const records = store.data.daily[key]?.routes ?? [];
    const rows = this.dailyRoutes
      .map((route, i) => {
        const rec = records[i];
        if (!rec || rec.status !== 'done') {
          return `
            <div class="summary-row">
              <span class="route-size">${i + 1}. ${t.routeSizeLabel[route.size]}</span>
              <span class="summary-detail">${t.summaryNotPlayed}</span>
              <span class="summary-score">–</span>
            </div>`;
        }
        const start = this.streetName(this.streetById.get(rec.startId)!);
        const goal = this.streetName(this.streetById.get(rec.goalId)!);
        const details: string[] = [];
        if (rec.chainLength !== undefined) {
          details.push(
            rec.reached
              ? t.summaryReached(rec.chainLength, rec.optimalSteps + 1)
              : t.summaryNotReached(rec.remaining ?? 0)
          );
          details.push(t.summaryUseless(rec.uselessCount ?? 0));
        }
        return `
          <div class="summary-row">
            <span class="route-size">${i + 1}. ${t.routeSizeLabel[route.size]}</span>
            <span class="summary-detail">
              <span>${start} → ${goal}</span>
              <span class="summary-sub">${details.join(' • ')}</span>
            </span>
            <span class="summary-score">${t.pointsLabel(rec.score)}</span>
            <button type="button" class="btn" data-route="${i}">${t.routeViewBtn}</button>
          </div>`;
      })
      .join('');
    card.innerHTML = `
      <div class="menu-header">
        <h2>${t.summaryTitle} ${formatDayKey(key)}</h2>
        <button type="button" class="btn" data-back>${t.backBtn}</button>
      </div>
      <div class="summary-list">${rows}</div>
      <div class="summary-total">${t.summaryTotal(store.dayTotal(key), this.dailyMax())}</div>
      <div class="daily-footer">
        <span>🔥 ${t.streakLabel(store.currentStreak(key), store.bestStreak())}</span>
        <button type="button" class="btn" data-nav="history">${t.historyBtn}</button>
      </div>
      <div class="daily-footer summary-teaser">${t.dailyTeaser}</div>
    `;
    card.querySelector('[data-back]')!.addEventListener('click', () => {
      this.menuPage = 'home';
      this.renderMenu();
    });
    this.bindDailyLinks(card);
  }

  private renderHistoryPage(): void {
    const t = I18N[this.lang];
    const card = this.menuCardEl;
    const days = store.playedDays();
    const totals = days.map((d) => store.dayTotal(d));
    const avg = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;
    const best = totals.length ? Math.max(...totals) : 0;
    const rows = days
      .map((d) => {
        const recs = store.data.daily[d].routes;
        const routes = recs.map((r) => (r?.status === 'done' ? t.pointsLabel(r.score) : '–')).join(' • ');
        return `<div class="history-row"><span>${formatDayKey(d)}</span><span class="history-routes">${routes}</span><strong>${store.dayTotal(d)} / ${MAX_ROUTE_SCORE * recs.length}</strong></div>`;
      })
      .join('');
    card.innerHTML = `
      <div class="menu-header">
        <h2>${t.historyTitle}</h2>
        <button type="button" class="btn" data-back>${t.backBtn}</button>
      </div>
      <div class="mode-desc">${t.streakLabel(store.currentStreak(todayKey()), store.bestStreak())}</div>
      <div class="mode-desc">${t.historyStats(days.length, avg, best)}</div>
      <div class="history-list">${rows || `<div class="mode-desc">${t.historyEmpty}</div>`}</div>
    `;
    card.querySelector('[data-back]')!.addEventListener('click', () => {
      this.menuPage = 'home';
      this.renderMenu();
    });
  }

  private startDailyRoute(idx: number): void {
    this.ensureDailyRoutes();
    const route = this.dailyRoutes[idx];
    if (!route) return;
    const day = store.day(this.dailyKey, this.dailyRoutes.length);
    if (!day.routes[idx]) {
      // Saved at once: leaving and coming back continues the same attempt.
      day.routes[idx] = {
        startId: route.startId,
        goalId: route.goalId,
        optimalSteps: route.optimalSteps,
        steps: [],
        status: 'playing',
        reached: false,
        score: 0,
      };
      store.save();
    }
    this.activeDayKey = this.dailyKey;
    this.activeRouteIdx = idx;

    this.menuOpen = false;
    this.menuScreenEl.hidden = true;
    retroAudio.startMusic('game');
    this.setGameMode('daily');
    this.resetGame();
    this.applyAreaFilter();
    this.fitViewToRoute(day.routes[idx]!);
    this.dailyPrompt = null;
    this.updateTexts();
    if (day.routes[idx]!.status === 'playing') this.inputEl.focus();
  }

  private activeRecord(): RouteRecord | null {
    return store.data.daily[this.activeDayKey]?.routes[this.activeRouteIdx] ?? null;
  }

  private evaluate(rec: RouteRecord): RouteEvaluation {
    return evaluateRoute(this.graph, rec.startId, rec.goalId, rec.steps);
  }

  private isKnownInDaily(id: number): boolean {
    const rec = this.activeRecord();
    if (!rec) return false;
    if (id === rec.startId || id === rec.goalId || rec.steps.includes(id)) return true;
    return rec.status === 'done' && this.graph.shortestPath(rec.startId, rec.goalId).includes(id);
  }

  /** Zoom so that the start, the goal and a shortest route between them fit on screen. */
  private fitViewToRoute(rec: RouteRecord): void {
    const ids = new Set([rec.startId, rec.goalId, ...this.graph.shortestPath(rec.startId, rec.goalId)]);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    const coordRe = /(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g;
    for (const id of ids) {
      for (const d of this.streetById.get(id)?.paths ?? []) {
        let m: RegExpExecArray | null;
        while ((m = coordRe.exec(d)) !== null) {
          const x = parseFloat(m[1]);
          const y = parseFloat(m[2]);
          minX = Math.min(minX, x);
          minY = Math.min(minY, y);
          maxX = Math.max(maxX, x);
          maxY = Math.max(maxY, y);
        }
      }
    }
    if (!Number.isFinite(minX)) return;
    const pad = 90;
    const w = Math.max(320, maxX - minX + pad * 2);
    const h = Math.max(260, maxY - minY + pad * 2);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    this.initialViewBox = { x: cx - w / 2, y: cy - h / 2, w, h };
    this.viewBox = { ...this.initialViewBox };
    this.applyViewBox();
  }

  /** Paint the route on the map and refresh every daily text. */
  private renderDailyRoute(): void {
    const rec = this.activeRecord();
    if (!rec) return;
    const t = I18N[this.lang];
    const done = rec.status === 'done';
    const ev = this.evaluate(rec);
    const optimal = done ? new Set(this.graph.shortestPath(rec.startId, rec.goalId)) : new Set<number>();
    // While playing, every street joined to the start is green; at the end only the route itself.
    const good = done ? new Set(ev.chain) : ev.connected;
    const last = rec.steps[rec.steps.length - 1];

    for (const [id, g] of this.groupById) {
      const typed = rec.steps.includes(id);
      g.classList.toggle('route-start', id === rec.startId);
      g.classList.toggle('route-goal', id === rec.goalId);
      g.classList.toggle('route-step', typed && good.has(id));
      g.classList.toggle('route-loose', typed && !good.has(id));
      g.classList.toggle('route-current', !done && id === last);
      g.classList.toggle('route-optimal', optimal.has(id));
    }

    this.routeMarkersEl.replaceChildren(this.makeMarker(rec.startId, 'A', 'start'), this.makeMarker(rec.goalId, 'B', 'goal'));

    const start = this.streetName(this.streetById.get(rec.startId)!);
    const goal = this.streetName(this.streetById.get(rec.goalId)!);
    this.routePillEl.innerHTML = `<span class="pill-start">A</span> ${t.routeStartLabel}: <strong>${start}</strong><br /><span class="pill-goal">B</span> ${t.routeGoalLabel}: <strong>${goal}</strong>`;
    this.updateDailyHud();

    this.setGuessControls(!done);
    this.revealBtn.hidden = done;
    this.nextBtn.hidden = !done;
    if (done) this.nextBtn.textContent = this.nextOpenRouteIdx() !== null ? t.nextRouteBtn : t.summaryBtn;

    if (this.dailyPrompt) {
      this.setPrompt(this.dailyPrompt.text(t), this.dailyPrompt.tone);
    } else if (done) {
      this.setPrompt(this.resultText(rec), rec.reached ? 'ok' : 'err');
    } else {
      this.setPrompt(t.dailyStartPrompt(start, goal), '');
    }
    this.updateTooltip();
  }

  private makeMarker(id: number, label: string, kind: 'start' | 'goal'): SVGGElement {
    const s = this.streetById.get(id)!;
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', `route-marker ${kind}`);
    g.setAttribute('transform', `translate(${s.cx} ${s.cy})`);
    const c = document.createElementNS(SVG_NS, 'circle');
    c.setAttribute('r', '11');
    const txt = document.createElementNS(SVG_NS, 'text');
    txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('dominant-baseline', 'central');
    txt.textContent = label;
    g.append(c, txt);
    return g;
  }

  private updateDailyHud(): void {
    const rec = this.activeRecord();
    if (!rec) return;
    const t = I18N[this.lang];
    const total = store.data.daily[this.activeDayKey]?.routes.length ?? ROUTES_PER_DAY;
    let text = t.dailyHud(this.activeRouteIdx + 1, total, rec.steps.length, maxTypedFor(rec.optimalSteps));
    if (rec.status === 'done') text += ` • ${t.pointsLabel(rec.score)}`;
    this.scoreEl.textContent = text;
  }

  private resultText(rec: RouteRecord): string {
    const t = I18N[this.lang];
    const ev = this.evaluate(rec);
    const parts: string[] = [];
    if (!rec.reached && rec.steps.length >= maxTypedFor(rec.optimalSteps)) parts.push(t.dailyOutOfStepsMsg);
    parts.push(rec.reached ? t.dailyReachedMsg(ev.chain.length, rec.optimalSteps + 1) : t.dailyStoppedMsg(ev.remaining));
    if (ev.useless.length) parts.push(t.dailyPenaltyMsg(ev.useless.length, ev.useless.length * USELESS_PENALTY));
    parts.push(t.dailyScoreMsg(rec.score), t.dailyOptimalNote);
    return parts.join(' ');
  }

  private setDailyPrompt(text: (t: (typeof I18N)[Lang]) => string, tone: Tone): void {
    this.dailyPrompt = { text, tone };
    this.setPrompt(text(I18N[this.lang]), tone);
  }

  private rejectDailyInput(text: (t: (typeof I18N)[Lang]) => string): void {
    retroAudio.playWrong();
    this.setDailyPrompt(text, 'err');
    this.inputEl.classList.remove('shake');
    void this.inputEl.offsetWidth;
    this.inputEl.classList.add('shake');
    this.inputEl.select();
  }

  /** Any street on the map may be typed; it is either joined to the route or loose for now. */
  private submitDailyStep(): void {
    const rec = this.activeRecord();
    if (!rec || rec.status !== 'playing') return;
    const raw = this.inputEl.value.trim();
    if (!raw) return;
    this.disarmEndRoute();

    // Names are looked up when the message is shown, in the language in use then.
    const nameOf = (sid: number) => this.streetName(this.streetById.get(sid)!);
    const id = this.nameIndex.get(this.normalizeName(raw));
    if (id === undefined) {
      this.rejectDailyInput((t) => t.dailyUnknownMsg(raw));
      return;
    }
    if (id === rec.startId || id === rec.goalId || rec.steps.includes(id)) {
      this.rejectDailyInput((t) => t.dailyAlreadyMsg(nameOf(id)));
      return;
    }

    rec.steps.push(id);
    this.inputEl.value = '';
    const g = this.groupById.get(id);
    g?.classList.add('solved-flash');
    setTimeout(() => g?.classList.remove('solved-flash'), 650);

    const ev = this.evaluate(rec);
    if (ev.reached) {
      this.finishRoute();
      return;
    }
    if (rec.steps.length >= maxTypedFor(rec.optimalSteps)) {
      this.finishRoute();
      return;
    }
    store.save();
    if (ev.connected.has(id)) {
      retroAudio.playCorrect();
      this.setDailyPrompt((t) => t.dailyAddedJoinedMsg(nameOf(id), ev.remaining), 'ok');
    } else {
      retroAudio.playSelect();
      this.setDailyPrompt((t) => t.dailyAddedLooseMsg(nameOf(id)), '');
    }
    this.renderDailyRoute();
    this.inputEl.focus();
  }

  private finishRoute(): void {
    const rec = this.activeRecord();
    if (!rec || rec.status === 'done') return;
    const ev = this.evaluate(rec);
    rec.reached = ev.reached;
    rec.score = scoreRoute(rec.optimalSteps, ev);
    rec.chainLength = ev.chain.length;
    rec.uselessCount = ev.useless.length;
    rec.remaining = ev.remaining;
    rec.status = 'done';
    store.save();
    this.disarmEndRoute();
    this.dailyPrompt = null;
    if (ev.reached) retroAudio.playWin();
    else retroAudio.playReveal();
    this.inputEl.value = '';
    this.renderDailyRoute();
  }

  /** Ending a route is final, so the button asks once more before it acts. */
  private onEndRouteClick(): void {
    const rec = this.activeRecord();
    if (!rec || rec.status !== 'playing') return;
    if (!this.endRouteArmed) {
      retroAudio.playClick();
      this.endRouteArmed = true;
      this.revealBtn.textContent = I18N[this.lang].dailyEndConfirm;
      this.endRouteTimer = window.setTimeout(() => this.disarmEndRoute(), 3000);
      return;
    }
    this.finishRoute();
  }

  private disarmEndRoute(): void {
    window.clearTimeout(this.endRouteTimer);
    this.endRouteArmed = false;
    if (this.gameMode === 'daily') this.revealBtn.textContent = I18N[this.lang].dailyEndBtn;
  }

  /** First route of the active day that is not finished yet. */
  private nextOpenRouteIdx(): number | null {
    if (this.activeDayKey !== todayKey()) return null;
    this.ensureDailyRoutes();
    const records = store.data.daily[this.activeDayKey]?.routes ?? [];
    for (let i = 0; i < this.dailyRoutes.length; i++) {
      if (records[i]?.status !== 'done') return i;
    }
    return null;
  }

  private onNextRouteClick(): void {
    const next = this.nextOpenRouteIdx();
    if (next !== null) this.startDailyRoute(next);
    else this.openMenu('summary');
  }
}

new KadutGame(document.getElementById('app')!);
