// // matchmaking/privateMatchStore.ts
import { PrivateMatchRequest } from "../types/matchmaking.types";

class PrivateMatchStore {
  private matches = new Map<string, PrivateMatchRequest>();

  // playerId -> requestId
  private playerIndex = new Map<string, string>();

  // challengerId -> requestId
  private challengerIndex = new Map<string, string>();

  add(match: PrivateMatchRequest) {
    this.matches.set(match.requestId, match);

    for (const player of match.challengerTeam) {
      this.playerIndex.set(player.playerId, match.requestId);
      this.challengerIndex.set(player.playerId, match.requestId);
    }

    for (const player of match.opponentTeam) {
      this.playerIndex.set(player.playerId, match.requestId);
    }
  }

  get(requestId: string) {
    return this.matches.get(requestId);
  }

  hasPlayer(playerId: string): boolean {
    return this.playerIndex.has(playerId);
  }

  getByPlayerId(playerId: string) {
    const requestId = this.playerIndex.get(playerId);

    if (!requestId) return undefined;

    return this.matches.get(requestId);
  }

  getByChallengerId(playerId: string) {
    const requestId = this.challengerIndex.get(playerId);

    if (!requestId) return undefined;

    return this.matches.get(requestId);
  }

  remove(requestId: string) {
    const match = this.matches.get(requestId);

    if (!match) return;

    clearTimeout(match.timeoutHandle);

    for (const player of match.challengerTeam) {
      this.playerIndex.delete(player.playerId);
      this.challengerIndex.delete(player.playerId);
    }

    for (const player of match.opponentTeam) {
      this.playerIndex.delete(player.playerId);
    }

    this.matches.delete(requestId);
  }
}

export const privateMatchStore = new PrivateMatchStore();
