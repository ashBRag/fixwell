/**
 * Copies text, returning whether it worked.
 *
 * The Clipboard API exists only on secure pages (https or localhost), so a
 * phone testing the dev server over http://<LAN IP> doesn't have it. There we
 * fall back to the older select-and-copy command, which still works on most
 * browsers. Browser-only: call from event handlers.
 */
export async function copyText(text: string): Promise<boolean> {
  // Undefined on insecure (http) pages.
  if (typeof navigator.clipboard?.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permission denied or similar: try the fallback below.
    }
  }
  return legacyCopy(text);
}

function legacyCopy(text: string): boolean {
  if (typeof document.execCommand !== "function") return false;
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  // Off-screen, and font-size 16px so iOS doesn't zoom in while it's selected.
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.fontSize = "16px";
  document.body.appendChild(area);
  const previousFocus = document.activeElement;
  area.select();
  area.setSelectionRange(0, text.length);
  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    copied = false;
  }
  area.remove();
  if (previousFocus instanceof HTMLElement) previousFocus.focus();
  return copied;
}
