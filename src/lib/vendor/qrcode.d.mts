// Types for qrcode.mjs (qrcode-generator 2.0.4 by Kazuhiko Arase, MIT licence; see the header of qrcode.mjs).
// Vendored as one file so the site needs no new npm dependency.
export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';
export interface QRCode {
  addData(data: string, mode?: 'Numeric' | 'Alphanumeric' | 'Byte' | 'Kanji'): void;
  make(): void;
  getModuleCount(): number;
  isDark(row: number, col: number): boolean;
  createSvgTag(opts?: { cellSize?: number; margin?: number; scalable?: boolean }): string;
}
export interface QRCodeFactory {
  (typeNumber: number, errorCorrectionLevel: ErrorCorrectionLevel): QRCode;
  stringToBytes(s: string): number[];
}
export declare const qrcode: QRCodeFactory;
export default qrcode;
