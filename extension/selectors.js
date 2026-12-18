(() => {
  "use strict";

  // Selektory dostawców są odizolowane: interfejsy poczty mogą je zmieniać.
  globalThis.PHISHGUARD_MAIL_SELECTORS = {
    gmail: {
      provider: "Gmail",
      messageRoots: ["div[role='main'] .adn.ads", "div[role='main'] [data-message-id]"],
      subject: [
        "div[role='main'] h2[data-thread-perm-id]",
        "div[role='main'] h2.hP",
        "div[role='main'] [role='heading'][data-thread-perm-id]",
      ],
      sender: [
        "div[role='main'] span[email]",
        "div[role='main'] [email][data-hovercard-id]",
      ],
      body: [
        ".a3s.aiL",
        "[data-message-id] .a3s",
        "div[role='main'] .a3s",
      ],
      attachments: [
        ".aQH [data-tooltip]",
        ".aQH .aV3",
        "[data-message-id] [download_url]",
      ],
    },
    outlook: {
      provider: "Outlook",
      messageRoots: [
        "[role='main'] [data-testid='message-body']",
        "[role='main'] [aria-label*='Message body']",
        "[role='main'] [role='document']",
      ],
      subject: [
        "[role='main'] [data-testid='message-subject']",
        "[role='main'] h1",
        "[role='main'] [role='heading'][aria-level='1']",
      ],
      sender: [
        "[role='main'] [data-testid='sender-name']",
        "[role='main'] [email]",
        "[role='main'] span[title*='@']",
      ],
      body: [
        "[role='main'] [data-testid='message-body']",
        "[role='main'] [aria-label*='Message body']",
        "[role='main'] [role='document']",
      ],
      attachments: [
        "[role='main'] [data-testid*='attachment']",
        "[role='main'] [aria-label*='attachment']",
        "[role='main'] [title*='.']",
      ],
    },
  };
})();
