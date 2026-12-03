"use client";

import { ApplicationError } from "@/components/application-error";

export default function GlobalError(props: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="uk">
      <body style={{ margin: 0, background: "#0b2119" }}>
        <ApplicationError {...props} />
      </body>
    </html>
  );
}
