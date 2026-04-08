import { Client, Events, GatewayIntentBits, REST, Routes } from 'discord.js';

import { loadConfig } from './config.js';
import { commands } from './commands/index.js';
import { AuditLogService } from './services/audit-log.js';
import { MinepanelClient } from './services/minepanel-client.js';
import { PermissionsStore } from './services/permissions-store.js';
import type { CommandServices } from './types.js';

async function bootstrap(): Promise<void> {
  const config = loadConfig();

  const permissions = new PermissionsStore(config.permissionsFilePath);
  const auditLog = new AuditLogService(config.auditLogFilePath);
  const minepanel = new MinepanelClient(
    config.minepanelUrl,
    config.minepanelUsername,
    config.minepanelPassword,
  );

  await Promise.all([permissions.init(), auditLog.init()]);

  const services: CommandServices = {
    config,
    permissions,
    auditLog,
    minepanel,
  };

  const client = new Client({
    intents: [GatewayIntentBits.Guilds],
  });

  client.once(Events.ClientReady, async (readyClient) => {
    const rest = new REST({ version: '10' }).setToken(config.discordToken);
    await rest.put(
      Routes.applicationGuildCommands(config.discordClientId, config.discordGuildId),
      { body: commands.map((command) => command.data) },
    );

    console.log(`Discord bot ready as ${readyClient.user.tag}`);
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isAutocomplete()) {
      const command = commands.find((candidate) => candidate.data.name === interaction.commandName);
      if (!command?.autocomplete) {
        await interaction.respond([]);
        return;
      }

      try {
        await command.autocomplete(interaction, services);
      } catch {
        await interaction.respond([]);
      }
      return;
    }

    if (!interaction.isChatInputCommand()) {
      return;
    }

    const command = commands.find((candidate) => candidate.data.name === interaction.commandName);
    if (!command) {
      await interaction.reply({ content: 'Unknown command.', ephemeral: true });
      return;
    }

    try {
      await command.execute({ interaction, services });
    } catch (error) {
      await services.auditLog.log({
        command: interaction.commandName,
        outcome: 'failed',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: error instanceof Error ? error.message : 'unknown_error',
      });

      if (interaction.deferred || interaction.replied) {
        await interaction.followUp({
          content: 'An unexpected error occurred while running this command.',
          ephemeral: true,
        });
      } else {
        await interaction.reply({
          content: 'An unexpected error occurred while running this command.',
          ephemeral: true,
        });
      }
    }
  });

  await client.login(config.discordToken);
}

bootstrap().catch((error) => {
  console.error('Bot startup failed', error);
  process.exit(1);
});
