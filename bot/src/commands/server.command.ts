import { SlashCommandBuilder } from 'discord.js';

import { canRunServerCommand, isDiscordAdmin } from '../guards/authorization.js';
import { ensureStartAllowed, ensureStopAllowed } from '../rules/server-rules.js';
import { formatPlayersReply, formatStatusReply, resolveRconPort, validateServerId } from '../utils/server-utils.js';
import type { BotCommand } from '../types.js';

async function getValidatedServerConfig(serverId: string, services: Parameters<BotCommand['execute']>[0]['services']) {
  const normalizedServerId = validateServerId(serverId);
  const server = await services.minepanel.getServerConfig(normalizedServerId);
  return { normalizedServerId, server };
}

export const serverCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('server')
    .setDescription('Manage a Minecraft server through Minepanel')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('start')
        .setDescription('Start a server')
        .addStringOption((option) =>
          option.setName('server').setDescription('Server name').setRequired(true).setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('stop')
        .setDescription('Stop a server')
        .addStringOption((option) =>
          option.setName('server').setDescription('Server name').setRequired(true).setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('restart')
        .setDescription('Restart a server')
        .addStringOption((option) =>
          option.setName('server').setDescription('Server name').setRequired(true).setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('status')
        .setDescription('Show server status')
        .addStringOption((option) =>
          option.setName('server').setDescription('Server name').setRequired(true).setAutocomplete(true),
        ),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('players')
        .setDescription('Show online players')
        .addStringOption((option) =>
          option.setName('server').setDescription('Server name').setRequired(true).setAutocomplete(true),
        ),
    )
    .toJSON(),

  async autocomplete(interaction, services) {
    const focusedValue = interaction.options.getFocused().toLowerCase();

    try {
      const servers = await services.minepanel.listServers();
      const choices = servers
        .filter((server) => {
          const name = server.serverName.toLowerCase();
          const id = server.id.toLowerCase();
          return name.includes(focusedValue) || id.includes(focusedValue);
        })
        .slice(0, 25)
        .map((server) => ({
          name: `${server.serverName} (${server.id})`.slice(0, 100),
          value: server.id,
        }));

      await interaction.respond(choices);
    } catch {
      await interaction.respond([]);
    }
  },

  async execute({ interaction, services }) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({ content: 'This command can only be used inside a server.', ephemeral: true });
      return;
    }

    if (!(await canRunServerCommand(interaction, services.permissions))) {
      await services.auditLog.log({
        command: `server ${interaction.options.getSubcommand()}`,
        outcome: 'denied',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: 'permission_denied',
      });
      await interaction.reply({ content: 'You are not allowed to run server commands.', ephemeral: true });
      return;
    }

    const subcommand = interaction.options.getSubcommand();
    const serverId = interaction.options.getString('server', true);
    const isAdmin = isDiscordAdmin(interaction);

    await interaction.deferReply({ ephemeral: subcommand === 'players' ? true : false });

    try {
      const { normalizedServerId, server } = await getValidatedServerConfig(serverId, services);

      if (subcommand === 'start') {
        await ensureStartAllowed(services.minepanel, services.config.maxRunningServers, isAdmin);
        const result = await services.minepanel.startServer(normalizedServerId);
        await interaction.editReply(result.success ? `Starting \`${normalizedServerId}\`.` : result.message);
        await services.auditLog.log({
          command: 'server start',
          outcome: result.success ? 'success' : 'failed',
          userId: interaction.user.id,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
          serverId: normalizedServerId,
          details: result.message,
        });
        return;
      }

      if (subcommand === 'stop') {
        const rconPort = resolveRconPort(server);
        await ensureStopAllowed(services.minepanel, normalizedServerId, rconPort, server.rconPassword, isAdmin);
        const result = await services.minepanel.stopServer(normalizedServerId);
        const suffix = isAdmin ? ' Admin override available if players were online.' : '';
        await interaction.editReply(result.success ? `Stopping \`${normalizedServerId}\`.${suffix}` : result.message);
        await services.auditLog.log({
          command: 'server stop',
          outcome: result.success ? 'success' : 'failed',
          userId: interaction.user.id,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
          serverId: normalizedServerId,
          details: result.message,
        });
        return;
      }

      if (subcommand === 'restart') {
        const result = await services.minepanel.restartServer(normalizedServerId);
        await interaction.editReply(result.success ? `Restarting \`${normalizedServerId}\`.` : result.message);
        await services.auditLog.log({
          command: 'server restart',
          outcome: result.success ? 'success' : 'failed',
          userId: interaction.user.id,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
          serverId: normalizedServerId,
          details: result.message,
        });
        return;
      }

      if (subcommand === 'status') {
        const [status, resources, info] = await Promise.all([
          services.minepanel.getServerStatus(normalizedServerId),
          services.minepanel.getAllResources(),
          services.minepanel.getServerInfo(normalizedServerId),
        ]);

        await interaction.editReply(
          formatStatusReply(server, status.status, resources[normalizedServerId], info.lastUpdated ?? 'N/A'),
        );
        await services.auditLog.log({
          command: 'server status',
          outcome: 'success',
          userId: interaction.user.id,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
          serverId: normalizedServerId,
        });
        return;
      }

      if (subcommand === 'players') {
        const players = await services.minepanel.getOnlinePlayers(
          normalizedServerId,
          resolveRconPort(server),
          server.rconPassword,
        );
        await interaction.editReply(formatPlayersReply(server.serverName, players));
        await services.auditLog.log({
          command: 'server players',
          outcome: 'success',
          userId: interaction.user.id,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
          serverId: normalizedServerId,
        });
        return;
      }
    } catch (error) {
      const details = error instanceof Error ? error.message : 'unknown_error';
      await services.auditLog.log({
        command: `server ${subcommand}`,
        outcome: 'failed',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        serverId,
        details,
      });
      await interaction.editReply(details);
    }
  },
};
