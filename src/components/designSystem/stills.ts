/// <reference types="vite/client" />
// Stills from real recordings (the captions are cropped off), numbered 1–7.
const FILES = import.meta.glob<string>('./thumbs/*.jpg', { eager: true, import: 'default', query: '?url' });

export const still = (n: number): string => FILES[`./thumbs/${n}.jpg`];
