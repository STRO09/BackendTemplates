import { Server } from "socket.io";

import SocketProvider from "./provider.interface.js";
import Connection from "./connection.js";
import RoomRegistry from "./room-registry.js";

class SocketIOProvider extends SocketProvider {
  #io = null;
  #registry = new RoomRegistry();

  initialize(server, options = {}) {
    if (this.#io) return;
    this.#io = new Server(server, options);

    this.#io.on("connection", (socket) => {
      const connection = new Connection({
        id: socket.id,
        query: { ...socket.handshake.query },
        write: (event, payload) => socket.emit(event, payload),
        close: () => socket.disconnect(true),
      });

      socket.onAny((event, payload) => connection.receive(event, payload));
      socket.on("disconnect", (reason) => connection.closed(reason));

      this.#registry.add(connection);
      socket.data.connection = connection;
    });
  }

  onConnection(handler) {
    this.#ensureInitialized();
    // Runs after the listener in initialize(), which created the Connection.
    this.#io.on("connection", (socket) => handler(socket.data.connection));
  }

  emit(event, payload) {
    this.#registry.emit(event, payload);
  }

  emitToRoom(room, event, payload) {
    this.#registry.emitToRoom(room, event, payload);
  }

  join(connection, room) {
    this.#registry.join(connection, room);
  }

  leave(connection, room) {
    this.#registry.leave(connection, room);
  }

  #ensureInitialized() {
    if (!this.#io) {
      throw new Error("Socket provider has not been initialized.");
    }
  }

  close() {
    this.#io?.close();
    this.#io = null;
  }
}

export default new SocketIOProvider();