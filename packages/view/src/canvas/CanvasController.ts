export class CanvasController {
  mount(_container: HTMLElement): void {
    // Renderer integration arrives with the importer spike (ADR-001 F1/F6).
    // The controller owns the PixiJS Application and the grid display objects.
  }

  destroy(): void {
    // Renderer integration arrives with the importer spike (ADR-001 F1/F6).
  }
}
