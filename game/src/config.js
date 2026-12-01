// Pulau Senja — tunables for the whole game. One place for every number a
// designer would want to change: world size, day length, costs, speeds.
export const WORLD_WIDTH = 1800;
export const WORLD_HEIGHT = 1300;

export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 800;

// One full day lasts this long in seconds; the first 62% is daylight.
export const DAY_LENGTH_SECONDS = 150;
export const DAYLIGHT_FRACTION = 0.62;
export const DAYS_TO_WIN = 3;

export const PLAYER_SPEED = 175;
export const PLAYER_RADIUS = 16;
export const GATHER_RANGE = 78;
export const ATTACK_RANGE = 88;
export const ATTACK_ARC = 1.9;

export const MAX_HEALTH = 100;
export const MAX_HUNGER = 100;
export const HUNGER_DRAIN_PER_SECOND = 0.42;
export const STARVE_DAMAGE_PER_SECOND = 3;
export const HUNGER_LOW_WARNING = 30;

export const CAMPFIRE_COST = { wood: 5, stone: 3 };
export const SHELTER_COST = { wood: 8, stone: 4 };
export const TORCH_COST = { wood: 2, stone: 1 };
export const TRAP_COST = { wood: 3, stone: 2 };
export const TORCH_LIGHT_RADIUS = 170;
export const TRAP_DAMAGE = 25;
export const TRAP_TRIGGER_RADIUS = 30;
export const TRAP_ARM_SECONDS = 1.2;
export const CAMPFIRE_LIGHT_RADIUS = 250;
export const CAMPFIRE_WARM_RADIUS = 170;
export const CAMPFIRE_HEAL_PER_SECOND = 2.5;
export const WOLF_KEEP_AWAY_RADIUS = 190;

export const WOLF_HEALTH = 30;
export const WOLF_SPEED = 118;
export const WOLF_BITE_DAMAGE = 8;
export const WOLF_BITE_COOLDOWN = 1.1;

// The bear: a second, heavier night threat from night two on. Slow, huge,
// hits hard, and drops three meat when beaten.
export const BEAR_HEALTH = 90;
export const BEAR_SPEED = 78;
export const BEAR_BITE_DAMAGE = 16;
export const BEAR_BITE_COOLDOWN = 1.6;
export const BEAR_MEAT_DROPS = 3;

// Weather: a rain storm rolls in now and then, never on the first morning.
export const RAIN_MIN_DAY = 2;
export const RAIN_CHANCE_PER_SECOND = 0.004;
export const RAIN_MIN_SECONDS = 22;
export const RAIN_MAX_SECONDS = 40;
export const RAIN_LIGHTNING_MIN_SECONDS = 4;
export const RAIN_LIGHTNING_MAX_SECONDS = 9;
export const RAIN_FIRELIGHT_FACTOR = 0.7;
export const RAIN_WOLF_SPEED_FACTOR = 0.85;
export const FIREFLY_COUNT = 26;
export const AXE_DAMAGE = 15;
export const AXE_KNOCKBACK = 150;

export const WOOD_PER_TREE = 1;
export const STONE_PER_ROCK = 1;
export const BERRIES_PER_BUSH = 1;
export const BERRY_HUNGER = 18;
export const MEAT_HUNGER = 30;
export const COOKED_MEAT_HUNGER = 45;
export const COOK_RANGE = 160;
export const MEAT_DROP_CHANCE = 1;

export const TREE_COUNT = 26;
export const ROCK_COUNT = 14;
export const BUSH_COUNT = 12;
export const PINE_COUNT = 14;
export const POND_X = 1450;
export const POND_Y = 300;
export const POND_RX = 190;
export const POND_RY = 115;
export const GRASS_TUFT_COUNT = 260;
export const FLOWER_COUNT = 40;

export const GATHER_SWING_SECONDS = 0.7;
export const ATTACK_SWING_SECONDS = 0.3;
export const PLAYER_HURT_FLASH_SECONDS = 0.25;
