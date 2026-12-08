/**
 * Layout of the access screens (login, recovery, invitation): a centred column on the page ground, mobile-first. Each page
 * brings its own header and card.
 *
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export default function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4 py-8">
      <div className="flex w-full max-w-md flex-col gap-4">{children}</div>
    </main>
  );
}
