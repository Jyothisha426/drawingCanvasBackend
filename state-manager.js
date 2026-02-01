/**
 * StateManager
 * Manages canvas state and undo/redo history.
 * Uses full-state snapshots for simplicity and reliability.
 */
class StateManager {
  constructor() {
    this.state = [];
    this.history = []; // Array of state snapshots
    this.historyIndex = -1; // Pointer to current snapshot
  }

  /* ================= Public API ================= */

  getState() {
    return this.state;
  }

  addStroke(stroke) {
    if (!stroke) return;

    this.state.push(stroke);
    this.#saveSnapshot();
  }

  moveStroke(id, updates) {
    if (!id || !updates) return;

    const stroke = this.state.find((s) => s.id === id);
    if (!stroke) return;

    Object.assign(stroke, updates);
    this.#saveSnapshot();
  }

  undo() {
    if (!this.canUndo()) return false;

    this.historyIndex--;
    this.state = this.#clone(this.history[this.historyIndex]);
    return true;
  }

  redo() {
    if (!this.canRedo()) return false;

    this.historyIndex++;
    this.state = this.#clone(this.history[this.historyIndex]);
    return true;
  }

  clear() {
    this.state = [];
    this.history = [[]];
    this.historyIndex = 0;
  }

  canUndo() {
    return this.historyIndex > 0;
  }

  canRedo() {
    return this.historyIndex < this.history.length - 1;
  }

  /* ================= Internal Helpers ================= */

  /**
   * Saves a deep copy of the current state to history.
   * Trims any "future" history if user branched after undo.
   */
  #saveSnapshot() {
    // Remove future states if we are not at the end
    if (this.historyIndex < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIndex + 1);
    }

    this.history.push(this.#clone(this.state));
    this.historyIndex++;
  }

  /**
   * Deep clone utility.
   * JSON clone is sufficient here since state is plain data.
   */
  #clone(data) {
    return JSON.parse(JSON.stringify(data));
  }
}

module.exports = StateManager;
