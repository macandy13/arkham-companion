import { type StoreApi } from 'zustand/vanilla';
import type { CampaignId, GameStore, GameSummary } from '@arkham/engine';
import { type AppState, type ImportedFile } from './app_state';

/**
 * The open game and the campaign it belongs to, which deleting either must close
 * (`createAppStore`).
 */
interface OpenOnTable {
  /** The campaign the open game belongs to, if any. */
  campaignId(): CampaignId | undefined;
  /** Closes the open game. */
  close(): void;
}

/** The games of campaign `campaignId`, most recently played first. */
export async function gamesOf(
  gameStore: GameStore,
  campaignId: CampaignId,
): Promise<GameSummary[]> {
  return (await gameStore.listGames()).filter((game) => game.campaignId === campaignId);
}

/**
 * The library's operations on stored games and campaigns, apart from playing them: listing,
 * renaming, duplicating, deleting, exporting and importing (`AppState`). `open` closes the open
 * game when it, or its campaign, is deleted.
 */
export function libraryActions(
  gameStore: GameStore,
  set: StoreApi<AppState>['setState'],
  get: StoreApi<AppState>['getState'],
  open: OpenOnTable,
): Pick<
  AppState,
  | 'refresh'
  | 'renameGame'
  | 'duplicateGame'
  | 'deleteGame'
  | 'renameCampaign'
  | 'deleteCampaign'
  | 'exportGame'
  | 'exportCampaign'
  | 'importFile'
> {
  return {
    async refresh() {
      const [games, campaigns] = await Promise.all([
        gameStore.listGames(),
        gameStore.listCampaigns(),
      ]);
      set({ games, campaigns });
    },
    async renameGame(gameId, title) {
      await gameStore.renameGame(gameId, title);
      await get().refresh();
    },
    async duplicateGame(gameId, title) {
      const copyId = await gameStore.duplicateGame(gameId, title);
      await get().refresh();
      return copyId;
    },
    async deleteGame(gameId) {
      await gameStore.deleteGame(gameId);
      if (get().current?.gameId === gameId) open.close();
      await get().refresh();
    },
    async renameCampaign(campaignId, title) {
      await gameStore.renameCampaign(campaignId, title);
      const shown = get().campaign;
      if (shown?.campaignId === campaignId) set({ campaign: { ...shown, title } });
      await get().refresh();
    },
    async deleteCampaign(campaignId) {
      await gameStore.deleteCampaign(campaignId);
      if (open.campaignId() === campaignId) open.close();
      if (get().campaign?.campaignId === campaignId) set({ campaign: undefined });
      await get().refresh();
    },
    async exportGame(gameId) {
      const loaded = await gameStore.loadGame(gameId);
      if (!loaded) throw new Error(`Unknown game ${gameId}`);
      const { title, createdAt } = loaded.summary;
      // The export modules bring zod, so they load when a file is exported or imported, not
      // with the app.
      const { serialiseGameExport } = await import('../storage/gameExport');
      return serialiseGameExport(title, createdAt, await gameStore.loadEvents(gameId));
    },
    async exportCampaign(campaignId) {
      const loaded = await gameStore.loadCampaign(campaignId);
      if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
      const games = await gamesOf(gameStore, campaignId);
      const { serialiseCampaignExport } = await import('../storage/campaignExport');
      return serialiseCampaignExport(
        loaded.summary,
        await gameStore.loadCampaignEvents(campaignId),
        await Promise.all(
          games.map(async ({ gameId, title, createdAt }) => ({
            title,
            createdAt,
            events: await gameStore.loadEvents(gameId),
          })),
        ),
      );
    },
    async importFile(text) {
      const { parseExportFile } = await import('../storage/campaignExport');
      const parsed = parseExportFile(text);
      const imported: ImportedFile =
        parsed.kind === 'game'
          ? { kind: 'game', gameId: await gameStore.importGame(parsed.game) }
          : { kind: 'campaign', campaignId: await gameStore.importCampaign(parsed.campaign) };
      await get().refresh();
      return imported;
    },
  };
}
