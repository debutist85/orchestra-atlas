export function StartupLoading({ status, failed, retry, completed }: { status: string; failed?: boolean; retry?: () => void; completed: number }) {
  return <section aria-label="Orchestra Atlas loading" data-atlas-loading="">
    <div>
      <p role="status">{status}</p>
      {failed ? <button type="button" onClick={retry}>Retry</button> : <progress aria-label={completed < 2 ? 'Required startup tasks' : 'Shared instrument preparation'} value={completed < 2 ? completed : undefined} max={2} />}
    </div>
  </section>
}
