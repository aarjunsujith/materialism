import { Show, SignUpButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { clerkConfigured } from "./lib/config";

export function TopNavigation({ canvas = false }: { canvas?: boolean }) {
  return (
    <header className="top-navigation" aria-label="Primary navigation">
      <Link className="brand-mark" href="/" aria-label="Materialism home">
        materialism
      </Link>
      <div className="nav-actions">
        {clerkConfigured ? (
          <>
            <Show when="signed-out">
              <SignUpButton mode="modal" forceRedirectUrl="/canvas">
                <button className="primary-pill" type="button">Create your canvas</button>
              </SignUpButton>
            </Show>
            <Show when="signed-in">
              {!canvas ? <Link className="primary-pill" href="/canvas">My canvas</Link> : null}
              <UserButton appearance={{ elements: { avatarBox: "account-avatar" } }} />
            </Show>
          </>
        ) : (
          <>
            <span className="preview-label">Local preview</span>
            {!canvas ? <Link className="primary-pill" href="/canvas">Create your canvas</Link> : null}
          </>
        )}
      </div>
    </header>
  );
}
