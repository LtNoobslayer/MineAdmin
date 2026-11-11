import { AutocompleteSuggestion } from '../types/minecraft';

interface CommandDef {
  command: string;
  syntax: string;
  description: string;
  args?: (tokens: string[], onlinePlayers: string[]) => AutocompleteSuggestion[];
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
];

const TARGET_SELECTORS = [
  { text: '@a', displayText: '@a (all players)', description: 'Target every connected player' },
  { text: '@p', displayText: '@p (nearest player)', description: 'Target closest player to executor' },
  { text: '@r', displayText: '@r (random player)', description: 'Target a random connected player' },
  { text: '@s', displayText: '@s (self/sender)', description: 'Target current executor' },
];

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

const COMMAND_DEFINITIONS: CommandDef[] = [
  {
    command: 'gamemode',
    syntax: '/gamemode <mode> [player]',
    description: 'Sets player game mode',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return [
          { text: 'survival', displayText: 'survival', description: 'Standard survival mode', category: 'argument' },
          { text: 'creative', displayText: 'creative', description: 'Unlimited blocks and flight', category: 'argument' },
          { text: 'adventure', displayText: 'adventure', description: 'Adventure mode with block restrictions', category: 'argument' },
          { text: 'spectator', displayText: 'spectator', description: 'Free flying ghost mode', category: 'argument' },
        ];
      }
      if (tokens.length === 3) {
        return getPlayerSuggestions(players);
      }
      return [];
    },
  },
  {
    command: 'kick',
    syntax: '/kick <player> [reason]',
    description: 'Disconnects a player from the server',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players, false);
      }
      if (tokens.length === 3) {
        return [
          { text: 'Rule violation', displayText: 'Rule violation', description: 'Standard kick reason', category: 'argument' },
          { text: 'AFK timeout', displayText: 'AFK timeout', description: 'Idle kick', category: 'argument' },
          { text: 'Server maintenance restart', displayText: 'Server maintenance restart', description: 'Maintenance notice', category: 'argument' },
        ];
      }
      return [];
    },
  },
  {
    command: 'ban',
    syntax: '/ban <player> [reason]',
    description: 'Permanently bans a player from the server',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players, false);
      }
      return [];
    },
  },
  {
    command: 'pardon',
    syntax: '/pardon <player>',
    description: 'Removes a player from the server banlist',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players, false);
      }
      return [];
    },
  },
  {
    command: 'op',
    syntax: '/op <player>',
    description: 'Grants server operator permissions to a player',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players, false);
      }
      return [];
    },
  },
  {
    command: 'deop',
    syntax: '/deop <player>',
    description: 'Revokes operator permissions from a player',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players, false);
      }
      return [];
    },
  },
  {
    command: 'teleport',
    syntax: '/teleport [target] <destination | x y z>',
    description: 'Teleports entities or players',
    args: (tokens, players) => {
      if (tokens.length === 2 || tokens.length === 3) {
        return getPlayerSuggestions(players);
      }
      return [];
    },
  },
  {
    command: 'tp',
    syntax: '/tp [target] <destination | x y z>',
    description: 'Short alias for /teleport',
    args: (tokens, players) => {
      if (tokens.length === 2 || tokens.length === 3) {
        return getPlayerSuggestions(players);
      }
      return [];
    },
  },
  {
    command: 'weather',
    syntax: '/weather <clear|rain|thunder> [duration]',
    description: 'Sets world weather condition',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          { text: 'clear', displayText: 'clear', description: 'Sunny, cloudless skies', category: 'argument' },
          { text: 'rain', displayText: 'rain', description: 'Rainfall / snowfall in cold biomes', category: 'argument' },
          { text: 'thunder', displayText: 'thunder', description: 'Thunderstorm with lightning', category: 'argument' },
        ];
      }
      return [];
    },
  },
  {
    command: 'time',
    syntax: '/time <set|add|query> <value>',
    description: 'Controls world clock and day/night cycle',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          { text: 'set', displayText: 'set', description: 'Set clock to specific time', category: 'subcommand' },
          { text: 'add', displayText: 'add', description: 'Add ticks to world time', category: 'subcommand' },
          { text: 'query', displayText: 'query', description: 'Query daytime or day count', category: 'subcommand' },
        ];
      }
      if (tokens.length === 3 && tokens[1] === 'set') {
        return [
          { text: 'day', displayText: 'day (1000)', description: 'Morning sunrise', category: 'argument' },
          { text: 'noon', displayText: 'noon (6000)', description: 'Midday sun overhead', category: 'argument' },
          { text: 'night', displayText: 'night (13000)', description: 'Evening sunset', category: 'argument' },
          { text: 'midnight', displayText: 'midnight (18000)', description: 'Darkest midnight', category: 'argument' },
        ];
      }
      return [];
    },
  },
  {
    command: 'whitelist',
    syntax: '/whitelist <on|off|add|remove|list|reload> [player]',
    description: 'Manages server access whitelist',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return [
          { text: 'add', displayText: 'add <player>', description: 'Add player to whitelist', category: 'subcommand' },
          { text: 'remove', displayText: 'remove <player>', description: 'Remove player from whitelist', category: 'subcommand' },
          { text: 'on', displayText: 'on', description: 'Enable whitelist enforcement', category: 'subcommand' },
          { text: 'off', displayText: 'off', description: 'Disable whitelist (anyone can join)', category: 'subcommand' },
          { text: 'list', displayText: 'list', description: 'Show all whitelisted accounts', category: 'subcommand' },
          { text: 'reload', displayText: 'reload', description: 'Reload whitelist.json from disk', category: 'subcommand' },
        ];
      }
      if (tokens.length === 3 && (tokens[1] === 'add' || tokens[1] === 'remove')) {
        return getPlayerSuggestions(players, false);
      }
      return [];
    },
  },
  {
    command: 'give',
    syntax: '/give <player> <item> [amount]',
    description: 'Gives an item to a player',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players);
      }
      if (tokens.length === 3) {
        return COMMON_ITEMS.map((item) => ({
          text: item,
          displayText: item.replace('minecraft:', ''),
          description: 'Standard Minecraft item',
          category: 'argument',
        }));
      }
      if (tokens.length === 4) {
        return [
          { text: '1', displayText: '1', description: 'Single item', category: 'argument' },
          { text: '16', displayText: '16', description: 'Quarter stack', category: 'argument' },
          { text: '64', displayText: '64', description: 'Full stack', category: 'argument' },
        ];
      }
      return [];
    },
  },
  {
    command: 'say',
    syntax: '/say <message>',
    description: 'Broadcasts a message to all players in chat',
  },
  {
    command: 'title',
    syntax: '/title <player> <title|subtitle|actionbar|clear> <text>',
    description: 'Displays big on-screen title banner to players',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players);
      }
      if (tokens.length === 3) {
        return [
          { text: 'title', displayText: 'title', description: 'Main large screen headline', category: 'subcommand' },
          { text: 'subtitle', displayText: 'subtitle', description: 'Secondary headline under title', category: 'subcommand' },
          { text: 'actionbar', displayText: 'actionbar', description: 'Text above hotbar HUD', category: 'subcommand' },
          { text: 'clear', displayText: 'clear', description: 'Clear active titles', category: 'subcommand' },
        ];
      }
      return [];
    },
  },
  {
    command: 'difficulty',
    syntax: '/difficulty <peaceful|easy|normal|hard>',
    description: 'Sets server difficulty level',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          { text: 'peaceful', displayText: 'peaceful', description: 'No hostile mobs, health regens', category: 'argument' },
          { text: 'easy', displayText: 'easy', description: 'Hostile mobs deal reduced damage', category: 'argument' },
          { text: 'normal', displayText: 'normal', description: 'Standard survival balance', category: 'argument' },
          { text: 'hard', displayText: 'hard', description: 'High mob damage, starvation kills', category: 'argument' },
        ];
      }
      return [];
    },
  },
  {
    command: 'gamerule',
    syntax: '/gamerule <rule> [value]',
    description: 'Configures game rules and world flags',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [
          { text: 'keepInventory', displayText: 'keepInventory', description: 'Keep items on death', category: 'argument' },
          { text: 'mobGriefing', displayText: 'mobGriefing', description: 'Creeper/enderman block damage', category: 'argument' },
          { text: 'doDaylightCycle', displayText: 'doDaylightCycle', description: 'Sun and moon movement', category: 'argument' },
          { text: 'doWeatherCycle', displayText: 'doWeatherCycle', description: 'Natural rain/thunder storms', category: 'argument' },
          { text: 'doFireTick', displayText: 'doFireTick', description: 'Fire spreading and extinguishing', category: 'argument' },
          { text: 'fallDamage', displayText: 'fallDamage', description: 'Damage taken from falling', category: 'argument' },
        ];
      }
      if (tokens.length === 3) {
        return [
          { text: 'true', displayText: 'true', description: 'Enable rule', category: 'argument' },
          { text: 'false', displayText: 'false', description: 'Disable rule', category: 'argument' },
        ];
      }
      return [];
    },
  },
  {
    command: 'kill',
    syntax: '/kill [player|entity]',
    description: 'Kills entities or players',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players);
      }
      return [];
    },
  },
  {
    command: 'clear',
    syntax: '/clear [player] [item] [maxCount]',
    description: 'Clears items from player inventory',
    args: (tokens, players) => {
      if (tokens.length === 2) {
        return getPlayerSuggestions(players);
      }
      return [];
    },
  },
  {
    command: 'save-all',
    syntax: '/save-all [flush]',
    description: 'Forces server to save all world chunks and player data to disk',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [{ text: 'flush', displayText: 'flush', description: 'Save all immediately on main thread', category: 'argument' }];
      }
      return [];
    },
  },
  {
    command: 'stop',
    syntax: '/stop',
    description: 'Safely shuts down the Minecraft server',
  },
  {
    command: 'restart',
    syntax: '/restart',
    description: 'Restarts the server process (Paper/Spigot)',
  },
  {
    command: 'reload',
    syntax: '/reload [confirm]',
    description: 'Reloads server configuration, datapacks, and plugins',
    args: (tokens) => {
      if (tokens.length === 2) {
        return [{ text: 'confirm', displayText: 'confirm', description: 'Confirm reload', category: 'argument' }];
      }
      return [];
    },
  },
  {
    command: 'list',
    syntax: '/list [uuids]',
    description: 'Lists all connected online players',
  },
  {
    command: 'tps',
    syntax: '/tps',
    description: 'Displays server ticks per second for past 1m, 5m, 15m',
  },
  {
    command: 'seed',
    syntax: '/seed',
    description: 'Displays the world generation seed',
  },
  {
    command: 'help',
    syntax: '/help [command]',
    description: 'Shows help and usage guide for commands',
  },
];

/**
 * Returns autocomplete suggestions based on the current input string
 * and the list of currently online players.
 */
export function getCommandSuggestions(
  input: string,
  onlinePlayers: string[] = []
): { suggestions: AutocompleteSuggestion[]; activeToken: string; tokenIndex: number } {
  const trimmedLeading = input.startsWith('/') ? input.slice(1) : input;
  
  // Split on whitespace but preserve if ending with space
  const endsWithSpace = input.endsWith(' ');
  const rawTokens = trimmedLeading.split(/\s+/).filter(Boolean);
  
  // If input is empty or just "/"
  if (!input || input === '/') {
    return {
      suggestions: COMMAND_DEFINITIONS.map((def) => ({
        text: `/${def.command}`,
        displayText: `/${def.command}`,
        description: def.description,
        syntax: def.syntax,
        category: 'command',
      })),
      activeToken: '',
      tokenIndex: 0,
    };
  }

  // Tokens array for argument evaluation
  const tokens = [...rawTokens];
  if (endsWithSpace) {
    tokens.push('');
  }

  const currentToken = tokens[tokens.length - 1] || '';
  const tokenIndex = tokens.length - 1;

  // Matching root command (token 0)
  if (tokenIndex === 0) {
    const query = currentToken.toLowerCase();
    const matches = COMMAND_DEFINITIONS.filter((def) =>
      def.command.toLowerCase().startsWith(query)
    );

    return {
      suggestions: matches.map((def) => ({
        text: `/${def.command}`,
        displayText: `/${def.command}`,
        description: def.description,
        syntax: def.syntax,
        category: 'command',
      })),
      activeToken: currentToken,
      tokenIndex: 0,
    };
  }

  // Matching subcommands or arguments
  const rootCommand = tokens[0]?.toLowerCase();
  const commandDef = COMMAND_DEFINITIONS.find((def) => def.command.toLowerCase() === rootCommand);

  if (!commandDef || !commandDef.args) {
    return { suggestions: [], activeToken: currentToken, tokenIndex };
  }

  const argSuggestions = commandDef.args(tokens, onlinePlayers);
  const query = currentToken.toLowerCase();
  
  const filtered = argSuggestions.filter((item) =>
    item.text.toLowerCase().startsWith(query)
  );

  return {
    suggestions: filtered,
    activeToken: currentToken,
    tokenIndex,
  };
}
