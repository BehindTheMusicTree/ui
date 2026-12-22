/** Height of the sheet inside its canvas, including any transform in progress. */
export function visibleSheetHeight(shell: HTMLElement, canvas: HTMLElement): number {
  return canvas.getBoundingClientRect().top + canvas.clientTop + canvas.clientHeight - shell.getBoundingClientRect().top;
}
