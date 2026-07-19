import { PendingMatch } from "../types/matchmaking.types";
declare class PendingMatchStore {
    private matches;
    add(match: PendingMatch): void;
    get(matchId: string): PendingMatch | undefined;
    getByPlayerId(playerId: string): PendingMatch | undefined;
    remove(matchId: string): void;
}
export declare const pendingMatchStore: PendingMatchStore;
export {};
//# sourceMappingURL=pendingMatchStore.d.ts.map