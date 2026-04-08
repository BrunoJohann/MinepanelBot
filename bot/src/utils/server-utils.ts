import type {
  MinepanelPlayersResponse,
  MinepanelServerConfig,
  MinepanelServerListItem,
  MinepanelServerResource,
  MinepanelServerStatus,
  ServerListView,
} from '../types.js';

const SERVER_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function validateServerId(serverId: string): string {
  const normalized = serverId.trim();
  if (!SERVER_ID_PATTERN.test(normalized)) {
    throw new Error('Invalid server ID. Use only letters, numbers, hyphens, and underscores.');
  }
  return normalized;
}

export function canListPlayers(config: MinepanelServerConfig): boolean {
  return config.edition === 'BEDROCK' || Boolean(config.enableRcon && config.rconPort);
}

export function resolveRconPort(config: MinepanelServerConfig): string {
  if (config.rconPort) {
    return config.rconPort;
  }

  if (config.edition === 'BEDROCK') {
    return '19132';
  }

  throw new Error(`Server "${config.id}" does not expose RCON, so player listing is unavailable.`);
}

export function formatServerList(servers: ServerListView[]): string {
  if (servers.length === 0) {
    return 'No servers found in Minepanel.';
  }

  return servers
    .map(
      (server) =>
        [
          `**${server.name}** (\`${server.id}\`)`,
          `Status: ${server.status}`,
          `Players: ${server.playerCount}`,
          `Connect: ${server.connectionUrl}`,
        ].join('\n'),
    )
    .join('\n\n');
}

export function formatStatusReply(
  server: MinepanelServerListItem,
  status: MinepanelServerStatus,
  resources: MinepanelServerResource | undefined,
  uptime: string,
): string {
  return [
    `**${server.serverName}** (\`${server.id}\`)`,
    `Status: ${status}`,
    `CPU: ${resources?.cpuUsage ?? 'N/A'}`,
    `RAM: ${resources?.memoryUsage ?? 'N/A'} / ${resources?.memoryLimit ?? 'N/A'}`,
    `Uptime: ${uptime}`,
  ].join('\n');
}

export function formatPlayersReply(serverName: string, players: MinepanelPlayersResponse): string {
  const lines = [
    `**${serverName}**`,
    `Online: ${players.online}/${players.max}`,
  ];

  if (players.players.length === 0) {
    lines.push('Players: none');
  } else {
    lines.push(`Players: ${players.players.join(', ')}`);
  }

  return lines.join('\n');
}
