/**
 * Tracks the most recently used input device across scenes (GDD §3.8.1) so button prompts
 * swap live between mouse, touch, keyboard and gamepad.
 */
import type Phaser from 'phaser';

export type InputMode = 'mouse' | 'touch' | 'keyboard' | 'gamepad';

const REGISTRY_KEY = 'inputMode';

export function getInputMode(scene: Phaser.Scene): InputMode {
  const v = scene.registry.get(REGISTRY_KEY) as InputMode | undefined;
  return v === 'mouse' || v === 'touch' || v === 'keyboard' || v === 'gamepad' ? v : 'mouse';
}

export function setInputMode(scene: Phaser.Scene, mode: InputMode): void {
  if (getInputMode(scene) === mode) return;
  scene.registry.set(REGISTRY_KEY, mode);
}

/**
 * Listen for pointer, keyboard and gamepad activity in `scene` to keep `inputMode` current,
 * and call `onChange(mode)` whenever it changes. Cleans up automatically on scene shutdown.
 */
export function watchInputMode(scene: Phaser.Scene, onChange: (mode: InputMode) => void): void {
  const onPointerDown = (pointer: Phaser.Input.Pointer) => {
    setInputMode(scene, pointer.wasTouch ? 'touch' : 'mouse');
  };
  const onKeyDown = () => {
    setInputMode(scene, 'keyboard');
  };
  const onPadDown = () => {
    setInputMode(scene, 'gamepad');
  };
  const onRegistryChange = (_parent: unknown, value: InputMode) => {
    onChange(value);
  };
  const onRegistrySet = (_parent: unknown, key: string, value: InputMode) => {
    if (key === REGISTRY_KEY) onChange(value);
  };

  scene.input.on('pointerdown', onPointerDown);
  scene.input.keyboard?.on('keydown', onKeyDown);
  scene.input.gamepad?.on('down', onPadDown);
  scene.registry.events.on(`changedata-${REGISTRY_KEY}`, onRegistryChange);
  scene.registry.events.on('setdata', onRegistrySet);

  scene.events.once('shutdown', () => {
    scene.input.off('pointerdown', onPointerDown);
    scene.input.keyboard?.off('keydown', onKeyDown);
    scene.input.gamepad?.off('down', onPadDown);
    scene.registry.events.off(`changedata-${REGISTRY_KEY}`, onRegistryChange);
    scene.registry.events.off('setdata', onRegistrySet);
  });
}
