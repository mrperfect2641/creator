export default function Unavailable() {
  return (
    <main className="mx-auto max-w-lg text-center py-24 px-6">
      <h1>Website unavailable</h1>
      <p className="my-4 muted">
        This creator may have changed their address or taken their website
        offline.
      </p>
      <a className="underline" href="/">
        Go to Creators.app
      </a>
    </main>
  );
}
