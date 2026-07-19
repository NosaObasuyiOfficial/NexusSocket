import WebSocket from "ws";
export declare function handlePrivateMatchRequest(data: any, senderSocket: WebSocket): void;
export declare function handlePrivateMatchAccept(data: any): void;
export declare function handlePrivateMatchDecline(data: any): void;
export declare function handlePrivateMatchTimeout(requestId: string): void;
export declare function handleCancelPrivateMatch(data: any): void;
export declare function handlePrivateMatchDisconnect(playerId: string): boolean;
//# sourceMappingURL=privateMatchService.d.ts.map