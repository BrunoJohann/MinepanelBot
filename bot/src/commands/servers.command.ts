import { SlashCommandBuilder } from 'discord.js';

import { canRunServerCommand, isDiscordAdmin } from '../guards/authorization.js';
import { canListPlayers, formatServerList, resolveRconPort } from '../utils/server-utils.js';
import type { BotCommand, ServerListView } from '../types.js';

export const serversCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('servers')
    .setDescription('List servers from Minepanel')
    .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List all servers'))
    .toJSON(),

  async execute({ interaction, services }) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({ content: 'This command can only be used inside a server.', ephemeral: true });
      return;
    }

    if (!(await canRunServerCommand(interaction, services.permissions))) {
      await services.auditLog.log({
        command: 'servers list',
        outcome: 'denied',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: 'permission_denied',
      });
      await interaction.reply({ content: 'You are not allowed to run server commands.', ephemeral: true });
      return;
    }

    await interaction.deferReply();

    try {
      const [servers, statuses] = await Promise.all([
        services.minepanel.listServers(),
        services.minepanel.getAllStatuses(),
      ]);

      const isAdmin = isDiscordAdmin(interaction);
      const serverViews = await Promise.all(
        servers.map(async (server): Promise<ServerListView> => {
          const config = await services.minepanel.getServerConfig(server.id);
          const hostname = await services.minepanel.getProxyHostname(server.id);

          let playerCount = 'N/A';
          if (canListPlayers(config)) {
            try {
              const players = await services.minepanel.getOnlinePlayers(server.id, resolveRconPort(config), config.rconPassword);
              playerCount = `${players.online}/${players.max}`;
            } catch {
              playerCount = 'N/A';
            }
          } else if (isAdmin) {
            playerCount = 'RCON disabled';
          }

          return {
            id: server.id,
            name: server.serverName,
            status: statuses[server.id] ?? 'not_found',
            playerCount,
            connectionUrl: hostname ? hostname : `${server.id}:${server.port}`,
          };
        }),
      );

      await services.auditLog.log({
        command: 'servers list',
        outcome: 'success',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
      });

      await interaction.editReply(formatServerList(serverViews));
    } catch (error) {
      await services.auditLog.log({
        command: 'servers list',
        outcome: 'failed',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: error instanceof Error ? error.message : 'unknown_error',
      });
      await interaction.editReply('Failed to fetch servers from Minepanel.');
    }
  },
};
