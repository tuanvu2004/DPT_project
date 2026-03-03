declare module 'gif.js.optimized' {
  interface GIFOptions {
    workers?: number;
    quality?: number;
    width?: number;
    height?: number;
    workerScript?: string;
  }

  interface GIF {
    new (options?: GIFOptions): GIF;
    addFrame(ctx: CanvasRenderingContext2D, options?: { copy?: boolean; delay?: number }): void;
    on(event: 'finished' | 'progress', callback: (arg: any) => void): void;
    render(): void;
  }

  const GIF: GIF;
  export default GIF;
}