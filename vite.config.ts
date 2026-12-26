import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Копия генератора персонажей не правится, а его размытие контура занимает основной поток на секунды. При сборке
 * функция подменяется такой же, но быстрой (src/ui/peeps/fastBlur.ts; равенство проверяет tests/peeps-blur.test.mjs).
 * Если генератор переименует её, останется его собственная.
 */
function fastPeepsBlur(): Plugin {
  const own = 'function gaussBlur(';
  const fast = '/src/ui/peeps/fastBlur.ts'; // от корня проекта
  return {
    name: 'fast-peeps-blur',
    transform(code, id) {
      if (!id.split('?')[0]!.endsWith('/vendor/peepulation/peepulation.js')) return null;
      if (!code.includes(own)) { this.warn('в генераторе нет gaussBlur — быстрая версия не подключена'); return null; }
      // Одной строкой в начале: номера строк не сдвигаются.
      return { code: `import { gaussBlur } from '${fast}';${code.replace(own, 'function gaussBlurOwn(')}`, map: null };
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [fastPeepsBlur(), react()],
  // Эталон не должен загружаться даже прямым URL dev-сервера.
  server: { fs: { deny: ['**/reference/**', '**/.git/**', '**/.env*'] } },
  build: { target: ['es2022', 'safari16.4', 'chrome109'], sourcemap: false },
});
