"use client";

import { useEffect, useState } from "react";

export function InfoWidget() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  return (
    <div className={`info-widget${isOpen ? " is-open" : ""}`}>
      <section
        className="info-window"
        id="about-materialism"
        aria-hidden={!isOpen}
        aria-label="About Materialism"
      >
        <p className="info-intro">
          So these are visual representations of objects I wish to own. I made
          it interesting by mentioning the time it will take me to buy a
          particular thing based on how much money I make now.
        </p>

        <div className="definition">
          <h2>materialist</h2>
          <p className="pronunciation">/məˈtɪəriəlɪst/</p>
          <p className="meaning">
            A materialist is a person who focuses on worldly possessions and
            wealth, or a thinker who believes that only physical matter exists.
          </p>
        </div>
      </section>

      <button
        className="info-toggle"
        type="button"
        aria-expanded={isOpen}
        aria-controls="about-materialism"
        aria-label={isOpen ? "Close information" : "Open information"}
        onClick={() => setIsOpen((open) => !open)}
      >
        <span className="info-toggle-art" aria-hidden="true">
          <img
            className="info-toggle-image info-toggle-help"
            src="/ui/help-button.png"
            alt=""
          />
          <img
            className="info-toggle-image info-toggle-close"
            src="/ui/close-button.png"
            alt=""
          />
        </span>
      </button>
    </div>
  );
}
