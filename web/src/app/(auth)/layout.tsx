// Route group (auth): узкий центрированный layout для /login и /register.
// Скобки в имени папки не попадают в URL.
export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="mx-auto w-full max-w-sm py-12">{children}</div>;
}
