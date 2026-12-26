const HISTORY = 100;

/** Menyimpan papan yang sedang tampil beserta riwayatnya untuk urungkan dan ulangi. */
export function createStore(initial, onChange) {
  let past = [];
  let present = initial;
  let future = [];

  const show = (board, reason) => {
    present = board;
    onChange(board, reason);
  };

  return {
    get board() {
      return present;
    },

    /** `from` diisi saat beberapa perubahan kecil dihitung satu langkah urungkan. */
    change(next, { from = present } = {}) {
      if (next !== from) {
        past = [...past, from].slice(-HISTORY);
        future = [];
      }
      if (next !== present) show(next, "change");
    },

    /** Perubahan sementara, misalnya selama kartu masih diangkat dengan keyboard. */
    preview(next) {
      if (next !== present) show(next, "preview");
    },

    undo() {
      if (past.length === 0) return false;
      future = [present, ...future];
      const board = past.at(-1);
      past = past.slice(0, -1);
      show(board, "undo");
      return true;
    },

    redo() {
      if (future.length === 0) return false;
      past = [...past, present];
      const [board] = future;
      future = future.slice(1);
      show(board, "redo");
      return true;
    },

    /** Papan dari tab lain. Riwayat tab ini tidak cocok lagi, jadi dikosongkan. */
    replace(board) {
      past = [];
      future = [];
      show(board, "replace");
    },
  };
}
