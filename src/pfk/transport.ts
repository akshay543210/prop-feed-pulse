import { createContext, useContext } from "react";
import type { Session } from "./model";
export const Desk = createContext<{
  user: Session;
  readOnly: boolean;
  login: (t: string) => Promise<void>;
  notice: (s: string) => void;
  reload: () => void;
}>(null);
export const useDesk = () => useContext(Desk);
export async function api(
  action: string,
  data: object = {},
  file?: File,
  token = sessionStorage.getItem("pfk"),
) {
  const json = JSON.stringify(data);
  let body: BodyInit = json;
  if (file) {
    const bytes = new TextEncoder().encode(json);
    const size = new DataView(new ArrayBuffer(4));
    size.setUint32(0, bytes.length);
    body = new Blob([size, bytes, file]);
  }
  const response = await fetch("/api/" + action, {
    method: "POST",
    headers: {
      "x-pfk": "1",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body,
  });
  if (!response.ok) throw Error(await response.text());
  return action === "original" ? response.blob() : response.json();
}
