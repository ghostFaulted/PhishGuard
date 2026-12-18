# @workspace/mail-safety

Offline, model-independent rules for visible email sender and message text. The
package does not use React, a DOM, server APIs, OCR, or network access. It never
opens attachments or visits links.

```ts
import { analyzeMail } from "@workspace/mail-safety";

const report = analyzeMail({
  displayName: "PayPal Support",
  emailAddress: "notice@paypa1.com",
  subject: "Sprawdź konto",
  body: "Otwórz https://arnazon.com i włącz makra.",
  modelScores: { legitimate: 0.1, spam: 0.7, fraud: 0.2 },
});
```

`modelScores` are optional probabilities from `0` through `1`. Only `fraud` may
raise the risk level; `legitimate` never suppresses rule warnings, and `spam`
does not count as fraud evidence. Rule weights, risk thresholds, and the
editable starter brand list are in the package source.

Each signal contains one or more highlights into the exact original input
field. `start` and `end` are JavaScript UTF-16 string offsets, with `end`
exclusive; `text` is the source substring. `domains` exposes parsed hosts,
Public Suffix List results, registered domains, subdomains, and brand matches.
No detected signal is not a guarantee that a message is safe.
