const StateManager = require("./state-manager");

/**
 * Rooms
 * Manages all active collaborative rooms in memory.
 * Each room contains:
 *  - users: Map of connected users
 *  - state: StateManager instance for canvas/data state
 */
class Rooms {
  constructor() {
    // Map<roomId, { users: Map, state: StateManager }>
    this.rooms = new Map();
  }

  /**
   * Returns an existing room or creates a new one if it doesn't exist.
   * @param {string} roomId
   */
  get(roomId) {
    if (!roomId) {
      throw new Error("roomId is required");
    }

    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, this.createRoom());
    }

    return this.rooms.get(roomId);
  }

  /**
   * Internal helper to initialize a new room structure.
   */
  createRoom() {
    return {
      users: new Map(),
      state: new StateManager(),
    };
  }
}

// Export a singleton so all imports share the same room store
module.exports = new Rooms();
