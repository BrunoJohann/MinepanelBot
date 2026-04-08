import type { MinepanelClient } from '../services/minepanel-client.js';

export async function ensureStartAllowed(
  minepanel: MinepanelClient,
  maxRunningServers: number,
  isAdmin: boolean,
): Promise<void> {
  if (isAdmin) {
    return;
  }

  const statuses = await minepanel.getAllStatuses();
  const activeCount = Object.values(statuses).filter((status) => status === 'running' || status === 'starting').length;

  if (activeCount >= maxRunningServers) {
    throw new Error(`Server limit reached. Maximum allowed running servers: ${maxRunningServers}.`);
  }
}

export async function ensureStopAllowed(
  minepanel: MinepanelClient,
  serverId: string,
  rconPort: string,
  rconPassword: string | undefined,
  isAdmin: boolean,
): Promise<void> {
  if (isAdmin) {
    return;
  }

  const players = await minepanel.getOnlinePlayers(serverId, rconPort, rconPassword);
  if (players.online > 0) {
    throw new Error(`Cannot stop "${serverId}" while ${players.online} player(s) are online.`);
  }
}
