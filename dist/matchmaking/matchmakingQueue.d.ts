import { QueuePlayer, Team } from "../types/matchmaking.types";
declare class MatchmakingQueue {
    private soloQueue;
    private teamQueue;
    addPlayer(player: QueuePlayer): void;
    removePlayer(playerId: string): void;
    extractTeammatesOf(disconnectedPlayerId: string): QueuePlayer[];
    getSoloQueue(): QueuePlayer[];
    getTeamQueue(): Team[];
    addTeam(team: Team): void;
    removeTeam(teamId: string): void;
    removeSoloByIndexes(indexes: number[]): void;
    removeTeamsByIds(teamId1: string, teamId2: string): void;
}
export declare const matchmakingQueue: MatchmakingQueue;
export {};
//# sourceMappingURL=matchmakingQueue.d.ts.map