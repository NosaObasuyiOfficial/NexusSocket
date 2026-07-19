import { PrivateMatchRequest } from "../types/matchmaking.types";
declare class PrivateMatchStore {
    private matches;
    private playerIndex;
    private challengerIndex;
    add(match: PrivateMatchRequest): void;
    get(requestId: string): PrivateMatchRequest | undefined;
    hasPlayer(playerId: string): boolean;
    getByPlayerId(playerId: string): PrivateMatchRequest | undefined;
    getByChallengerId(playerId: string): PrivateMatchRequest | undefined;
    remove(requestId: string): void;
}
export declare const privateMatchStore: PrivateMatchStore;
export {};
//# sourceMappingURL=privateMatchStore.d.ts.map