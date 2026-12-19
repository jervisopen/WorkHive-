// Everything the site needs: the pieces, by name, and the host that prints them.
import { flHomePiece } from "../canvas-core/flHome";
import { SPOTS } from "../canvas-core/flSpots";
export { mountRiso, RISO } from "./riso";
export const PIECES = { home: flHomePiece, ...SPOTS };
export type PieceName = keyof typeof PIECES;
