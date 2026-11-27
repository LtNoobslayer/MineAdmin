import { AutocompleteSuggestion } from '../types/minecraft';

export interface ParsedMinecraftVersion {
  major: number;
  minor: number;
  patch: number;
  numeric: number;
  label: string;
  isDetected: boolean;
}

export interface CommandAutocompleteContext {
  onlinePlayers?: string[];
  version?: string;
  protocol?: number;
  manualVersion?: string;
  worlds?: string[];
  activeWorld?: string;
}

export interface WorldContextApplyResult {
  command: string;
  wasModified: boolean;
  targetWorld?: string;
}

export const DEFAULT_WORLD_NAMES = [
  'world',
  'world_nether',
  'world_the_end',
];

export const WORLD_PRESETS = [
  'world',
  'world_nether',
  'world_the_end',
  'minecraft:overworld',
  'minecraft:the_nether',
  'minecraft:the_end',
];

export const MINECRAFT_VERSION_PRESETS = [
  '26.3',
  '26.1',
  '1.21.11',
  '1.21.9',
  '1.21.6',
  '1.21.5',
  '1.21.4',
  '1.21.2',
  '1.21.1',
  '1.20.6',
  '1.20.4',
  '1.20.2',
  '1.20.1',
  '1.19.4',
  '1.18.2',
  '1.17.1',
  '1.16.5',
  '1.14.4',
  '1.13.2',
];

function toNumericVersion(major: number, minor: number, patch = 0): number {
  return major * 1_000_000 + minor * 1_000 + patch;
}

export function parseVersionTuple(versionStr: string): ParsedMinecraftVersion | null {
  const trimmed = versionStr.trim();
  if (!trimmed) return null;

  // Match year-based Java Edition drops (e.g. "26.1", "26.3", "Paper 26.3-12")
  const yearMatch = trimmed.match(/\b(2[5-9]|[3-9]\d)\.(\d+)(?:\.(\d+))?\b/);
  if (yearMatch) {
    const major = Number(yearMatch[1]);
    const minor = Number(yearMatch[2]);
    const patch = yearMatch[3] ? Number(yearMatch[3]) : 0;
    return {
      major,
      minor,
      patch,
      numeric: toNumericVersion(major, minor, patch),
      label: patch > 0 ? `${major}.${minor}.${patch}` : `${major}.${minor}`,
      isDetected: true,
    };
  }

  // Match classic 1.x versions (e.g. "1.21.1", "Forge 1.21.1", "1.21.11", "1.16.5")
  const legacyMatch = trimmed.match(/\b1\.(\d+)(?:\.(\d+))?\b/);
  if (legacyMatch) {
    const minor = Number(legacyMatch[1]);
    const patch = legacyMatch[2] ? Number(legacyMatch[2]) : 0;
    return {
      major: 1,
      minor,
      patch,
      numeric: toNumericVersion(1, minor, patch),
      label: patch > 0 ? `1.${minor}.${patch}` : `1.${minor}`,
      isDetected: true,
    };
  }

  // Handle NeoForge loader prefixes like "NeoForge 21.1.72" -> 1.21.1
  const neoMatch = trimmed.match(/\bneoforge\s+(\d+)\.(\d+)/i);
  if (neoMatch) {
    const minor = Number(neoMatch[1]);
    const patch = Number(neoMatch[2]);
    return {
      major: 1,
      minor,
      patch,
      numeric: toNumericVersion(1, minor, patch),
      label: `1.${minor}.${patch}`,
      isDetected: true,
    };
  }

  return null;
}

function protocolToVersion(protocol?: number): ParsedMinecraftVersion | null {
  if (!protocol || !Number.isFinite(protocol)) return null;

  if (protocol >= 775) return { major: 26, minor: 1, patch: 0, numeric: toNumericVersion(26, 1, 0), label: '26.1+', isDetected: true };
  if (protocol >= 773) return { major: 1, minor: 21, patch: 11, numeric: toNumericVersion(1, 21, 11), label: '1.21.11', isDetected: true };
  if (protocol === 772) return { major: 1, minor: 21, patch: 10, numeric: toNumericVersion(1, 21, 10), label: '1.21.10', isDetected: true };
  if (protocol === 771) return { major: 1, minor: 21, patch: 6, numeric: toNumericVersion(1, 21, 6), label: '1.21.6', isDetected: true };
  if (protocol === 770) return { major: 1, minor: 21, patch: 5, numeric: toNumericVersion(1, 21, 5), label: '1.21.5', isDetected: true };
  if (protocol === 769) return { major: 1, minor: 21, patch: 4, numeric: toNumericVersion(1, 21, 4), label: '1.21.4', isDetected: true };
  if (protocol === 768) return { major: 1, minor: 21, patch: 3, numeric: toNumericVersion(1, 21, 3), label: '1.21.3', isDetected: true };
  if (protocol === 767) return { major: 1, minor: 21, patch: 1, numeric: toNumericVersion(1, 21, 1), label: '1.21.1', isDetected: true };
  if (protocol === 766) return { major: 1, minor: 20, patch: 6, numeric: toNumericVersion(1, 20, 6), label: '1.20.6', isDetected: true };
  if (protocol === 765) return { major: 1, minor: 20, patch: 4, numeric: toNumericVersion(1, 20, 4), label: '1.20.4', isDetected: true };
  if (protocol === 764) return { major: 1, minor: 20, patch: 2, numeric: toNumericVersion(1, 20, 2), label: '1.20.2', isDetected: true };
  if (protocol === 763) return { major: 1, minor: 20, patch: 1, numeric: toNumericVersion(1, 20, 1), label: '1.20.1', isDetected: true };
  if (protocol === 762) return { major: 1, minor: 19, patch: 4, numeric: toNumericVersion(1, 19, 4), label: '1.19.4', isDetected: true };
  if (protocol === 761) return { major: 1, minor: 19, patch: 3, numeric: toNumericVersion(1, 19, 3), label: '1.19.3', isDetected: true };
  if (protocol >= 759) return { major: 1, minor: 19, patch: 2, numeric: toNumericVersion(1, 19, 2), label: '1.19.2', isDetected: true };
  if (protocol >= 757) return { major: 1, minor: 18, patch: 2, numeric: toNumericVersion(1, 18, 2), label: '1.18.2', isDetected: true };
  if (protocol >= 755) return { major: 1, minor: 17, patch: 1, numeric: toNumericVersion(1, 17, 1), label: '1.17.1', isDetected: true };
  if (protocol >= 735) return { major: 1, minor: 16, patch: 5, numeric: toNumericVersion(1, 16, 5), label: '1.16.5', isDetected: true };
  if (protocol >= 573) return { major: 1, minor: 15, patch: 2, numeric: toNumericVersion(1, 15, 2), label: '1.15.2', isDetected: true };
  if (protocol >= 477) return { major: 1, minor: 14, patch: 4, numeric: toNumericVersion(1, 14, 4), label: '1.14.4', isDetected: true };
  if (protocol >= 393) return { major: 1, minor: 13, patch: 2, numeric: toNumericVersion(1, 13, 2), label: '1.13.2', isDetected: true };

  return null;
}

export function parseMinecraftVersion(
  versionStr?: string,
  protocol?: number,
  manualOverride?: string
): ParsedMinecraftVersion {
  if (manualOverride && manualOverride.trim()) {
    const manualParsed = parseVersionTuple(manualOverride);
    if (manualParsed) return manualParsed;
  }

  if (versionStr && versionStr.trim()) {
    const parsed = parseVersionTuple(versionStr);
    if (parsed) return parsed;
  }

  const fromProto = protocolToVersion(protocol);
  if (fromProto) return fromProto;

  return {
    major: 26,
    minor: 3,
    patch: 0,
    numeric: toNumericVersion(26, 3, 0),
    label: '26.3 (Auto)',
    isDetected: false,
  };
}

export function versionAtLeast(parsed: ParsedMinecraftVersion, minStr: string): boolean {
  const min = parseVersionTuple(minStr);
  if (!min) return true;
  return parsed.numeric >= min.numeric;
}

function versionAtMost(parsed: ParsedMinecraftVersion, maxStr: string): boolean {
  const max = parseVersionTuple(maxStr);
  if (!max) return true;
  return parsed.numeric <= max.numeric;
}

export function getNormalizedWorlds(worlds?: string[], activeWorld?: string): string[] {
  const list = (worlds || [])
    .map((w) => w.trim())
    .filter(Boolean);
  const base = list.length > 0 ? [...list] : [...DEFAULT_WORLD_NAMES];
  const active = activeWorld?.trim();
  if (active) {
    const idx = base.findIndex((w) => w.toLowerCase() === active.toLowerCase());
    if (idx > 0) {
      base.splice(idx, 1);
      base.unshift(active);
    } else if (idx === -1) {
      base.unshift(active);
    }
  }
  return Array.from(new Set(base));
}

const CONSOLE_WORLD_COMMANDS = new Set([
  'time',
  'setworldspawn',
  'spawnpoint',
  'forceload',
  'worldborder',
  'locate',
  'fillbiome',
  'place',
  'setblock',
  'fill',
  'clone',
  'summon',
  'particle',
  'playsound',
  'spreadplayers',
]);

function resolveDimensionForExecute(worldName: string): string | null {
  const trimmed = worldName.trim();
  if (!trimmed) return null;
  if (trimmed.includes(':')) return trimmed;
  const lower = trimmed.toLowerCase();
  if (lower === 'world' || lower === 'overworld') return 'minecraft:overworld';
  if (lower === 'world_nether' || lower === 'the_nether' || lower === 'nether') return 'minecraft:the_nether';
  if (lower === 'world_the_end' || lower === 'the_end' || lower === 'end') return 'minecraft:the_end';
  return null;
}

export function commandNeedsWorldContext(command: string, designatedWorlds: string[] = []): boolean {
  const trimmed = command.trim();
  if (!trimmed) return false;
  const body = trimmed.startsWith('/') ? trimmed.slice(1).trim() : trimmed;
  const parts = body.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return false;

  const root = parts[0].toLowerCase();
  if (root === 'execute') return false;
  if (root === 'clone' && (parts.includes('from') || parts.includes('to'))) return false;

  if (root === 'time') {
    const action = parts[1]?.toLowerCase();
    if (!action || action === 'of') return false;
    const knownWorlds = new Set(
      [...DEFAULT_WORLD_NAMES, ...WORLD_PRESETS, ...designatedWorlds].map((w) => w.toLowerCase())
    );
    const lastToken = parts[parts.length - 1]?.toLowerCase() || '';
    if (knownWorlds.has(lastToken)) return false;

    if (action === 'pause' || action === 'resume') {
      return parts.length === 2;
    }
    if (action === 'set' || action === 'add' || action === 'query' || action === 'rate') {
      return parts.length === 3;
    }
    return false;
  }

  if (root === 'weather') {
    const cond = parts[1]?.toLowerCase() || '';
    return cond === 'clear' || cond === 'rain' || cond === 'thunder';
  }

  if (CONSOLE_WORLD_COMMANDS.has(root)) return true;

  if (root === 'tp' || root === 'teleport') {
    const args = parts.slice(1);
    return args.some((arg) => /^~?-?\d+(\.\d+)?$|^~$/.test(arg));
  }

  return false;
}

export function applyWorldContextToCommand(
  rawCommand: string,
  options: {
    activeWorld?: string;
    autoApply?: boolean;
    version?: string;
    protocol?: number;
    manualVersion?: string;
    worlds?: string[];
  }
): WorldContextApplyResult {
  const trimmed = rawCommand.trim();
  const targetWorld = options.activeWorld?.trim();
  if (!trimmed || !options.autoApply || !targetWorld) {
    return { command: rawCommand, wasModified: false };
  }

  const hasLeadingSlash = trimmed.startsWith('/');
  const body = hasLeadingSlash ? trimmed.slice(1).trim() : trimmed;
  const parts = body.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return { command: rawCommand, wasModified: false };
  }

  const root = parts[0].toLowerCase();
  if (!commandNeedsWorldContext(trimmed, options.worlds)) {
    return { command: rawCommand, wasModified: false };
  }

  const parsedVersion = parseMinecraftVersion(
    options.version,
    options.protocol,
    options.manualVersion
  );
  const prefix = hasLeadingSlash ? '/' : '';

  // `/time <action> [value] <world>` is used on 26.1+ servers with world names (e.g. `world`).
  // Older servers (e.g. 1.21.1 Forge) and namespaced IDs (e.g. `minecraft:overworld`) use `/execute in <dim> run`.
  if (root === 'time') {
    if (versionAtLeast(parsedVersion, '26.1') && !targetWorld.includes(':')) {
      return {
        command: `${prefix}${body} ${targetWorld}`,
        wasModified: true,
        targetWorld,
      };
    }
    const dimForTime = resolveDimensionForExecute(targetWorld);
    if (!dimForTime) {
      return { command: rawCommand, wasModified: false };
    }
    return {
      command: `${prefix}execute in ${dimForTime} run ${body}`,
      wasModified: true,
      targetWorld,
    };
  }

  if (root === 'weather') {
    return {
      command: `${prefix}weather ${targetWorld} ${parts.slice(1).join(' ')}`,
      wasModified: true,
      targetWorld,
    };
  }

  const dimensionId = resolveDimensionForExecute(targetWorld);
  if (!dimensionId) {
    return { command: rawCommand, wasModified: false };
  }

  return {
    command: `${prefix}execute in ${dimensionId} run ${body}`,
    wasModified: true,
    targetWorld,
  };
}

export interface ConsoleTranslateResult {
  command: string;
  wasTranslated: boolean;
  reason?: string;
}

/**
 * Translates commands whose console syntax differs from in-game chat syntax.
 * Specifically, `/help [args]` is invoked as `? [args]` in the server console.
 */
export function translateConsoleCommand(rawCommand: string): ConsoleTranslateResult {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { command: rawCommand, wasTranslated: false };
  }

  const helpMatch = trimmed.match(/^\/?help(?:\s+([\s\S]+))?$/i);
  if (helpMatch) {
    const args = helpMatch[1]?.trim();
    return {
      command: args ? `? ${args}` : '?',
      wasTranslated: true,
      reason: 'Console help uses ? instead of /help',
    };
  }

  return { command: rawCommand, wasTranslated: false };
}

interface CommandDef {
  command: string;
  syntax: string;
  description: string;
  minVersion?: string;
  maxVersion?: string;
  needsWorldContext?: boolean;
  args?: (
    tokens: string[],
    ctx: Required<CommandAutocompleteContext>,
    version: ParsedMinecraftVersion
  ) => AutocompleteSuggestion[];
}

const COMMON_ITEMS = [
  'minecraft:diamond',
  'minecraft:diamond_sword',
  'minecraft:netherite_ingot',
  'minecraft:netherite_chestplate',
  'minecraft:elytra',
  'minecraft:golden_apple',
  'minecraft:enchanted_golden_apple',
  'minecraft:totem_of_undying',
  'minecraft:bread',
  'minecraft:obsidian',
  'minecraft:ender_pearl',
  'minecraft:iron_ingot',
  'minecraft:cooked_beef',
  'minecraft:torch',
  'minecraft:shulker_box',
  'minecraft:firework_rocket',
  'minecraft:blaze_rod',
  'minecraft:experience_bottle',
];

const COMMON_BLOCKS = [
  'minecraft:stone',
  'minecraft:dirt',
  'minecraft:grass_block',
  'minecraft:oak_planks',
  'minecraft:cobblestone',
  'minecraft:glass',
  'minecraft:obsidian',
  'minecraft:bedrock',
  'minecraft:air',
  'minecraft:water',
  'minecraft:lava',
  'minecraft:chest',
  'minecraft:beacon',
  'minecraft:torch',
];

const COMMON_ENTITIES = [
  'minecraft:creeper',
  'minecraft:zombie',
  'minecraft:skeleton',
  'minecraft:spider',
  'minecraft:enderman',
  'minecraft:villager',
  'minecraft:iron_golem',
  'minecraft:wolf',
  'minecraft:horse',
  'minecraft:cow',
  'minecraft:pig',
  'minecraft:armor_stand',
  'minecraft:lightning_bolt',
  'minecraft:tnt',
  'minecraft:ender_dragon',
  'minecraft:wither',
  'minecraft:warden',
];

const COMMON_EFFECTS = [
  'minecraft:speed',
  'minecraft:haste',
  'minecraft:strength',
  'minecraft:instant_health',
  'minecraft:jump_boost',
  'minecraft:regeneration',
  'minecraft:resistance',
  'minecraft:fire_resistance',
  'minecraft:water_breathing',
  'minecraft:invisibility',
  'minecraft:night_vision',
  'minecraft:saturation',
  'minecraft:glowing',
  'minecraft:slow_falling',
  'minecraft:levitation',
];

const COMMON_ENCHANTMENTS = [
  'minecraft:sharpness',
  'minecraft:smite',
  'minecraft:efficiency',
  'minecraft:unbreaking',
  'minecraft:fortune',
  'minecraft:silk_touch',
  'minecraft:mending',
  'minecraft:protection',
  'minecraft:feather_falling',
  'minecraft:looting',
  'minecraft:power',
  'minecraft:infinity',
  'minecraft:flame',
  'minecraft:riptide',
  'minecraft:loyalty',
];

const COMMON_PARTICLES = [
  'minecraft:flame',
  'minecraft:heart',
  'minecraft:happy_villager',
  'minecraft:smoke',
  'minecraft:explosion',
  'minecraft:portal',
  'minecraft:crit',
  'minecraft:enchant',
  'minecraft:end_rod',
  'minecraft:soul_fire_flame',
];

const COMMON_BIOMES = [
  'minecraft:plains',
  'minecraft:forest',
  'minecraft:desert',
  'minecraft:taiga',
  'minecraft:jungle',
  'minecraft:cherry_grove',
  'minecraft:deep_dark',
  'minecraft:mushroom_fields',
  'minecraft:nether_wastes',
  'minecraft:crimson_forest',
  'minecraft:end_highlands',
];

const GAMEMODES = [
  { text: 'survival', displayText: 'survival', description: 'Standard survival mode', category: 'argument' as const },
  { text: 'creative', displayText: 'creative', description: 'Unlimited blocks and flight', category: 'argument' as const },
  { text: 'adventure', displayText: 'adventure', description: 'Adventure mode with block restrictions', category: 'argument' as const },
  { text: 'spectator', displayText: 'spectator', description: 'Free flying ghost mode', category: 'argument' as const },
];

const TARGET_SELECTORS = [
  { text: '@a', displayText: '@a (all players)', description: 'Target every connected player' },
  { text: '@p', displayText: '@p (nearest player)', description: 'Target closest player to executor' },
  { text: '@r', displayText: '@r (random player)', description: 'Target a random connected player' },
  { text: '@s', displayText: '@s (self/sender)', description: 'Target current executor' },
  { text: '@e', displayText: '@e (all entities)', description: 'Target loaded entities' },
];

function arg(
  text: string,
  description: string,
  category: AutocompleteSuggestion['category'] = 'argument'
): AutocompleteSuggestion {
  return { text, displayText: text, description, category };
}

function getWorldSuggestions(worlds: string[], activeWorld?: string): AutocompleteSuggestion[] {
  const normalized = getNormalizedWorlds(worlds, activeWorld);
  return normalized.map((world) => ({
    text: world,
    displayText: world === activeWorld ? `${world} (Active)` : world,
    description: world === activeWorld ? 'Selected target world/dimension' : 'Designated world/dimension',
    category: 'world',
  }));
}

function getPlayerSuggestions(onlinePlayers: string[], allowSelectors = true): AutocompleteSuggestion[] {
  const suggestions: AutocompleteSuggestion[] = [];
  if (allowSelectors) {
    TARGET_SELECTORS.forEach((sel) => {
      suggestions.push({
        text: sel.text,
        displayText: sel.displayText,
        description: sel.description,
        category: 'argument',
      });
    });
  }
  onlinePlayers.forEach((player) => {
    suggestions.push({
      text: player,
      displayText: player,
      description: 'Connected player',
      category: 'player',
    });
  });
  return suggestions;
}

function getGameruleSuggestions(version: ParsedMinecraftVersion): AutocompleteSuggestion[] {
  // 1.21.11+ & 26.x replaced camelCase gamerules with snake_case keys
  if (versionAtLeast(version, '1.21.11')) {
    return [
      arg('advance_time', 'Progress daylight cycle (sun/moon movement)'),
      arg('advance_weather', 'Progress natural weather cycles'),
      arg('keep_inventory', 'Players keep items and XP upon death'),
      arg('mob_griefing', 'Allow creepers/endermen/mobs to alter blocks'),
      arg('spawn_mobs', 'Allow natural mob spawning'),
      arg('spawn_monsters', 'Allow hostile monster spawning'),
      arg('block_drops', 'Drop items when blocks are broken'),
      arg('entity_drops', 'Drop items from non-mob entities'),
      arg('immediate_respawn', 'Skip death screen and respawn immediately'),
      arg('natural_regeneration', 'Regenerate health from full hunger bar'),
      arg('random_tick_speed', 'Random block tick frequency (crop/leaf growth)'),
      arg('show_advancement_messages', 'Broadcast advancement notifications'),
      arg('show_death_messages', 'Broadcast player/pet death messages'),
      arg('players_sleeping_percentage', 'Percentage of players required to skip night'),
      arg('raids', 'Enable or disable village raids'),
      arg('pvp', 'Allow player-versus-player combat'),
      arg('fall_damage', 'Deal damage from falling'),
      arg('fire_damage', 'Deal damage from fire and lava'),
      arg('drowning_damage', 'Deal damage from drowning'),
      arg('freeze_damage', 'Deal damage from powder snow'),
      arg('fire_spread_radius_around_player', 'Radius around players where fire spreads'),
      arg('tnt_explodes', 'Whether TNT blocks can ignite and explode'),
      arg('locator_bar', 'Show player locator bar on HUD'),
      arg('elytra_movement_check', 'Check speed limits during elytra flight'),
      arg('ender_pearls_vanish_on_death', 'Remove thrown ender pearls on death'),
      arg('forgive_dead_players', 'Neutral mobs stop targeting dead players'),
      arg('universal_anger', 'Angered neutral mobs attack any nearby player'),
      arg('projectiles_can_break_blocks', 'Allow projectiles to break fragile blocks'),
      arg('command_block_output', 'Log command block output to chat/ops'),
      arg('send_command_feedback', 'Show command confirmation messages'),
      arg('log_admin_commands', 'Write admin commands to server log'),
      arg('max_entity_cramming', 'Max entities in one block before suffocation'),
    ];
  }

  const rules: AutocompleteSuggestion[] = [
    arg('doDaylightCycle', 'Progress daylight cycle (sun/moon movement)'),
    arg('doWeatherCycle', 'Progress natural weather cycles'),
    arg('keepInventory', 'Players keep items and XP upon death'),
    arg('mobGriefing', 'Allow creepers/endermen/mobs to alter blocks'),
    arg('doFireTick', 'Fire spreading and natural extinguishing'),
    arg('doMobSpawning', 'Allow natural mob spawning'),
    arg('doTileDrops', 'Drop items when blocks are broken'),
    arg('doEntityDrops', 'Drop items from non-mob entities'),
    arg('doImmediateRespawn', 'Skip death screen and respawn immediately'),
    arg('naturalRegeneration', 'Regenerate health from full hunger bar'),
    arg('randomTickSpeed', 'Random block tick frequency (default: 3)'),
    arg('announceAdvancements', 'Broadcast advancement notifications'),
    arg('showDeathMessages', 'Broadcast player/pet death messages'),
    arg('playersSleepingPercentage', 'Percentage of players needed to skip night'),
    arg('disableRaids', 'Disable village raids when true'),
    arg('fallDamage', 'Damage taken from falling'),
    arg('fireDamage', 'Damage taken from fire and lava'),
    arg('drowningDamage', 'Damage taken from drowning'),
    arg('freezeDamage', 'Damage taken from freezing'),
    arg('doInsomnia', 'Allow phantom spawning when players do not sleep'),
    arg('doPatrolSpawning', 'Allow pillager patrol spawning'),
    arg('doTraderSpawning', 'Allow wandering trader spawning'),
    arg('doWardenSpawning', 'Allow warden spawning from sculk shriekers'),
    arg('forgiveDeadPlayers', 'Neutral mobs forgive killed players'),
    arg('universalAnger', 'Angered neutral mobs target any player'),
    arg('commandBlockOutput', 'Broadcast command block output to ops'),
    arg('sendCommandFeedback', 'Show command execution feedback'),
    arg('logAdminCommands', 'Record admin commands in logs'),
    arg('maxEntityCramming', 'Max entities in single block space (default: 24)'),
  ];

  if (versionAtLeast(version, '1.20.2')) {
    rules.push(arg('enderPearlsVanishOnDeath', 'Ender pearls disappear when owner dies'));
  }
  if (versionAtLeast(version, '1.20.4')) {
    rules.push(arg('projectilesCanBreakBlocks', 'Projectiles break chorus flowers & pots'));
  }
  if (versionAtLeast(version, '1.21.5')) {
    rules.push(arg('tntExplodes', 'Whether TNT blocks can explode'));
  }
  if (versionAtLeast(version, '1.21.6')) {
    rules.push(arg('locatorBar', 'Enable player locator HUD bar'));
  }

  return rules;
}

const BOOLEAN_VALUES: AutocompleteSuggestion[] = [
  arg('true', 'Enable rule'),
  arg('false', 'Disable rule'),
];

const COMMAND_DEFINITIONS: CommandDef[] = [
  {
    command: 'advancement',
    syntax: '/advancement <grant|revoke> <player> <everything|from|only|through|until>',
    description: 'Grants or revokes player advancements',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('grant', 'Unlock advancements', 'subcommand'), arg('revoke', 'Remove advancements', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 4) {
        return [
          arg('everything', 'All advancements', 'subcommand'),
          arg('only', 'Single advancement', 'subcommand'),
          arg('from', 'Advancement and children', 'subcommand'),
          arg('through', 'Advancement ancestors and children', 'subcommand'),
          arg('until', 'Advancement and ancestors', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'attribute',
    syntax: '/attribute <target> <attribute> <get|base|modifier>',
    description: 'Queries or modifies entity attributes',
    minVersion: '1.16',
    args: (tokens, ctx, version) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) {
        const prefix = versionAtLeast(version, '1.21.2') ? 'minecraft:' : 'minecraft:generic.';
        return [
          arg(`${prefix}max_health`, 'Entity maximum health'),
          arg(`${prefix}movement_speed`, 'Walking/running speed'),
          arg(`${prefix}attack_damage`, 'Melee attack damage'),
          arg(`${prefix}armor`, 'Armor defense points'),
          arg(versionAtLeast(version, '1.20.5') ? (versionAtLeast(version, '1.21.2') ? 'minecraft:scale' : 'minecraft:generic.scale') : `${prefix}knockback_resistance`, 'Entity scale / knockback attribute'),
        ];
      }
      if (tokens.length === 4) {
        return [
          arg('get', 'Read current total value', 'subcommand'),
          arg('base', 'Get or set base value', 'subcommand'),
          arg('modifier', 'Add or remove attribute modifiers', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'ban',
    syntax: '/ban <player> [reason]',
    description: 'Bans a player permanently from the server',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers, false) : []),
  },
  {
    command: 'ban-ip',
    syntax: '/ban-ip <address|player> [reason]',
    description: 'Bans an IP address from connecting',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers, false) : []),
  },
  {
    command: 'banlist',
    syntax: '/banlist [ips|players]',
    description: 'Displays all banned accounts or IP addresses',
    args: (tokens) => (tokens.length === 2 ? [arg('players', 'Show banned player usernames'), arg('ips', 'Show banned IP addresses')] : []),
  },
  {
    command: 'bossbar',
    syntax: '/bossbar <add|get|list|remove|set> [id]',
    description: 'Creates and manages custom boss health bars',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          arg('add', 'Create a new bossbar', 'subcommand'),
          arg('get', 'Query bossbar property', 'subcommand'),
          arg('list', 'List all active bossbars', 'subcommand'),
          arg('remove', 'Delete a bossbar', 'subcommand'),
          arg('set', 'Configure bossbar style, color, players', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'clear',
    syntax: '/clear [player] [item] [maxCount]',
    description: 'Clears items from player inventories',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return COMMON_ITEMS.map((item) => arg(item, 'Item ID filter'));
      return [];
    },
  },
  {
    command: 'clone',
    syntax: '/clone [from <world>] <begin> <end> [to <world>] <dest>',
    description: 'Copies blocks between coordinates (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens, ctx, version) => {
      if (versionAtLeast(version, '1.19.4')) {
        if (tokens.length === 2) return [arg('from', 'Specify source dimension', 'subcommand'), arg('~ ~ ~', 'Source start coordinates')];
        if ((tokens[tokens.length - 2] === 'from' || tokens[tokens.length - 2] === 'to')) {
          return getWorldSuggestions(ctx.worlds, ctx.activeWorld);
        }
      }
      return [];
    },
  },
  {
    command: 'compute',
    syntax: '/compute <expression>',
    description: 'Evaluates expressions and mathematical computations (26.3+)',
    minVersion: '26.3',
  },
  {
    command: 'damage',
    syntax: '/damage <target> <amount> [damageType]',
    description: 'Applies direct damage to entities or players',
    minVersion: '1.19.4',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('1', 'Half heart'), arg('4', 'Two hearts'), arg('10', 'Five hearts'), arg('20', 'Full health')];
      if (tokens.length === 4) {
        return [
          arg('minecraft:generic', 'Generic damage'),
          arg('minecraft:fall', 'Fall damage'),
          arg('minecraft:magic', 'Magic damage'),
          arg('minecraft:out_of_world', 'Void damage'),
        ];
      }
      return [];
    },
  },
  {
    command: 'data',
    syntax: '/data <get|merge|modify|remove> <block|entity|storage>',
    description: 'Reads or modifies NBT data of blocks, entities, or storage',
    args: (tokens, ctx) => {
      if (tokens.length === 2) {
        return [
          arg('get', 'Read NBT path', 'subcommand'),
          arg('merge', 'Merge NBT compound', 'subcommand'),
          arg('modify', 'Modify specific NBT key', 'subcommand'),
          arg('remove', 'Remove NBT key', 'subcommand'),
        ];
      }
      if (tokens.length === 3) return [arg('entity', 'Target entity NBT', 'subcommand'), arg('block', 'Target block entity NBT', 'subcommand'), arg('storage', 'Target global storage', 'subcommand')];
      if (tokens.length === 4 && tokens[2] === 'entity') return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'datapack',
    syntax: '/datapack <disable|enable|list> [name]',
    description: 'Controls loaded datapacks on the server',
    args: (tokens, _ctx, version) => {
      if (tokens.length === 2) {
        const list = [
          arg('list', 'List available and enabled packs', 'subcommand'),
          arg('enable', 'Enable a datapack', 'subcommand'),
          arg('disable', 'Disable a datapack', 'subcommand'),
        ];
        if (versionAtLeast(version, '1.21.2')) {
          list.push(arg('create', 'Create a new datapack in world/datapacks', 'subcommand'));
        }
        return list;
      }
      if (tokens.length === 3 && tokens[1] === 'list') {
        return [arg('available', 'Show disabled packs'), arg('enabled', 'Show active packs')];
      }
      return [];
    },
  },
  {
    command: 'debug',
    syntax: '/debug <start|stop|function>',
    description: 'Starts or stops server tick profiling session',
    args: (tokens) => (tokens.length === 2 ? [arg('start', 'Start debug profiler', 'subcommand'), arg('stop', 'Stop debug profiler & save report', 'subcommand'), arg('function', 'Debug a specific function', 'subcommand')] : []),
  },
  {
    command: 'defaultgamemode',
    syntax: '/defaultgamemode <survival|creative|adventure|spectator>',
    description: 'Sets the default gamemode for new players',
    args: (tokens) => (tokens.length === 2 ? GAMEMODES : []),
  },
  {
    command: 'deop',
    syntax: '/deop <player>',
    description: 'Revokes operator permissions from a player',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers, false) : []),
  },
  {
    command: 'dialog',
    syntax: '/dialog <show|clear> <player> [dialog]',
    description: 'Displays or clears custom server UI dialogs (1.21.6+)',
    minVersion: '1.21.6',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('show', 'Open dialog screen', 'subcommand'), arg('clear', 'Dismiss active dialog', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'difficulty',
    syntax: '/difficulty [peaceful|easy|normal|hard]',
    description: 'Queries or sets global world difficulty',
    args: (tokens) =>
      tokens.length === 2
        ? [
            arg('peaceful', 'No hostile mobs, health regens'),
            arg('easy', 'Hostile mobs deal reduced damage'),
            arg('normal', 'Standard survival balance'),
            arg('hard', 'High mob damage, starvation kills'),
          ]
        : [],
  },
  {
    command: 'effect',
    syntax: '/effect <give|clear> <player> [effect] [seconds] [amplifier]',
    description: 'Applies or removes potion status effects',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('give', 'Apply status effect', 'subcommand'), arg('clear', 'Remove status effects', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 4 && tokens[1] === 'give') return COMMON_EFFECTS.map((ef) => arg(ef, 'Status effect ID'));
      if (tokens.length === 5 && tokens[1] === 'give') return [arg('30', '30 seconds'), arg('60', '1 minute'), arg('300', '5 minutes'), arg('infinite', 'Infinite duration')];
      return [];
    },
  },
  {
    command: 'enchant',
    syntax: '/enchant <player> <enchantment> [level]',
    description: 'Enchants the held item of target players',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return COMMON_ENCHANTMENTS.map((en) => arg(en, 'Enchantment ID'));
      if (tokens.length === 4) return [arg('1', 'Level I'), arg('3', 'Level III'), arg('5', 'Level V')];
      return [];
    },
  },
  {
    command: 'execute',
    syntax: '/execute <subcommand> ... run <command>',
    description: 'Executes commands with modified world/dimension/entity context',
    args: (tokens, ctx, version) => {
      // Recursive handling if `run` already appeared earlier in tokens
      const runIdx = tokens.findIndex((t, i) => i >= 1 && t.toLowerCase() === 'run');
      if (runIdx !== -1 && tokens.length - 1 > runIdx) {
        const innerTokens = tokens.slice(runIdx + 1);
        const innerResult = evaluateTokens(innerTokens, ctx, version);
        return innerResult;
      }

      const prevToken = tokens[tokens.length - 2]?.toLowerCase();
      if (prevToken === 'in') {
        return getWorldSuggestions(ctx.worlds, ctx.activeWorld);
      }
      if (prevToken === 'as' || prevToken === 'at') {
        return getPlayerSuggestions(ctx.onlinePlayers);
      }
      if (prevToken === 'if' || prevToken === 'unless') {
        return [
          arg('entity', 'Test entity match', 'subcommand'),
          arg('block', 'Test block match', 'subcommand'),
          arg('blocks', 'Compare block region', 'subcommand'),
          arg('score', 'Compare scoreboard scores', 'subcommand'),
          arg('data', 'Test NBT data path', 'subcommand'),
        ];
      }
      if (prevToken === 'anchored') {
        return [arg('eyes', 'Entity eye height'), arg('feet', 'Entity feet position')];
      }

      const subs: AutocompleteSuggestion[] = [
        arg('in', 'Select execution world/dimension', 'subcommand'),
        arg('as', 'Set command executor entity', 'subcommand'),
        arg('at', 'Execute at entity location & dimension', 'subcommand'),
        arg('positioned', 'Set execution coordinates', 'subcommand'),
        arg('run', 'Execute target command', 'subcommand'),
        arg('if', 'Run only if condition matches', 'subcommand'),
        arg('unless', 'Run only if condition fails', 'subcommand'),
        arg('align', 'Align coordinates to block grid', 'subcommand'),
        arg('anchored', 'Anchor local coords to eyes or feet', 'subcommand'),
        arg('facing', 'Orient rotation toward target', 'subcommand'),
        arg('rotated', 'Set rotation yaw/pitch', 'subcommand'),
        arg('store', 'Store command result in score/NBT', 'subcommand'),
      ];
      if (versionAtLeast(version, '1.19.4')) {
        subs.push(arg('on', 'Select related entity (attacker, target, etc.)', 'subcommand'));
        subs.push(arg('summon', 'Summon entity and run as it', 'subcommand'));
      }
      return subs;
    },
  },
  {
    command: 'experience',
    syntax: '/experience <add|set|query> <player> <amount> [levels|points]',
    description: 'Adds, sets, or queries player experience',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('add', 'Add XP', 'subcommand'), arg('set', 'Set XP', 'subcommand'), arg('query', 'Check XP', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 4 && tokens[1] !== 'query') return [arg('10', '10 XP'), arg('30', '30 levels/points'), arg('100', '100 XP')];
      if (tokens.length === 5 || (tokens.length === 4 && tokens[1] === 'query')) return [arg('levels', 'Experience levels'), arg('points', 'Raw XP points')];
      return [];
    },
  },
  {
    command: 'fetchprofile',
    syntax: '/fetchprofile <name|id> <value>',
    description: 'Fetches and resolves a Mojang player profile (1.21.9+)',
    minVersion: '1.21.9',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('name', 'Lookup by username', 'subcommand'), arg('id', 'Lookup by UUID', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers, false);
      return [];
    },
  },
  {
    command: 'fill',
    syntax: '/fill <from> <to> <block> [destroy|hollow|keep|outline|replace]',
    description: 'Fills a 3D region with blocks (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens) => {
      if (tokens.length === 8) return COMMON_BLOCKS.map((b) => arg(b, 'Block ID'));
      if (tokens.length === 9) return [arg('replace', 'Replace all blocks'), arg('keep', 'Only fill air'), arg('hollow', 'Hollow outer shell'), arg('outline', 'Outer border only'), arg('destroy', 'Break existing blocks')];
      return [];
    },
  },
  {
    command: 'fillbiome',
    syntax: '/fillbiome <from> <to> <biome> [replace <filter>]',
    description: 'Changes the biome in a 3D region (Console uses selected world)',
    minVersion: '1.19.3',
    needsWorldContext: true,
    args: (tokens) => (tokens.length === 8 ? COMMON_BIOMES.map((b) => arg(b, 'Biome ID')) : []),
  },
  {
    command: 'forceload',
    syntax: '/forceload <add|remove|query> <from> [to]',
    description: 'Keeps chunks permanently loaded (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens) => {
      if (tokens.length === 2) return [arg('add', 'Force-load chunks', 'subcommand'), arg('remove', 'Unload chunks', 'subcommand'), arg('query', 'Check chunk force-load state', 'subcommand')];
      if (tokens.length === 3 && tokens[1] === 'remove') return [arg('all', 'Remove all force-loaded chunks in dimension')];
      return [];
    },
  },
  {
    command: 'function',
    syntax: '/function <name> [arguments]',
    description: 'Runs a datapack mcfunction script',
  },
  {
    command: 'gamemode',
    syntax: '/gamemode <mode> [player]',
    description: 'Sets a player game mode',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return GAMEMODES;
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'gamerule',
    syntax: '/gamerule <rule> [value]',
    description: 'Configures version-appropriate game rules',
    args: (tokens, _ctx, version) => {
      if (tokens.length === 2) return getGameruleSuggestions(version);
      if (tokens.length === 3) return BOOLEAN_VALUES;
      return [];
    },
  },
  {
    command: 'give',
    syntax: '/give <player> <item> [amount]',
    description: 'Gives an item or item stack to players',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return COMMON_ITEMS.map((item) => arg(item, 'Minecraft item ID'));
      if (tokens.length === 4) return [arg('1', 'Single item'), arg('16', 'Quarter stack'), arg('64', 'Full stack')];
      return [];
    },
  },
  {
    command: 'help',
    syntax: '? [command|page]',
    description: 'Lists commands & usage (autofills/sends as ? in console)',
    args: (tokens, _ctx, version) => {
      if (tokens.length === 2) {
        return getVisibleCommands(version).map((c) => arg(c.command, c.description));
      }
      return [];
    },
  },
  {
    command: '?',
    syntax: '? [command|page]',
    description: 'Console help command (replaces /help)',
    args: (tokens, _ctx, version) => {
      if (tokens.length === 2) {
        return getVisibleCommands(version).map((c) => arg(c.command, c.description));
      }
      return [];
    },
  },
  {
    command: 'item',
    syntax: '/item <replace|modify> <block|entity> <target> <slot> ...',
    description: 'Modifies or replaces items in inventories or containers (1.17+)',
    minVersion: '1.17',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('replace', 'Replace slot contents', 'subcommand'), arg('modify', 'Apply item modifier', 'subcommand')];
      if (tokens.length === 3) return [arg('entity', 'Player/mob inventory slot', 'subcommand'), arg('block', 'Chest/container slot', 'subcommand')];
      if (tokens.length === 4 && tokens[2] === 'entity') return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 5) return [arg('weapon.mainhand', 'Main hand'), arg('weapon.offhand', 'Offhand'), arg('armor.head', 'Helmet slot'), arg('armor.chest', 'Chestplate slot'), arg('hotbar.0', 'Hotbar slot 1')];
      return [];
    },
  },
  {
    command: 'jfr',
    syntax: '/jfr <start|stop>',
    description: 'Starts or stops Java Flight Recorder diagnostics (1.18+)',
    minVersion: '1.18',
    args: (tokens) => (tokens.length === 2 ? [arg('start', 'Begin JFR profiling', 'subcommand'), arg('stop', 'End JFR recording', 'subcommand')] : []),
  },
  {
    command: 'kick',
    syntax: '/kick <player> [reason]',
    description: 'Disconnects a player from the server',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers, false);
      if (tokens.length === 3) {
        return [
          arg('Rule violation', 'Standard moderation kick reason'),
          arg('AFK timeout', 'Idle kick reason'),
          arg('Server maintenance', 'Maintenance notice'),
        ];
      }
      return [];
    },
  },
  {
    command: 'kill',
    syntax: '/kill [target]',
    description: 'Kills entities or players immediately',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'list',
    syntax: '/list [uuids]',
    description: 'Lists connected online players',
    args: (tokens) => (tokens.length === 2 ? [arg('uuids', 'Include player UUIDs')] : []),
  },
  {
    command: 'locate',
    syntax: '/locate <structure|biome|poi> <id>',
    description: 'Finds nearest structure, biome, or POI (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens, _ctx, version) => {
      if (versionAtLeast(version, '1.19')) {
        if (tokens.length === 2) {
          return [
            arg('structure', 'Find nearest structure', 'subcommand'),
            arg('biome', 'Find nearest biome', 'subcommand'),
            arg('poi', 'Find nearest point of interest', 'subcommand'),
          ];
        }
        if (tokens.length === 3 && tokens[1] === 'structure') {
          return [
            arg('minecraft:village_plains', 'Plains Village'),
            arg('minecraft:fortress', 'Nether Fortress'),
            arg('minecraft:stronghold', 'End Portal Stronghold'),
            arg('minecraft:ancient_city', 'Deep Dark Ancient City'),
            arg('minecraft:end_city', 'End City'),
            arg('minecraft:monument', 'Ocean Monument'),
            arg('minecraft:mansion', 'Woodland Mansion'),
            arg('minecraft:trial_chambers', 'Trial Chambers'),
          ];
        }
        if (tokens.length === 3 && tokens[1] === 'biome') {
          return COMMON_BIOMES.map((b) => arg(b, 'Biome ID'));
        }
        if (tokens.length === 3 && tokens[1] === 'poi') {
          return [arg('minecraft:home', 'Villager bed'), arg('minecraft:nether_portal', 'Nether portal'), arg('minecraft:meeting', 'Village bell')];
        }
        return [];
      }
      if (tokens.length === 2) {
        return [
          arg('village', 'Nearest Village'),
          arg('fortress', 'Nether Fortress'),
          arg('stronghold', 'Stronghold'),
          arg('monument', 'Ocean Monument'),
          arg('endcity', 'End City'),
          arg('mansion', 'Woodland Mansion'),
        ];
      }
      return [];
    },
  },
  {
    command: 'loot',
    syntax: '/loot <give|insert|spawn|replace> ...',
    description: 'Drops or inserts items from loot tables',
    minVersion: '1.14',
    args: (tokens, ctx) => {
      if (tokens.length === 2) {
        return [
          arg('give', 'Give loot directly to players', 'subcommand'),
          arg('insert', 'Insert loot into container', 'subcommand'),
          arg('spawn', 'Drop loot items in world', 'subcommand'),
          arg('replace', 'Replace entity/block slots', 'subcommand'),
        ];
      }
      if (tokens.length === 3 && tokens[1] === 'give') return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'me',
    syntax: '/me <action>',
    description: 'Broadcasts an action emote in chat (* name action)',
  },
  {
    command: 'msg',
    syntax: '/msg <player> <message>',
    description: 'Sends a private message to a player',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'op',
    syntax: '/op <player>',
    description: 'Grants server operator privileges to a player',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers, false) : []),
  },
  {
    command: 'pardon',
    syntax: '/pardon <player>',
    description: 'Unbans a player from the server banlist',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers, false) : []),
  },
  {
    command: 'pardon-ip',
    syntax: '/pardon-ip <address>',
    description: 'Unbans an IP address from the IP banlist',
  },
  {
    command: 'particle',
    syntax: '/particle <name> [pos] [delta] [speed] [count]',
    description: 'Spawns particle effects (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens) => (tokens.length === 2 ? COMMON_PARTICLES.map((p) => arg(p, 'Particle ID')) : []),
  },
  {
    command: 'perf',
    syntax: '/perf <start|stop>',
    description: 'Captures 10-second server performance metrics (1.17+)',
    minVersion: '1.17',
    args: (tokens) => (tokens.length === 2 ? [arg('start', 'Start 10s profiling', 'subcommand'), arg('stop', 'Stop profiling early', 'subcommand')] : []),
  },
  {
    command: 'place',
    syntax: '/place <feature|jigsaw|structure|template> <id> [pos]',
    description: 'Generates structures/features at coordinates (Console uses selected world)',
    minVersion: '1.19',
    needsWorldContext: true,
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          arg('feature', 'Place world feature (tree, ore, etc.)', 'subcommand'),
          arg('jigsaw', 'Generate jigsaw structure pool', 'subcommand'),
          arg('structure', 'Place full world structure', 'subcommand'),
          arg('template', 'Place NBT structure template', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'playsound',
    syntax: '/playsound <sound> <source> <player> [pos] [volume] [pitch]',
    description: 'Plays a sound effect (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens, ctx) => {
      if (tokens.length === 2) {
        return [
          arg('minecraft:entity.experience_orb.pickup', 'XP orb chime'),
          arg('minecraft:ui.toast.challenge_complete', 'Challenge complete fanfare'),
          arg('minecraft:entity.ender_dragon.growl', 'Dragon roar'),
          arg('minecraft:block.bell.use', 'Town bell ring'),
        ];
      }
      if (tokens.length === 3) return [arg('master', 'Master volume'), arg('player', 'Player category'), arg('ambient', 'Ambient category'), arg('music', 'Music category')];
      if (tokens.length === 4) return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'publish',
    syntax: '/publish [allowCommands] [gamemode] [port]',
    description: 'Opens singleplayer/integrated world to LAN',
    args: (tokens) => {
      if (tokens.length === 2) return BOOLEAN_VALUES;
      if (tokens.length === 3) return GAMEMODES;
      return [];
    },
  },
  {
    command: 'random',
    syntax: '/random <value|roll|reset> <range|sequence>',
    description: 'Generates or resets random numbers/sequences (1.20.2+)',
    minVersion: '1.20.2',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          arg('value', 'Quietly generate random integer', 'subcommand'),
          arg('roll', 'Broadcast random roll in chat', 'subcommand'),
          arg('reset', 'Reset random sequence state', 'subcommand'),
        ];
      }
      if (tokens.length === 3 && tokens[1] !== 'reset') {
        return [arg('1..6', 'Standard 6-sided die'), arg('1..20', '20-sided die'), arg('1..100', 'Percentile roll')];
      }
      return [];
    },
  },
  {
    command: 'recipe',
    syntax: '/recipe <give|take> <player> <recipe|*>',
    description: 'Unlocks or revokes crafting book recipes',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('give', 'Unlock recipes', 'subcommand'), arg('take', 'Lock recipes', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 4) return [arg('*', 'All recipes')];
      return [];
    },
  },
  {
    command: 'reload',
    syntax: '/reload [confirm]',
    description: 'Reloads server datapacks and configurations',
    args: (tokens) => (tokens.length === 2 ? [arg('confirm', 'Confirm plugin/datapack reload')] : []),
  },
  {
    command: 'replaceitem',
    syntax: '/replaceitem <block|entity> <target> <slot> <item> [count]',
    description: 'Legacy item slot replacement command (1.13–1.16.5)',
    maxVersion: '1.16.5',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('entity', 'Player/mob slot', 'subcommand'), arg('block', 'Container slot', 'subcommand')];
      if (tokens.length === 3 && tokens[1] === 'entity') return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'return',
    syntax: '/return <value|fail|run ...>',
    description: 'Returns a value or early exit inside functions (1.20.3+)',
    minVersion: '1.20.3',
    args: (tokens) => (tokens.length === 2 ? [arg('1', 'Return success integer'), arg('0', 'Return zero'), arg('fail', 'Return failure', 'subcommand'), arg('run', 'Return command result', 'subcommand')] : []),
  },
  {
    command: 'ride',
    syntax: '/ride <target> <mount|dismount> [vehicle]',
    description: 'Mounts or dismounts entities on another entity (1.19.4+)',
    minVersion: '1.19.4',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('mount', 'Mount a vehicle entity', 'subcommand'), arg('dismount', 'Dismount current vehicle', 'subcommand')];
      if (tokens.length === 4 && tokens[2] === 'mount') return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'rotate',
    syntax: '/rotate <target> <rotation | facing ...>',
    description: 'Rotates an entity to face a yaw/pitch or target (1.21.2+)',
    minVersion: '1.21.2',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('facing', 'Face coordinates or entity', 'subcommand'), arg('0 0', 'Yaw 0 Pitch 0'), arg('~180 ~', 'Turn around')];
      return [];
    },
  },
  {
    command: 'save-all',
    syntax: '/save-all [flush]',
    description: 'Saves all world chunks and player data to disk',
    args: (tokens) => (tokens.length === 2 ? [arg('flush', 'Write everything synchronously immediately')] : []),
  },
  {
    command: 'save-off',
    syntax: '/save-off',
    description: 'Disables automatic periodic chunk saving for backups',
  },
  {
    command: 'save-on',
    syntax: '/save-on',
    description: 'Re-enables automatic periodic world saving',
  },
  {
    command: 'say',
    syntax: '/say <message>',
    description: 'Broadcasts a message as [Server] to all players',
  },
  {
    command: 'schedule',
    syntax: '/schedule <function|clear> <id> [time] [append|replace]',
    description: 'Schedules a datapack function to execute after a delay',
    minVersion: '1.14',
    args: (tokens) => {
      if (tokens.length === 2) return [arg('function', 'Schedule delayed function', 'subcommand'), arg('clear', 'Cancel scheduled function', 'subcommand')];
      if (tokens.length === 4 && tokens[1] === 'function') return [arg('5s', '5 seconds'), arg('1m', '1 minute'), arg('20t', '20 game ticks'), arg('1d', '1 in-game day')];
      return [];
    },
  },
  {
    command: 'scoreboard',
    syntax: '/scoreboard <objectives|players> ...',
    description: 'Manages scoreboard objectives, displays, and player scores',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('objectives', 'Create/display objectives', 'subcommand'), arg('players', 'Modify entity scores', 'subcommand')];
      if (tokens.length === 3 && tokens[1] === 'objectives') {
        return [
          arg('list', 'List objectives', 'subcommand'),
          arg('add', 'Create new objective', 'subcommand'),
          arg('remove', 'Delete objective', 'subcommand'),
          arg('setdisplay', 'Show objective in sidebar/tab', 'subcommand'),
          arg('modify', 'Modify objective display/format', 'subcommand'),
        ];
      }
      if (tokens.length === 3 && tokens[1] === 'players') {
        return [
          arg('get', 'Read player score', 'subcommand'),
          arg('set', 'Set player score', 'subcommand'),
          arg('add', 'Add to score', 'subcommand'),
          arg('remove', 'Subtract from score', 'subcommand'),
          arg('reset', 'Reset player score', 'subcommand'),
          arg('list', 'List tracked players', 'subcommand'),
          arg('operation', 'Score arithmetic', 'subcommand'),
        ];
      }
      if (tokens.length === 4 && tokens[1] === 'players') {
        return getPlayerSuggestions(ctx.onlinePlayers);
      }
      return [];
    },
  },
  {
    command: 'seed',
    syntax: '/seed',
    description: 'Displays the numeric world generation seed',
  },
  {
    command: 'setblock',
    syntax: '/setblock <pos> <block> [destroy|keep|replace]',
    description: 'Places a single block (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens) => {
      if (tokens.length === 5) return COMMON_BLOCKS.map((b) => arg(b, 'Block ID'));
      if (tokens.length === 6) return [arg('replace', 'Replace existing block'), arg('keep', 'Only place if air'), arg('destroy', 'Break previous block with drops')];
      return [];
    },
  },
  {
    command: 'setidletimeout',
    syntax: '/setidletimeout <minutes>',
    description: 'Sets minutes of inactivity before players are kicked (0 disables)',
    args: (tokens) => (tokens.length === 2 ? [arg('0', 'Disable AFK kick'), arg('15', '15 minutes'), arg('30', '30 minutes'), arg('60', '1 hour')] : []),
  },
  {
    command: 'setworldspawn',
    syntax: '/setworldspawn [pos] [angle]',
    description: 'Sets world spawn point (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens) => (tokens.length === 2 ? [arg('~ ~ ~', 'Current executor position'), arg('0 64 0', 'Origin coordinates')] : []),
  },
  {
    command: 'spawnpoint',
    syntax: '/spawnpoint [player] [pos] [angle]',
    description: 'Sets individual player spawn point (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'spectate',
    syntax: '/spectate [target] [player]',
    description: 'Makes a spectator player view through another entity',
    minVersion: '1.16',
    args: (tokens, ctx) => (tokens.length === 2 || tokens.length === 3 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'spreadplayers',
    syntax: '/spreadplayers <centerXZ> <distance> <maxRange> <respectTeams> <targets>',
    description: 'Randomly spreads entities across surface terrain (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens, ctx) => (tokens.length >= 6 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'stop',
    syntax: '/stop',
    description: 'Saves chunks and safely shuts down the server',
  },
  {
    command: 'stopsound',
    syntax: '/stopsound <player> [source] [sound]',
    description: 'Stops currently playing sounds for players',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('*', 'All sound channels'), arg('master', 'Master volume'), arg('music', 'Music'), arg('ambient', 'Ambient'), arg('hostile', 'Hostile mobs')];
      return [];
    },
  },
  {
    command: 'stopwatch',
    syntax: '/stopwatch <create|query|restart|remove> <id>',
    description: 'Creates and tracks real-time server stopwatches (26.1+)',
    minVersion: '26.1',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          arg('create', 'Create new stopwatch', 'subcommand'),
          arg('query', 'Read elapsed time', 'subcommand'),
          arg('restart', 'Reset stopwatch to zero', 'subcommand'),
          arg('remove', 'Delete stopwatch', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'summon',
    syntax: '/summon <entity> [pos] [nbt]',
    description: 'Spawns an entity (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens, _ctx, version) => {
      if (tokens.length === 2) {
        const list = COMMON_ENTITIES.map((e) => arg(e, 'Entity ID'));
        if (versionAtLeast(version, '1.21.6')) {
          list.push(arg('minecraft:happy_ghast', 'Happy Ghast (1.21.6+)'));
        }
        return list;
      }
      return [];
    },
  },
  {
    command: 'swing',
    syntax: '/swing <targets> <mainhand|offhand>',
    description: 'Triggers an entity arm swing animation (26.1+)',
    minVersion: '26.1',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('mainhand', 'Swing primary arm'), arg('offhand', 'Swing secondary arm')];
      return [];
    },
  },
  {
    command: 'tag',
    syntax: '/tag <target> <add|list|remove> [name]',
    description: 'Adds, removes, or lists scoreboard entity tags',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('add', 'Attach tag', 'subcommand'), arg('remove', 'Detach tag', 'subcommand'), arg('list', 'List active tags', 'subcommand')];
      return [];
    },
  },
  {
    command: 'team',
    syntax: '/team <add|empty|join|leave|list|modify|remove> ...',
    description: 'Creates and configures scoreboard teams and colors',
    args: (tokens, ctx) => {
      if (tokens.length === 2) {
        return [
          arg('list', 'List teams', 'subcommand'),
          arg('add', 'Create team', 'subcommand'),
          arg('remove', 'Delete team', 'subcommand'),
          arg('join', 'Add players to team', 'subcommand'),
          arg('leave', 'Remove players from team', 'subcommand'),
          arg('modify', 'Change team options/color', 'subcommand'),
          arg('empty', 'Remove all members', 'subcommand'),
        ];
      }
      if (tokens.length === 4 && (tokens[1] === 'join' || tokens[1] === 'leave')) {
        return getPlayerSuggestions(ctx.onlinePlayers);
      }
      return [];
    },
  },
  {
    command: 'teammsg',
    syntax: '/teammsg <message>',
    description: 'Sends a message to all players on your scoreboard team',
    minVersion: '1.14',
  },
  {
    command: 'teleport',
    syntax: '/teleport [target] <destination | x y z>',
    description: 'Teleports players or entities (coords use selected world)',
    args: (tokens, ctx) => (tokens.length === 2 || tokens.length === 3 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'tell',
    syntax: '/tell <player> <message>',
    description: 'Sends a private whisper to a player',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'tellraw',
    syntax: '/tellraw <player> <jsonMessage>',
    description: 'Sends rich JSON-formatted chat messages to players',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) return [arg('{"text":"Server Announcement","color":"gold"}', 'Sample gold announcement JSON')];
      return [];
    },
  },
  {
    command: 'test',
    syntax: '/test <run|runclosest|create|verify|clearall|...>',
    description: 'Runs integrated GameTest framework tests (1.21.5+)',
    minVersion: '1.21.5',
    args: (tokens) =>
      tokens.length === 2
        ? [
            arg('run', 'Run specific test', 'subcommand'),
            arg('runclosest', 'Run nearest test block', 'subcommand'),
            arg('runthese', 'Run nearby tests', 'subcommand'),
            arg('runfailed', 'Re-run failed tests', 'subcommand'),
            arg('clearall', 'Clear test structures', 'subcommand'),
            arg('verify', 'Verify test instances', 'subcommand'),
            arg('create', 'Create new test area', 'subcommand'),
            arg('stop', 'Stop running tests', 'subcommand'),
          ]
        : [],
  },
  {
    command: 'tick',
    syntax: '/tick <query|rate|step|sprint|freeze|unfreeze>',
    description: 'Inspects or controls server tick rate and freezing (1.20.3+)',
    minVersion: '1.20.3',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          arg('query', 'Check current TPS and tick timing', 'subcommand'),
          arg('rate', 'Set target tick rate (default 20)', 'subcommand'),
          arg('freeze', 'Pause game simulation ticks', 'subcommand'),
          arg('unfreeze', 'Resume normal tick progression', 'subcommand'),
          arg('step', 'Advance fixed ticks while frozen', 'subcommand'),
          arg('sprint', 'Run ticks as fast as CPU permits', 'subcommand'),
        ];
      }
      if (tokens.length === 3 && tokens[1] === 'rate') {
        return [arg('20', 'Standard 20 TPS'), arg('10', 'Half speed (10 TPS)'), arg('40', 'Double speed (40 TPS)')];
      }
      if (tokens.length === 3 && (tokens[1] === 'step' || tokens[1] === 'sprint')) {
        return [arg('1s', '1 second (20 ticks)'), arg('100', '100 ticks'), arg('1d', '1 full day (24000 ticks)'), arg('stop', 'Cancel active step/sprint')];
      }
      return [];
    },
  },
  {
    command: 'time',
    syntax: '/time <set|add|query> <value> [world]',
    description: 'Controls world clock (supports trailing world name, e.g. /time set day world)',
    needsWorldContext: true,
    args: (tokens, ctx, version) => {
      const is26Plus = versionAtLeast(version, '26.1');
      if (tokens.length === 2) {
        const list = [
          arg('set', 'Set clock to a specific time', 'subcommand'),
          arg('add', 'Advance clock by ticks', 'subcommand'),
          arg('query', 'Query current time value', 'subcommand'),
        ];
        if (is26Plus) {
          list.push(
            arg('pause', 'Pause world clock progression (26.1+)', 'subcommand'),
            arg('resume', 'Resume world clock progression (26.1+)', 'subcommand'),
            arg('rate', 'Set world clock speed multiplier (26.1+)', 'subcommand'),
            arg('of', 'Inspect specific world clock info (26.1+)', 'subcommand'),
            ...getWorldSuggestions(ctx.worlds, ctx.activeWorld)
          );
        }
        return list;
      }

      const action = tokens[1]?.toLowerCase();

      if (is26Plus && action === 'of') {
        if (tokens.length === 3) {
          return [
            ...getWorldSuggestions(ctx.worlds, ctx.activeWorld),
            arg('minecraft:overworld', 'Vanilla Overworld clock', 'world'),
          ];
        }
        if (tokens.length === 4) {
          return [
            arg('query', 'Query clock info', 'subcommand'),
            arg('set', 'Set clock time', 'subcommand'),
            arg('add', 'Add ticks to clock', 'subcommand'),
            arg('pause', 'Pause clock', 'subcommand'),
            arg('resume', 'Resume clock', 'subcommand'),
            arg('rate', 'Set clock speed multiplier', 'subcommand'),
          ];
        }
        const clockAction = tokens[3]?.toLowerCase();
        if (tokens.length === 5 && clockAction === 'query') {
          return [arg('minecraft:day', 'Daytime timeline'), arg('time', 'Elapsed ticks'), arg('daytime', 'Time of day ticks'), arg('day', 'Days elapsed')];
        }
        if (tokens.length === 5 && clockAction === 'set') {
          return [
            arg('day', 'Morning sunrise (1000)'),
            arg('noon', 'Midday sun (6000)'),
            arg('night', 'Evening sunset (13000)'),
            arg('midnight', 'Midnight (18000)'),
          ];
        }
        return [];
      }

      if (tokens.length === 3) {
        if (action === 'set') {
          return [
            arg('day', 'Morning sunrise (1000)'),
            arg('noon', 'Midday sun (6000)'),
            arg('night', 'Evening sunset (13000)'),
            arg('midnight', 'Darkest midnight (18000)'),
          ];
        }
        if (action === 'add') {
          return [arg('1000', 'Add 1000 ticks'), arg('6000', 'Skip 6 hours'), arg('12000', 'Swap day/night')];
        }
        if (action === 'query') {
          const qList = [arg('daytime', 'Ticks into current day'), arg('gametime', 'Total world age ticks'), arg('day', 'Total days elapsed')];
          if (is26Plus) {
            qList.unshift(arg('minecraft:day', 'Daytime timeline (26.1+)'), arg('time', 'Elapsed clock ticks'));
          }
          return qList;
        }
        if (is26Plus && action === 'rate') {
          return [arg('1', 'Normal clock speed (1x)'), arg('0.5', 'Half clock speed'), arg('2', 'Double clock speed'), arg('0', 'Freeze clock rate')];
        }
        if (is26Plus && (action === 'pause' || action === 'resume')) {
          return getWorldSuggestions(ctx.worlds, ctx.activeWorld);
        }
      }

      if (is26Plus && tokens.length === 4 && (action === 'set' || action === 'add' || action === 'query' || action === 'rate')) {
        return getWorldSuggestions(ctx.worlds, ctx.activeWorld);
      }

      return [];
    },
  },
  {
    command: 'title',
    syntax: '/title <player> <title|subtitle|actionbar|clear|reset|times> ...',
    description: 'Displays on-screen title overlays to players',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 3) {
        return [
          arg('title', 'Main large headline', 'subcommand'),
          arg('subtitle', 'Secondary line under title', 'subcommand'),
          arg('actionbar', 'HUD line above hotbar', 'subcommand'),
          arg('clear', 'Clear displayed text', 'subcommand'),
          arg('reset', 'Reset timing and style', 'subcommand'),
          arg('times', 'Set fadeIn/stay/fadeOut ticks', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'tm',
    syntax: '/tm <message>',
    description: 'Short alias for /teammsg',
    minVersion: '1.14',
  },
  {
    command: 'tp',
    syntax: '/tp [target] <destination | x y z>',
    description: 'Teleports players or entities (coords use selected world)',
    args: (tokens, ctx) => (tokens.length === 2 || tokens.length === 3 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'transfer',
    syntax: '/transfer <hostname> [port] [players]',
    description: 'Transfers players to another Minecraft server (1.20.5+)',
    minVersion: '1.20.5',
    args: (tokens, ctx) => {
      if (tokens.length === 3) return [arg('25565', 'Default Minecraft port')];
      if (tokens.length === 4) return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'trigger',
    syntax: '/trigger <objective> [add|set] [value]',
    description: 'Modifies a trigger scoreboard objective for non-OP players',
    args: (tokens) => (tokens.length === 3 ? [arg('add', 'Increment value', 'subcommand'), arg('set', 'Set exact value', 'subcommand')] : []),
  },
  {
    command: 'version',
    syntax: '/version',
    description: 'Prints full server version and protocol metadata (1.21.6+)',
    minVersion: '1.21.6',
  },
  {
    command: 'w',
    syntax: '/w <player> <message>',
    description: 'Short whisper alias for /tell',
    args: (tokens, ctx) => (tokens.length === 2 ? getPlayerSuggestions(ctx.onlinePlayers) : []),
  },
  {
    command: 'waypoint',
    syntax: '/waypoint <list|modify> [target] ...',
    description: 'Lists or configures locator bar waypoints (1.21.6+)',
    minVersion: '1.21.6',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('list', 'List active locator waypoints', 'subcommand'), arg('modify', 'Modify waypoint color or style', 'subcommand')];
      if (tokens.length === 3 && tokens[1] === 'modify') return getPlayerSuggestions(ctx.onlinePlayers);
      return [];
    },
  },
  {
    command: 'weather',
    syntax: '/weather [world] <clear|rain|thunder> [duration]',
    description: 'Sets world weather (/weather <world> <clear|rain|thunder>)',
    needsWorldContext: true,
    args: (tokens, ctx) => {
      const conditions = [
        arg('clear', 'Sunny, cloudless skies'),
        arg('rain', 'Rainfall / snowfall in cold biomes'),
        arg('thunder', 'Thunderstorm with lightning'),
      ];
      const durations = [arg('5m', '5 minutes'), arg('10m', '10 minutes'), arg('1d', '1 full day')];
      if (tokens.length === 2) {
        return [...getWorldSuggestions(ctx.worlds, ctx.activeWorld), ...conditions];
      }
      const second = tokens[1]?.toLowerCase() || '';
      const hasConditionFirst = second === 'clear' || second === 'rain' || second === 'thunder';
      if (tokens.length === 3) {
        return hasConditionFirst ? durations : conditions;
      }
      if (tokens.length === 4 && !hasConditionFirst) {
        const third = tokens[2]?.toLowerCase() || '';
        if (third === 'clear' || third === 'rain' || third === 'thunder') {
          return durations;
        }
      }
      return [];
    },
  },
  {
    command: 'whitelist',
    syntax: '/whitelist <on|off|add|remove|list|reload> [player]',
    description: 'Manages server player whitelist',
    args: (tokens, ctx) => {
      if (tokens.length === 2) {
        return [
          arg('add', 'Add player to whitelist', 'subcommand'),
          arg('remove', 'Remove player from whitelist', 'subcommand'),
          arg('on', 'Enable whitelist enforcement', 'subcommand'),
          arg('off', 'Disable whitelist (open server)', 'subcommand'),
          arg('list', 'Show whitelisted accounts', 'subcommand'),
          arg('reload', 'Reload whitelist.json from disk', 'subcommand'),
        ];
      }
      if (tokens.length === 3 && (tokens[1] === 'add' || tokens[1] === 'remove')) {
        return getPlayerSuggestions(ctx.onlinePlayers, false);
      }
      return [];
    },
  },
  {
    command: 'worldborder',
    syntax: '/worldborder <add|center|damage|get|set|warning> ...',
    description: 'Configures world border size and center (Console uses selected world)',
    needsWorldContext: true,
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          arg('get', 'Query current border diameter', 'subcommand'),
          arg('set', 'Set border diameter in blocks', 'subcommand'),
          arg('add', 'Expand or shrink border diameter', 'subcommand'),
          arg('center', 'Set center X Z coordinates', 'subcommand'),
          arg('damage', 'Configure out-of-bounds damage', 'subcommand'),
          arg('warning', 'Configure red edge warning distance/time', 'subcommand'),
        ];
      }
      return [];
    },
  },
  {
    command: 'xp',
    syntax: '/xp <add|set|query> <player> <amount> [levels|points]',
    description: 'Short alias for /experience',
    args: (tokens, ctx) => {
      if (tokens.length === 2) return [arg('add', 'Add XP', 'subcommand'), arg('set', 'Set XP', 'subcommand'), arg('query', 'Check XP', 'subcommand')];
      if (tokens.length === 3) return getPlayerSuggestions(ctx.onlinePlayers);
      if (tokens.length === 4 && tokens[1] !== 'query') return [arg('10', '10 XP'), arg('30', '30 levels/points')];
      if (tokens.length === 5 || (tokens.length === 4 && tokens[1] === 'query')) return [arg('levels', 'Experience levels'), arg('points', 'Raw XP points')];
      return [];
    },
  },
  // Non-vanilla server software utilities preserved for existing workflows
  {
    command: 'tps',
    syntax: '/tps',
    description: '[Paper/Spigot/Forge] Shows server ticks per second',
  },
  {
    command: 'restart',
    syntax: '/restart',
    description: '[Paper/Spigot] Safely restarts the server process',
  },
];

function getVisibleCommands(version: ParsedMinecraftVersion): CommandDef[] {
  return COMMAND_DEFINITIONS.filter((def) => {
    if (def.minVersion && !versionAtLeast(version, def.minVersion)) return false;
    if (def.maxVersion && !versionAtMost(version, def.maxVersion)) return false;
    return true;
  });
}

function getEffectiveSyntax(def: CommandDef, version: ParsedMinecraftVersion): string {
  if (def.command === 'time') {
    return versionAtLeast(version, '26.1')
      ? '/time [world] | <set|add|query|pause|resume|rate> [value] [world]'
      : '/time <set|add|query> <value>';
  }
  return def.syntax;
}

function evaluateTokens(
  tokens: string[],
  ctx: Required<CommandAutocompleteContext>,
  version: ParsedMinecraftVersion
): AutocompleteSuggestion[] {
  const visibleCommands = getVisibleCommands(version);
  const currentToken = tokens[tokens.length - 1] || '';
  const query = currentToken.toLowerCase();

  if (tokens.length <= 1) {
    return visibleCommands
      .filter((def) => def.command.toLowerCase().startsWith(query))
      .map((def) => ({
        text: def.command,
        displayText: def.command,
        description: def.description,
        syntax: getEffectiveSyntax(def, version),
        category: 'command' as const,
        requiresWorldContext: def.needsWorldContext,
      }));
  }

  const rootCommand = tokens[0]?.toLowerCase();
  const commandDef = visibleCommands.find((def) => def.command.toLowerCase() === rootCommand);
  if (!commandDef || !commandDef.args) return [];

  const argSuggestions = commandDef.args(tokens, ctx, version);
  return argSuggestions.filter((item) => item.text.toLowerCase().startsWith(query));
}

function formatRootCommandSuggestion(
  def: CommandDef,
  version: ParsedMinecraftVersion
): AutocompleteSuggestion {
  if (def.command === 'help') {
    return {
      text: '?',
      displayText: '/help → ?',
      description: def.description,
      syntax: '? [command|page]',
      category: 'command',
      requiresWorldContext: def.needsWorldContext,
    };
  }
  if (def.command === '?') {
    return {
      text: '?',
      displayText: '?',
      description: def.description,
      syntax: def.syntax,
      category: 'command',
      requiresWorldContext: def.needsWorldContext,
    };
  }
  return {
    text: `/${def.command}`,
    displayText: `/${def.command}`,
    description: def.description,
    syntax: getEffectiveSyntax(def, version),
    category: 'command',
    requiresWorldContext: def.needsWorldContext,
  };
}

/**
 * Returns version-aware autocomplete suggestions for all vanilla Minecraft commands,
 * online players, and server-designated worlds/dimensions.
 */
export function getCommandSuggestions(
  input: string,
  contextOrPlayers: CommandAutocompleteContext | string[] = {}
): {
  suggestions: AutocompleteSuggestion[];
  activeToken: string;
  tokenIndex: number;
  resolvedVersion: ParsedMinecraftVersion;
} {
  const rawCtx: CommandAutocompleteContext = Array.isArray(contextOrPlayers)
    ? { onlinePlayers: contextOrPlayers }
    : contextOrPlayers;

  const normalizedWorlds = getNormalizedWorlds(rawCtx.worlds, rawCtx.activeWorld);
  const ctx: Required<CommandAutocompleteContext> = {
    onlinePlayers: rawCtx.onlinePlayers || [],
    version: rawCtx.version || '',
    protocol: rawCtx.protocol || 0,
    manualVersion: rawCtx.manualVersion || '',
    worlds: normalizedWorlds,
    activeWorld: rawCtx.activeWorld || normalizedWorlds[0] || DEFAULT_WORLD_NAMES[0],
  };

  const resolvedVersion = parseMinecraftVersion(ctx.version, ctx.protocol, ctx.manualVersion);
  const visibleCommands = getVisibleCommands(resolvedVersion);

  const trimmedLeading = input.startsWith('/') ? input.slice(1) : input;
  const endsWithSpace = input.endsWith(' ');
  const rawTokens = trimmedLeading.split(/\s+/).filter(Boolean);

  if (!input || input === '/') {
    return {
      suggestions: visibleCommands.map((def) => formatRootCommandSuggestion(def, resolvedVersion)),
      activeToken: '',
      tokenIndex: 0,
      resolvedVersion,
    };
  }

  const tokens = [...rawTokens];
  if (endsWithSpace) {
    tokens.push('');
  }

  const currentToken = tokens[tokens.length - 1] || '';
  const tokenIndex = tokens.length - 1;

  if (tokenIndex === 0) {
    const query = currentToken.toLowerCase();
    const matches = visibleCommands.filter((def) =>
      def.command.toLowerCase().startsWith(query)
    );

    return {
      suggestions: matches.map((def) => formatRootCommandSuggestion(def, resolvedVersion)),
      activeToken: currentToken,
      tokenIndex: 0,
      resolvedVersion,
    };
  }

  const rootCommand = tokens[0]?.toLowerCase();
  const commandDef = visibleCommands.find((def) => def.command.toLowerCase() === rootCommand);
  if (!commandDef || !commandDef.args) {
    return { suggestions: [], activeToken: currentToken, tokenIndex, resolvedVersion };
  }

  const argSuggestions = commandDef.args(tokens, ctx, resolvedVersion);
  const query = currentToken.toLowerCase();
  const filtered = argSuggestions.filter((item) =>
    item.text.toLowerCase().startsWith(query)
  );

  return {
    suggestions: filtered,
    activeToken: currentToken,
    tokenIndex,
    resolvedVersion,
  };
}
