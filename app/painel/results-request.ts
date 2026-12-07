export function fetchResults(password: string, signal?: AbortSignal) {
  return fetch("/api/respostas", {
    cache: "no-store",
    headers: { "X-Panel-Password": password },
    signal,
  });
}
