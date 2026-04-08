import { SlashCommandBuilder } from 'discord.js';

import { canManagePermissions } from '../guards/authorization.js';
import type { BotCommand } from '../types.js';

export const permissionCommand: BotCommand = {
  data: new SlashCommandBuilder()
    .setName('permission')
    .setDescription('Manage bot permissions')
    .addSubcommand((subcommand) =>
      subcommand
        .setName('add')
        .setDescription('Add an allowed user or role')
        .addUserOption((option) => option.setName('user').setDescription('Discord user to allow'))
        .addRoleOption((option) => option.setName('role').setDescription('Discord role to allow')),
    )
    .addSubcommand((subcommand) =>
      subcommand
        .setName('remove')
        .setDescription('Remove an allowed user or role')
        .addUserOption((option) => option.setName('user').setDescription('Discord user to remove'))
        .addRoleOption((option) => option.setName('role').setDescription('Discord role to remove')),
    )
    .addSubcommand((subcommand) => subcommand.setName('list').setDescription('List allowed users and roles'))
    .toJSON(),

  async execute({ interaction, services }) {
    if (!interaction.inCachedGuild()) {
      await interaction.reply({ content: 'This command can only be used inside a server.', ephemeral: true });
      return;
    }

    if (!(await canManagePermissions(interaction))) {
      await services.auditLog.log({
        command: `permission ${interaction.options.getSubcommand()}`,
        outcome: 'denied',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: 'admin_only',
      });
      await interaction.reply({ content: 'Only Discord admins can manage bot permissions.', ephemeral: true });
      return;
    }

    const subcommand = interaction.options.getSubcommand();

    try {
      if (subcommand === 'list') {
        const state = await services.permissions.getState();
        const users = state.allowedUsers.length > 0 ? state.allowedUsers.map((id) => `<@${id}>`).join(', ') : 'none';
        const roles = state.allowedRoles.length > 0 ? state.allowedRoles.map((id) => `<@&${id}>`).join(', ') : 'none';

        await interaction.reply({
          content: [`**Allowed users**: ${users}`, `**Allowed roles**: ${roles}`].join('\n'),
          ephemeral: true,
        });
        await services.auditLog.log({
          command: 'permission list',
          outcome: 'success',
          userId: interaction.user.id,
          guildId: interaction.guildId,
          channelId: interaction.channelId,
        });
        return;
      }

      const user = interaction.options.getUser('user');
      const role = interaction.options.getRole('role');

      if ((!user && !role) || (user && role)) {
        await interaction.reply({
          content: 'Provide exactly one target: either `user` or `role`.',
          ephemeral: true,
        });
        return;
      }

      if (subcommand === 'add') {
        if (user) {
          await services.permissions.addUser(user.id);
          await interaction.reply({ content: `Added ${user} to the allowed users list.`, ephemeral: true });
        } else if (role) {
          await services.permissions.addRole(role.id);
          await interaction.reply({ content: `Added ${role} to the allowed roles list.`, ephemeral: true });
        }
      }

      if (subcommand === 'remove') {
        if (user) {
          await services.permissions.removeUser(user.id);
          await interaction.reply({ content: `Removed ${user} from the allowed users list.`, ephemeral: true });
        } else if (role) {
          await services.permissions.removeRole(role.id);
          await interaction.reply({ content: `Removed ${role} from the allowed roles list.`, ephemeral: true });
        }
      }

      await services.auditLog.log({
        command: `permission ${subcommand}`,
        outcome: 'success',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: user?.id ?? role?.id,
      });
    } catch (error) {
      await services.auditLog.log({
        command: `permission ${subcommand}`,
        outcome: 'failed',
        userId: interaction.user.id,
        guildId: interaction.guildId,
        channelId: interaction.channelId,
        details: error instanceof Error ? error.message : 'unknown_error',
      });
      await interaction.reply({
        content: error instanceof Error ? error.message : 'Failed to update permissions.',
        ephemeral: true,
      });
    }
  },
};
