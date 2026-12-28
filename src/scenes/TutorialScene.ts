import Phaser from 'phaser';
import { audioOf, isAnySoundOn, toggleAllSound } from '../audio/sound';
import type { Mood } from '../characters';
import { LAYOUT, countPosition, slotPosition } from '../display/boardLayout';
import { BASE_HEIGHT, BASE_WIDTH, MAX_WIDTH } from '../display/integerScale';
import { syncBoardBackdrop } from '../display/mobileOverlay';
import { COLORS, CSS, PLAYER_COLOR, PLAYER_CSS } from '../display/palette';
import { setupViewport, type ViewportEdges } from '../display/viewport';
import { TEXT_SIZE, addPixelText, digits, type PixelText } from '../display/pixelText';
import { FACES_TEXTURE, faceFrame } from '../display/portrait';
import { seedSpots } from '../display/seedLayout';
import { FLYING_FRAME, SEEDS_TEXTURE, SEED_ORIGIN, SeedPiles } from '../display/seedPiles';
import { SowingHand } from '../display/sowingHand';
import { ICON_TEXT_DY, UI_ICONS_TEXTURE, UI_ICON_FRAME, UI_ICON_INDEX, addUiIcon, attachButtonIcon } from '../display/uiIcons';
import { addPanel, attachPanel, setPanelVisible } from '../display/uiPanel';
import { getInputMode, watchInputMode } from '../input/inputMode';
import { onPadAction, type PadAction } from '../input/gamepad';
import { onKeyDown } from '../input/keys';
import { BOARD_SIZE, P1_STORE, isStore, storeOf } from '../logic/board';
import { isLegalMove, legalMoves, playMove } from '../logic/rules';
import { TUTORIAL_LESSONS, isTutorialTarget, type TutorialLesson, type TutorialStage } from '../logic/tutorial';
import type { GameState, PitIndex, Player, Step } from '../logic/types';
import {
  REDUCED_MOTION,
  loadBoardStyle,
  loadFlag,
  loadSowSpeed,
  loadTouchConfirm,
  type BoardStyle,
  type SowSpeed,
} from '../settings';
import { SceneKeys, menuPageIndex, type GameSceneData, type MainMenuData } from '../types/scenes';
import { PromptBar, pGap, pPrompt, pText, type PromptPart } from '../ui/promptBar';
import { addButton, createFocusFrame, frameAround, paintButton } from '../ui/widgets';

/** Base drop duration at ×1 speed (matches GameScene). */
const BASE_DROP_MS = 120;

/** Positions (base px), kept in sync with playtest/tutorial.mjs. */
export const TUTORIAL_LAYOUT = {
  headerY: 15,
  speechY: 44,
  actionY: 229,
  hintY: 256,
  nextX: 240,
  skipRightX: 468,
  exitRightX: 444,
  soundX: 460,
  completePlayX: 182,
  completeMenuX: 334,
  completeBtnY: 182,
} as const;

interface SlotView {
  shape: Phaser.GameObjects.Arc;
  label: PixelText;
  tag?: PixelText;
}

/**
 * Interactive 5-step tutorial guided by ยายขุม (GDD §3.7, §5, Beta AC).
 *
 * Uses the real rules engine (`playMove`) and board visuals so every move behaves exactly
 * like a real game. Each stage advances only when the player plays the highlighted target pit.
 */
export class TutorialScene extends Phaser.Scene {
  state!: GameState;
  lessonIndex = 0;
  stageIndex = 0;
  stepDone = false;
  completed = false;
  busy = false;
  selectedPit: PitIndex | null = null;
  wrongAttempts = 0;
  completeFocus: 0 | 1 = 0;
  speed: SowSpeed = 1;
  reducedMotion = false;
  touchConfirm = true;
  boardStyle: BoardStyle = 'marbles';

  private slots: SlotView[] = [];
  private piles!: SeedPiles;
  private hand!: SowingHand;
  private shown: number[] = [];
  private hoverPit: PitIndex | null = null;
  private hudObjects = new Set<Phaser.GameObjects.GameObject>();
  private boardHudItems: Phaser.GameObjects.GameObject[] = [];
  private pending = new Set<() => void>();
  private skipRequested = false;
  private moveStartTime = -1;
  private nextBeatAt: number | null = null;

  private headerText!: PixelText;
  private tutorFace!: Phaser.GameObjects.Image;
  private speechPanel!: Phaser.GameObjects.NineSlice;
  private speechText!: PixelText;
  private p1Label!: PixelText;
  private exitButton!: PixelText;
  private exitIcon!: Phaser.GameObjects.Image;
  private soundButton!: Phaser.GameObjects.Image;
  private skipStepButton!: PixelText;
  private skipStepIcon!: Phaser.GameObjects.Image;
  private nextButton!: PixelText;
  private nextIcon!: Phaser.GameObjects.Image;
  private nextFocusFrame!: Phaser.GameObjects.NineSlice;
  private promptBar!: PromptBar;

  private targetMarker!: Phaser.GameObjects.Graphics;
  private markerTween: Phaser.Tweens.Tween | null = null;
  private pulseTween: Phaser.Tweens.Tween | null = null;

  private completeGroup: Phaser.GameObjects.GameObject[] = [];
  private completeButtons: PixelText[] = [];
  private completeIcons: Phaser.GameObjects.Image[] = [];
  private completeFocusFrame!: Phaser.GameObjects.NineSlice;
  private edges!: ViewportEdges;

  constructor() {
    super(SceneKeys.Tutorial);
  }

  /** Current line shown in ยายขุม's speech panel (read by playtests). */
  get speechLine(): string {
    return this.speechText.text;
  }

  get lesson(): TutorialLesson {
    return TUTORIAL_LESSONS[this.lessonIndex];
  }

  get stage(): TutorialStage | undefined {
    return this.lesson.stages[this.stageIndex];
  }

  create(): void {
    this.slots = [];
    this.hudObjects = new Set();
    this.boardHudItems = [];
    this.completeGroup = [];
    this.completeButtons = [];
    this.completeIcons = [];
    this.pending = new Set();
    this.lessonIndex = 0;
    this.stageIndex = 0;
    this.stepDone = false;
    this.completed = false;
    this.busy = false;
    this.selectedPit = null;
    this.hoverPit = null;
    this.wrongAttempts = 0;
    this.completeFocus = 0;
    this.skipRequested = false;
    this.moveStartTime = -1;
    this.nextBeatAt = null;
    this.markerTween = null;
    this.pulseTween = null;

    this.speed = loadSowSpeed(this.registry);
    this.reducedMotion = loadFlag(this.registry, REDUCED_MOTION);
    this.touchConfirm = loadTouchConfirm(this.registry) === 'double';
    this.boardStyle = loadBoardStyle(this.registry);

    this.edges = setupViewport(this, (e) => {
      this.edges = e;
      this.layoutEdgeHud();
    });
    this.drawBoard();
    syncBoardBackdrop(this.game, true);
    this.createSlots();
    this.createHud();
    this.layoutEdgeHud();
    this.createCompletionOverlay();
    this.hand = new SowingHand(this, this.boardStyle === 'hand', false);
    this.setupInput();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.pending.clear();
      this.stopTargetTweens();
      requestAnimationFrame(() => syncBoardBackdrop(this.game));
    });

    audioOf(this).ensureMusic('bgm_menu');
    this.loadLesson(0);
  }

  // ── Public API (also used by playtests) ────────────────────────────────────

  /** Load lesson `index` (0..4) with a fresh board. */
  loadLesson(index: number): void {
    this.stopTargetTweens();
    this.pending.clear();
    this.tweens.killAll();
    this.hand.hide();

    this.lessonIndex = Math.max(0, Math.min(TUTORIAL_LESSONS.length - 1, index));
    this.stageIndex = 0;
    this.stepDone = false;
    this.completed = false;
    this.busy = false;
    this.selectedPit = null;
    this.hoverPit = null;
    this.skipRequested = false;
    this.nextBeatAt = null;

    this.setCompletionVisible(false);
    this.setBoardHudVisible(true);

    this.state = this.lesson.createBoard();
    this.renderBoard(this.state);
    this.headerText.setText(`สอนเล่น · ขั้น ${this.lesson.stepNumber}/${TUTORIAL_LESSONS.length} ${this.lesson.title}`);
    this.setTutor('normal', this.stage?.prompt ?? '');
    this.refreshUi();
  }

  /** Try playing `pit`. Only accepts the current stage's target pit(s). */
  tryPit(pit: PitIndex): boolean {
    if (this.busy || this.stepDone || this.completed || this.state.phase !== 'playing') return false;
    if (!isTutorialTarget(this.lesson, this.stageIndex, pit) || !isLegalMove(this.state, pit)) {
      this.rejectPit(pit);
      return false;
    }
    void this.runMove(pit);
    return true;
  }

  /** Advance from a finished step to the next lesson (or completion screen after step 5). */
  nextStep(): void {
    if (this.busy || this.completed || !this.stepDone) return;
    audioOf(this).playUi('sfx_ui_click');
    if (this.lessonIndex + 1 < TUTORIAL_LESSONS.length) {
      this.loadLesson(this.lessonIndex + 1);
    } else {
      this.showComplete();
    }
  }

  /** Skip the current lesson without finishing it ("ข้ามขั้น"). */
  skipStep(): void {
    if (this.busy || this.completed) return;
    audioOf(this).playUi('sfx_ui_click');
    if (this.lessonIndex + 1 < TUTORIAL_LESSONS.length) {
      this.loadLesson(this.lessonIndex + 1);
    } else {
      this.showComplete();
    }
  }

  /** Open the final summary card after completing (or skipping) step 5. */
  showComplete(): void {
    this.stopTargetTweens();
    this.pending.clear();
    this.tweens.killAll();
    this.hand.hide();

    this.busy = false;
    this.stepDone = true;
    this.completed = true;
    this.selectedPit = null;
    this.completeFocus = 0;

    this.setBoardHudVisible(false);
    this.setCompletionVisible(true);
    this.refreshCompleteButtons();
    this.refreshPromptBar();
    audioOf(this).playJingle('jingle_win');
  }

  /** Jump to the end of the current sowing animation. */
  requestSkip(): void {
    if (!this.busy) return;
    this.skipRequested = true;
    this.tweens.killAll();
    this.flushPending();
  }

  /** Numbers currently displayed on screen, slot by slot. */
  displayedPits(): number[] {
    return this.slots.map((s) => Number(s.label.text));
  }

  /** Return to the main menu, focusing the "สอนเล่น" button. */
  exitToMenu(): void {
    audioOf(this).playUi('sfx_ui_back');
    const data: MainMenuData = { fromPage: menuPageIndex(SceneKeys.Tutorial) };
    this.scene.start(SceneKeys.MainMenu, data);
  }

  /** Start a short traditional game vs น้องแก้ว (AI easy), as suggested by GDD §5. */
  playEasyAi(): void {
    audioOf(this).playUi('sfx_ui_click');
    const data: GameSceneData = { mode: 'short', ruleset: 'traditional', opponent: 'easy' };
    this.scene.start(SceneKeys.Game, data);
  }

  // ── Building the screen ────────────────────────────────────────────────────

  private drawBoard(): void {
    const { board } = LAYOUT;
    this.add.image(-240, 0, 'bamboo').setOrigin(0);
    this.add.image(board.x, board.y, 'board').setOrigin(0);
    this.piles = new SeedPiles(this);
  }

  private createSlots(): void {
    for (let i = 0; i < BOARD_SIZE; i++) {
      const { x, y } = slotPosition(i);
      if (isStore(i)) {
        const owner: Player = i === P1_STORE ? 0 : 1;
        const shape = this.add.circle(x, y, LAYOUT.store.radius).setStrokeStyle(1, PLAYER_COLOR[owner]);
        const beside = countPosition(i);
        const count = this.boardStyle === 'numbers' ? { x, y } : beside;
        const label = this.number(count.x, count.y, '0', 18, CSS.cream, true);
        const tag = this.number(beside.x - 26, beside.y, owner === 0 ? 'P1' : 'P2', 11, PLAYER_CSS[owner]);
        this.slots[i] = { shape, label, tag };
        this.boardHudItems.push(label, tag);
        continue;
      }

      const shape = this.add.circle(x, y, LAYOUT.pitRadius);
      const numbers = this.boardStyle === 'numbers';
      const count = numbers ? { x, y } : countPosition(i);
      const label = this.number(count.x, count.y, '0', numbers ? 16 : TEXT_SIZE, CSS.cream, true);
      this.slots[i] = { shape, label };
      this.boardHudItems.push(label);

      const zone = this.add.zone(x, y, LAYOUT.cell.width, LAYOUT.cell.height).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.onPitPointer(i, p));
      zone.on('pointerover', (p: Phaser.Input.Pointer) => {
        if (p.wasTouch) return;
        this.hoverPit = i;
        this.refreshPitStyles();
      });
      zone.on('pointerout', () => {
        if (this.hoverPit !== i) return;
        this.hoverPit = null;
        this.refreshPitStyles();
      });
    }
  }

  private createHud(): void {
    const L = TUTORIAL_LAYOUT;

    this.tutorFace = this.add.image(8, 26, FACES_TEXTURE, faceFrame('hard', 'normal')).setOrigin(0).setDepth(15);
    this.headerText = this.label(12, L.headerY, '', TEXT_SIZE, CSS.gold, true).setOrigin(0, 0.5).setDepth(15);

    this.speechPanel = addPanel(this, 259, L.speechY, 422, 32, 'panel').setDepth(14);
    this.speechText = addPixelText(this, 56, L.speechY, '', { size: TEXT_SIZE, color: CSS.cream })
      .setOrigin(0, 0.5)
      .setDepth(15);

    this.exitButton = this.label(L.exitRightX, L.headerY, 'ออก', TEXT_SIZE, CSS.gold, true).setOrigin(1, 0.5).setDepth(15);
    this.exitIcon = addUiIcon(
      this,
      Math.round(L.exitRightX - this.exitButton.width - 3 - UI_ICON_FRAME / 2),
      L.headerY + ICON_TEXT_DY,
      'back',
    ).setDepth(15);
    for (const obj of [this.exitButton, this.exitIcon]) {
      obj.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.exitToMenu());
      this.hudObjects.add(obj);
    }

    this.soundButton = addUiIcon(this, L.soundX, L.headerY + ICON_TEXT_DY, isAnySoundOn(this) ? 'soundOn' : 'soundOff')
      .setDepth(15)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.toggleSound());
    this.hudObjects.add(this.soundButton);

    this.p1Label = this.label(12, L.actionY, 'คุณ (แถวล่าง)', TEXT_SIZE, PLAYER_CSS[0], true).setOrigin(0, 0.5).setDepth(15);

    this.nextButton = addPixelText(this, L.nextX, L.actionY, 'ขั้นถัดไป', {
      size: TEXT_SIZE,
      color: CSS.pitShadow,
      bold: true,
      padding: { x: 6, y: 0 },
      padLeft: 23,
      fixedWidth: 136,
    })
      .setDepth(16)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.nextStep());
    attachPanel(this, this.nextButton, 'active');
    this.nextIcon = attachButtonIcon(this, this.nextButton, 'play');
    this.nextFocusFrame = createFocusFrame(this).setDepth(17);
    this.hudObjects.add(this.nextButton);
    this.hudObjects.add(this.nextIcon);

    this.skipStepButton = this.label(L.skipRightX, L.actionY, 'ข้ามขั้น', TEXT_SIZE, CSS.cream, true).setOrigin(1, 0.5).setDepth(15);
    this.skipStepIcon = addUiIcon(
      this,
      Math.round(L.skipRightX - this.skipStepButton.width - 3 - UI_ICON_FRAME / 2),
      L.actionY + ICON_TEXT_DY,
      'play',
    ).setDepth(15);
    for (const obj of [this.skipStepButton, this.skipStepIcon]) {
      obj.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.skipStep());
      this.hudObjects.add(obj);
    }

    this.targetMarker = this.add.graphics().setDepth(14).setVisible(false);
    this.drawTargetChevron(this.targetMarker);

    this.boardHudItems.push(
      this.tutorFace,
      this.headerText,
      this.speechPanel,
      this.speechText,
      this.exitButton,
      this.exitIcon,
      this.soundButton,
      this.p1Label,
      this.skipStepButton,
      this.skipStepIcon,
      this.targetMarker,
    );

    this.promptBar = new PromptBar(this, BASE_WIDTH / 2, L.hintY, { color: CSS.cream, outline: CSS.textEdge, depth: 35 });
    watchInputMode(this, () => this.refreshPromptBar());
  }

  /** Align edge-anchored HUD controls and speech box width to the dynamic canvas edges. */
  private layoutEdgeHud(): void {
    const { left, right } = this.edges;
    const panelLeft = left + 48;
    const panelW = Math.max(422, right - 10 - panelLeft);
    this.tutorFace.setX(left + 8);
    this.headerText.setX(left + 12);
    this.speechPanel.setPosition(Math.round(panelLeft + panelW / 2), TUTORIAL_LAYOUT.speechY).setSize(panelW, 32);
    this.speechText.setX(panelLeft + 8);

    const exitRight = right - 36;
    this.exitButton.setX(exitRight);
    this.exitIcon.setX(Math.round(exitRight - this.exitButton.width - 3 - UI_ICON_FRAME / 2));
    this.soundButton.setX(right - 20);

    this.p1Label.setX(left + 12);
    const skipRight = right - 12;
    this.skipStepButton.setX(skipRight);
    this.skipStepIcon.setX(Math.round(skipRight - this.skipStepButton.width - 3 - UI_ICON_FRAME / 2));
  }

  private createCompletionOverlay(): void {
    const L = TUTORIAL_LAYOUT;
    const width = BASE_WIDTH;
    const height = BASE_HEIGHT;
    const dim = this.add.rectangle(width / 2, height / 2, MAX_WIDTH, height, 0x000000, 0.68).setDepth(30).setInteractive();
    const panel = addPanel(this, width / 2, 132, 356, 192, 'panel').setDepth(31);
    const face = this.add.image(width / 2, 57, FACES_TEXTURE, faceFrame('hard', 'glad')).setDepth(32);
    const title = addPixelText(this, width / 2, 99, 'เรียนจบทั้ง 5 ขั้นแล้ว!', {
      size: 16,
      color: CSS.gold,
      bold: true,
    }).setDepth(32);
    const sub1 = addPixelText(this, width / 2, 124, 'พร้อมลงสนามจริงแล้วนะหลาน', {
      size: TEXT_SIZE,
      color: CSS.cream,
    }).setDepth(32);
    const sub2 = addPixelText(this, width / 2, 144, 'ลองเริ่มจากเกมสั้นกับน้องแก้วดูก่อนไหม', {
      size: TEXT_SIZE,
      color: CSS.dim,
    }).setDepth(32);

    const playBtn = addButton(this, L.completePlayX, L.completeBtnY, 'ลองเล่นกับน้องแก้ว', {
      width: 174,
      icon: 'play',
      onClick: () => this.playEasyAi(),
      onHover: () => {
        this.completeFocus = 0;
        this.refreshCompleteButtons();
      },
    }).setDepth(32);
    const menuBtn = addButton(this, L.completeMenuX, L.completeBtnY, 'กลับเมนู', {
      width: 102,
      icon: 'back',
      onClick: () => this.exitToMenu(),
      onHover: () => {
        this.completeFocus = 1;
        this.refreshCompleteButtons();
      },
    }).setDepth(32);

    // Ensure attached plaques & icons sit on overlay depth too.
    for (const btn of [playBtn, menuBtn]) {
      const plaque = btn.getData('panel') as Phaser.GameObjects.NineSlice | undefined;
      plaque?.setDepth(31.5);
    }
    const icons = this.children.list.filter(
      (o): o is Phaser.GameObjects.Image => o instanceof Phaser.GameObjects.Image && (o.getData('inButton') === playBtn || o.getData('inButton') === menuBtn),
    );
    icons.forEach((ic) => ic.setDepth(33));

    this.completeFocusFrame = createFocusFrame(this).setDepth(34);
    this.completeButtons = [playBtn, menuBtn];
    this.completeIcons = icons;
    this.completeGroup = [dim, panel, face, title, sub1, sub2, playBtn, menuBtn, ...icons, this.completeFocusFrame];
    this.setCompletionVisible(false);
  }

  private drawTargetChevron(g: Phaser.GameObjects.Graphics): void {
    g.clear();
    // Crisp 11×7 pixel downward golden arrow with dark 1 px edge.
    g.fillStyle(COLORS.pitShadow);
    g.fillRect(-5, -3, 11, 3);
    g.fillRect(-4, 0, 9, 2);
    g.fillRect(-2, 2, 5, 2);
    g.fillRect(-1, 4, 3, 1);
    g.fillStyle(COLORS.gold);
    g.fillRect(-4, -2, 9, 2);
    g.fillRect(-3, 0, 7, 1);
    g.fillRect(-2, 1, 5, 1);
    g.fillRect(-1, 2, 3, 1);
    g.fillRect(0, 3, 1, 1);
  }

  private setupInput(): void {
    this.input.on(
      Phaser.Input.Events.POINTER_DOWN,
      (pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
        if (this.completed) return;
        if (over.some((o) => this.hudObjects.has(o))) return;
        if (this.busy) {
          if (pointer.downTime !== this.moveStartTime) this.requestSkip();
          return;
        }
        if (over.length === 0) this.clearSelection();
      },
    );

    onKeyDown(this, 'LEFT', () => this.onNav('left'));
    onKeyDown(this, 'RIGHT', () => this.onNav('right'));
    onKeyDown(this, 'ENTER', () => this.onNav('confirm'));
    onKeyDown(this, 'SPACE', () => this.onNav('confirm'));
    onKeyDown(this, 'ESC', () => this.onNav('cancel'));
    onPadAction(this, (action) => this.onNav(action));
  }

  // ── Input handling ─────────────────────────────────────────────────────────

  private onPitPointer(pit: PitIndex, pointer: Phaser.Input.Pointer): void {
    if (this.busy || this.stepDone || this.completed || this.state.phase !== 'playing') return;
    if (!isTutorialTarget(this.lesson, this.stageIndex, pit) || !isLegalMove(this.state, pit)) {
      this.rejectPit(pit);
      return;
    }
    if (pointer.wasTouch && this.touchConfirm && this.selectedPit !== pit) {
      this.select(pit);
      return;
    }
    this.moveStartTime = pointer.downTime;
    this.tryPit(pit);
  }

  private onNav(action: PadAction): void {
    if (this.completed) {
      if (action === 'left' || action === 'right') {
        this.completeFocus = this.completeFocus === 0 ? 1 : 0;
        audioOf(this).playUi('sfx_select');
        this.refreshCompleteButtons();
      } else if (action === 'confirm') {
        if (this.completeFocus === 0) this.playEasyAi();
        else this.exitToMenu();
      } else if (action === 'cancel') {
        this.exitToMenu();
      }
      return;
    }

    if (action === 'cancel') {
      if (this.selectedPit !== null && !this.busy && !this.stepDone) this.clearSelection();
      else this.exitToMenu();
      return;
    }

    if (this.busy) {
      if (action === 'confirm') this.requestSkip();
      return;
    }

    if (this.stepDone) {
      if (action === 'confirm') this.nextStep();
      return;
    }

    if (action === 'left') this.moveSelection(-1);
    else if (action === 'right') this.moveSelection(1);
    else if (action === 'confirm') this.confirmSelection();
  }

  private moveSelection(dir: 1 | -1): void {
    const legal = legalMoves(this.state).sort((a, b) => slotPosition(a).x - slotPosition(b).x);
    if (legal.length === 0) return;
    const at = this.selectedPit === null ? -1 : legal.indexOf(this.selectedPit);
    const next = at === -1 ? (dir > 0 ? 0 : legal.length - 1) : (at + dir + legal.length) % legal.length;
    this.select(legal[next]);
  }

  private confirmSelection(): void {
    if (this.selectedPit !== null) {
      this.tryPit(this.selectedPit);
      return;
    }
    const target = this.stage?.targetPits[0];
    if (target !== undefined) this.select(target);
  }

  private select(pit: PitIndex): void {
    this.selectedPit = pit;
    audioOf(this).playUi('sfx_select');
    this.refreshPitStyles();
    this.refreshPromptBar();
  }

  private clearSelection(): void {
    if (this.selectedPit === null) return;
    this.selectedPit = null;
    audioOf(this).playUi('sfx_ui_back');
    this.refreshPitStyles();
    this.refreshPromptBar();
  }

  private rejectPit(pit: PitIndex): void {
    this.wrongAttempts += 1;
    this.setTutor('normal', this.stage?.wrongHint ?? 'ลองเลือกหลุมที่ล้อมกรอบทองดูนะหลาน');
    audioOf(this).playUi('sfx_invalid');
    if (this.reducedMotion || isStore(pit)) return;
    const shape = this.slots[pit].shape;
    const x = slotPosition(pit).x;
    this.tweens.killTweensOf(shape);
    shape.setX(x);
    this.tweens.add({ targets: shape, x: x + 2, duration: 40, yoyo: true, repeat: 2, onComplete: () => shape.setX(x) });
  }

  private toggleSound(): void {
    const on = toggleAllSound(this);
    this.soundButton.setTexture(UI_ICONS_TEXTURE, UI_ICON_INDEX[on ? 'soundOn' : 'soundOff']);
  }

  // ── Playing and animating a lesson move ────────────────────────────────────

  private async runMove(pit: PitIndex): Promise<void> {
    this.busy = true;
    this.skipRequested = false;
    this.selectedPit = null;
    this.hoverPit = null;
    this.stopTargetTweens();
    this.targetMarker.setVisible(false);

    const before = this.state;
    const result = playMove(before, pit);
    this.state = result.state;
    this.refreshUi();

    await this.animate(result.steps, before);
    if (!this.sys.isActive() || this.completed) return;
    this.renderBoard(this.state);

    this.busy = false;
    if (this.stageIndex + 1 < this.lesson.stages.length) {
      this.stageIndex += 1;
      this.setTutor('glad', this.stage?.prompt ?? '');
    } else {
      this.stepDone = true;
      this.setTutor('glad', this.lesson.success);
      if (!this.reducedMotion) audioOf(this).playSfx('sfx_extra_turn');
    }
    this.refreshUi();
  }

  private async animate(steps: readonly Step[], from: GameState): Promise<void> {
    this.shown = [...from.pits];
    for (const step of steps) {
      if (this.skipRequested || !this.sys.isActive()) break;
      await this.animateStep(step);
    }
    this.hand.hide();
  }

  private async animateStep(step: Step): Promise<void> {
    if (step.kind !== 'drop') this.nextBeatAt = null;
    switch (step.kind) {
      case 'pickup':
        this.setShown(step.pit, 0);
        this.hand.take(step.player, step.pit, step.seeds);
        if (!this.reducedMotion && !this.skipRequested) audioOf(this).playSfx('sfx_pickup');
        await this.wait(this.beat());
        break;

      case 'drop':
        await this.moveHandTo(step.pit, this.beat());
        this.setShown(step.pit, step.pitSeeds, true);
        if (!this.reducedMotion && !this.skipRequested) audioOf(this).playDrop(isStore(step.pit), this.dropMs() <= 35);
        this.hand.dropped(step.handSeeds);
        if (step.handSeeds === 0 && this.boardStyle === 'hand') await this.wait(this.pauseMs(160));
        break;

      case 'relay':
        this.setShown(step.pit, 0, true);
        this.hand.take(step.player, step.pit, step.seeds);
        if (!this.reducedMotion && !this.skipRequested) audioOf(this).playSfx('sfx_pickup');
        this.setTutor('glad', `หว่านต่อ ${step.seeds} เม็ด!`);
        await this.wait(this.dropMs() * 2);
        break;

      case 'capture': {
        this.hand.hide();
        const store = storeOf(step.player);
        this.setShown(step.opposite, 0);
        this.setShown(step.pit, 0);
        if (!this.reducedMotion && !this.skipRequested) {
          audioOf(this).duckMusic(500);
          audioOf(this).playSfx('sfx_capture');
        }
        await this.flySeeds(step.opposite, store, step.toStore);
        this.setShown(store, this.shown[store] + step.toStore, true);
        this.setTutor('glad', `กินเรียบ! +${step.toStore} เม็ดเข้าเรือน`);
        await this.wait(this.pauseMs(400));
        break;
      }

      case 'extraTurn':
        if (this.state.phase !== 'playing') break;
        if (!this.reducedMotion && !this.skipRequested) audioOf(this).playSfx('sfx_extra_turn');
        this.setTutor('glad', 'เม็ดสุดท้ายลงเรือน ได้เดินอีกตา!');
        await this.wait(this.pauseMs(500));
        break;

      case 'pass':
        if (!this.reducedMotion && !this.skipRequested) audioOf(this).playSfx('sfx_pass');
        this.setTutor('glad', 'แถวบนไม่มีเม็ด จึงข้ามตา!');
        await this.wait(this.pauseMs(600));
        break;

      case 'roundEnd':
        if (!this.reducedMotion && !this.skipRequested) audioOf(this).playSfx('sfx_round_end');
        this.setTutor('glad', `จบรอบ! ${step.stores[0]} : ${step.stores[1]}`);
        await this.wait(this.pauseMs(600));
        break;

      case 'turnEnd':
        this.hand.hide();
        break;

      default:
        break;
    }
  }

  // ── UI & board rendering ───────────────────────────────────────────────────

  private renderBoard(state: GameState): void {
    this.shown = [...state.pits];
    this.slots.forEach((slot, i) => {
      slot.shape.setScale(1);
      this.showCount(i);
      this.showSeeds(i);
    });
    this.refreshPitStyles();
  }

  private setShown(index: PitIndex, seeds: number, pulse = false): void {
    this.shown[index] = seeds;
    this.showCount(index);
    this.showSeeds(index);
    if (pulse && !this.reducedMotion && !this.skipRequested) this.piles.bounce(index);
  }

  private showCount(index: PitIndex): void {
    this.slots[index].label.setText(this.shown[index]);
  }

  private showSeeds(index: PitIndex): void {
    this.piles.set(index, this.boardStyle === 'numbers' ? 0 : this.shown[index]);
  }

  private setTutor(mood: Mood, text: string): void {
    this.tutorFace.setFrame(faceFrame('hard', mood));
    this.speechText.setText(text);
  }

  private refreshUi(): void {
    const showNext = this.stepDone && !this.completed;
    const isLast = this.lessonIndex + 1 >= TUTORIAL_LESSONS.length;
    this.nextButton.setText(isLast ? 'สรุปบทเรียน' : 'ขั้นถัดไป');
    this.setNextButtonVisible(showNext);

    const showSkip = !this.stepDone && !this.completed;
    this.skipStepButton.setVisible(showSkip);
    this.skipStepIcon.setVisible(showSkip);

    this.soundButton.setTexture(UI_ICONS_TEXTURE, UI_ICON_INDEX[isAnySoundOn(this) ? 'soundOn' : 'soundOff']);
    this.refreshPitStyles();
    this.refreshTargetMarker();
    this.refreshPromptBar();
  }

  private setNextButtonVisible(visible: boolean): void {
    this.nextButton.setVisible(visible);
    setPanelVisible(this.nextButton, visible);
    this.nextIcon.setVisible(visible);
    if (visible) frameAround(this.nextFocusFrame, this.nextButton);
    else this.nextFocusFrame.setVisible(false);
  }

  private setBoardHudVisible(visible: boolean): void {
    for (const obj of this.boardHudItems) {
      if ('setVisible' in obj && typeof obj.setVisible === 'function') obj.setVisible(visible);
    }
    if (!visible) {
      this.setNextButtonVisible(false);
      this.stopTargetTweens();
    }
  }

  private setCompletionVisible(visible: boolean): void {
    for (const obj of this.completeGroup) {
      if ('setVisible' in obj && typeof obj.setVisible === 'function') obj.setVisible(visible);
    }
    for (const btn of this.completeButtons) setPanelVisible(btn, visible);
    for (const ic of this.completeIcons) ic.setVisible(visible);
  }

  private refreshCompleteButtons(): void {
    this.completeButtons.forEach((btn, i) => paintButton(btn, i === this.completeFocus));
    frameAround(this.completeFocusFrame, this.completeButtons[this.completeFocus]);
  }

  private refreshPitStyles(): void {
    const waiting = !this.busy && !this.stepDone && !this.completed && this.state.phase === 'playing';
    const targets = new Set(waiting ? (this.stage?.targetPits ?? []) : []);
    const legal = new Set(waiting ? legalMoves(this.state) : []);

    this.slots.forEach((slot, i) => {
      if (isStore(i)) return;
      const shape = slot.shape;
      if (this.selectedPit === i) {
        shape.setFillStyle(COLORS.gold, 0.32).setStrokeStyle(3, COLORS.gold);
      } else if (targets.has(i)) {
        shape.setFillStyle(COLORS.gold, this.hoverPit === i ? 0.3 : 0.2).setStrokeStyle(3, COLORS.gold);
      } else if (legal.has(i)) {
        shape.setFillStyle(COLORS.gold, this.hoverPit === i ? 0.1 : 0).setStrokeStyle(1, PLAYER_COLOR[0]);
      } else {
        shape.setFillStyle(COLORS.gold, 0).setStrokeStyle();
      }
    });
  }

  private refreshTargetMarker(): void {
    this.stopTargetTweens();
    const waiting = !this.busy && !this.stepDone && !this.completed && this.state.phase === 'playing';
    const target = waiting ? this.stage?.targetPits[0] : undefined;
    if (target === undefined) {
      this.targetMarker.setVisible(false);
      return;
    }
    const pos = slotPosition(target);
    const baseY = pos.y - LAYOUT.pitRadius - 5;
    this.targetMarker.setPosition(pos.x, baseY).setVisible(true);
    if (!this.reducedMotion) {
      this.markerTween = this.tweens.add({
        targets: this.targetMarker,
        y: baseY - 3,
        duration: 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
      this.pulseTween = this.tweens.add({
        targets: this.slots[target].shape,
        alpha: { from: 1, to: 0.55 },
        duration: 500,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
    }
  }

  private stopTargetTweens(): void {
    this.markerTween?.stop();
    this.markerTween = null;
    this.pulseTween?.stop();
    this.pulseTween = null;
    for (const slot of this.slots) slot.shape.setAlpha(1);
  }

  private refreshPromptBar(): void {
    const mode = getInputMode(this);
    const parts: PromptPart[] = [];
    if (this.completed) {
      if (mode === 'gamepad') parts.push(pPrompt('padDpadLR'), pText('เลือก'), pGap(), pPrompt('padSouth'), pText('ตกลง'), pGap(), pPrompt('padEast'), pText('กลับเมนู'));
      else if (mode === 'keyboard')
        parts.push(pPrompt('keyLeft'), pPrompt('keyRight'), pText('เลือก'), pGap(), pPrompt('keyEnter'), pText('ตกลง'), pGap(), pPrompt('keyEsc'), pText('กลับเมนู'));
      else if (mode === 'touch') parts.push(pPrompt('touchTap'), pText('แตะเลือกด้านบน'));
      else parts.push(pPrompt('mouseClick'), pText('คลิกเลือกด้านบน'));
    } else if (this.busy) {
      if (mode === 'gamepad') parts.push(pPrompt('padSouth'), pText('ข้าม'));
      else if (mode === 'keyboard') parts.push(pPrompt('keyEnter'), pText('ข้าม'));
      else if (mode === 'touch') parts.push(pPrompt('touchTap'), pText('แตะเพื่อข้าม'));
      else parts.push(pPrompt('mouseClick'), pText('คลิกเพื่อข้าม'));
    } else if (this.stepDone) {
      const nextWord = this.lessonIndex + 1 >= TUTORIAL_LESSONS.length ? 'สรุปบทเรียน' : 'ขั้นถัดไป';
      if (mode === 'gamepad') parts.push(pPrompt('padSouth'), pText(nextWord), pGap(), pPrompt('padEast'), pText('ออก'));
      else if (mode === 'keyboard') parts.push(pPrompt('keyEnter'), pText(nextWord), pGap(), pPrompt('keyEsc'), pText('ออก'));
      else if (mode === 'touch') parts.push(pPrompt('touchTap'), pText(`แตะปุ่ม "${nextWord}" เพื่อไปต่อ`));
      else parts.push(pPrompt('mouseClick'), pText(`คลิกปุ่ม "${nextWord}" เพื่อไปต่อ`));
    } else if (this.selectedPit !== null) {
      if (mode === 'gamepad') parts.push(pPrompt('padSouth'), pText('หว่าน'), pGap(), pPrompt('padEast'), pText('ยกเลิก'));
      else if (mode === 'keyboard') parts.push(pPrompt('keyEnter'), pText('หว่าน'), pGap(), pPrompt('keyEsc'), pText('ยกเลิก'));
      else if (mode === 'touch') parts.push(pPrompt('touchTap'), pText('แตะหลุมเดิมอีกครั้งเพื่อหว่าน'));
      else parts.push(pPrompt('mouseClick'), pText('คลิกหลุมเดิมเพื่อหว่าน'));
    } else {
      if (mode === 'gamepad')
        parts.push(pPrompt('padDpadLR'), pText('เลือกหลุม'), pGap(), pPrompt('padSouth'), pText('หว่าน'), pGap(), pPrompt('padEast'), pText('ออก'));
      else if (mode === 'keyboard')
        parts.push(pPrompt('keyLeft'), pPrompt('keyRight'), pText('เลือกหลุม'), pGap(), pPrompt('keyEnter'), pText('หว่าน'), pGap(), pPrompt('keyEsc'), pText('ออก'));
      else if (mode === 'touch') parts.push(pPrompt('touchTap'), pText('แตะหลุมที่ล้อมกรอบทอง'));
      else parts.push(pPrompt('mouseClick'), pText('คลิกหลุมที่ล้อมกรอบทอง'));
    }
    this.promptBar.setParts(parts);
  }

  // ── Animation helpers (matching GameScene rhythm) ──────────────────────────

  private dropMs(): number {
    if (this.reducedMotion) return 0;
    return BASE_DROP_MS / this.speed;
  }

  private beat(): number {
    const ms = this.dropMs();
    if (ms <= 0) return 0;
    const now = this.time.now;
    const onSchedule = this.nextBeatAt !== null && this.nextBeatAt >= now - ms;
    const due = (onSchedule ? (this.nextBeatAt as number) : now) + ms;
    this.nextBeatAt = due;
    return Math.max(0, due - now);
  }

  private pauseMs(ms: number): number {
    return this.reducedMotion ? 0 : ms / Math.max(this.speed, 1);
  }

  private moveHandTo(index: PitIndex, ms: number): Promise<void> {
    const p = this.hand.spot(index);
    if (ms <= 0 || this.skipRequested) {
      this.hand.body.setPosition(p.x, p.y);
      return Promise.resolve();
    }
    return this.tweenAsync({
      targets: this.hand.body,
      x: p.x,
      y: p.y,
      duration: ms,
      ease: 'Sine.InOut',
      onUpdate: (tween: Phaser.Tweens.Tween) => this.hand.travel(tween.progress),
    });
  }

  private async flySeeds(from: PitIndex, to: PitIndex, count: number, baseMs = 450): Promise<void> {
    const ms = this.pauseMs(baseMs);
    if (ms <= 0 || this.skipRequested) return;
    const a = slotPosition(from);
    const b = slotPosition(to);
    const parts =
      this.boardStyle === 'numbers'
        ? [
            this.add.circle(0, 0, 10, COLORS.seedLight).setStrokeStyle(1, COLORS.gold),
            this.number(0, 0, String(count), 11, CSS.cream),
          ]
        : seedSpots(from)
            .slice(0, count)
            .map((s) => this.add.image(s.dx, s.dy, SEEDS_TEXTURE, FLYING_FRAME + s.variant).setOrigin(SEED_ORIGIN));
    const handful = this.add.container(a.x, a.y, parts).setDepth(11);
    await this.tweenAsync({ targets: handful, x: b.x, y: b.y, duration: ms, ease: 'Quad.InOut' });
    handful.destroy();
  }

  private wait(ms: number): Promise<void> {
    if (ms <= 0 || this.skipRequested) return Promise.resolve();
    return this.track((done) => this.time.delayedCall(ms, done));
  }

  private tweenAsync(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return this.track((done) => this.tweens.add({ ...config, onComplete: done }));
  }

  private track(start: (done: () => void) => void): Promise<void> {
    return new Promise((resolve) => {
      const done = () => {
        if (this.pending.delete(done)) resolve();
      };
      this.pending.add(done);
      start(done);
    });
  }

  private flushPending(): void {
    for (const done of [...this.pending]) done();
  }

  private label(x: number, y: number, text: string, size: number, color: string, bold = false): PixelText {
    return addPixelText(this, x, y, text, { size, color, bold, outline: CSS.textEdge });
  }

  private number(x: number, y: number, text: string, size: number, color: string, bold = false): PixelText {
    return addPixelText(this, x, y, text, { ...digits(size, color, bold), outline: CSS.textEdge });
  }
}
