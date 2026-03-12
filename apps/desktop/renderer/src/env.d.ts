import type { DesktopApi } from "../../main/src/ipc";

declare global {
  interface Window {
    desktopApi: DesktopApi;
  }
}

export {};