// Steps shared by several scenarios. This file sits in a subfolder so the harness, which
// runs every .mjs directly inside playtest/, does not treat it as a scenario.

/** Default desktop playtest viewport (1280×720) fills 480×270 at exact 8/3 zoom. */
export const DESKTOP_ZOOM = 1280 / 480;

/** Convert a base 480×270 coordinate to desktop playtest CSS pixels. */
export const px = (n) => Math.round(n * DESKTOP_ZOOM);

/** The title screen comes first: get past it to the main menu. */
export const TO_MENU = `(() => {
  if (game.scene.isActive('TitleScene')) game.scene.getScene('TitleScene').start();
  return game.scene.isActive('MainMenuScene');
})()`;

export const reachMenu = {
  name: 'reaches the main menu (past the title screen)',
  action: 'waitFor',
  expression: TO_MENU,
  timeout: 10000,
};
