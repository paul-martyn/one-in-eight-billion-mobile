// Тяжёлая работа уступает движению. Пока планета летит, крутится или приближается, она держит
// паузу (hold) каждым своим кадром; снимки людей и сопутствующие жизни движка ждут её конца или
// идут мелкими порциями. Если кадры остановились, пауза кончается сама. На результат игры не влияет.

let until = 0;

/** Что-то движется ещё ms миллисекунд: тяжёлое подождёт. */
export function hold(ms: number): void {
  until = Math.max(until, performance.now() + ms);
}

/** Сколько ещё ждать, мс; 0 — можно работать. */
export const holdLeft = (): number => Math.max(0, until - performance.now());

/** Ждёт, пока движение кончится, но не дольше capMs. */
export async function whenStill(capMs = 8000): Promise<void> {
  const end = performance.now() + capMs;
  for (let left = holdLeft(); left > 0 && performance.now() < end; left = holdLeft()) {
    await new Promise(ok => setTimeout(ok, Math.min(left + 4, capMs)));
  }
}
