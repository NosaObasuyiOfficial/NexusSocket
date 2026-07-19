type ConnectedPlayer = {
    playerId: string;
    username: string;
    walletInfo: any[];
    socket: any;
};
declare class ConnectedPlayersStore {
    private players;
    private usernameIndex;
    add(player: ConnectedPlayer): void;
    remove(playerId: string): void;
    getById(playerId: string): ConnectedPlayer | undefined;
    getByUsername(username: string): ConnectedPlayer | undefined;
}
export declare const connectedPlayersStore: ConnectedPlayersStore;
export {};
//# sourceMappingURL=connectedPlayersStore.d.ts.map