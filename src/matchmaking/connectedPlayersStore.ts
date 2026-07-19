type ConnectedPlayer = {
  playerId: string;
  username: string;
  walletInfo: any[];
  socket: any;
};

class ConnectedPlayersStore {
  private players = new Map<string, ConnectedPlayer>(); // playerId → player

  private usernameIndex = new Map<string, ConnectedPlayer>();

  add(player: ConnectedPlayer) {
    this.players.set(player.playerId, player);
    this.usernameIndex.set(player.username.toLowerCase(), player);
  }

  remove(playerId: string) {
    const player = this.players.get(playerId);

    if (player) {
      this.usernameIndex.delete(player.username.toLowerCase());
    }

    this.players.delete(playerId);
  }

  getById(playerId: string): ConnectedPlayer | undefined {
    return this.players.get(playerId);
  }

  getByUsername(username: string) {
    return this.usernameIndex.get(username.toLowerCase());
  }
}

export const connectedPlayersStore = new ConnectedPlayersStore();
