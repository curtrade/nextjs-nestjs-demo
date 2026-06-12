// default.tsx — что рендерит слот @modal, когда ему нечего перехватывать
// (обычная страница, hard refresh). Без этого файла — 404 на каждом
// прямом заходе: Next не знал бы, чем заполнить слот.
export default function ModalDefault() {
  return null;
}
