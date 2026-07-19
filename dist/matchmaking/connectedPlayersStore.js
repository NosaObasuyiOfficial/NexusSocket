"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.connectedPlayersStore = void 0;
class ConnectedPlayersStore {
    players = new Map(); // playerId → player
    usernameIndex = new Map();
    add(player) {
        this.players.set(player.playerId, player);
        this.usernameIndex.set(player.username.toLowerCase(), player);
    }
    remove(playerId) {
        const player = this.players.get(playerId);
        if (player) {
            this.usernameIndex.delete(player.username.toLowerCase());
        }
        this.players.delete(playerId);
    }
    getById(playerId) {
        return this.players.get(playerId);
    }
    getByUsername(username) {
        return this.usernameIndex.get(username.toLowerCase());
    }
}
exports.connectedPlayersStore = new ConnectedPlayersStore();
//# sourceMappingURL=connectedPlayersStore.js.map