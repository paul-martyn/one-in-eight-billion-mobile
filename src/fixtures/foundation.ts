import type { FoundationViewModel } from '../contracts/foundation';

// Только статическое наполнение макета. Здесь нет генерации игровой жизни.
export const foundationFixture: FoundationViewModel = Object.freeze({
  source: 'fixture',
  title: 'Peepulation: One in Billions',
  subtitle: 'Мобильная версия',
  message: 'Здесь появится новая история.',
});
