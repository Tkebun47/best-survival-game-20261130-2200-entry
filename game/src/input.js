// Pulau Senja — keyboard and mouse input, translated into one plain object
// the game loop reads: held directions plus edge-triggered actions.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    // Edge-triggered actions, consumed by the loop once set.
    gatherPressed: false,
    attackPressed: false,
    buildCampfirePressed: false,
    buildShelterPressed: false,
    craftTorchPressed: false,
    placeTrapPressed: false,
    cookPressed: false,
    eatPressed: false,
    sleepPressed: false,
    confirmPressed: false,
    mutePressed: false,
    // Mouse position in canvas pixels, and the last click (world space is
    // resolved by the loop, which owns the camera).
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    clickX: 0,
    clickY: 0,
  };

  function refreshDirections() {
    input.left = keys.has('KeyA') || keys.has('ArrowLeft');
    input.right = keys.has('KeyD') || keys.has('ArrowRight');
    input.up = keys.has('KeyW') || keys.has('ArrowUp');
    input.down = keys.has('KeyS') || keys.has('ArrowDown');
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    refreshDirections();
    if (event.code === 'KeyE') input.gatherPressed = true;
    if (event.code === 'Space') input.attackPressed = true;
    if (event.code === 'Digit1') input.buildCampfirePressed = true;
    if (event.code === 'Digit2') input.buildShelterPressed = true;
    if (event.code === 'Digit3') input.craftTorchPressed = true;
    if (event.code === 'Digit4') input.placeTrapPressed = true;
    if (event.code === 'KeyC') input.cookPressed = true;
    if (event.code === 'KeyQ') input.eatPressed = true;
    if (event.code === 'KeyR') input.sleepPressed = true;
    if (event.code === 'KeyM') input.mutePressed = true;
    if (event.code === 'Enter') input.confirmPressed = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    refreshDirections();
  });
  window.addEventListener('blur', () => {
    keys.clear();
    refreshDirections();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseClicked = true;
    input.clickX = input.mouseX;
    input.clickY = input.mouseY;
    input.confirmPressed = true;
  });

  input.consumeActions = () => {
    const actions = {
      gather: input.gatherPressed,
      attack: input.attackPressed,
      buildCampfire: input.buildCampfirePressed,
      buildShelter: input.buildShelterPressed,
      craftTorch: input.craftTorchPressed,
      placeTrap: input.placeTrapPressed,
      cook: input.cookPressed,
      eat: input.eatPressed,
      sleep: input.sleepPressed,
      confirm: input.confirmPressed,
      mute: input.mutePressed,
    };
    input.gatherPressed = false;
    input.attackPressed = false;
    input.buildCampfirePressed = false;
    input.buildShelterPressed = false;
    input.craftTorchPressed = false;
    input.placeTrapPressed = false;
    input.cookPressed = false;
    input.eatPressed = false;
    input.sleepPressed = false;
    input.confirmPressed = false;
    input.mutePressed = false;
    return actions;
  };
  input.consumeClick = () => {
    const clicked = input.mouseClicked;
    input.mouseClicked = false;
    return clicked ? { x: input.clickX, y: input.clickY } : null;
  };
  return input;
}
